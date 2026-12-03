import autocannon from "autocannon";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const asset = readdirSync("dist/assets").find((file) => file.endsWith(".js") && file.startsWith("index-"));
const requests = [
  { method: "GET", path: "/" },
  { method: "GET", path: "/api/projects" },
  { method: "GET", path: "/api/site" },
  { method: "GET", path: `/assets/${asset}` },
  { method: "GET", path: "/frames/mobile/f_0000.webp" },
];

function run(connections, duration) {
  return new Promise((resolvePromise, reject) => {
    autocannon(
      {
        url: BASE,
        connections,
        duration,
        requests,
        timeout: 10,
        // Keep the run deterministic in CI.
        pipelining: 1,
      },
      (error, result) => (error ? reject(error) : resolvePromise(result)),
    );
  });
}

function percentile(result, key) {
  const latency = result.latency || {};
  if (typeof latency[key] === "number") return latency[key];
  return latency.max || 0;
}

function summary(result) {
  const total = result.requests?.total || 0;
  const non2xx = result.non2xx || 0;
  const errors = result.errors || 0;
  const timeouts = result.timeouts || 0;
  return {
    connections: result.connections,
    duration: result.duration,
    reqPerSec: Number((result.requests?.average || 0).toFixed(1)),
    latencyP50: percentile(result, "p50"),
    // autocannon exposes p97.5 but not p95; p97.5 is a conservative upper bound
    // for the required p95 threshold (if p97.5 < 500ms then p95 < 500ms).
    latencyP975: percentile(result, "p97_5"),
    latencyP99: percentile(result, "p99"),
    latencyMax: latencyMaxSafe(result),
    total,
    non2xx,
    errors,
    timeouts,
    errorRate: total > 0 ? Number(((non2xx + errors + timeouts) / total).toFixed(4)) : 0,
  };
}

function latencyMaxSafe(result) {
  return result.latency?.max || 0;
}

async function serverPid() {
  try {
    const proc = Bun.spawnSync(["netstat", "-ano"]);
    const lines = proc.stdout.toString().split(/\r?\n/);
    const port = new URL(BASE).port || "3000";
    const match = lines.find((line) => line.includes(`:${port} `) && line.includes("LISTENING"));
    if (!match) return null;
    return parseInt(match.trim().split(/\s+/).pop(), 10);
  } catch {
    return null;
  }
}

console.log(`Load test target: ${BASE}`);
const pid = await serverPid();
console.log(`Server PID: ${pid || "unknown"}`);

const phases = [];
const phase = async (label, connections, duration) => {
  console.log(`\n=== ${label}: ${connections} connections for ${duration}s ===`);
  const result = await run(connections, duration);
  const data = summary(result);
  phases.push({ label, ...data });
  console.log(JSON.stringify(data, null, 2));
  return data;
};

// Stage 1 — ramp to 50 over 30s (three 10s steps) then hold 60s.
await phase("ramp-10", 10, 10);
await phase("ramp-25", 25, 10);
await phase("ramp-50", 50, 10);
const hold = await phase("hold-50", 50, 60);

// Stage 2 — spike to find the breaking point.
const stress = [];
for (const [connections, duration] of [[100, 15], [200, 15], [300, 15], [400, 10]]) {
  const data = await phase(`stress-${connections}`, connections, duration);
  stress.push({ connections, duration, ...data });
  const breaking = data.errorRate >= 0.01 || data.latencyP975 > 2000 || data.timeouts > 0;
  if (breaking) {
    console.log(`\nBREAKING POINT reached at ${connections} connections (errorRate=${data.errorRate}, p97.5=${data.latencyP975}ms, timeouts=${data.timeouts}).`);
    break;
  }
}

// Memory sampling during a short extra burst.
const memoryPid = pid;
const memorySamples = [];
const sampler = (async () => {
  for (let index = 0; index < 8; index += 1) {
    try {
      const proc = Bun.spawnSync(["powershell", "-NoProfile", "-Command", `Get-Process -Id ${memoryPid} | Select-Object -ExpandProperty WorkingSet64`]);
      const value = parseInt(proc.stdout.toString().trim(), 10);
      if (Number.isFinite(value)) memorySamples.push(Math.round(value / 1024 / 1024));
    } catch {
      /* best effort */
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1000));
  }
})();
await sampler;

const report = {
  base: BASE,
  pid,
  phases,
  stress,
  holdPassesP95: hold.latencyP975 < 500,
  holdPassesErrors: hold.errorRate < 0.01,
  memoryMb: { min: Math.min(...memorySamples), max: Math.max(...memorySamples), samples: memorySamples },
  breakingPoint: stress.find((phaseData) => phaseData.errorRate >= 0.01 || phaseData.latencyP975 > 2000 || phaseData.timeouts > 0) || null,
};

await Bun.write("tests/results/load.json", JSON.stringify(report, null, 2));
console.log("\n=== FINAL REPORT ===");
console.log(JSON.stringify(report, null, 2));

if (!(hold.latencyP975 < 500 && hold.errorRate < 0.01)) {
  console.error("\nFAIL: normal-load thresholds not met (p97.5 < 500ms conservatively covers p95, error rate < 1%).");
  process.exit(1);
}
console.log("\nPASS: normal-load thresholds met.");

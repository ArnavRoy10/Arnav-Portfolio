/**
 * Renders the default Open Graph preview image (1200x630) used by link unfurls.
 * Run with `bun run og` after changing the name, role or palette.
 */
import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#071018" />
      <stop offset="0.55" stop-color="#05090f" />
      <stop offset="1" stop-color="#03050a" />
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.42" r="0.55">
      <stop offset="0" stop-color="#35e6ff" stop-opacity="0.28" />
      <stop offset="1" stop-color="#35e6ff" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#35e6ff" />
      <stop offset="1" stop-color="#2b6bff" stop-opacity="0.1" />
    </linearGradient>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)" />
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)" />

  <g fill="none" stroke="#35e6ff" stroke-opacity="0.18">
    <circle cx="960" cy="270" r="150" />
    <circle cx="960" cy="270" r="210" stroke-opacity="0.1" />
    <circle cx="960" cy="270" r="268" stroke-opacity="0.06" />
  </g>
  <circle cx="960" cy="270" r="5" fill="#35e6ff" fill-opacity="0.75" />

  <g font-family="Segoe UI, Helvetica Neue, Arial, sans-serif">
    <text x="72" y="150" font-size="20" letter-spacing="6" fill="#7e93aa">PORTFOLIO · 2026</text>
    <text x="68" y="316" font-size="104" font-weight="600" letter-spacing="-3" fill="#eef6ff">Arnav Roy</text>
    <text x="72" y="376" font-size="26" letter-spacing="4" fill="#35e6ff">VIBE CODER · AI-POWERED FULL-STACK DEVELOPER</text>
    <text x="72" y="446" font-size="27" fill="#b8c6d8">I turn ideas into reality through AI, code and creativity.</text>
    <text x="72" y="490" font-size="27" fill="#b8c6d8">Building digital experiences that push beyond imagination.</text>
  </g>

  <rect x="72" y="536" width="240" height="3" fill="url(#rule)" />
  <text x="72" y="586" font-family="Segoe UI, Helvetica Neue, Arial, sans-serif" font-size="20" letter-spacing="3" fill="#7e93aa">FULL-STACK · 3D · AI</text>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile("public/og-image.png");
console.log("public/og-image.png written");

import * as THREE from "three";

/**
 * Boot animation for the loader. Kept in its own module so Three.js is fetched
 * after the loading UI has painted instead of blocking the initial bundle.
 * Returns a cleanup function, or undefined when WebGL is unavailable.
 */
export function createLoaderScene(canvas, { reduced = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return undefined;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const cyan = new THREE.Color("#35e6ff");
  const blue = new THREE.Color("#2b6bff");

  const group = new THREE.Group();
  scene.add(group);

  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.008, 6, 180),
    new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.5 }),
  );
  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.006, 6, 180),
    new THREE.MeshBasicMaterial({ color: blue, transparent: true, opacity: 0.35 }),
  );
  ringB.rotation.x = Math.PI / 2.4;
  ringB.rotation.y = 0.6;
  group.add(ringA, ringB);

  const dodeca = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.35, 1),
    new THREE.MeshBasicMaterial({ color: 0x9df4ff, wireframe: true, transparent: true, opacity: 0.22 }),
  );
  group.add(dodeca);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xe6feff, transparent: true, opacity: 0.85 }),
  );
  group.add(core);

  const count = 520;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 4.5 + Math.random() * 9;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi) * 0.55;
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const particlesGeo = new THREE.BufferGeometry();
  particlesGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particles = new THREE.Points(
    particlesGeo,
    new THREE.PointsMaterial({ color: 0x6fe9ff, size: 0.035, transparent: true, opacity: 0.6 }),
  );
  scene.add(particles);

  let pointerX = 0;
  let pointerY = 0;
  const onPointer = (event) => {
    pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
  };

  const resize = () => {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });

  let frame = 0;
  const start = performance.now();

  const render = () => {
    const time = (performance.now() - start) / 1000;
    group.rotation.y = time * 0.12;
    ringA.rotation.z = time * 0.22;
    ringB.rotation.z = -time * 0.16;
    dodeca.rotation.x = time * 0.1;
    dodeca.rotation.y = time * 0.14;
    particles.rotation.y = time * 0.02;
    camera.position.x += (pointerX * 0.5 - camera.position.x) * 0.03;
    camera.position.y += (-pointerY * 0.35 - camera.position.y) * 0.03;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };

  if (reduced) {
    renderer.render(scene, camera);
  } else {
    render();
  }

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointer);
    scene.traverse((object) => {
      object.geometry?.dispose?.();
      object.material?.dispose?.();
    });
    particlesGeo.dispose();
    renderer.dispose();
  };
}

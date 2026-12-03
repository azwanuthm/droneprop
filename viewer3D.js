// Kanvas 3D Studio Minimalis Cerah (Three.js + OrbitControls)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export function createViewer(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#F8FAFC');

  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / container.clientHeight,
    0.5,
    4000
  );
  camera.up.set(0, 0, 1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  // Pencahayaan Studio Lembut
  scene.add(new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.1));
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.25);
  keyLight.position.set(160, 180, 240);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.65);
  fillLight.position.set(-180, -140, 100);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#f8fafc', 0.45);
  rimLight.position.set(0, -160, -180);
  scene.add(rimLight);

  // Grid perspektif halus (satah XY)
  const grid = new THREE.GridHelper(320, 32, '#cbd5e1', '#e2e8f0');
  grid.rotation.x = Math.PI / 2;
  grid.position.z = -18;
  scene.add(grid);

  const propGroup = new THREE.Group();
  const singleBladeGroup = new THREE.Group();
  const ductGroup = new THREE.Group();
  const cfdDomainGroup = new THREE.Group();
  const axisGroup = new THREE.Group();

  scene.add(propGroup);
  scene.add(ductGroup);
  scene.add(cfdDomainGroup);
  scene.add(axisGroup);

  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

  function setSectionCut(enabled) {
    renderer.clippingPlanes = enabled ? [clipPlane] : [];
  }

  function setCameraView(view, radiusMm = 70) {
    const dist = Math.max(95, radiusMm * 2.9);
    controls.target.set(0, 0, 0);
    if (view === 'iso') {
      camera.position.set(dist * 0.72, -dist * 0.72, dist * 0.58);
    } else if (view === 'front') {
      camera.position.set(0, -dist * 1.1, 0);
    } else if (view === 'side') {
      camera.position.set(dist * 1.1, 0, 0);
    } else if (view === 'top') {
      camera.position.set(0, -0.01, dist * 1.25);
    }
    controls.update();
  }

  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  setCameraView('iso', 65);

  return {
    scene,
    camera,
    renderer,
    controls,
    propGroup,
    singleBladeGroup,
    ductGroup,
    cfdDomainGroup,
    axisGroup,
    setCameraView,
    setSectionCut
  };
}

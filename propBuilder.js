// Pembina Geometri 3D Propeller Dron (Three.js)
// Menyokong Planform Industri, Sweep, Rake (Pre-coning), Suis CW/CCW dengan Winding Order Sah untuk STL, dan Hab Piawai
import * as THREE from 'three';
import { getRadii, getChordMm, getSweepMm, getRakeMm, getPitchAngleDeg, generateAirfoil2D } from './aeroMath.js';

function disposeGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children.pop();
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  }
}

// Koordinat 3D bagi keratan bilah pada stesen u ∈ [-0.08, 1.0]
export function getBladeSection3D(u, p, nPts = 26) {
  const { rHub, span } = getRadii(p);
  const uClamped = Math.max(0, Math.min(1, u));
  const r = Math.max(rHub * 0.65, rHub + u * span);

  const chord = getChordMm(uClamped, p);
  const thick = p.thickRoot + (p.thickTip - p.thickRoot) * uClamped;
  const sweep = getSweepMm(uClamped, p);
  const rakeZ = getRakeMm(uClamped, p);
  const pitchDeg = getPitchAngleDeg(Math.max(rHub, r), uClamped, p);

  const loop2D = generateAirfoil2D(chord, p.airfoilType, thick, p.teMin, nPts);
  const betaRad = (pitchDeg * Math.PI) / 180;
  const cosB = Math.cos(betaRad);
  const sinB = Math.sin(betaRad);

  // Arah putaran: CCW (+1) atau CW (-1)
  // Apabila dilihat dari +Z, CCW berputar ke +Y pada paksi +X (Leading Edge di +Y, menghadap ke atas +Z)
  const dirSign = p.rotationDir === 'CW' ? -1 : 1;

  return loop2D.map(({ x, y }) => {
    // x < 0 ialah Leading Edge; x > 0 ialah Trailing Edge
    const tangLocal = -x * cosB - y * sinB + sweep;
    const axial = -x * sinB + y * cosB + rakeZ;
    const tang = dirSign * tangLocal;
    return new THREE.Vector3(r, tang, axial);
  });
}

// Bina BufferGeometry pepejal tertutup bagi satu bilah (dengan winding order betul untuk CW & CCW)
function buildBladeGeometry(p, spanSteps = 20, nPts = 26) {
  const sections = [];
  for (let s = 0; s <= spanSteps; s++) {
    const u = s === 0 ? -0.06 : s / spanSteps;
    sections.push(getBladeSection3D(u, p, nPts));
  }

  const ringLen = sections[0].length;
  const positions = [];
  const indices = [];
  const isCW = p.rotationDir === 'CW';

  for (let s = 0; s <= spanSteps; s++) {
    for (let i = 0; i < ringLen; i++) {
      const v = sections[s][i];
      positions.push(v.x, v.y, v.z);
    }
  }

  for (let s = 0; s < spanSteps; s++) {
    for (let i = 0; i < ringLen; i++) {
      const next = (i + 1) % ringLen;
      const a = s * ringLen + i;
      const b = s * ringLen + next;
      const c = (s + 1) * ringLen + next;
      const d = (s + 1) * ringLen + i;
      // Balikkan winding order jika CW supaya outward normals kekal sah untuk .STL
      if (isCW) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  // Tutup pangkal & hujung bilah (cap)
  const addCap = (secIdx, flipBase) => {
    const sec = sections[secIdx];
    const center = new THREE.Vector3();
    sec.forEach((v) => center.add(v));
    center.divideScalar(sec.length);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    const base = secIdx * ringLen;
    const flip = isCW ? !flipBase : flipBase;
    for (let i = 0; i < ringLen; i++) {
      const next = (i + 1) % ringLen;
      if (flip) indices.push(cIdx, base + next, base + i);
      else indices.push(cIdx, base + i, base + next);
    }
  };
  addCap(0, true);
  addCap(spanSteps, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Bina hab propeller dron dengan chamfer halus & lubang aci piawai
function buildHubGeometry(rHub, hubHeight, shaftBore) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rHub, 0, Math.PI * 2, false);
  if (shaftBore > 0.5 && shaftBore / 2 < rHub - 0.8) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, shaftBore / 2, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const bevel = Math.min(0.8, hubHeight * 0.12);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(2, hubHeight - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 48
  });
  geo.translate(0, 0, -(hubHeight - bevel * 2) / 2);
  return geo;
}

export function rebuildProp3D(p, viewer, opts) {
  const { propGroup, singleBladeGroup, axisGroup } = viewer;
  disposeGroup(propGroup);
  disposeGroup(singleBladeGroup);
  disposeGroup(axisGroup);

  const { rHub, rTip } = getRadii(p);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: p.rotationDir === 'CCW' ? '#2563EB' : '#0EA5E9',
    roughness: 0.32,
    metalness: 0.15,
    side: THREE.DoubleSide
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.38,
    metalness: 0.28
  });

  // 1. Hab
  const hubMesh = new THREE.Mesh(buildHubGeometry(rHub, p.hubHeight, p.shaftBore), hubMat);
  propGroup.add(hubMesh);

  // 2. Bilah & Keratan Rujukan (Ribs)
  const baseBladeGeo = buildBladeGeometry(p);
  singleBladeGroup.add(new THREE.Mesh(baseBladeGeo.clone(), bladeMat));

  const ribLineMat = new THREE.LineBasicMaterial({ color: '#facc15' });
  const ribUs = [0.15, 0.5, 0.75, 0.96];

  for (let i = 0; i < p.blades; i++) {
    const angle = (i / p.blades) * Math.PI * 2;
    const mesh = new THREE.Mesh(baseBladeGeo, bladeMat);
    mesh.rotation.z = angle;
    propGroup.add(mesh);

    if (opts.showRibs && i === 0) {
      ribUs.forEach((u) => {
        const pts = getBladeSection3D(u, p, 30);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        propGroup.add(new THREE.LineLoop(lineGeo, ribLineMat));
      });
    }
  }

  // 3. Penunjuk Paksi Tujahan (+Z) & Arah Putaran
  if (opts.showAxis) {
    const len = Math.max(32, rTip * 0.65);
    const thrustArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, -len * 0.35),
      len,
      '#10b981',
      len * 0.22,
      len * 0.1
    );
    axisGroup.add(thrustArrow);
  }
}

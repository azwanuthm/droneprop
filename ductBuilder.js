// Pembina Geometri 3D Workspace 2: Prop Guard / Cinewhoop Duct + Topang Motor + CFD Rotating Domain
import * as THREE from 'three';
import { getRadii } from './aeroMath.js';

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

// Profil keratan dinding Duct (2D untuk LatheGeometry & OpenCascade Revolve)
export function getDuctWallProfile2D(rInner, wallThick, height, inletLip) {
  const halfH = height / 2;
  const rOuter = rInner + wallThick;

  if (!inletLip) {
    return [
      [rInner, -halfH],
      [rOuter, -halfH],
      [rOuter, halfH],
      [rInner, halfH]
    ];
  }

  // Profil aerodinamik Cinewhoop dengan Inlet Lip melengkung di atas (+Z) & diffuser ringan di bawah (-Z)
  const lipRadius = Math.min(wallThick * 1.4, height * 0.18);
  const pts = [];
  // Bahagian bawah (outlet) dengan sedikit diffuser
  pts.push([rInner + wallThick * 0.15, -halfH]);
  pts.push([rOuter, -halfH]);
  pts.push([rOuter + lipRadius * 0.45, halfH - lipRadius]);
  // Lengkung Inlet Lip di atas (+Z)
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * Math.PI; // 0 (luar) -> PI (dalam)
    const cx = rInner + (wallThick + lipRadius * 0.45) * 0.5;
    const rx = (wallThick + lipRadius * 0.45) * 0.5;
    const r = cx + rx * Math.cos(ang);
    const z = (halfH - lipRadius) + lipRadius * Math.sin(ang);
    pts.push([r, z]);
  }
  pts.push([rInner, -halfH + height * 0.25]);
  return pts;
}

export function rebuildDuct3D(p, d, viewer, opts) {
  const { ductGroup, cfdDomainGroup } = viewer;
  disposeGroup(ductGroup);
  disposeGroup(cfdDomainGroup);

  const { rTip } = getRadii(p);
  const rInner = rTip + d.tipClearance;
  const halfH = d.ductHeight / 2;

  // 1. Prop Guard / Cinewhoop Duct
  if (opts.visible) {
    const ductMat = opts.solidMode
      ? new THREE.MeshStandardMaterial({
          color: '#64748b',
          roughness: 0.42,
          metalness: 0.18,
          side: THREE.DoubleSide
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#64748b',
          transparent: true,
          opacity: 0.26,
          roughness: 0.2,
          depthWrite: false,
          side: THREE.DoubleSide
        });

    const profPts = getDuctWallProfile2D(rInner, d.wallThick, d.ductHeight, d.inletLip);
    const lathePts = profPts.map(([r, z]) => new THREE.Vector2(r, z));
    lathePts.push(lathePts[0].clone());

    const wallGeo = new THREE.LatheGeometry(lathePts, 72);
    // LatheGeometry berputar mengelilingi paksi-Y, putar +90° pada X supaya selari dengan paksi-Z
    wallGeo.rotateX(Math.PI / 2);
    ductGroup.add(new THREE.Mesh(wallGeo, ductMat));

    // Tapak pemasangan motor (Stator Mount) di bawah (-Z)
    const zBase = -halfH;
    const rMount = d.motorMountDiam / 2;
    const mountShape = new THREE.Shape();
    mountShape.absarc(0, 0, rMount, 0, Math.PI * 2, false);
    const centerHole = new THREE.Path();
    centerHole.absarc(0, 0, Math.max(2.5, rMount * 0.35), 0, Math.PI * 2, true);
    mountShape.holes.push(centerHole);

    const mountGeo = new THREE.ExtrudeGeometry(mountShape, {
      depth: d.strutHeight,
      bevelEnabled: false,
      curveSegments: 40
    });
    mountGeo.translate(0, 0, zBase);
    ductGroup.add(new THREE.Mesh(mountGeo, ductMat));

    // Topang jejari (Struts) menyambung tapak motor ke dinding Duct
    const strutLen = (rInner + d.wallThick * 0.5) - (rMount * 0.8);
    const strutGeo = new THREE.BoxGeometry(strutLen, d.strutWidth, d.strutHeight);
    strutGeo.translate(rMount * 0.8 + strutLen / 2, 0, zBase + d.strutHeight / 2);

    for (let i = 0; i < d.strutCount; i++) {
      const m = new THREE.Mesh(strutGeo, ductMat);
      m.rotation.z = (i / d.strutCount) * Math.PI * 2;
      ductGroup.add(m);
    }
  }

  // 2. Silinder CFD Rotating Domain (Lutsinar Biru untuk rujukan SWFS/ANSYS)
  if (d.showCfdDomain) {
    const rDom = rTip + Math.min(d.tipClearance * 0.55, 2.5);
    const hDom = Math.max(p.hubHeight * 2.2, d.ductHeight * 0.72);
    const domGeo = new THREE.CylinderGeometry(rDom, rDom, hDom, 56);
    domGeo.rotateX(Math.PI / 2);
    const domMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      roughness: 0.15,
      depthWrite: false
    });
    cfdDomainGroup.add(new THREE.Mesh(domGeo, domMat));
    cfdDomainGroup.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(domGeo, 25),
        new THREE.LineBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.5 })
      )
    );
  }
}

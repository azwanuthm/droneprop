// Pembina Geometri 3D Propeller Dron (Three.js)
// Menyokong Planform Industri, Sweep, Rake (Pre-coning), Kontur Daya Tujahan (Peta dT/dr),
// Kad Terapung 3D (Label 3D), Pusaran Hujung Heliks (Tip Vortex), Mod Lutsinar & Winding Order Sah untuk STL
import * as THREE from 'three';
import { getRadii, getChordMm, getSweepMm, getRakeMm, getPitchAngleDeg, generateAirfoil2D } from './aeroMath.js';

function disposeGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children.pop();
    if (obj.children && obj.children.length > 0) disposeGroup(obj);
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      } else {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    }
  }
}

// Pemetaan warna saintifik (Biru -> Sian -> Hijau -> Kuning -> Oren -> Merah) untuk t ∈ [0, 1]
function sampleContourColor(t) {
  const x = Math.max(0, Math.min(1, t));
  const stops = [
    [0.00, 0x1d4ed8], // Biru gelap (daya rendah / tip loss)
    [0.25, 0x06b6d4], // Sian
    [0.50, 0x10b981], // Hijau zamrud
    [0.72, 0xfacc15], // Kuning
    [0.88, 0xf97316], // Oren
    [1.00, 0xdc2626]  // Merah menyala (puncak dT/dr)
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (x >= t0 && x <= t1) {
      const f = (x - t0) / Math.max(1e-6, t1 - t0);
      return new THREE.Color(c0).lerp(new THREE.Color(c1), f);
    }
  }
  return new THREE.Color(0xdc2626);
}

// Interpolasi nilai dT/dr ternormal [0..1] pada stesen span u ∈ [0, 1] daripada 20 stesen BEMT
function getNormalizedDT(u, metrics) {
  if (!metrics || !metrics.stations || metrics.stations.length === 0) return 0.2;
  const sts = metrics.stations;
  let maxDT = 1e-6;
  for (let i = 0; i < sts.length; i++) {
    if (sts[i].dTdr > maxDT) maxDT = sts[i].dTdr;
  }
  if (u <= 0) return Math.max(0, sts[0].dTdr / maxDT) * 0.4;
  if (u >= 0.995) return 0.04; // Jatuh ke biru di hujung (Prandtl Tip Loss F -> 0)

  // Cari 2 stesen terdekat berdasarkan u
  for (let i = 0; i < sts.length - 1; i++) {
    if (u >= sts[i].u && u <= sts[i + 1].u) {
      const f = (u - sts[i].u) / Math.max(1e-6, sts[i + 1].u - sts[i].u);
      const val = sts[i].dTdr + f * (sts[i + 1].dTdr - sts[i].dTdr);
      return Math.max(0, Math.min(1, val / maxDT));
    }
  }
  if (u < sts[0].u) {
    const f = Math.max(0, u / Math.max(1e-6, sts[0].u));
    return Math.max(0, (sts[0].dTdr / maxDT) * (0.35 + 0.65 * f));
  }
  // Antara stesen terakhir (~0.975) ke hujung (1.0): jatuh mendadak ke 0.04
  const last = sts[sts.length - 1];
  const f = (u - last.u) / Math.max(1e-6, 1.0 - last.u);
  const valEnd = (last.dTdr / maxDT) * (1 - f) + 0.04 * f;
  return Math.max(0, Math.min(1, valEnd));
}

// Penjana Kad Terapung 3D (Gaya Gelap Separa Lutsinar ala Studio CAD Sayap)
function makeFloatingCardSprite(title, line1, accentHex = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 490;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Latar kad gelap separa lutsinar
  ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 14);
  ctx.fill();

  // Jalur aksen kiri
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, 10, canvas.height - 12, [14, 0, 0, 14]);
  ctx.fill();

  // Sempadan nipis
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 14);
  ctx.stroke();

  const maxTxtW = canvas.width - 44;

  // Tajuk (Atas) — dijamin tidak terpotong dengan maxWidth
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px Inter, Segoe UI, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 26, 34, maxTxtW);

  // Maklumat Metrik (Bawah) — dijamin tidak terpotong dengan maxWidth
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21.5px Consolas, Inter, monospace';
  ctx.fillText(line1, 26, 70, maxTxtW);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 25;
  return sprite;
}

// Bina gelung heliks pusaran hujung (Tip Vortex) untuk satu bilah
function buildTipVortexLine(p, bladeAngleRad) {
  const { rTip } = getRadii(p);
  const sweepTip = getSweepMm(1.0, p);
  const rakeTip = getRakeMm(1.0, p);
  const dirSign = p.rotationDir === 'CW' ? -1 : 1;

  // Titik mula di hujung belakang bilah (u = 1)
  const pts = [];
  const turns = 3.2;
  const steps = 64;
  const coilR = Math.max(2.2, rTip * 0.048);
  const trailArc = Math.PI * 0.42; // Panjang jejak pusaran di belakang hujung bilah
  const downwashDrop = Math.max(12, rTip * 0.28);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Jejak bergerak berlawanan arah putaran bilah (-dirSign) dan turun ke -Z (downwash)
    const theta = bladeAngleRad - dirSign * t * trailArc;
    const radBase = rTip * (1.0 - 0.03 * t); // Sedikit mengecut (wake contraction)
    const swirl = t * turns * Math.PI * 2;
    const rGrow = coilR * (0.25 + 0.95 * t);

    const localR = radBase + Math.cos(swirl) * rGrow;
    const localZ = rakeTip - t * downwashDrop + Math.sin(swirl) * rGrow;

    // Offset tangen awal daripada sweep hujung
    const sweepAng = (dirSign * sweepTip) / Math.max(10, rTip);
    const ang = theta + sweepAng * (1 - t * 0.5);
    pts.push(new THREE.Vector3(Math.cos(ang) * localR, Math.sin(ang) * localR, localZ));
  }

  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.72
  });
  return new THREE.Line(geo, mat);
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
  const dirSign = p.rotationDir === 'CW' ? -1 : 1;

  return loop2D.map(({ x, y }) => {
    const tangLocal = -x * cosB - y * sinB + sweep;
    const axial = -x * sinB + y * cosB + rakeZ;
    const tang = dirSign * tangLocal;
    return new THREE.Vector3(r, tang, axial);
  });
}

// Bina BufferGeometry pepejal tertutup bagi satu bilah (dengan winding order betul & optional vertexColors kontur dT/dr)
function buildBladeGeometry(p, spanSteps = 26, nPts = 26, metrics = null, useContour = false) {
  const sections = [];
  const uVals = [];
  for (let s = 0; s <= spanSteps; s++) {
    const u = s === 0 ? -0.06 : s / spanSteps;
    uVals.push(u);
    sections.push(getBladeSection3D(u, p, nPts));
  }

  const ringLen = sections[0].length;
  const positions = [];
  const colors = [];
  const indices = [];
  const isCW = p.rotationDir === 'CW';

  for (let s = 0; s <= spanSteps; s++) {
    const col = useContour ? sampleContourColor(getNormalizedDT(uVals[s], metrics)) : null;
    for (let i = 0; i < ringLen; i++) {
      const v = sections[s][i];
      positions.push(v.x, v.y, v.z);
      if (useContour) {
        colors.push(col.r, col.g, col.b);
      }
    }
  }

  for (let s = 0; s < spanSteps; s++) {
    for (let i = 0; i < ringLen; i++) {
      const next = (i + 1) % ringLen;
      const a = s * ringLen + i;
      const b = s * ringLen + next;
      const c = (s + 1) * ringLen + next;
      const d = (s + 1) * ringLen + i;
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
    if (useContour) {
      const col = sampleContourColor(getNormalizedDT(uVals[secIdx], metrics));
      colors.push(col.r, col.g, col.b);
    }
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
  if (useContour) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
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

  const { rHub, rTip, span } = getRadii(p);
  const m = opts.metrics || null;
  const useContour = Boolean(opts.showContour && m);
  const isTransparent = Boolean(opts.transparent);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: useContour ? '#ffffff' : (p.rotationDir === 'CCW' ? '#2563EB' : '#0EA5E9'),
    vertexColors: useContour,
    roughness: useContour ? 0.42 : 0.32,
    metalness: useContour ? 0.08 : 0.15,
    side: THREE.DoubleSide,
    transparent: isTransparent,
    opacity: isTransparent ? 0.42 : 1.0,
    depthWrite: !isTransparent
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.38,
    metalness: 0.28,
    transparent: isTransparent,
    opacity: isTransparent ? 0.48 : 1.0
  });

  // 1. Hab
  const hubMesh = new THREE.Mesh(buildHubGeometry(rHub, p.hubHeight, p.shaftBore), hubMat);
  propGroup.add(hubMesh);

  // 2. Bilah, Keratan Rujukan (Ribs) & Pusaran Hujung (Tip Vortex)
  const baseBladeGeo = buildBladeGeometry(p, 26, 26, m, useContour);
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

    if (opts.showVortex) {
      propGroup.add(buildTipVortexLine(p, angle));
    }
  }

  // 3. Penunjuk Paksi Tujahan (+Z)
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

  // 4. Kad Terapung 3D (Label 3D) — diletakkan dalam axisGroup supaya kekal stabil & tidak ganggu eksport STL
  if (opts.showLabels && m) {
    const cardW = Math.max(38, rTip * 0.86);
    const cardH = cardW * (104 / 490);
    const leaderMat = new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.7 });

    const addCard = (anchorPos, cardPos, title, line1, accentHex) => {
      const sprite = makeFloatingCardSprite(title, line1, accentHex);
      sprite.position.copy(cardPos);
      sprite.scale.set(cardW, cardH, 1);
      axisGroup.add(sprite);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, cardPos]);
      axisGroup.add(new THREE.Line(lineGeo, leaderMat));
    };

    // Cari stesen puncak dT/dr
    let peakSt = m.stations[Math.min(14, m.stations.length - 1)] || m.stations[0];
    m.stations.forEach((st) => {
      if (st.dTdr > peakSt.dTdr) peakSt = st;
    });
    // Hanya tandakan STALL pada Kad Zon Puncak jika stesen puncak atau zon kerja utama (>=40%R) benar-benar stall
    const workingZoneStall = Boolean(peakSt.stalled) || m.stations.some((st) => st.rOverR >= 0.40 && st.stalled);
    const tipSt = m.stations[m.stations.length - 1] || peakSt;

    // Kad 1: Atas Hab — Tujahan & Kecekapan
    const fmTxt = m.figureOfMerit !== null
      ? `FM ${(m.figureOfMerit * 100).toFixed(0)}%`
      : `η ${(m.propEff * 100).toFixed(0)}%`;
    addCard(
      new THREE.Vector3(0, 0, p.hubHeight * 0.6),
      new THREE.Vector3(-rTip * 0.15, rTip * 0.25, Math.max(24, rTip * 0.42)),
      `TUJAHAN & KECEKAPAN (${m.propCode})`,
      `T=${m.thrustGf.toFixed(0)}gf (${m.totalThrustN.toFixed(1)}N) | ${fmTxt} | ${m.effGfPerW.toFixed(1)}gf/W`,
      '#38bdf8'
    );

    // Kad 2: Zon Puncak dT/dr (~75%R)
    const rPeak = rHub + peakSt.u * span;
    const zPeak = getRakeMm(peakSt.u, p);
    const peakPct = Math.round(peakSt.rOverR * 100);
    addCard(
      new THREE.Vector3(rPeak, 0, zPeak + 2),
      new THREE.Vector3(rPeak * 0.92, rTip * 0.34, zPeak + Math.max(18, rTip * 0.28)),
      workingZoneStall ? `ZON PUNCAK dT/dr (${peakPct}%R · ⚠ STALL)` : `ZON PUNCAK dT/dr (${peakPct}%R · SELAMAT)`,
      `α=${peakSt.alphaDeg.toFixed(1)}° | CL=${peakSt.cl.toFixed(2)} | Re=${Math.round(peakSt.Re / 1000)}k`,
      workingZoneStall ? '#f87171' : '#fb923c'
    );

    // Kad 3: Hujung Bilah (100%R) — Pusaran Hujung & Tip Speed
    const zTip = getRakeMm(1.0, p);
    const machWarn = m.tipMach > 0.65;
    addCard(
      new THREE.Vector3(rTip, 0, zTip),
      new THREE.Vector3(rTip * 1.18, -rTip * 0.26, zTip + Math.max(12, rTip * 0.16)),
      machWarn ? 'PUSARAN HUJUNG (⚠ MACH TINGGI)' : 'PUSARAN HUJUNG (PRANDTL TIP LOSS)',
      `Vtip=${m.uTip.toFixed(0)}m/s (M${m.tipMach.toFixed(2)}) | Ftip=${tipSt.F.toFixed(2)}`,
      machWarn ? '#f43f5e' : '#60a5fa'
    );

    // Kad 4: Pangkal Bilah (~15%R) — Tegasan Emparan & Faktor Keselamatan
    const rRoot = rHub + span * 0.15;
    const sfOk = m.structuralSF >= m.minSF;
    addCard(
      new THREE.Vector3(rRoot, 0, 0),
      new THREE.Vector3(rRoot * 1.15, -rTip * 0.38, -Math.max(14, rTip * 0.22)),
      sfOk ? `TEGASAN PANGKAL (${m.materialShort})` : `⚠ TEGASAN PANGKAL (${m.materialShort})`,
      `σ=${m.rootCentrifugalStressMpa.toFixed(1)} MPa | SF ${m.structuralSF.toFixed(1)} (≥${m.minSF.toFixed(1)})`,
      sfOk ? '#34d399' : '#f43f5e'
    );
  }
}

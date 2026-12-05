// Pembina Model 3D Quadcopter Industri (Production-Grade X-Frame) & Enjin Motor Mixing 4-Saluran
// Menampilkan 4 propeller sebenar daripada Tab 1, putaran CW/CCW dengan arka arah, label 3D M1-M4, & vektor daya
import * as THREE from 'three';
import { getRadii } from './aeroMath.js';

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

// Penjana Label 3D Sprite (untuk M1 CW, M2 CCW, DEPAN, dll.)
function makeTextSprite(text, bgHex = '#0f172a', textHex = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Pil latar bulat
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 52, 26);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.font = 'bold 28px Inter, Segoe UI, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 20;
  return sprite;
}

// Penjana Arka Arah Putaran (CW / CCW) di sekeliling setiap rotor
function makeRotationArc(radius, isCW, colorHex) {
  const grp = new THREE.Group();
  const arcSpan = Math.PI * 0.65;
  const startA = Math.PI * 0.15;
  const pts = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = isCW ? (startA - t * arcSpan) : (startA + t * arcSpan);
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 20, Math.max(0.7, radius * 0.022), 8, false);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  grp.add(new THREE.Mesh(tubeGeo, mat));

  // Mata panah di hujung arka
  const endPt = pts[pts.length - 1];
  const prevPt = pts[pts.length - 2];
  const dir = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
  const coneR = Math.max(1.8, radius * 0.06);
  const coneH = Math.max(4.5, radius * 0.15);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 10), mat);
  cone.position.copy(endPt);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  grp.add(cone);

  return grp;
}

// Pengiraan Motor Mixing X-Frame (M1: Depan-Kiri CW, M2: Depan-Kanan CCW, M3: Blkg-Kiri CCW, M4: Blkg-Kanan CW)
export function computeQuadMixing(ctrl, p, m) {
  const thr = Math.max(0, Math.min(1, ctrl.throttle / 100));
  const pit = Math.max(-1, Math.min(1, ctrl.pitch / 100)); // + = Maju (Hidung turun)
  const rol = Math.max(-1, Math.min(1, ctrl.roll / 100));  // + = Oleng Kanan
  const yaw = Math.max(-1, Math.min(1, ctrl.yaw / 100));   // + = Pusing Kanan (CW)

  const kMix = 0.22;
  const rawU = [
    thr - kMix * pit + kMix * rol - kMix * yaw, // M1: Depan-Kiri (CW)
    thr - kMix * pit - kMix * rol + kMix * yaw, // M2: Depan-Kanan (CCW)
    thr + kMix * pit + kMix * rol + kMix * yaw, // M3: Belakang-Kiri (CCW)
    thr + kMix * pit - kMix * rol - kMix * yaw  // M4: Belakang-Kanan (CW)
  ];

  const saturated = rawU.some((u) => u > 1.0);
  const clampedU = rawU.map((u) => Math.max(0, Math.min(1, u)));

  const motors = clampedU.map((u, idx) => {
    const isCW = idx === 0 || idx === 3;
    const rpm = p.rpm * u;
    const thrustGf = m.thrustGf * (u * u);
    const torqueNm = m.totalTorqueNm * (u * u);
    return {
      id: `M${idx + 1}`,
      posLabel: ['Depan-Kiri', 'Depan-Kanan', 'Blkg-Kiri', 'Blkg-Kanan'][idx],
      dir: isCW ? 'CW' : 'CCW',
      dirSign: isCW ? -1 : 1,
      u,
      rawU: rawU[idx],
      rpm,
      thrustGf,
      torqueNm
    };
  });

  const totalThrustGf = motors.reduce((acc, x) => acc + x.thrustGf, 0);
  const weightGf = p.droneMassG || 650;
  const netThrustGf = totalThrustGf - weightGf;
  const netYawTorqueNm = (motors[1].torqueNm + motors[2].torqueNm) - (motors[0].torqueNm + motors[3].torqueNm);
  const hoverU = m.thrustGf > 1 ? Math.sqrt((weightGf / 4) / m.thrustGf) : 1.5;
  const hoverThrottlePct = hoverU * 100;
  const headroomPct = Math.max(0, 100 - hoverThrottlePct);
  const lowTwr = hoverThrottlePct > 85;

  let statusText = 'HOVER PEGUN';
  let statusColor = 'text-emerald-300';
  let hudLevel = 'ok';
  let hudTitle = '✓ HOVER PEGUN — IMBANGAN 4 ROTOR STABIL';
  let tipText = 'Keempat-empat motor berputar pada RPM seimbang. Pasangan 2×CW (biru muda) dan 2×CCW (biru gelap) saling membatalkan tork tindak balas supaya badan dron tidak berpusing.';

  if (saturated) {
    statusText = 'TEPU (SATURATED)';
    statusColor = 'text-rose-400';
    hudLevel = 'error';
    hudTitle = '⚠ AMARAN: KETEPUSAN MOTOR (100% HAD RPM) — RISIKO HILANG KAWALAN';
    tipText = 'Salah satu motor telah mencecah 100% had RPM! Apabila motor tepu, Flight Controller tidak lagi mampu membetulkan sikap dron. Naikkan TWR di Tab 1 atau kurangkan berat dron.';
  } else if (lowTwr) {
    statusText = 'TWR RENDAH';
    statusColor = 'text-amber-300';
    hudLevel = 'warn';
    hudTitle = `⚠ MARGIN KAWALAN SEMPIT — THROTTLE HOVER ${hoverThrottlePct.toFixed(0)}% (TWR RENDAH)`;
    tipText = 'Dron memerlukan lebih 85% throttle hanya untuk terapung (hover). Ruang kawalan (headroom) terlalu kecil untuk menahan angin lintang atau melakukan manuver pantas.';
  } else if (Math.abs(yaw) > 0.15) {
    statusText = yaw > 0 ? 'YAW KANAN (CW)' : 'YAW KIRI (CCW)';
    statusColor = 'text-amber-300';
    hudLevel = 'info';
    hudTitle = yaw > 0 ? '↻ PUSING KANAN (YAW CW) — TORK TINDAK BALAS TIDAK SEIMBANG' : '↺ PUSING KIRI (YAW CCW) — TORK TINDAK BALAS TIDAK SEIMBANG';
    tipText = yaw > 0
      ? 'Yaw Kanan (CW): Motor CCW (M2, M3) dilajukan manakala motor CW (M1, M4) diperlahankan. Jumlah tujahan kekal sama, tetapi lebihan tork tindak balas memusingkan badan dron mengikut jam.'
      : 'Yaw Kiri (CCW): Motor CW (M1, M4) dilajukan manakala motor CCW (M2, M3) diperlahankan, menghasilkan tork tindak balas lawan jam pada badan dron.';
  } else if (Math.abs(pit) > 0.15) {
    statusText = pit > 0 ? 'MAJU (PITCH DEPAN)' : 'UNDUR (PITCH BLKG)';
    statusColor = 'text-sky-300';
    hudLevel = 'info';
    hudTitle = pit > 0 ? '↗ TERBANG MAJU (PITCH DEPAN) — MOTOR BELAKANG LEBIH LAJU' : '↙ TERBANG UNDUR (PITCH BELAKANG) — MOTOR DEPAN LEBIH LAJU';
    tipText = pit > 0
      ? 'Terbang Maju: Motor belakang (M3, M4) menjana tujahan lebih tinggi daripada motor depan (M1, M2), mencondongkan vektor tujahan ke hadapan (+Y).'
      : 'Terbang Undur: Motor depan (M1, M2) dilajukan untuk mendongakkan hidung dron ke belakang (-Y).';
  } else if (Math.abs(rol) > 0.15) {
    statusText = rol > 0 ? 'OLENG KANAN (ROLL)' : 'OLENG KIRI (ROLL)';
    statusColor = 'text-sky-300';
    hudLevel = 'info';
    hudTitle = rol > 0 ? '→ OLENG KANAN (ROLL) — MOTOR KIRI LEBIH LAJU' : '← OLENG KIRI (ROLL) — MOTOR KANAN LEBIH LAJU';
    tipText = rol > 0
      ? 'Oleng Kanan: Motor kiri (M1, M3) dilajukan lebih tinggi daripada motor kanan (M2, M4), mencondongkan dron ke sisi kanan (+X).'
      : 'Oleng Kiri: Motor kanan (M2, M4) dilajukan untuk mencondongkan dron ke sisi kiri (-X).';
  } else if (netThrustGf > weightGf * 0.08) {
    statusText = 'MENDAKI (CLIMB)';
    statusColor = 'text-emerald-300';
    hudLevel = 'ok';
    hudTitle = '↑ MENDAKI (CLIMB) — JUMLAH TUJAHAN MELEBIHI BERAT (ΣT > W)';
    tipText = 'Mendaki: Jumlah tujahan 4 rotor melebihi berat dron (ΣT > W), memecutkan dron secara menegak ke atas (+Z).';
  } else if (netThrustGf < -weightGf * 0.08) {
    statusText = 'MENURUN (DESCEND)';
    statusColor = 'text-amber-300';
    hudLevel = 'warn';
    hudTitle = '↓ MENURUN (DESCEND) — JUMLAH TUJAHAN LEBIH RENDAH DARIPADA BERAT (ΣT < W)';
    tipText = 'Menurun: Jumlah tujahan 4 rotor lebih rendah daripada berat dron (ΣT < W), menyebabkan dron turun secara terkawal.';
  }

  return {
    motors,
    totalThrustGf,
    weightGf,
    netThrustGf,
    netYawTorqueNm,
    hoverThrottlePct,
    headroomPct,
    saturated,
    lowTwr,
    statusText,
    statusColor,
    hudLevel,
    hudTitle,
    tipText,
    pit,
    rol,
    yaw
  };
}

export function createQuadSystem(scene) {
  const quadRoot = new THREE.Group();
  quadRoot.visible = false;
  scene.add(quadRoot);

  const bodyGroup = new THREE.Group();
  quadRoot.add(bodyGroup);

  const state = {
    quadRoot,
    bodyGroup,
    rotorGroups: [],
    blurDiscs: [],
    thrustArrows: [],
    totalArrow: null,
    weightArrow: null,
    armLen: 100
  };

  function rebuild(p, sourcePropGroup) {
    disposeGroup(bodyGroup);
    state.rotorGroups = [];
    state.blurDiscs = [];
    state.thrustArrows = [];

    const { rTip } = getRadii(p);
    const armLen = Math.max(76, rTip * 1.56);
    state.armLen = armLen;
    const diag = armLen * Math.SQRT1_2;

    // Bahan gaya produksi (Carbon Fiber Matte, Alloy, Anodized Aluminum, Copper Stator)
    const carbonMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.32 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.30, metalness: 0.25 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
    const copperMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.75 });
    const battMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35, metalness: 0.15 });
    const lensMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.08, metalness: 0.95 });
    const ledFrontMat = new THREE.MeshBasicMaterial({ color: '#22c55e' }); // LED Hijau (Depan)
    const ledRearMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });  // LED Merah (Belakang)

    const bodyW = Math.max(30, rTip * 0.68);
    const bodyL = Math.max(54, rTip * 1.22);
    const deckGap = Math.max(9, rTip * 0.20);
    const plateH = Math.max(2.6, rTip * 0.05);

    // 1. Kerangka Fuselage Dwi-Dek (Bottom + Top Carbon Plate + 4 Aluminum Standoffs)
    const botPlate = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyL, plateH), carbonMat);
    botPlate.position.z = -deckGap * 0.5;
    bodyGroup.add(botPlate);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.86, bodyL * 0.86, plateH), carbonMat);
    topPlate.position.z = deckGap * 0.5;
    bodyGroup.add(topPlate);

    const standoffR = Math.max(1.4, rTip * 0.032);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(standoffR, standoffR, deckGap, 12), alloyMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(sx * bodyW * 0.36, sy * bodyL * 0.36, 0);
      bodyGroup.add(post);
    });

    // Kanopi Aerodinamik & Pek Bateri LiPo (dengan tali pengikat)
    const batt = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.64, bodyL * 0.56, deckGap * 0.95), battMat);
    batt.position.set(0, -bodyL * 0.04, deckGap * 0.5 + deckGap * 0.52);
    bodyGroup.add(batt);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.68, bodyL * 0.14, deckGap * 1.02), canopyMat);
    strap.position.set(0, -bodyL * 0.04, deckGap * 0.5 + deckGap * 0.52);
    bodyGroup.add(strap);

    // Modul GPS Puck di belakang atas
    const gpsMastH = Math.max(10, rTip * 0.22);
    const gpsMast = new THREE.Mesh(new THREE.CylinderGeometry(standoffR * 0.65, standoffR * 0.65, gpsMastH, 10), carbonMat);
    gpsMast.rotation.x = Math.PI / 2;
    gpsMast.position.set(0, -bodyL * 0.34, deckGap * 0.5 + gpsMastH * 0.5);
    bodyGroup.add(gpsMast);

    const gpsPuck = new THREE.Mesh(new THREE.CylinderGeometry(bodyW * 0.22, bodyW * 0.24, plateH * 1.8, 20), canopyMat);
    gpsPuck.rotation.x = Math.PI / 2;
    gpsPuck.position.set(0, -bodyL * 0.34, deckGap * 0.5 + gpsMastH);
    bodyGroup.add(gpsPuck);

    // Kamera Gimbal FPV di hadapan (+Y) supaya arah hidung sangat jelas
    const camW = bodyW * 0.42;
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(camW, camW * 0.7, camW * 0.72), canopyMat);
    camBox.position.set(0, bodyL * 0.52, 0);
    bodyGroup.add(camBox);

    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(camW * 0.24, camW * 0.26, camW * 0.32, 18), lensMat);
    camLens.position.set(0, bodyL * 0.52 + camW * 0.42, 0);
    bodyGroup.add(camLens);

    // Label 3D "DEPAN (+Y)" di hadapan kamera
    const noseLbl = makeTextSprite('▲ DEPAN (+Y)', '#ea580c', '#ffffff');
    noseLbl.position.set(0, bodyL * 0.88, deckGap * 0.6);
    noseLbl.scale.set(rTip * 0.72, rTip * 0.20, 1);
    bodyGroup.add(noseLbl);

    // Kaki Pendarat (Landing Skids) di bawah fuselage
    const skidH = Math.max(14, rTip * 0.32);
    const skidR = Math.max(1.5, rTip * 0.032);
    [-1, 1].forEach((side) => {
      const sx = side * bodyW * 0.58;
      // Tiang menegak depan & belakang
      [-0.32, 0.32].forEach((fy) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(skidR, skidR, skidH, 10), carbonMat);
        leg.rotation.x = Math.PI / 2;
        leg.position.set(sx * 0.85, fy * bodyL, -deckGap * 0.5 - skidH * 0.48);
        bodyGroup.add(leg);
      });
      // Paip pendarat mendatar
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(skidR * 1.1, skidR * 1.1, bodyL * 1.05, 10), carbonMat);
      rail.position.set(sx * 0.85, 0, -deckGap * 0.5 - skidH);
      bodyGroup.add(rail);
    });

    // 2. Empat Lengan X-Frame, Motor BLDC Terperinci & Klon Propeller Sebenar daripada Tab 1
    const motorCoords = [
      [-diag, diag, true, 'M1 · CW'],    // Depan-Kiri (CW)
      [diag, diag, false, 'M2 · CCW'],   // Depan-Kanan (CCW)
      [-diag, -diag, false, 'M3 · CCW'], // Belakang-Kiri (CCW)
      [diag, -diag, true, 'M4 · CW']     // Belakang-Kanan (CW)
    ];

    const armW = Math.max(6.0, rTip * 0.13);
    const armH = Math.max(3.8, rTip * 0.075);
    const motorR = Math.max(8.5, rTip * 0.20);
    const motorH = Math.max(10.0, rTip * 0.21);

    motorCoords.forEach(([mx, my, isCW, labelText]) => {
      // Lengan karbon tirus
      const armMesh = new THREE.Mesh(new THREE.BoxGeometry(armLen, armW, armH), carbonMat);
      armMesh.position.set(mx * 0.5, my * 0.5, -deckGap * 0.15);
      armMesh.rotation.z = Math.atan2(my, mx);
      bodyGroup.add(armMesh);

      // Tapak bulat motor di hujung lengan
      const mountPad = new THREE.Mesh(new THREE.CylinderGeometry(motorR * 1.18, motorR * 1.18, armH * 1.1, 20), carbonMat);
      mountPad.rotation.x = Math.PI / 2;
      mountPad.position.set(mx, my, -deckGap * 0.15);
      bodyGroup.add(mountPad);

      // LED Navigasi (Hijau di depan, Merah di belakang)
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(2.0, rTip * 0.045), 10, 10),
        my > 0 ? ledFrontMat : ledRearMat
      );
      led.position.set(mx * 1.07, my * 1.07, -deckGap * 0.15);
      bodyGroup.add(led);

      // Stator kuprum (di bahagian bawah loceng motor)
      const stator = new THREE.Mesh(new THREE.CylinderGeometry(motorR * 0.86, motorR * 0.86, motorH * 0.42, 20), copperMat);
      stator.rotation.x = Math.PI / 2;
      stator.position.set(mx, my, motorH * 0.22);
      bodyGroup.add(stator);

      // Loceng Motor BLDC (berwarna gelap metalik + nat perak di atas)
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR * 0.96, motorH * 0.62, 24), canopyMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(mx, my, motorH * 0.66);
      bodyGroup.add(bell);

      const propNut = new THREE.Mesh(new THREE.ConeGeometry(motorR * 0.34, motorH * 0.35, 14), alloyMat);
      propNut.rotation.x = Math.PI / 2;
      propNut.position.set(mx, my, motorH + p.hubHeight + motorH * 0.15);
      bodyGroup.add(propNut);

      // Klon Propeller SEBENAR daripada Tab 1 (WAJIB visible = true!)
      const rotorHolder = new THREE.Group();
      rotorHolder.position.set(mx, my, motorH + p.hubHeight * 0.52);

      const propClone = sourcePropGroup.clone(true);
      propClone.visible = true; // FIX KRITIKAL: pastikan klon sentiasa kelihatan walaupun Tab 1 disembunyikan!
      propClone.rotation.set(0, 0, 0);
      const srcIsCW = p.rotationDir === 'CW';
      if (isCW !== srcIsCW) {
        propClone.scale.x = -1;
      }
      const bladeColor = isCW ? '#0ea5e9' : '#2563eb';
      propClone.traverse((child) => {
        child.visible = true;
        if (child.isMesh && child.material && child.material.color) {
          if (child.material.color.getHex() !== 0x334155) {
            child.material = child.material.clone();
            child.material.color.set(bladeColor);
          }
        }
      });
      rotorHolder.add(propClone);
      bodyGroup.add(rotorHolder);
      state.rotorGroups.push(rotorHolder);

      // Cakera kabur putaran (Motion Blur Disc) + Arka Arah CW/CCW
      const discColor = isCW ? 0x0ea5e9 : 0x2563eb;
      const blurDisc = new THREE.Mesh(
        new THREE.RingGeometry(rTip * 0.25, rTip * 0.98, 40),
        new THREE.MeshBasicMaterial({ color: discColor, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
      );
      blurDisc.position.set(mx, my, motorH + p.hubHeight * 0.52);
      bodyGroup.add(blurDisc);
      state.blurDiscs.push(blurDisc);

      const rotArc = makeRotationArc(rTip * 1.06, isCW, discColor);
      rotArc.position.set(mx, my, motorH + p.hubHeight * 0.52);
      bodyGroup.add(rotArc);

      // Label 3D Motor (M1 · CW, M2 · CCW, dll.)
      const mLbl = makeTextSprite(labelText, isCW ? '#0284c7' : '#1d4ed8', '#ffffff');
      mLbl.position.set(mx * 1.32, my * 1.32, motorH + p.hubHeight + 10);
      mLbl.scale.set(rTip * 0.68, rTip * 0.19, 1);
      bodyGroup.add(mLbl);

      // Anak Panah Vektor Tujahan Motor (Dinamik)
      const arrowLen = Math.max(25, rTip * 0.9);
      const tArrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(mx, my, motorH + p.hubHeight + 6),
        arrowLen,
        isCW ? '#0ea5e9' : '#10b981',
        arrowLen * 0.25,
        arrowLen * 0.14
      );
      bodyGroup.add(tArrow);
      state.thrustArrows.push(tArrow);
    });

    // 3. Vektor Pusat Graviti: Jumlah Tujahan (Biru +Z) vs Berat (Merah -Z)
    const cgLen = Math.max(38, rTip * 1.2);
    state.totalArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, deckGap * 1.8),
      cgLen,
      '#2563eb',
      cgLen * 0.22,
      cgLen * 0.12
    );
    bodyGroup.add(state.totalArrow);

    state.weightArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, -deckGap * 0.6),
      cgLen * 0.75,
      '#ef4444',
      cgLen * 0.2,
      cgLen * 0.11
    );
    bodyGroup.add(state.weightArrow);
  }

  function updateVisuals(mix, p) {
    const { rTip } = getRadii(p);
    const maxLen = Math.max(32, rTip * 1.30);

    mix.motors.forEach((mot, i) => {
      const arrow = state.thrustArrows[i];
      if (arrow) {
        const len = Math.max(6, maxLen * (mot.u * mot.u));
        arrow.setLength(len, Math.min(len * 0.35, maxLen * 0.22), Math.min(len * 0.2, maxLen * 0.12));
        arrow.setColor(mot.rawU > 1.0 ? 0xef4444 : (mot.dir === 'CW' ? 0x0ea5e9 : 0x10b981));
      }
      const disc = state.blurDiscs[i];
      if (disc && disc.material) {
        disc.material.opacity = 0.04 + 0.18 * (mot.u * mot.u);
      }
    });

    if (state.totalArrow && state.weightArrow) {
      const ratio = mix.weightGf > 0 ? mix.totalThrustGf / mix.weightGf : 1;
      const wLen = Math.max(24, rTip * 0.85);
      const tLen = Math.max(8, Math.min(maxLen * 1.6, wLen * ratio));
      state.weightArrow.setLength(wLen, wLen * 0.24, wLen * 0.13);
      state.totalArrow.setLength(tLen, Math.min(tLen * 0.3, wLen * 0.25), Math.min(tLen * 0.16, wLen * 0.14));
    }

    const maxTiltRad = (20 * Math.PI) / 180;
    bodyGroup.rotation.order = 'ZYX';
    bodyGroup.rotation.x = -mix.pit * maxTiltRad;
    bodyGroup.rotation.y = mix.rol * maxTiltRad;
    bodyGroup.rotation.z = -mix.yaw * ((26 * Math.PI) / 180);
  }

  function stepSpin(mix, dt) {
    if (!quadRoot.visible || !mix) return;
    mix.motors.forEach((mot, i) => {
      const holder = state.rotorGroups[i];
      if (!holder) return;
      const omega = (mot.rpm * 2 * Math.PI) / 60;
      // Kelajuan visual terkawal supaya pelajar dapat membezakan arah CW vs CCW dan perbezaan kelajuan
      holder.rotation.z += mot.dirSign * omega * dt * 0.012;
    });
  }

  return { quadRoot, rebuild, updateVisuals, stepSpin, getArmLen: () => state.armLen };
}

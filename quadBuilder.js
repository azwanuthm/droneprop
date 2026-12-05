// Pembina Model 3D Quadcopter X-Frame & Enjin Motor Mixing (4-Saluran: Throttle, Pitch, Roll, Yaw)
// Menghubungkan prestasi BEMT 1 Propeller (Tab 1) kepada dinamik penerbangan 4-Rotor penuh
import * as THREE from 'three';
import { getRadii } from './aeroMath.js';

function disposeGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children.pop();
    if (obj.children && obj.children.length > 0) disposeGroup(obj);
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  }
}

// Pengiraan Motor Mixing X-Frame (M1: Depan-Kiri CW, M2: Depan-Kanan CCW, M3: Blkg-Kiri CCW, M4: Blkg-Kanan CW)
export function computeQuadMixing(ctrl, p, m) {
  const thr = Math.max(0, Math.min(1, ctrl.throttle / 100));
  const pit = Math.max(-1, Math.min(1, ctrl.pitch / 100)); // + = Maju (Hidung turun)
  const rol = Math.max(-1, Math.min(1, ctrl.roll / 100));  // + = Oleng Kanan
  const yaw = Math.max(-1, Math.min(1, ctrl.yaw / 100));   // + = Pusing Kanan (CW)

  const kMix = 0.22;
  // M1 (FL, CW), M2 (FR, CCW), M3 (RL, CCW), M4 (RR, CW)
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
  // Tork tindak balas: rotor CCW (+1) menghasilkan tork CW pada badan
  const netYawTorqueNm = (motors[1].torqueNm + motors[2].torqueNm) - (motors[0].torqueNm + motors[3].torqueNm);
  const hoverU = m.thrustGf > 1 ? Math.sqrt((weightGf / 4) / m.thrustGf) : 1.5;
  const hoverThrottlePct = hoverU * 100;
  const headroomPct = Math.max(0, 100 - hoverThrottlePct);

  // Status gerakan & tip fizik dinamik
  let statusText = 'HOVER PEGUN';
  let statusColor = 'text-emerald-300';
  let tipText = 'Keempat-empat motor berputar pada RPM seimbang. Pasangan 2×CW dan 2×CCW saling membatalkan tork tindak balas supaya badan dron tidak berpusing.';

  if (saturated) {
    statusText = 'TEPU (SATURATED)';
    statusColor = 'text-rose-400';
    tipText = 'AMARAN KETEPUSAN MOTOR: Salah satu motor telah mencecah 100% had RPM! Dron boleh hilang kawalan. Naikkan TWR di Tab 1 (besarkan diameter/RPM) atau kurangkan berat dron.';
  } else if (Math.abs(yaw) > 0.15) {
    statusText = yaw > 0 ? 'PUSING KANAN (YAW CW)' : 'PUSING KIRI (YAW CCW)';
    statusColor = 'text-amber-300';
    tipText = yaw > 0
      ? 'Yaw Kanan (CW): Motor CCW (M2, M3) dilajukan manakala motor CW (M1, M4) diperlahankan. Jumlah tujahan kekal sama, tetapi lebihan tork tindak balas memusingkan badan dron mengikut jam.'
      : 'Yaw Kiri (CCW): Motor CW (M1, M4) dilajukan manakala motor CCW (M2, M3) diperlahankan, menghasilkan tork tindak balas lawan jam pada badan dron.';
  } else if (Math.abs(pit) > 0.15) {
    statusText = pit > 0 ? 'MAJU (PITCH DEPAN)' : 'UNDUR (PITCH BLKG)';
    statusColor = 'text-sky-300';
    tipText = pit > 0
      ? 'Terbang Maju: Motor belakang (M3, M4) menjana tujahan lebih tinggi daripada motor depan (M1, M2), mencondongkan vektor tujahan ke hadapan (+Y).'
      : 'Terbang Undur: Motor depan (M1, M2) dilajukan untuk mendongakkan hidung dron ke belakang (-Y).';
  } else if (Math.abs(rol) > 0.15) {
    statusText = rol > 0 ? 'OLENG KANAN (ROLL)' : 'OLENG KIRI (ROLL)';
    statusColor = 'text-sky-300';
    tipText = rol > 0
      ? 'Oleng Kanan: Motor kiri (M1, M3) dilajukan lebih tinggi daripada motor kanan (M2, M4), mencondongkan dron ke sisi kanan (+X).'
      : 'Oleng Kiri: Motor kanan (M2, M4) dilajukan untuk mencondongkan dron ke sisi kiri (-X).';
  } else if (netThrustGf > weightGf * 0.08) {
    statusText = 'MENDAKI (CLIMB)';
    statusColor = 'text-emerald-300';
    tipText = 'Mendaki: Jumlah tujahan 4 rotor melebihi berat dron (ΣT > W), memecutkan dron secara menegak ke atas (+Z).';
  } else if (netThrustGf < -weightGf * 0.08) {
    statusText = 'MENURUN (DESCEND)';
    statusColor = 'text-amber-300';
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
    statusText,
    statusColor,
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
    thrustArrows: [],
    totalArrow: null,
    weightArrow: null,
    armLen: 100
  };

  function rebuild(p, sourcePropGroup) {
    disposeGroup(bodyGroup);
    state.rotorGroups = [];
    state.thrustArrows = [];

    const { rTip } = getRadii(p);
    const armLen = Math.max(70, rTip * 1.48);
    state.armLen = armLen;
    const diag = armLen * Math.SQRT1_2;

    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.35 });
    const battMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35, metalness: 0.15 });
    const noseMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.3, metalness: 0.2 });
    const motorMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.3, metalness: 0.6 });

    // 1. Badan Tengah (Plat Karbon + Pek Bateri LiPo)
    const bodyW = Math.max(26, rTip * 0.65);
    const bodyL = Math.max(42, rTip * 1.05);
    const plateH = Math.max(4, rTip * 0.08);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyL, plateH), frameMat);
    bodyGroup.add(plate);

    const batt = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.72, bodyL * 0.68, plateH * 2.2), battMat);
    batt.position.set(0, -bodyL * 0.05, plateH * 1.6);
    bodyGroup.add(batt);

    // Penunjuk Hidung / Kamera Depan (+Y)
    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(bodyW * 0.28, bodyL * 0.26, 16), noseMat);
    noseCone.position.set(0, bodyL * 0.62, plateH * 0.4);
    bodyGroup.add(noseCone);

    // 2. Empat Lengan X-Frame, Motor & Klon Propeller Sebenar daripada Tab 1
    const motorCoords = [
      [-diag, diag, true],   // M1: Depan-Kiri (CW)
      [diag, diag, false],   // M2: Depan-Kanan (CCW)
      [-diag, -diag, false], // M3: Belakang-Kiri (CCW)
      [diag, -diag, true]    // M4: Belakang-Kanan (CW)
    ];

    const armW = Math.max(5, rTip * 0.13);
    const armH = Math.max(3.5, rTip * 0.07);
    const motorR = Math.max(7, rTip * 0.21);
    const motorH = Math.max(8, rTip * 0.18);

    motorCoords.forEach(([mx, my, isCW]) => {
      // Lengan
      const armGeo = new THREE.BoxGeometry(armLen, armW, armH);
      const armMesh = new THREE.Mesh(armGeo, frameMat);
      armMesh.position.set(mx * 0.5, my * 0.5, 0);
      armMesh.rotation.z = Math.atan2(my, mx);
      bodyGroup.add(armMesh);

      // Loceng Motor
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR, motorH, 24), motorMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(mx, my, motorH * 0.5);
      bodyGroup.add(bell);

      // Klon Propeller daripada Tab 1
      const rotorHolder = new THREE.Group();
      rotorHolder.position.set(mx, my, motorH + p.hubHeight * 0.55);

      const propClone = sourcePropGroup.clone(true);
      propClone.rotation.set(0, 0, 0);
      // Cerminkan pada paksi-X jika arah putaran berlawanan dengan Tab 1, dan bezakan warna CW vs CCW
      const srcIsCW = p.rotationDir === 'CW';
      if (isCW !== srcIsCW) {
        propClone.scale.x = -1;
      }
      const bladeColor = isCW ? '#0ea5e9' : '#2563eb';
      propClone.traverse((child) => {
        if (child.isMesh && child.material && child.material.color) {
          // Hanya tukar warna bilah (bukan hab gelap)
          if (child.material.color.getHex() !== 0x334155) {
            child.material = child.material.clone();
            child.material.color.set(bladeColor);
          }
        }
      });

      rotorHolder.add(propClone);
      bodyGroup.add(rotorHolder);
      state.rotorGroups.push(rotorHolder);

      // Anak Panah Vektor Tujahan Motor (Dinamik)
      const arrowLen = Math.max(25, rTip * 0.9);
      const tArrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(mx, my, motorH + p.hubHeight + 4),
        arrowLen,
        isCW ? '#0ea5e9' : '#10b981',
        arrowLen * 0.25,
        arrowLen * 0.14
      );
      bodyGroup.add(tArrow);
      state.thrustArrows.push(tArrow);
    });

    // 3. Vektor Pusat Graviti: Jumlah Tujahan (Biru +Z) vs Berat (Merah -Z)
    const cgLen = Math.max(36, rTip * 1.15);
    state.totalArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, plateH * 3),
      cgLen,
      '#2563eb',
      cgLen * 0.22,
      cgLen * 0.12
    );
    bodyGroup.add(state.totalArrow);

    state.weightArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, -plateH),
      cgLen * 0.75,
      '#ef4444',
      cgLen * 0.2,
      cgLen * 0.11
    );
    bodyGroup.add(state.weightArrow);
  }

  function updateVisuals(mix, p) {
    const { rTip } = getRadii(p);
    const maxLen = Math.max(30, rTip * 1.25);

    // Kemas kini panjang anak panah tujahan setiap motor
    mix.motors.forEach((mot, i) => {
      const arrow = state.thrustArrows[i];
      if (!arrow) return;
      const len = Math.max(6, maxLen * (mot.u * mot.u));
      arrow.setLength(len, Math.min(len * 0.35, maxLen * 0.22), Math.min(len * 0.2, maxLen * 0.12));
      arrow.setColor(mot.rawU > 1.0 ? 0xef4444 : (mot.dir === 'CW' ? 0x0ea5e9 : 0x10b981));
    });

    // Kemas kini anak panah Jumlah Tujahan vs Berat
    if (state.totalArrow && state.weightArrow) {
      const ratio = mix.weightGf > 0 ? mix.totalThrustGf / mix.weightGf : 1;
      const wLen = Math.max(24, rTip * 0.85);
      const tLen = Math.max(8, Math.min(maxLen * 1.6, wLen * ratio));
      state.weightArrow.setLength(wLen, wLen * 0.24, wLen * 0.13);
      state.totalArrow.setLength(tLen, Math.min(tLen * 0.3, wLen * 0.25), Math.min(tLen * 0.16, wLen * 0.14));
    }

    // Condongkan sikap 3D badan dron mengikut Pitch, Roll & Yaw
    const maxTiltRad = (22 * Math.PI) / 180;
    bodyGroup.rotation.order = 'ZYX';
    bodyGroup.rotation.x = -mix.pit * maxTiltRad; // +Pitch = hidung (+Y) condong turun
    bodyGroup.rotation.y = mix.rol * maxTiltRad;  // +Roll = sisi kanan (+X) condong turun
    bodyGroup.rotation.z = -mix.yaw * ((28 * Math.PI) / 180); // +Yaw = pusing kanan (CW)
  }

  function stepSpin(mix, dt) {
    if (!quadRoot.visible || !mix) return;
    mix.motors.forEach((mot, i) => {
      const holder = state.rotorGroups[i];
      if (!holder) return;
      const omega = (mot.rpm * 2 * Math.PI) / 60;
      holder.rotation.z += mot.dirSign * omega * dt * 0.008;
    });
  }

  return { quadRoot, rebuild, updateVisuals, stepSpin, getArmLen: () => state.armLen };
}

// Pembina Model 3D Quadcopter Industri (Production-Grade X-Frame), Enjin Motor Mixing 4-Saluran,
// Simulator Flight Controller (PID) Berasaskan Throttle + Angin Lintang, & 3 Graf Dinamik Panel Kanan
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


// Penjana Kad Telemetri 3D Hidup bagi setiap motor (M1-M4: Arah, RPM, Tujahan gf & Bar Beban %)
function createLiveMotorBadge(baseTitle, isCW) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 132;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 22;

  let lastKey = '';

  function update(mot) {
    const isOff = !mot || mot.u < 0.02;
    const isSat = !isOff && mot.rawU > 1.0;
    const isFight = !isOff && !isSat && mot.isFightingWind;
    const rpmVal = isOff ? 0 : Math.round(mot.rpm / 10) * 10;
    const gfVal = isOff ? 0 : Math.round(mot.thrustGf);
    const pctVal = isOff ? 0 : Math.min(100, Math.round(mot.u * 100));
    const stateTag = isOff ? 'OFF' : (isSat ? 'SAT' : (isFight ? 'FC' : 'OK'));

    const key = `${rpmVal}|${gfVal}|${pctVal}|${stateTag}`;
    if (key === lastKey) return;
    lastKey = key;

    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Warna tema dinamik mengikut status motor
    const hdrBg = isSat ? '#dc2626' : (isFight ? '#d97706' : (isOff ? '#475569' : (isCW ? '#0284c7' : '#1d4ed8')));
    const borderCol = isSat ? '#fca5a5' : (isFight ? '#fcd34d' : '#ffffff');
    const barCol = isSat ? '#ef4444' : (isFight ? '#f59e0b' : (isCW ? '#38bdf8' : '#34d399'));

    // Latar kad gelap separa lutsinar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 18);
    ctx.fill();

    // Jalur kepala atas
    ctx.fillStyle = hdrBg;
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, 42, [18, 18, 0, 0]);
    ctx.fill();

    // Sempadan luar
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isSat ? 4.5 : 3;
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 18);
    ctx.stroke();

    // Teks Kepala: M1 · CW + Status Kanan (100% TEPU / FC / %)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px Inter, Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(baseTitle, 20, 28);

    ctx.textAlign = 'right';
    ctx.font = 'bold 20px Consolas, monospace';
    const rightTag = isSat ? 'TEPU 100%' : (isOff ? 'MATI' : `${pctVal}%`);
    ctx.fillText(rightTag, W - 20, 28);

    // Baris Data Utama: RPM & Tujahan (gf)
    ctx.textAlign = 'center';
    if (isOff) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 23px Consolas, monospace';
      ctx.fillText('0 rpm  |  0 gf', W / 2, 74);
    } else {
      ctx.fillStyle = isSat ? '#fecaca' : '#f8fafc';
      ctx.font = 'bold 23px Consolas, monospace';
      ctx.fillText(`${rpmVal.toLocaleString()} rpm · ${gfVal} gf`, W / 2, 74);
    }

    // Bar Kemajuan Beban Motor (0% - 100%)
    const bx = 20, by = 98, bw = W - 40, bh = 16;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();

    if (pctVal > 0) {
      ctx.fillStyle = barCol;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(12, (bw * pctVal) / 100), bh, 8);
      ctx.fill();
    }

    tex.needsUpdate = true;
  }

  // Lukis keadaan awal
  update({ u: 0.5, rawU: 0.5, rpm: 0, thrustGf: 0, isFightingWind: false });
  return { sprite, update };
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

// Simulator Dinamik Olengan 1-Paksi + Flight Controller (PID) Berasaskan Throttle + Angin Lintang
export function createFcSimulator() {
  const sim = {
    fcEnabled: true,
    steadyWindMs: 0,
    gustPulseMs: 0,
    rollDeg: 0,       // Sudut ralat olengan sebenar (deg)
    rollRate: 0,      // Halaju sudut (deg/s)
    rollInt: 0,       // Kamiran ralat PID (I-term)
    fcRollCmd: 0,     // Output PID normal (-1..+1)
    fcSaturated: false,
    fcNoAuthority: false,
    windEffMs: 0,
    history: new Array(110).fill(0),     // Sejarah sudut θ (deg)
    pidHistory: new Array(110).fill(0)   // Sejarah output PID (-1..+1)
  };

  function triggerGust(strengthMs = 8.5) {
    sim.gustPulseMs = Math.max(sim.gustPulseMs, strengthMs);
    sim.rollRate += 75;
  }

  function reset() {
    sim.gustPulseMs = 0;
    sim.rollDeg = 0;
    sim.rollRate = 0;
    sim.rollInt = 0;
    sim.fcRollCmd = 0;
    sim.fcSaturated = false;
    sim.fcNoAuthority = false;
    sim.windEffMs = sim.steadyWindMs;
    sim.history.fill(0);
    sim.pidHistory.fill(0);
  }

  function step(dt, p, m, throttlePct = 50) {
    const safeDt = Math.min(Math.max(dt, 0.005), 0.04);
    sim.gustPulseMs *= Math.exp(-safeDt * 2.4);
    if (sim.gustPulseMs < 0.05) sim.gustPulseMs = 0;

    const windTotal = sim.steadyWindMs + sim.gustPulseMs;
    sim.windEffMs = windTotal;

    const thr = Math.max(0, Math.min(1, throttlePct / 100));
    const weightGf = p.droneMassG || 650;
    const hoverU = m.thrustGf > 1 ? Math.sqrt((weightGf / 4) / m.thrustGf) : 1.5;
    const headroom = Math.max(0.03, Math.min(0.65, 1.0 - hoverU));

    // Pecutan sudut akibat gangguan angin lintang + ketidaksimetrian angkat
    const windAccel = windTotal * 26.0 + (sim.gustPulseMs > 0.2 ? sim.gustPulseMs * 22.0 : 0);

    let fcAccel = 0;
    sim.fcSaturated = false;
    sim.fcNoAuthority = thr < 0.05;

    if (sim.fcEnabled && !sim.fcNoAuthority) {
      const err = 0 - sim.rollDeg;
      sim.rollInt = Math.max(-25, Math.min(25, sim.rollInt + err * safeDt));
      const rawPidCmd = (0.042 * err - 0.011 * sim.rollRate + 0.025 * sim.rollInt);

      // Kuasa kawalan PID bergantung pada kelajuan asas motor (Throttle) & ruang headroom
      const thrAuth = Math.min(1.0, thr / 0.35);
      const upperSpace = Math.max(0.04, (1.0 - thr) * 2.2);
      const maxCmd = Math.min(0.95, headroom * 1.45, upperSpace) * thrAuth;

      if (Math.abs(rawPidCmd) > maxCmd && maxCmd > 0.02) {
        sim.fcSaturated = true;
      }
      sim.fcRollCmd = Math.max(-maxCmd, Math.min(maxCmd, rawPidCmd));
      fcAccel = sim.fcRollCmd * 460.0 * thrAuth;
    } else {
      sim.rollInt = 0;
      sim.fcRollCmd = 0;
      // Tanpa FC atau tanpa putaran asas motor, dron hanyut/senget mengikut gangguan
      if (Math.abs(sim.rollDeg) > 0.5 || windTotal > 0.1) {
        fcAccel = Math.sign(sim.rollDeg || 1) * Math.min(55, Math.abs(sim.rollDeg) * 2.1);
      }
    }

    const damping = -2.2 * sim.rollRate;
    const totalAccel = windAccel + fcAccel + damping;

    sim.rollRate += totalAccel * safeDt;
    sim.rollDeg += sim.rollRate * safeDt;

    if (sim.rollDeg > 62) { sim.rollDeg = 62; sim.rollRate = Math.min(0, sim.rollRate); }
    if (sim.rollDeg < -62) { sim.rollDeg = -62; sim.rollRate = Math.max(0, sim.rollRate); }

    sim.history.push(sim.rollDeg);
    sim.pidHistory.push(sim.fcRollCmd);
    if (sim.history.length > 110) sim.history.shift();
    if (sim.pidHistory.length > 110) sim.pidHistory.shift();
    return sim;
  }

  return { sim, triggerGust, reset, step };
}

// Pengiraan Motor Mixing X-Frame + Pembetulan Automatik Flight Controller (PID)
export function computeQuadMixing(ctrl, p, m, fcSim = null) {
  const thr = Math.max(0, Math.min(1, ctrl.throttle / 100));
  const pit = Math.max(-1, Math.min(1, ctrl.pitch / 100));
  const rolManual = Math.max(-1, Math.min(1, ctrl.roll / 100));
  const yaw = Math.max(-1, Math.min(1, ctrl.yaw / 100));

  const fcRollCmd = fcSim ? fcSim.fcRollCmd : 0;
  const fcEnabled = fcSim ? fcSim.fcEnabled : true;
  const windMs = fcSim ? fcSim.windEffMs : 0;
  const rollErrDeg = fcSim ? fcSim.rollDeg : 0;
  const rollRate = fcSim ? fcSim.rollRate : 0;
  const rollInt = fcSim ? fcSim.rollInt : 0;

  const isMotorOff = thr < 0.05;
  const rolEff = isMotorOff ? 0 : (rolManual + fcRollCmd);
  const kMix = 0.22;

  const rawU = isMotorOff
    ? [0, 0, 0, 0]
    : [
        thr - kMix * pit + kMix * rolEff - kMix * yaw, // M1: Depan-Kiri (CW)
        thr - kMix * pit - kMix * rolEff + kMix * yaw, // M2: Depan-Kanan (CCW)
        thr + kMix * pit + kMix * rolEff + kMix * yaw, // M3: Belakang-Kiri (CCW)
        thr + kMix * pit - kMix * rolEff - kMix * yaw  // M4: Belakang-Kanan (CW)
      ];

  const saturated = !isMotorOff && (rawU.some((u) => u > 1.0) || (fcSim ? fcSim.fcSaturated : false));
  const clampedU = rawU.map((u) => Math.max(0, Math.min(1, u)));

  const motors = clampedU.map((u, idx) => {
    const isCW = idx === 0 || idx === 3;
    const rpm = p.rpm * u;
    const thrustGf = m.thrustGf * (u * u);
    const torqueNm = m.totalTorqueNm * (u * u);
    const isFightingWind = !isMotorOff && Math.abs(fcRollCmd) > 0.04 && ((fcRollCmd < 0 && (idx === 1 || idx === 3)) || (fcRollCmd > 0 && (idx === 0 || idx === 2)));
    return {
      id: `M${idx + 1}`,
      posLabel: ['Depan-Kiri', 'Depan-Kanan', 'Blkg-Kiri', 'Blkg-Kanan'][idx],
      dir: isCW ? 'CW' : 'CCW',
      dirSign: isCW ? -1 : 1,
      u,
      rawU: rawU[idx],
      rpm,
      thrustGf,
      torqueNm,
      isFightingWind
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
  const isFreeFall = isMotorOff || totalThrustGf < weightGf * 0.15;
  const isLosingAlt = !isFreeFall && totalThrustGf < weightGf * 0.92;

  // Metrik aliran 4 bidang
  const activeMotor = motors.reduce((best, cur) => (cur.u > best.u ? cur : best), motors[0]);
  const deltaPwmPct = isMotorOff ? 0 : (activeMotor.u - thr) * 100;
  const baseCur = m.currentPerMotorA * Math.pow(thr, 3);
  const activeCur = m.currentPerMotorA * Math.pow(activeMotor.u, 3);
  const deltaCurrentA = isMotorOff ? 0 : (activeCur - baseCur);
  const deltaThrustGf = isMotorOff ? 0 : (activeMotor.thrustGf - m.thrustGf * (thr * thr));

  // Hierarki Amaran Jujur (Tahap Bahaya -> Operasi Normal)
  let statusText = 'HOVER PEGUN';
  let statusColor = 'text-emerald-300';
  let hudLevel = 'ok';
  let hudTitle = '✓ HOVER PEGUN — FLIGHT CONTROLLER (PID) AKTIF & STABIL';
  let tipText = 'Keempat-empat motor berputar pada RPM seimbang. Cuba tekan "Tiup Angin Lintang" atau matikan suis FC untuk melihat peranan gelung PID.';
  let pidCaption = 'Stabil pada sasaran 0° — Ralat sudut ≈ 0°, output pembetulan PID berada dalam keadaan rehat.';

  if (isFreeFall) {
    statusText = 'JATUH BEBAS';
    statusColor = 'text-rose-400';
    hudLevel = 'error';
    hudTitle = '⚠ AMARAN: TIADA DAYA ANGKAT / JATUH BEBAS (MOTOR MATI — FC TIADA KUASA)';
    tipText = 'Throttle terlalu rendah (<5%)! Tanpa kelajuan putaran asas, propeller tidak menjana daya angkat (ΣT ≈ 0) dan Flight Controller tiada tork untuk mengawal dron. Naikkan Throttle atau tekan "Hover Auto".';
    pidCaption = 'Motor mati (Throttle < 5%) → Output PID = 0% (tiada tork kawalan pada rotor).';
  } else if (!fcEnabled && Math.abs(rollErrDeg) > 10) {
    statusText = 'HILANG KAWALAN';
    statusColor = 'text-rose-400';
    hudLevel = 'error';
    hudTitle = `⚠ FC DIMATIKAN (OFF) — DRON TERBALIK (${rollErrDeg.toFixed(1)}°) TANPA PID!`;
    tipText = 'Quadcopter tidak stabil secara semula jadi! Tanpa Flight Controller (IMU + PID) untuk melaraskan RPM secara automatik, gangguan angin kecil pun menyebabkan dron terus senget dan terbalik.';
    pidCaption = 'FC dimatikan (PID = 0%) → Garisan biru terus hanyut tanpa sebarang tindakan balas kuning.';
  } else if (saturated) {
    statusText = 'TEPU (SATURATED)';
    statusColor = 'text-rose-400';
    hudLevel = 'error';
    hudTitle = '⚠ AMARAN: KETEPUSAN MOTOR (100% HAD RPM) — PID GAGAL PULIH PENUH';
    tipText = 'Salah satu motor mencecah 100% had RPM semasa melawan gangguan! Apabila motor tepu, FC tiada lagi ruang kuasa untuk menegakkan dron. Naikkan TWR di Tab 1 atau kurangkan berat dron.';
    pidCaption = 'Output PID (kuning) mencecah had tepu 100% → Motor gagal menolak garisan biru balik ke 0°.';
  } else if (isLosingAlt) {
    statusText = 'HILANG TINGGI';
    statusColor = 'text-amber-300';
    hudLevel = 'warn';
    hudTitle = `↓ MENURUN / HILANG KETINGGIAN (ΣT = ${totalThrustGf.toFixed(0)} gf < Berat ${weightGf.toFixed(0)} gf)`;
    tipText = `Jumlah tujahan 4 rotor lebih rendah daripada berat dron (${totalThrustGf.toFixed(0)} vs ${weightGf.toFixed(0)} gf). Walaupun FC cuba menstabilkan sudut, dron sedang menjunam ke bawah. Naikkan Throttle ke ~${hoverThrottlePct.toFixed(0)}%.`;
    pidCaption = Math.abs(fcRollCmd) > 0.04
      ? 'FC masih menstabilkan sudut (kuning membalas biru), tetapi Throttle terlalu rendah untuk kekal terapung.'
      : 'Sudut mendatar 0°, tetapi Throttle di bawah tahap hover (dron sedang menurun).';
  } else if (windMs > 0.4 || Math.abs(rollErrDeg) > 1.5) {
    statusText = 'FC PULIH ANGIN';
    statusColor = 'text-amber-300';
    hudLevel = 'info';
    hudTitle = `⚡ FLIGHT CONTROLLER MELAWAN ANGIN (${windMs.toFixed(1)} m/s) — RALAT ${rollErrDeg.toFixed(1)}°`;
    tipText = `IMU mengesan sengetan ${rollErrDeg.toFixed(1)}° akibat angin lintang. Gelung PID segera mengarahkan ESC menaikkan RPM motor sisi terjejas (${deltaPwmPct >= 0 ? '+' : ''}${deltaPwmPct.toFixed(1)}% PWM) untuk memanjangkan vektor U pada segitiga halaju.`;
    if (Math.abs(rollRate) > 12) {
      pidCaption = 'Ralat dikesan → P (pegas) menolak balik, D (brek) meredam kelajuan supaya tidak terlajak.';
    } else if (Math.abs(rollInt) > 1.5 && windMs > 0.5) {
      pidCaption = 'Angin sisi berterusan → I (ingatan) mengekalkan output PID kuning untuk mengimbangi angin pada 0°.';
    } else {
      pidCaption = 'Output PID (kuning) membalas arah bertentangan dengan ralat sudut (biru) hingga pulih ke 0°.';
    }
  } else if (lowTwr) {
    statusText = 'TWR RENDAH';
    statusColor = 'text-amber-300';
    hudLevel = 'warn';
    hudTitle = `⚠ MARGIN KAWALAN SEMPIT — THROTTLE HOVER ${hoverThrottlePct.toFixed(0)}% (TWR RENDAH)`;
    tipText = 'Dron memerlukan lebih 85% throttle hanya untuk terapung (hover). Ruang kawalan (headroom) terlalu kecil untuk FC melawan angin lintang.';
    pidCaption = 'Ruang headroom PID amat sempit (<15%) — sedikit tiupan angin mudah menyebabkan motor tepu.';
  } else if (Math.abs(yaw) > 0.15) {
    statusText = yaw > 0 ? 'YAW KANAN (CW)' : 'YAW KIRI (CCW)';
    statusColor = 'text-amber-300';
    hudLevel = 'info';
    hudTitle = yaw > 0 ? '↻ PUSING KANAN (YAW CW) — TORK TINDAK BALAS TIDAK SEIMBANG' : '↺ PUSING KIRI (YAW CCW) — TORK TINDAK BALAS TIDAK SEIMBANG';
    tipText = yaw > 0
      ? 'Yaw Kanan (CW): Motor CCW (M2, M3) dilajukan manakala motor CW (M1, M4) diperlahankan. Lebihan tork tindak balas memusingkan badan dron mengikut jam.'
      : 'Yaw Kiri (CCW): Motor CW (M1, M4) dilajukan manakala motor CCW (M2, M3) diperlahankan, menghasilkan tork tindak balas lawan jam.';
    pidCaption = 'Manuver Yaw aktif — sudut olengan (biru) kekal dikunci pada 0° oleh gelung PID.';
  } else if (Math.abs(pit) > 0.15) {
    statusText = pit > 0 ? 'MAJU (PITCH DEPAN)' : 'UNDUR (PITCH BLKG)';
    statusColor = 'text-sky-300';
    hudLevel = 'info';
    hudTitle = pit > 0 ? '↗ TERBANG MAJU (PITCH DEPAN) — MOTOR BELAKANG LEBIH LAJU' : '↙ TERBANG UNDUR (PITCH BELAKANG) — MOTOR DEPAN LEBIH LAJU';
    tipText = pit > 0
      ? 'Terbang Maju: Motor belakang (M3, M4) menjana tujahan lebih tinggi daripada motor depan (M1, M2), mencondongkan vektor tujahan ke hadapan (+Y).'
      : 'Terbang Undur: Motor depan (M1, M2) dilajukan untuk mendongakkan hidung dron ke belakang (-Y).';
    pidCaption = 'Manuver Pitch aktif — motor belakang & depan dilaraskan oleh Motor Mixer.';
  } else if (Math.abs(rolManual) > 0.15) {
    statusText = rolManual > 0 ? 'OLENG KANAN (ROLL)' : 'OLENG KIRI (ROLL)';
    statusColor = 'text-sky-300';
    hudLevel = 'info';
    hudTitle = rolManual > 0 ? '→ OLENG KANAN (ROLL) — MOTOR KIRI LEBIH LAJU' : '← OLENG KIRI (ROLL) — MOTOR KANAN LEBIH LAJU';
    tipText = rolManual > 0
      ? 'Oleng Kanan: Motor kiri (M1, M3) dilajukan lebih tinggi daripada motor kanan (M2, M4), mencondongkan dron ke sisi kanan (+X).'
      : 'Oleng Kiri: Motor kanan (M2, M4) dilajukan untuk mencondongkan dron ke sisi kiri (-X).';
    pidCaption = 'Manuver Roll manual aktif — perbezaan tujahan kiri vs kanan mencondongkan dron.';
  } else if (netThrustGf > weightGf * 0.08) {
    statusText = 'MENDAKI (CLIMB)';
    statusColor = 'text-emerald-300';
    hudLevel = 'ok';
    hudTitle = '↑ MENDAKI (CLIMB) — JUMLAH TUJAHAN MELEBIHI BERAT (ΣT > W)';
    tipText = 'Mendaki: Jumlah tujahan 4 rotor melebihi berat dron (ΣT > W), memecutkan dron secara menegak ke atas (+Z).';
    pidCaption = 'Mendaki menegak dengan stabil — sudut olengan kekal tepat pada garisan 0°.';
  }

  return {
    motors,
    activeMotor,
    thr,
    isMotorOff,
    isFreeFall,
    isLosingAlt,
    totalThrustGf,
    weightGf,
    netThrustGf,
    netYawTorqueNm,
    hoverThrottlePct,
    headroomPct,
    saturated,
    lowTwr,
    fcEnabled,
    windMs,
    rollErrDeg,
    fcRollCmd,
    deltaPwmPct,
    deltaCurrentA,
    deltaThrustGf,
    statusText,
    statusColor,
    hudLevel,
    hudTitle,
    tipText,
    pidCaption,
    pit,
    rol: rolManual,
    yaw
  };
}

export function createQuadSystem(scene) {
  const quadRoot = new THREE.Group();
  quadRoot.visible = false;
  scene.add(quadRoot);

  const bodyGroup = new THREE.Group();
  quadRoot.add(bodyGroup);

  const horizonGroup = new THREE.Group();
  quadRoot.add(horizonGroup);

  const windGroup = new THREE.Group();
  quadRoot.add(windGroup);

  const state = {
    quadRoot,
    bodyGroup,
    horizonGroup,
    windGroup,
    windArrows: [],
    rotorGroups: [],
    blurDiscs: [],
    thrustArrows: [],
    motorBadges: [],
    totalArrow: null,
    weightArrow: null,
    armLen: 100
  };

  function rebuild(p, sourcePropGroup) {
    disposeGroup(bodyGroup);
    disposeGroup(horizonGroup);
    disposeGroup(windGroup);
    state.rotorGroups = [];
    state.blurDiscs = [];
    state.thrustArrows = [];
    state.motorBadges = [];
    state.windArrows = [];

    const { rTip } = getRadii(p);
    const armLen = Math.max(76, rTip * 1.56);
    state.armLen = armLen;
    const diag = armLen * Math.SQRT1_2;

    // 0. Satah Rujukan Horizon 0°
    const hRad = armLen * 1.38;
    const hPts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      hPts.push(new THREE.Vector3(Math.cos(a) * hRad, Math.sin(a) * hRad, 0));
    }
    const hLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(hPts),
      new THREE.LineDashedMaterial({ color: '#94a3b8', dashSize: 6, gapSize: 5, transparent: true, opacity: 0.75 })
    );
    hLine.computeLineDistances();
    horizonGroup.add(hLine);

    const xRefGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hRad * 1.08, 0, 0),
      new THREE.Vector3(hRad * 1.08, 0, 0)
    ]);
    const xRefLine = new THREE.Line(
      xRefGeo,
      new THREE.LineDashedMaterial({ color: '#64748b', dashSize: 5, gapSize: 4, transparent: true, opacity: 0.65 })
    );
    xRefLine.computeLineDistances();
    horizonGroup.add(xRefLine);

    // 0b. Garisan Aliran Angin Lintang 3D
    const windSpan = armLen * 2.4;
    for (let i = 0; i < 6; i++) {
      const wy = ((i % 3) - 1) * armLen * 0.65;
      const wz = (i < 3 ? 0.28 : -0.12) * rTip;
      const wx = ((i / 6) - 0.5) * windSpan;
      const aLen = Math.max(28, rTip * 0.72);
      const wArrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(wx, wy, wz),
        aLen,
        '#06b6d4',
        aLen * 0.28,
        aLen * 0.14
      );
      windGroup.add(wArrow);
      state.windArrows.push({ arrow: wArrow, baseX: wx, y: wy, z: wz, span: windSpan });
    }
    windGroup.visible = false;

    const carbonMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.32 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.30, metalness: 0.25 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
    const copperMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.75 });
    const battMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35, metalness: 0.15 });
    const lensMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.08, metalness: 0.95 });
    const ledFrontMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
    const ledRearMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    const bodyW = Math.max(30, rTip * 0.68);
    const bodyL = Math.max(54, rTip * 1.22);
    const deckGap = Math.max(9, rTip * 0.20);
    const plateH = Math.max(2.6, rTip * 0.05);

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

    const batt = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.64, bodyL * 0.56, deckGap * 0.95), battMat);
    batt.position.set(0, -bodyL * 0.04, deckGap * 0.5 + deckGap * 0.52);
    bodyGroup.add(batt);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.68, bodyL * 0.14, deckGap * 1.02), canopyMat);
    strap.position.set(0, -bodyL * 0.04, deckGap * 0.5 + deckGap * 0.52);
    bodyGroup.add(strap);

    const gpsMastH = Math.max(10, rTip * 0.22);
    const gpsMast = new THREE.Mesh(new THREE.CylinderGeometry(standoffR * 0.65, standoffR * 0.65, gpsMastH, 10), carbonMat);
    gpsMast.rotation.x = Math.PI / 2;
    gpsMast.position.set(0, -bodyL * 0.34, deckGap * 0.5 + gpsMastH * 0.5);
    bodyGroup.add(gpsMast);

    const gpsPuck = new THREE.Mesh(new THREE.CylinderGeometry(bodyW * 0.22, bodyW * 0.24, plateH * 1.8, 20), canopyMat);
    gpsPuck.rotation.x = Math.PI / 2;
    gpsPuck.position.set(0, -bodyL * 0.34, deckGap * 0.5 + gpsMastH);
    bodyGroup.add(gpsPuck);

    const camW = bodyW * 0.42;
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(camW, camW * 0.7, camW * 0.72), canopyMat);
    camBox.position.set(0, bodyL * 0.52, 0);
    bodyGroup.add(camBox);

    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(camW * 0.24, camW * 0.26, camW * 0.32, 18), lensMat);
    camLens.position.set(0, bodyL * 0.52 + camW * 0.42, 0);
    bodyGroup.add(camLens);

    const noseLbl = makeTextSprite('▲ DEPAN (+Y)', '#ea580c', '#ffffff');
    noseLbl.position.set(0, bodyL * 0.88, deckGap * 0.6);
    noseLbl.scale.set(rTip * 0.72, rTip * 0.20, 1);
    bodyGroup.add(noseLbl);

    const skidH = Math.max(14, rTip * 0.32);
    const skidR = Math.max(1.5, rTip * 0.032);
    [-1, 1].forEach((side) => {
      const sx = side * bodyW * 0.58;
      [-0.32, 0.32].forEach((fy) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(skidR, skidR, skidH, 10), carbonMat);
        leg.rotation.x = Math.PI / 2;
        leg.position.set(sx * 0.85, fy * bodyL, -deckGap * 0.5 - skidH * 0.48);
        bodyGroup.add(leg);
      });
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(skidR * 1.1, skidR * 1.1, bodyL * 1.05, 10), carbonMat);
      rail.position.set(sx * 0.85, 0, -deckGap * 0.5 - skidH);
      bodyGroup.add(rail);
    });

    const motorCoords = [
      [-diag, diag, true, 'M1 · CW'],
      [diag, diag, false, 'M2 · CCW'],
      [-diag, -diag, false, 'M3 · CCW'],
      [diag, -diag, true, 'M4 · CW']
    ];

    const armW = Math.max(6.0, rTip * 0.13);
    const armH = Math.max(3.8, rTip * 0.075);
    const motorR = Math.max(8.5, rTip * 0.20);
    const motorH = Math.max(10.0, rTip * 0.21);

    motorCoords.forEach(([mx, my, isCW, labelText]) => {
      const armMesh = new THREE.Mesh(new THREE.BoxGeometry(armLen, armW, armH), carbonMat);
      armMesh.position.set(mx * 0.5, my * 0.5, -deckGap * 0.15);
      armMesh.rotation.z = Math.atan2(my, mx);
      bodyGroup.add(armMesh);

      const mountPad = new THREE.Mesh(new THREE.CylinderGeometry(motorR * 1.18, motorR * 1.18, armH * 1.1, 20), carbonMat);
      mountPad.rotation.x = Math.PI / 2;
      mountPad.position.set(mx, my, -deckGap * 0.15);
      bodyGroup.add(mountPad);

      const led = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(2.0, rTip * 0.045), 10, 10),
        my > 0 ? ledFrontMat : ledRearMat
      );
      led.position.set(mx * 1.07, my * 1.07, -deckGap * 0.15);
      bodyGroup.add(led);

      const stator = new THREE.Mesh(new THREE.CylinderGeometry(motorR * 0.86, motorR * 0.86, motorH * 0.42, 20), copperMat);
      stator.rotation.x = Math.PI / 2;
      stator.position.set(mx, my, motorH * 0.22);
      bodyGroup.add(stator);

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR * 0.96, motorH * 0.62, 24), canopyMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(mx, my, motorH * 0.66);
      bodyGroup.add(bell);

      const propNut = new THREE.Mesh(new THREE.ConeGeometry(motorR * 0.34, motorH * 0.35, 14), alloyMat);
      propNut.rotation.x = Math.PI / 2;
      propNut.position.set(mx, my, motorH + p.hubHeight + motorH * 0.15);
      bodyGroup.add(propNut);

      const rotorHolder = new THREE.Group();
      rotorHolder.position.set(mx, my, motorH + p.hubHeight * 0.52);

      const propClone = sourcePropGroup.clone(true);
      propClone.visible = true;
      propClone.rotation.set(0, 0, 0);
      const srcIsCW = p.rotationDir === 'CW';
      if (isCW !== srcIsCW) propClone.scale.x = -1;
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

      const mBadge = createLiveMotorBadge(labelText, isCW);
      mBadge.sprite.position.set(mx * 1.38, my * 1.38, motorH + p.hubHeight + 14);
      mBadge.sprite.scale.set(rTip * 0.96, rTip * 0.40, 1);
      bodyGroup.add(mBadge.sprite);
      state.motorBadges.push(mBadge);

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
        arrow.visible = mot.u > 0.02;
        if (arrow.visible) {
          const len = Math.max(6, maxLen * (mot.u * mot.u));
          arrow.setLength(len, Math.min(len * 0.35, maxLen * 0.22), Math.min(len * 0.2, maxLen * 0.12));
          const col = mot.rawU > 1.0 ? 0xef4444 : (mot.isFightingWind ? 0xf59e0b : (mot.dir === 'CW' ? 0x0ea5e9 : 0x10b981));
          arrow.setColor(col);
        }
      }
      const disc = state.blurDiscs[i];
      if (disc && disc.material) {
        disc.material.opacity = mot.u > 0.02 ? (0.04 + 0.18 * (mot.u * mot.u)) : 0.0;
      }
      const badge = state.motorBadges[i];
      if (badge) {
        badge.update(mot);
      }
    });

    if (state.totalArrow && state.weightArrow) {
      const ratio = mix.weightGf > 0 ? mix.totalThrustGf / mix.weightGf : 1;
      const wLen = Math.max(24, rTip * 0.85);
      state.weightArrow.setLength(wLen, wLen * 0.24, wLen * 0.13);
      state.totalArrow.visible = mix.totalThrustGf > 5;
      if (state.totalArrow.visible) {
        const tLen = Math.max(8, Math.min(maxLen * 1.6, wLen * ratio));
        state.totalArrow.setLength(tLen, Math.min(tLen * 0.3, wLen * 0.25), Math.min(tLen * 0.16, wLen * 0.14));
      }
    }

    const maxTiltRad = (20 * Math.PI) / 180;
    const rollDynRad = (mix.rollErrDeg * Math.PI) / 180;
    bodyGroup.rotation.order = 'ZYX';
    bodyGroup.rotation.x = -mix.pit * maxTiltRad;
    bodyGroup.rotation.y = mix.rol * maxTiltRad + rollDynRad;
    bodyGroup.rotation.z = -mix.yaw * ((26 * Math.PI) / 180);
  }

  function stepSpin(mix, dt) {
    if (!quadRoot.visible || !mix) return;
    mix.motors.forEach((mot, i) => {
      const holder = state.rotorGroups[i];
      if (!holder) return;
      const omega = (mot.rpm * 2 * Math.PI) / 60;
      holder.rotation.z += mot.dirSign * omega * dt * 0.012;
    });
  }

  function stepWind(windMs, dt) {
    if (!quadRoot.visible) return;
    windGroup.visible = windMs > 0.2;
    if (!windGroup.visible) return;
    const speed = 60 + windMs * 28;
    state.windArrows.forEach((w) => {
      w.arrow.position.x += speed * dt;
      if (w.arrow.position.x > w.span * 0.5) {
        w.arrow.position.x = -w.span * 0.5;
      }
    });
  }

  return { quadRoot, rebuild, updateVisuals, stepSpin, stepWind, getArmLen: () => state.armLen };
}

// ==============================================================================
// 3 KANVAS DINAMIK PANEL KANAN KHUSUS TAB 3 (FC -> SEGITIGA HALAJU -> 4 BIDANG)
// ==============================================================================
export function drawQuadRightCharts(p, m, mix, fcSim, c1, c2, c3, badgeEl, captionEl = null) {
  if (!mix || !m) return;

  if (badgeEl) {
    if (mix.isFreeFall) {
      badgeEl.textContent = 'MOTOR MATI';
      badgeEl.className = 'rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700';
    } else if (!mix.fcEnabled) {
      badgeEl.textContent = 'FC: OFF';
      badgeEl.className = 'rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700';
    } else if (mix.saturated) {
      badgeEl.textContent = 'FC: TEPU';
      badgeEl.className = 'rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700';
    } else {
      badgeEl.textContent = `FC: ON (${mix.rollErrDeg >= 0 ? '+' : ''}${mix.rollErrDeg.toFixed(1)}°)`;
      badgeEl.className = 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700';
    }
  }

  if (captionEl) {
    captionEl.textContent = mix.pidCaption;
  }

  // --- KANVAS 1: Segitiga Halaju Dinamik 75%R (Jujur pada Throttle = 0%) ---
  if (c1) {
    const ctx = c1.getContext('2d');
    const W = c1.width, H = c1.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('1. Segitiga Halaju (75%R)', 7, 12);

    const st75 = (m.stations && m.stations[Math.min(14, m.stations.length - 1)]) || (m.stations && m.stations[0]);
    const refU = (st75 && Number.isFinite(st75.U)) ? st75.U : (m.uTip * 0.75);
    const refVi = (st75 && Number.isFinite(st75.vi)) ? st75.vi : 6.0;
    const activeMot = mix.activeMotor;
    const windV = mix.windMs || 0;

    if (mix.isMotorOff || activeMot.u < 0.02) {
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Motor Mati — U = 0.0 m/s, vi = 0.0 m/s', W / 2, H / 2 + 2);
      ctx.fillStyle = '#64748b';
      ctx.font = '8.5px Inter, sans-serif';
      ctx.fillText('Tiada aliran melalui bilah (tiada daya angkat)', W / 2, H / 2 + 16);
      ctx.textAlign = 'left';
    } else {
      const uBase = refU * mix.thr;
      const viBase = refVi * mix.thr;
      const uAct = refU * activeMot.u;
      const viAct = refVi * activeMot.u;

      if (windV > 0.3) {
        ctx.fillStyle = '#0e7490';
        ctx.font = 'bold 8.5px Consolas, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`Angin ±${windV.toFixed(1)} m/s`, W - 6, 12);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 8px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('┅ Hover   ━ FC', W - 6, 12);
        ctx.textAlign = 'left';
      }

      const maxU = Math.max(20, uBase, uAct + windV) * 1.15;
      const maxV = Math.max(8, viBase, viAct) * 1.45;
      const ox = 16, oy = H - 15;
      const scaleX = (W - 44) / maxU;
      const scaleY = (H - 36) / maxV;

      // Segitiga Kelabu Putus-Putus (Hover Asal)
      const bx = ox + uBase * scaleX;
      const by = oy - viBase * scaleY;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(bx, oy);
      ctx.lineTo(bx, by);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Segitiga Padu Berwarna (Motor Aktif / Pembetulan FC)
      const ax = ox + uAct * scaleX;
      const ay = oy - viAct * scaleY;
      const actColor = mix.saturated ? '#dc2626' : (Math.abs(mix.fcRollCmd) > 0.04 ? '#d97706' : '#2563eb');
      const actFill = mix.saturated ? 'rgba(220,38,38,0.10)' : (Math.abs(mix.fcRollCmd) > 0.04 ? 'rgba(217,119,6,0.12)' : 'rgba(37,99,235,0.10)');

      ctx.fillStyle = actFill;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ax, oy);
      ctx.lineTo(ax, ay);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = actColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ax, oy);
      ctx.lineTo(ax, ay);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = actColor;
      ctx.font = 'bold 8px Inter, sans-serif';
      ctx.fillText('W', (ox + ax) * 0.5 - 8, (oy + ay) * 0.5 - 3);
      ctx.fillText('vi', Math.min(W - 14, ax + 3), (oy + ay) * 0.5 + 3);

      if (windV > 0.3) {
        const advX = Math.min(W - 8, ox + (uAct + windV) * scaleX);
        const retX = Math.max(ox + 6, ox + Math.max(2, uAct - windV) * scaleX);
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(retX, oy + 4);
        ctx.lineTo(advX, oy + 4);
        ctx.stroke();
      }

      ctx.fillStyle = actColor;
      ctx.font = 'bold 8.5px Consolas, monospace';
      ctx.fillText(`U=${uAct.toFixed(1)} m/s (${activeMot.id})`, ox, H - 3);
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(`Asas: ${uBase.toFixed(1)}`, W - 6, H - 3);
      ctx.textAlign = 'left';
    }
  }

  // --- KANVAS 2: Osiloskop PID 2-Garisan (Biru: Sudut θ vs Kuning: Output PID) ---
  if (c2 && fcSim) {
    const ctx = c2.getContext('2d');
    const W = c2.width, H = c2.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    const topY = 20;
    const botY = H - 8;
    const midY = (topY + botY) * 0.5;
    const maxDeg = 65;
    const scaleY = (botY - midY) / maxDeg;

    // Grid +30° dan -30°
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, midY - 30 * scaleY); ctx.lineTo(W - 24, midY - 30 * scaleY);
    ctx.moveTo(6, midY + 30 * scaleY); ctx.lineTo(W - 24, midY + 30 * scaleY);
    ctx.stroke();

    // Garisan Sasaran 0° (Hijau Putus-Putus)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(6, midY);
    ctx.lineTo(W - 24, midY);
    ctx.stroke();
    ctx.restore();

    // Garisan 2 (Kuning Putus-Putus): Output Tindakan PID (-1..+1 dipetakan ke ±55°)
    const pHist = fcSim.pidHistory || [];
    if (pHist.length > 1) {
      ctx.save();
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < pHist.length; i++) {
        const x = (i / Math.max(1, pHist.length - 1)) * (W - 34) + 6;
        const y = Math.max(topY + 2, Math.min(botY - 2, midY - (pHist[i] * 55) * scaleY));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Garisan 1 (Biru / Merah Padu): Sudut Senget Dron θ(t)
    const hist = fcSim.history;
    ctx.strokeStyle = (!mix.fcEnabled || mix.isFreeFall) ? '#f43f5e' : (mix.saturated ? '#fb923c' : '#38bdf8');
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
      const x = (i / Math.max(1, hist.length - 1)) * (W - 34) + 6;
      const y = Math.max(topY + 2, Math.min(botY - 2, midY - hist[i] * scaleY));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Skala Kanan
    ctx.font = '7.5px Consolas, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('+30°', W - 22, midY - 30 * scaleY + 3);
    ctx.fillText('-30°', W - 22, midY + 30 * scaleY + 3);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 8px Consolas, monospace';
    ctx.fillText('0°', W - 18, midY + 3);

    // Bar Tajuk & Legenda 2-Garisan
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 8.8px Inter, sans-serif';
    ctx.fillText('2. Osiloskop PID', 7, 12);

    ctx.font = 'bold 8px Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`━θ:${mix.rollErrDeg >= 0 ? '+' : ''}${mix.rollErrDeg.toFixed(0)}°`, 96, 12);
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'right';
    ctx.fillText(`┅PID:${Math.round(mix.fcRollCmd * 100)}%`, W - 6, 12);
    ctx.textAlign = 'left';
  }

  // --- KANVAS 3: Peta Aliran 4 Bidang Kejuruteraan (Blok Hidup) ---
  if (c3) {
    const ctx = c3.getContext('2d');
    const W = c3.width, H = c3.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('3. Orkestra 4 Bidang (Gelung Tertutup)', 7, 12);

    const active = !mix.isMotorOff && (Math.abs(mix.rollErrDeg) > 1.0 || mix.windMs > 0.3 || Math.abs(mix.deltaPwmPct) > 1.5);
    const blocks = [
      { title: '1. AERO', val: `${mix.windMs.toFixed(1)} m/s`, sub: `θ ${mix.rollErrDeg.toFixed(1)}°`, bg: mix.windMs > 0.3 ? '#cffafe' : '#e2e8f0', br: '#0891b2' },
      { title: '2. FC·PID', val: (!mix.fcEnabled || mix.isMotorOff) ? 'OFF' : `${mix.deltaPwmPct >= 0 ? '+' : ''}${mix.deltaPwmPct.toFixed(0)}%`, sub: 'PWM', bg: (!mix.fcEnabled || mix.isMotorOff) ? '#fee2e2' : (active ? '#fef3c7' : '#e2e8f0'), br: (!mix.fcEnabled || mix.isMotorOff) ? '#dc2626' : '#d97706' },
      { title: '3. ELEK', val: `${mix.deltaCurrentA >= 0 ? '+' : ''}${mix.deltaCurrentA.toFixed(1)}A`, sub: 'ESC', bg: mix.saturated ? '#fee2e2' : (active ? '#dbeafe' : '#e2e8f0'), br: '#2563eb' },
      { title: '4. PROP', val: `${mix.deltaThrustGf >= 0 ? '+' : ''}${mix.deltaThrustGf.toFixed(0)}g`, sub: mix.isMotorOff ? 'MATI' : mix.activeMotor.id, bg: mix.isMotorOff ? '#fee2e2' : (active ? '#dcfce7' : '#e2e8f0'), br: mix.isMotorOff ? '#dc2626' : '#059669' }
    ];

    const bw = 55, bh = 54, gap = 9, startX = 6, y0 = 22;
    blocks.forEach((b, i) => {
      const x = startX + i * (bw + gap);
      ctx.fillStyle = b.bg;
      ctx.strokeStyle = b.br;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y0, bw, bh, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 8px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.title, x + bw / 2, y0 + 13);

      ctx.fillStyle = b.br;
      ctx.font = 'bold 9.5px Consolas, monospace';
      ctx.fillText(b.val, x + bw / 2, y0 + 31);

      ctx.fillStyle = '#475569';
      ctx.font = '8px Inter, sans-serif';
      ctx.fillText(b.sub, x + bw / 2, y0 + 45);

      if (i < blocks.length - 1) {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('→', x + bw + gap / 2, y0 + 31);
      }
    });
    ctx.textAlign = 'left';
  }
}

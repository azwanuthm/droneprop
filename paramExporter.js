// Penjana Rekod Parameter (.txt) & Laporan Kejuruteraan Lengkap Sedia Cetak (.html)
// Dilengkapi 3 Graf SVG Vektor, Skematik 2D Bilah, Jadual Penuh 20 Stesen BEMT,
// Analisis Kepekaan "What-If", Bar Penanda Aras Industri & Panduan CFD
import {
  AIRFOIL_DB,
  solveBEMT,
  getRadii,
  getChordMm,
  getSweepMm,
  generateAirfoil2D
} from './aeroMath.js';

export function buildReportText(p, d, m, exportType = 'Rekod Parameter & Panduan CFD', quad = null) {
  const timestamp = new Date().toLocaleString('ms-MY');
  const afName = (AIRFOIL_DB[p.airfoilType] || AIRFOIL_DB.clarkY).name;
  const fmOrEta = m.figureOfMerit !== null
    ? `Figure of Merit (FM) : ${(m.figureOfMerit * 100).toFixed(1)}% (Mod Hover)`
    : `Kecekapan Propulsif  : ${(m.propEff * 100).toFixed(1)}% (V_inf = ${p.flightSpeed.toFixed(1)} m/s)`;

  return `=== REKOD PARAMETER PROPELLER DRON (UAV) & PROP GUARD ===
Tarikh / Masa : ${timestamp}
Kod Industri  : ${m.propCode}
Jenis Eksport : ${exportType}

1. SPESIFIKASI GEOMETRI PROPELLER
   - Diameter × Pitch     : ${p.diameterIn.toFixed(1)}" × ${p.pitchIn.toFixed(1)}"  (${m.diameterMm.toFixed(1)} mm)
   - Bilangan Bilah / Arah: ${p.blades} Bilah  (${p.rotationDir})
   - Profil Aerofoil      : ${afName}
   - Planform / Skala Kord: ${p.planform} (${p.chordScale.toFixed(2)}x) | Tip Taper: ${(p.tipTaper || 1.0).toFixed(2)}x
   - Sweep / Rake         : ${p.sweepAmp.toFixed(1)} mm (${(m.tipSweepDeg || 0).toFixed(1)}°) | Rake: ${(p.rakeDeg || 0).toFixed(1)}°
   - Bahan / Imbangan ISO : ${m.materialShort} (SF ${m.structuralSF.toFixed(1)}) | ISO G6.3 ≤ ${m.isoG63_tipMg.toFixed(2)} mg
   - Sudut Pintalan (r→t) : ${m.rootPitch.toFixed(1)}° -> ${m.tipPitch.toFixed(1)}° (Washout: ${p.washoutDeg}°)
   - Ketebalan (Root→Tip) : ${p.thickRoot}% -> ${p.thickTip}%  (TE Min: ${p.teMin} mm)
   - Hab & Lubang Aci     : Ø${p.hubDiam} mm × H${p.hubHeight} mm  (Bore: ${p.shaftBore} mm)

2. TITIK OPERASI & KEPUTUSAN BEMT (20 SEGMEN + PRANDTL LOSS)
   - Kelajuan Putaran     : ${p.rpm} RPM  (ω = ${m.omega.toFixed(2)} rad/s)
   - Halaju Terbang (V∞)  : ${p.flightSpeed.toFixed(1)} m/s  |  Altitud: ${p.altitudeM} m (ρ = ${m.rho.toFixed(3)} kg/m³)
   - Laju Hujung / Mach   : ${m.uTip.toFixed(1)} m/s  (M_tip = ${m.tipMach.toFixed(3)})
   - Daya Tujahan (1 Prop): ${m.totalThrustN.toFixed(2)} N  (${m.thrustGf.toFixed(0)} gf)
   - Tork / Kuasa Aci     : ${m.totalTorqueNm.toFixed(4)} N·m  |  ${m.shaftPowerW.toFixed(1)} W
   - Kuasa Elektrik (η80%): ${m.elecPowerW.toFixed(1)} W  |  Kecekapan: ${m.effGfPerW.toFixed(2)} gf/W
   - ${fmOrEta}
   - Pekali Tak Berdimensi: CT = ${m.ct.toFixed(4)}, CP = ${m.cp.toFixed(4)}, J = ${m.advanceRatioJ.toFixed(3)}
   - Reynolds @ 75%R      : ${Math.round(m.re75).toLocaleString()}  (α_75 = ${m.alpha75.toFixed(1)}°)
   - Akustik (BPF / 1m)   : ${m.bpfHz.toFixed(0)} Hz  |  ~${m.splDba.toFixed(1)} dBA

3. PADANAN SISTEM DRON (${p.rotorCount} ROTOR, AUW ${p.droneMassG} g)
   - Jumlah Tujahan       : ${m.totalDroneThrustGf.toFixed(0)} gf  |  TWR = ${m.twr.toFixed(2)}:1
   - Bateri / Arus Penuh  : ${p.batteryCells}S (${m.packVoltage.toFixed(1)}V) ${p.batteryMah}mAh  |  ${m.currentPerMotorA.toFixed(1)} A/motor
   - Anggaran Masa Hover  : ${m.estHoverMin.toFixed(1)} minit (80% DoD)

4. PROP GUARD / CINEWHOOP DUCT
   - Status Duct          : ${d.enableDuct ? `Aktif (Tip Gap ${d.tipClearance} mm, Tinggi ${d.ductHeight} mm, ${d.strutCount} topang)` : 'Tidak Aktif (Open Rotor)'}

5. PANDUAN RINGKAS SWFS / ANSYS & CETAKAN 3D
   - Unit Fail STEP/STL   : Milimeter (mm)
   - Mod CFD              : External Flow, Local Rotating Region (MRF/Sliding), ω = ${m.omega.toFixed(2)} rad/s pada Paksi-Z
   - Matlamat CFD (Goals) : Surface Goal -> Force (Z) [Thrust] & Torque (Z) [Kuasa]
   - Cetakan 3D           : Resin SLA (Tough/Engineering) atau PA-CF, lakukan imbangan statik sebelum ujian.${quad ? `

6. PENGESAHAN KAWALAN QUADCOPTER & FLIGHT CONTROLLER (TAB 3)
   - Status Semasa        : ${quad.statusText} (FC PID: ${quad.fcEnabled ? 'ON' : 'OFF'} | Angin Sisi: ${quad.windMs.toFixed(1)} m/s)
   - Throttle Hover/Margin: ${quad.hoverThrottlePct.toFixed(0)}% / +${quad.headroomPct.toFixed(0)}% Headroom
   - Σ Tujahan vs Berat   : ${quad.totalThrustGf.toFixed(0)} gf / ${quad.weightGf.toFixed(0)} gf  |  Ralat Roll: ${quad.rollErrDeg >= 0 ? '+' : ''}${quad.rollErrDeg.toFixed(1)}°
   - Ketepuan Motor (Sat) : ${quad.saturated ? 'YA (AMARAN: Motor mencecah 100% had RPM!)' : 'TIADA (Dalam julat kawalan selamat)'}` : ''}`;
}

// --- PENJANA GRAF SVG VEKTOR (100% LUAR TALIAN & TAJAM UNTUK CETAKAN PDF) ---

function buildGaugeHTML(label, valText, pct, zoneStops, hint) {
  const clamped = Math.max(2, Math.min(98, pct));
  return `<div class="gauge-item">
    <div class="gauge-head"><span>${label}</span><strong>${valText}</strong></div>
    <div class="gauge-bar" style="background: linear-gradient(90deg, ${zoneStops});">
      <div class="gauge-pin" style="left:${clamped.toFixed(1)}%;"></div>
    </div>
    <div class="gauge-hint">${hint}</div>
  </div>`;
}

// Skematik 2D Pelan Atas Bilah + 3 Keratan Pintalan (Pangkal, 75%R, Hujung)
function buildBladeSchematicSVG(p, m) {
  const { rHub, rTip, span } = getRadii(p);
  const W = 820, H = 190;

  // Kiri: Pelan Atas (Planform)
  const xStart = 68, xEnd = 420, yMid = 96;
  const scaleX = (xEnd - xStart) / rTip;
  const scaleY = scaleX * 1.15;

  const lePts = [];
  const tePts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const r = rHub + u * span;
    const c = getChordMm(u, p);
    const sw = getSweepMm(u, p);
    const px = xStart + r * scaleX;
    const yLE = yMid - (0.35 * c + sw) * scaleY;
    const yTE = yMid + (0.65 * c - sw) * scaleY;
    lePts.push(`${px.toFixed(1)},${yLE.toFixed(1)}`);
    tePts.unshift(`${px.toFixed(1)},${yTE.toFixed(1)}`);
  }
  const polyPlan = [...lePts, ...tePts].join(' ');
  const hubRpx = Math.max(8, rHub * scaleX);

  // Kanan: 3 Keratan Aerofoil diputar mengikut sudut pintalan sebenar
  const stSamples = [
    { label: 'Pangkal (~25%R)', st: m.stations[2], cx: 515 },
    { label: 'Piawai (75%R)', st: m.stations[14], cx: 645 },
    { label: 'Hujung (~95%R)', st: m.stations[18], cx: 765 }
  ];

  const sectionSVGs = stSamples.map(({ label, st, cx }) => {
    const thick = p.thickRoot + (p.thickTip - p.thickRoot) * st.u;
    const pts2d = generateAirfoil2D(st.chordMm, p.airfoilType, thick, p.teMin, 18);
    const sc = 48 / Math.max(10, m.stations[6].chordMm);
    const rad = (-st.betaDeg * Math.PI) / 180;
    const cosR = Math.cos(rad), sinR = Math.sin(rad);
    const cy = 92;
    const path = pts2d.map(({ x, y }) => {
      const rx = (x * cosR - y * sinR) * sc + cx;
      const ry = -(x * sinR + y * cosR) * sc + cy;
      return `${rx.toFixed(1)},${ry.toFixed(1)}`;
    }).join(' ');
    return `
      <line x1="${cx - 38}" y1="${cy}" x2="${cx + 38}" y2="${cy}" stroke="#cbd5e1" stroke-dasharray="3,3" stroke-width="1"/>
      <polygon points="${path}" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.6"/>
      <text x="${cx}" y="30" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a">${label}</text>
      <text x="${cx}" y="158" text-anchor="middle" font-size="10" fill="#475569">β = ${st.betaDeg.toFixed(1)}° | c = ${st.chordMm.toFixed(1)}mm</text>
      <text x="${cx}" y="172" text-anchor="middle" font-size="9.5" fill="#1d4ed8" font-weight="700">α = ${st.alphaDeg.toFixed(1)}°</text>
    `;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="235" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a">Pandangan Atas (${p.planform} | Sweep ${p.sweepAmp.toFixed(1)}mm | Rake ${(p.rakeDeg || 0).toFixed(1)}° | Taper ${(p.tipTaper || 1.0).toFixed(2)}×)</text>
    <line x1="${xStart}" y1="${yMid}" x2="${xEnd + 10}" y2="${yMid}" stroke="#cbd5e1" stroke-dasharray="4,4"/>
    <circle cx="${xStart}" cy="${yMid}" r="${hubRpx.toFixed(1)}" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
    <circle cx="${xStart}" cy="${yMid}" r="${Math.max(3, (p.shaftBore / 2) * scaleX).toFixed(1)}" fill="#fff" stroke="#475569"/>
    <polygon points="${polyPlan}" fill="#93c5fd" fill-opacity="0.7" stroke="#1d4ed8" stroke-width="1.8"/>
    <text x="${xStart}" y="170" text-anchor="middle" font-size="9.5" fill="#475569">Hab</text>
    <text x="${xEnd}" y="170" text-anchor="middle" font-size="9.5" fill="#475569">Tip (R=${rTip.toFixed(1)}mm)</text>
    <line x1="452" y1="14" x2="452" y2="176" stroke="#e2e8f0" stroke-width="1.5"/>
    ${sectionSVGs}
  </svg>`;
}

// Graf 1: Taburan Beban Sepanjang Bilah (dT/dr, dQ/dr & Prandtl F vs r/R)
function buildSpanLoadSVG(m) {
  const W = 820, H = 252;
  const padL = 54, padR = 54, padT = 46, padB = 38;
  const pW = W - padL - padR, pH = H - padT - padB;

  const st = m.stations;
  const maxDT = Math.max(10, ...st.map((s) => s.dTdr)) * 1.12;
  const maxDQ = Math.max(0.1, ...st.map((s) => s.dQdr)) * 1.15;

  const xOf = (rR) => padL + rR * pW;
  const yDT = (v) => padT + pH - (Math.max(0, v) / maxDT) * pH;
  const yF = (v) => padT + pH - Math.max(0, Math.min(1, v)) * pH;
  const yDQ = (v) => padT + pH - (Math.max(0, v) / maxDQ) * pH;

  const pathDT = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yDT(s.dTdr).toFixed(1)}`).join(' ');
  const areaDT = `${pathDT} L${xOf(st[st.length - 1].rOverR).toFixed(1)},${(padT + pH).toFixed(1)} L${xOf(st[0].rOverR).toFixed(1)},${(padT + pH).toFixed(1)} Z`;
  const pathF = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yF(s.F).toFixed(1)}`).join(' ');
  const pathDQ = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yDQ(s.dQdr).toFixed(1)}`).join(' ');

  // Cari titik puncak dT/dr
  let peak = st[0];
  st.forEach((s) => { if (s.dTdr > peak.dTdr) peak = s; });

  const xGrid = [0.2, 0.4, 0.6, 0.8, 1.0].map((v) => `
    <line x1="${xOf(v).toFixed(1)}" y1="${padT}" x2="${xOf(v).toFixed(1)}" y2="${padT + pH}" stroke="#e2e8f0" stroke-width="1"/>
    <text x="${xOf(v).toFixed(1)}" y="${padT + pH + 15}" text-anchor="middle" font-size="10" fill="#475569">${Math.round(v * 100)}%</text>
  `).join('');

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((f) => {
    const y = padT + pH - f * pH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + pW}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>
      <text x="${padL - 7}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#1d4ed8">${(maxDT * f).toFixed(0)}</text>
      <text x="${padL + pW + 7}" y="${(y + 3).toFixed(1)}" text-anchor="start" font-size="9.5" fill="#059669">${f.toFixed(2)}</text>
    `;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <!-- Jalur Label 3 Zon Fizik (Di Atas Kawasan Plot supaya Tidak Bertindih dengan Lengkung) -->
    <rect x="${xOf(0).toFixed(1)}" y="${padT - 18}" width="${(xOf(0.35) - xOf(0)).toFixed(1)}" height="16" rx="3" fill="#e2e8f0"/>
    <rect x="${xOf(0.60).toFixed(1)}" y="${padT - 18}" width="${(xOf(0.85) - xOf(0.60)).toFixed(1)}" height="16" rx="3" fill="#d1fae5"/>
    <rect x="${xOf(0.90).toFixed(1)}" y="${padT - 18}" width="${(xOf(1.0) - xOf(0.90)).toFixed(1)}" height="16" rx="3" fill="#fee2e2"/>
    <text x="${xOf(0.175).toFixed(1)}" y="${padT - 7}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#475569">Zon Pangkal (Struktur)</text>
    <text x="${xOf(0.725).toFixed(1)}" y="${padT - 7}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#065f46">Zon Kerja Utama (60–85%)</text>
    <text x="${xOf(0.95).toFixed(1)}" y="${padT - 7}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#991b1b">Tip Loss</text>

    <!-- Teduhan 3 Zon Fizik -->
    <rect x="${xOf(0).toFixed(1)}" y="${padT}" width="${(xOf(0.35) - xOf(0)).toFixed(1)}" height="${pH}" fill="#f1f5f9"/>
    <rect x="${xOf(0.60).toFixed(1)}" y="${padT}" width="${(xOf(0.85) - xOf(0.60)).toFixed(1)}" height="${pH}" fill="#ecfdf5"/>
    <rect x="${xOf(0.90).toFixed(1)}" y="${padT}" width="${(xOf(1.0) - xOf(0.90)).toFixed(1)}" height="${pH}" fill="#fef2f2"/>

    ${xGrid}${yTicks}
    <path d="${areaDT}" fill="#3b82f6" fill-opacity="0.14"/>
    <path d="${pathDT}" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
    <path d="${pathDQ}" fill="none" stroke="#7c3aed" stroke-width="1.6" stroke-dasharray="5,3"/>
    <path d="${pathF}" fill="none" stroke="#059669" stroke-width="2" stroke-dasharray="3,2"/>

    <!-- Penanda Puncak dengan Kotak Latar Putih Bersih -->
    <circle cx="${xOf(peak.rOverR).toFixed(1)}" cy="${yDT(peak.dTdr).toFixed(1)}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.5"/>
    <rect x="${(xOf(peak.rOverR) - 76).toFixed(1)}" y="${(yDT(peak.dTdr) + 8).toFixed(1)}" width="152" height="16" rx="4" fill="#ffffff" fill-opacity="0.92" stroke="#bfdbfe" stroke-width="1"/>
    <text x="${xOf(peak.rOverR).toFixed(1)}" y="${(yDT(peak.dTdr) + 19).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#1d4ed8">Puncak: ${peak.dTdr.toFixed(1)} N/m @ ${Math.round(peak.rOverR * 100)}%R</text>

    <!-- Label Paksi & Legenda -->
    <text x="${padL + pW / 2}" y="${H - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">Kedudukan Jejari Bilah (r/R)</text>
    <text x="14" y="${padT + pH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${padT + pH / 2})">dT/dr (N/m)</text>
    <text x="${W - 12}" y="${padT + pH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#059669" transform="rotate(90 ${W - 12} ${padT + pH / 2})">Prandtl (F)</text>

    <text x="${padL}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 1: Taburan Tujahan (dT/dr), Tork (dQ/dr) &amp; Faktor Prandtl (F)</text>
    <text x="${W - padR}" y="17" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#1d4ed8">━ dT/dr</tspan>
      <tspan fill="#7c3aed" dx="10">┅ dQ/dr (skala)</tspan>
      <tspan fill="#059669" dx="10">┈ Prandtl F</tspan>
    </text>
  </svg>`;
}

// Graf 2: Profil Sudut Aerodinamik (beta, phi, alpha vs r/R) + Garisan Had Stall
function buildAnglesSVG(p, m) {
  const W = 820, H = 220;
  const padL = 54, padR = 28, padT = 30, padB = 38;
  const pW = W - padL - padR, pH = H - padT - padB;
  const st = m.stations;
  const af = AIRFOIL_DB[p.airfoilType] || AIRFOIL_DB.clarkY;
  const maxDeg = Math.max(45, ...st.map((s) => s.betaDeg)) * 1.05;

  const xOf = (rR) => padL + rR * pW;
  const yOf = (deg) => padT + pH - (Math.max(-5, deg) / maxDeg) * pH;

  const pathBeta = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yOf(s.betaDeg).toFixed(1)}`).join(' ');
  const pathPhi = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yOf(s.phiDeg).toFixed(1)}`).join(' ');
  const pathAlpha = st.map((s, i) => `${i === 0 ? 'M' : 'L'}${xOf(s.rOverR).toFixed(1)},${yOf(s.alphaDeg).toFixed(1)}`).join(' ');

  const yStall = yOf(af.alphaStallDeg);
  const xGrid = [0.2, 0.4, 0.6, 0.8, 1.0].map((v) => `
    <line x1="${xOf(v).toFixed(1)}" y1="${padT}" x2="${xOf(v).toFixed(1)}" y2="${padT + pH}" stroke="#e2e8f0" stroke-width="1"/>
    <text x="${xOf(v).toFixed(1)}" y="${padT + pH + 15}" text-anchor="middle" font-size="10" fill="#475569">${Math.round(v * 100)}%</text>
  `).join('');

  const yTicks = [0, 15, 30, 45, 60].filter((v) => v <= maxDeg + 2).map((v) => `
    <line x1="${padL}" y1="${yOf(v).toFixed(1)}" x2="${padL + pW}" y2="${yOf(v).toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>
    <text x="${padL - 7}" y="${(yOf(v) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#475569">${v}°</text>
  `).join('');

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    ${xGrid}${yTicks}
    <line x1="${padL}" y1="${yStall.toFixed(1)}" x2="${padL + pW}" y2="${yStall.toFixed(1)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="6,4"/>
    <rect x="${(padL + 6).toFixed(1)}" y="${(yStall + 4).toFixed(1)}" width="178" height="15" rx="3" fill="#ffffff" fill-opacity="0.90" stroke="#fecaca" stroke-width="0.8"/>
    <text x="${(padL + 12).toFixed(1)}" y="${(yStall + 14.5).toFixed(1)}" text-anchor="start" font-size="9.2" font-weight="700" fill="#dc2626">Had Stall Aerofoil (α_stall ≈ ${af.alphaStallDeg}°)</text>

    <path d="${pathBeta}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
    <path d="${pathPhi}" fill="none" stroke="#0284c7" stroke-width="2" stroke-dasharray="4,3"/>
    <path d="${pathAlpha}" fill="none" stroke="#ea580c" stroke-width="2.5"/>

    <text x="${padL + pW / 2}" y="${H - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">Kedudukan Jejari Bilah (r/R)</text>
    <text x="14" y="${padT + pH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#334155" transform="rotate(-90 14 ${padT + pH / 2})">Sudut (Darjah °)</text>
    <text x="${padL}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 2: Profil Sudut Pintalan (β), Sudut Aliran (φ) &amp; Sudut Serangan (α = β − φ)</text>
    <text x="${W - padR}" y="17" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#0f172a">━ Pintalan β</tspan>
      <tspan fill="#0284c7" dx="10">┅ Aliran φ</tspan>
      <tspan fill="#ea580c" dx="10">━ AoA α</tspan>
    </text>
  </svg>`;
}

// Graf 3: Lengkung Prestasi vs RPM (RPM Sweep 30% - 120% daripada RPM semasa)
function buildRpmSweepSVG(p, d, m) {
  const W = 820, H = 225;
  const padL = 56, padR = 54, padT = 30, padB = 38;
  const pW = W - padL - padR, pH = H - padT - padB;

  const pts = [];
  const minRpm = Math.max(1500, Math.round(p.rpm * 0.30));
  const maxRpm = Math.round(p.rpm * 1.20);
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const r = Math.round(minRpm + ((maxRpm - minRpm) * i) / steps);
    const res = solveBEMT({ ...p, rpm: r }, d);
    pts.push({ rpm: r, thrustGf: res.thrustGf, elecW: res.elecPowerW, eff: res.effGfPerW });
  }

  const maxT = Math.max(100, ...pts.map((x) => x.thrustGf)) * 1.12;
  const maxP = Math.max(20, ...pts.map((x) => x.elecW)) * 1.12;
  const maxEff = Math.max(4, ...pts.map((x) => x.eff)) * 1.15;

  const xOf = (r) => padL + ((r - minRpm) / Math.max(1, maxRpm - minRpm)) * pW;
  const yT = (v) => padT + pH - (v / maxT) * pH;
  const yP = (v) => padT + pH - (v / maxP) * pH;
  const yE = (v) => padT + pH - (v / maxEff) * pH;

  const pathT = pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${xOf(q.rpm).toFixed(1)},${yT(q.thrustGf).toFixed(1)}`).join(' ');
  const pathP = pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${xOf(q.rpm).toFixed(1)},${yP(q.elecW).toFixed(1)}`).join(' ');
  const pathE = pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${xOf(q.rpm).toFixed(1)},${yE(q.eff).toFixed(1)}`).join(' ');

  const xCur = xOf(p.rpm);
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((f) => {
    const y = padT + pH - f * pH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + pW}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>
      <text x="${padL - 7}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#1d4ed8">${(maxT * f).toFixed(0)}</text>
      <text x="${padL + pW + 7}" y="${(y + 3).toFixed(1)}" text-anchor="start" font-size="9.5" fill="#059669">${(maxEff * f).toFixed(1)}</text>
    `;
  }).join('');

  const xTicks = [0, 0.25, 0.5, 0.75, 1.0].map((f) => {
    const rVal = Math.round(minRpm + (maxRpm - minRpm) * f);
    const x = xOf(rVal);
    return `
      <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + pH}" stroke="#e2e8f0" stroke-width="1"/>
      <text x="${x.toFixed(1)}" y="${padT + pH + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${(rVal / 1000).toFixed(1)}k</text>
    `;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    ${xTicks}${yTicks}
    <line x1="${xCur.toFixed(1)}" y1="${padT}" x2="${xCur.toFixed(1)}" y2="${padT + pH}" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="4,3"/>
    <path d="${pathT}" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
    <path d="${pathP}" fill="none" stroke="#ea580c" stroke-width="2" stroke-dasharray="5,3"/>
    <path d="${pathE}" fill="none" stroke="#059669" stroke-width="2.2"/>

    <circle cx="${xCur.toFixed(1)}" cy="${yT(m.thrustGf).toFixed(1)}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.5"/>
    <circle cx="${xCur.toFixed(1)}" cy="${yE(m.effGfPerW).toFixed(1)}" r="4.5" fill="#059669" stroke="#fff" stroke-width="1.5"/>
    <text x="${(xCur - 6).toFixed(1)}" y="${padT + 14}" text-anchor="end" font-size="9.5" font-weight="700" fill="#0f172a">Titik Semasa (${p.rpm.toLocaleString()} RPM)</text>

    <text x="${padL + pW / 2}" y="${H - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">Kelajuan Putaran Motor (RPM) — Hukum Afiniti: T ∝ N², P ∝ N³</text>
    <text x="14" y="${padT + pH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${padT + pH / 2})">Tujahan (gf)</text>
    <text x="${W - 12}" y="${padT + pH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#059669" transform="rotate(90 ${W - 12} ${padT + pH / 2})">Kecekapan (gf/W)</text>
    <text x="${padL}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 3: Lengkung Prestasi vs RPM (Tujahan, Kuasa &amp; Kecekapan)</text>
    <text x="${W - padR}" y="17" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#1d4ed8">━ Tujahan (gf)</tspan>
      <tspan fill="#ea580c" dx="10">┅ Kuasa (W, skala)</tspan>
      <tspan fill="#059669" dx="10">━ Kecekapan (gf/W)</tspan>
    </text>
  </svg>`;
}

// Analisis Kepekaan "What-If" (3 simulasi mini di latar belakang)
function buildWhatIfRows(p, d, m) {
  const cases = [
    { label: 'Tambah +1.0" Pitch', mod: { ...p, pitchIn: +(p.pitchIn + 1.0).toFixed(1) } },
    { label: 'Tambah +1 Bilah', mod: { ...p, blades: Math.min(6, p.blades + 1) } },
    { label: 'Naikkan +15% RPM', mod: { ...p, rpm: Math.round(p.rpm * 1.15) } }
  ];

  const pct = (newVal, oldVal) => {
    if (!oldVal || Math.abs(oldVal) < 1e-6) return '0%';
    const diff = ((newVal - oldVal) / oldVal) * 100;
    const cls = diff >= 0 ? 'color:#047857;font-weight:700;' : 'color:#b91c1c;font-weight:700;';
    return `<span style="${cls}">${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%</span>`;
  };

  return cases.map((c) => {
    const res = solveBEMT(c.mod, d);
    return `<tr>
      <td><strong>${c.label}</strong></td>
      <td>${res.thrustGf.toFixed(0)} gf (${pct(res.thrustGf, m.thrustGf)})</td>
      <td>${res.currentPerMotorA.toFixed(1)} A (${pct(res.currentPerMotorA, m.currentPerMotorA)})</td>
      <td>${res.effGfPerW.toFixed(2)} gf/W (${pct(res.effGfPerW, m.effGfPerW)})</td>
      <td>${res.estHoverMin.toFixed(1)} min (${pct(res.estHoverMin, m.estHoverMin)})</td>
    </tr>`;
  }).join('');
}


// Penjana Ringkasan Niat Reka Bentuk (Design Intent Summary) secara automatik
function buildDesignIntentHTML(p, d, m) {
  const pdRatio = p.pitchIn / Math.max(1, p.diameterIn);
  let missionText = '';
  if (d.enableDuct) {
    missionText = `Cinewhoop / Terbang Dalaman Selamat (Duct Aktif, Tip Gap ${d.tipClearance} mm) — mengutamakan keselamatan pelanggaran & tujahan statik padat.`;
  } else if (p.diameterIn <= 5.5 && (p.blades >= 3 || pdRatio >= 0.75)) {
    missionText = `FPV Freestyle / Perlumbaan Tangkas (${p.diameterIn.toFixed(1)}", ${p.blades} Bilah, P/D = ${pdRatio.toFixed(2)}) — mengutamakan pecutan tork pantas & TWR tinggi berbanding masa terbang maksimum.`;
  } else if (p.diameterIn >= 7.0 && pdRatio <= 0.65) {
    missionText = `Cruiser / UAV Jarak Jauh & Pemetaan (${p.diameterIn.toFixed(1)}", ${p.blades} Bilah, P/D = ${pdRatio.toFixed(2)}) — mengutamakan beban cakera rendah & kecekapan tinggi (gf/W).`;
  } else {
    missionText = `UAV Serbaguna (${p.diameterIn.toFixed(1)}" × ${p.pitchIn.toFixed(1)}", ${p.blades} Bilah, P/D = ${pdRatio.toFixed(2)}) — keseimbangan antara daya angkat statik dan kelajuan maju.`;
  }

  const sweepTxt = p.sweepAmp >= 4
    ? `Sapuan hujung <strong>${p.sweepAmp.toFixed(1)} mm (~${(m.tipSweepDeg || 0).toFixed(1)}°)</strong> menyelerakkan fasa akustik untuk melemahkan bunyi tonal & menurunkan Mach normal efektif.`
    : `Sapuan minimum (<strong>${p.sweepAmp.toFixed(1)} mm</strong>) mengekalkan paksi elastik yang lurus bagi mengelak pulasan aeroelastik pada bahan fleksibel.`;

  const rakeTxt = Math.abs(p.rakeDeg || 0) >= 1.5
    ? `Kecondongan <strong>Rake ${(p.rakeDeg || 0) > 0 ? '+' : ''}${(p.rakeDeg || 0).toFixed(1)}°</strong> memberi kesan <em>centrifugal bending relief</em> (daya emparan membantu mengimbangi lenturan tujahan di pangkal).`
    : `Rake neutral (<strong>${(p.rakeDeg || 0).toFixed(1)}°</strong>) memudahkan fabrikasi acuan/cetakan 3D dan analisis asas.`;

  const taperTxt = (p.tipTaper || 1.0) < 0.90
    ? `Kuncupan hujung tirus (<strong>${(p.tipTaper || 1.0).toFixed(2)}×</strong>) mendekati profil <em>Minimum-Induced-Loss</em> untuk mengurangkan pusaran hujung.`
    : ((p.tipTaper || 1.0) > 1.08
      ? `Hujung lebar gaya <em>Bullnose</em> (<strong>${(p.tipTaper || 1.0).toFixed(2)}×</strong>) memaksimumkan tujahan pada diameter terhad dengan kos arus lebih tinggi.`
      : `Kuncupan hujung seimbang (<strong>${(p.tipTaper || 1.0).toFixed(2)}×</strong>) bersama Washout <strong>${p.washoutDeg.toFixed(1)}°</strong> mengawal sudut serangan di hujung bilah.`);

  const structTxt = `Bahan <strong>${m.materialName}</strong> (${m.isTropical ? 'Mod Iklim Tropika >80% RH' : 'Mod 50% RH'}) menghasilkan Faktor Keselamatan <strong>SF = ${m.structuralSF.toFixed(1)}</strong> dengan had imbangan ISO G 6.3 <strong>≤ ${m.isoG63_tipMg.toFixed(2)} mg</strong> di hujung bilah.`;

  return `<div class="intent-box">
    <h3>Profil Niat Reka Bentuk Anda (Design Intent Summary)</h3>
    <ul>
      <li><strong>Misi Penerbangan:</strong> ${missionText}</li>
      <li><strong>Strategi Aerodinamik &amp; Akustik:</strong> ${sweepTxt} ${taperTxt}</li>
      <li><strong>Strategi Struktur &amp; Bahan:</strong> ${rakeTxt} ${structTxt}</li>
      <li><strong>Kesediaan Makmal &amp; CFD:</strong> Eksport <em>STEP Multi-Body</em> memisahkan Hab dan setiap Bilah (TE min ${p.teMin} mm) supaya mudah diubah suai dalam SolidWorks/ANSYS.</li>
    </ul>
  </div>`;
}

// Penjana Audit Niat Reka Bentuk vs. Realiti Fizik (Kad Hijau/Merah Dinamik)
function buildDesignIntentAuditHTML(p, d, m) {
  const cards = [];
  const pdRatio = p.pitchIn / Math.max(1, p.diameterIn);

  // 1. Audit P/D & Hover Stall
  if (p.flightSpeed <= 0.5 && pdRatio > 0.85) {
    cards.push(`<div class="card-bad"><h4>⚠ Nisbah Pitch/Diameter Agresif (P/D = ${pdRatio.toFixed(2)}) Semasa Hover</h4><p>Pitch tinggi pada kelajuan statik (V<sub>∞</sub> = 0) menyebabkan zon pangkal bilah mengalami <em>stall</em> lebih luas dan menarik arus motor tinggi. Sesuai untuk kelajuan maju pantas, bukan <em>hover</em> lama.</p></div>`);
  } else {
    cards.push(`<div class="card-good"><h4>✓ Padanan Pitch/Diameter Seimbang (P/D = ${pdRatio.toFixed(2)})</h4><p>Sudut pintalan selari dengan mod operasi semasa (α<sub>75%</sub> = ${m.alpha75.toFixed(1)}°), membolehkan zon kerja utama (60%–85%R) beroperasi dalam aliran lancar.</p></div>`);
  }

  // 2. Audit TWR & Misi Dron
  if (m.twr < 2.0) {
    cards.push(`<div class="card-bad"><h4>⚠ Margin Tujahan Terlalu Rendah (TWR = ${m.twr.toFixed(2)}:1)</h4><p>Dron memerlukan TWR ≥ 2.0:1 untuk kawalan stabil apabila ditempuh angin lintang. Naikkan diameter, RPM, atau kurangkan berat dron (AUW).</p></div>`);
  } else {
    cards.push(`<div class="card-good"><h4>✓ Kuasa Angkat &amp; Margin Kawalan Sihat (TWR = ${m.twr.toFixed(2)}:1)</h4><p>Jumlah tujahan ${m.totalDroneThrustGf.toFixed(0)} gf berbanding berat ${p.droneMassG} g memberi margin pemulihan kawalan yang selamat.</p></div>`);
  }

  // 3. Audit Geometri Lanjutan (Sweep / Tip Mach / Material)
  if (m.tipMach > 0.65) {
    cards.push(`<div class="card-bad"><h4>⚠ Hujung Bilah Mendekati Rejim Transonik (M<sub>tip</sub> = ${m.tipMach.toFixed(3)})</h4><p>Seretan gelombang dan bunyi tonal meningkat mendadak melebihi M = 0.65. Pertimbangkan menurunkan RPM, membesarkan diameter, atau menambah <em>Sweep</em> hujung.</p></div>`);
  } else if (p.sweepAmp >= 4.0) {
    cards.push(`<div class="card-good"><h4>✓ Strategi Akustik &amp; Mach Aktif (Sweep ${p.sweepAmp.toFixed(1)} mm, M<sub>tip</sub> = ${m.tipMach.toFixed(3)})</h4><p>Sapuan hujung (~${(m.tipSweepDeg || 0).toFixed(1)}°) melemahkan bunyi tonal BPF dan mengekalkan aliran subsonik selesa di bawah had M = 0.65.</p></div>`);
  } else {
    cards.push(`<div class="card-good"><h4>✓ Rejim Aliran Subsonik Selamat (M<sub>tip</sub> = ${m.tipMach.toFixed(3)})</h4><p>Kelajuan hujung (${m.uTip.toFixed(1)} m/s) jauh di bawah had kebolehmampatan kritikal (0.65), mengelakkan kerugian seretan gelombang.</p></div>`);
  }

  // 4. Audit Bahan, Kelembapan Tropika & Struktur
  if (m.structuralSF < m.minSF) {
    cards.push(`<div class="card-bad"><h4>⚠ Faktor Keselamatan Struktur Tidak Mencukupi (SF = ${m.structuralSF.toFixed(1)} &lt; ${m.minSF})</h4><p>Tegasan emparan pangkal (${m.rootCentrifugalStressMpa.toFixed(1)} MPa) melebihi had selamat bagi ${m.materialShort}. Naik taraf ke PA612-CF30/CFRP atau turunkan RPM.</p></div>`);
  } else {
    cards.push(`<div class="card-good"><h4>✓ Integriti Struktur &amp; Bahan Terjamin (SF = ${m.structuralSF.toFixed(1)})</h4><p>${m.materialShort} ${m.isTropical ? '(dengan <em>derating</em> kelembapan tropika >80% RH)' : ''} mampu menampung tegasan emparan ${m.rootCentrifugalStressMpa.toFixed(1)} MPa dengan margin selamat.</p></div>`);
  }

  return `<div class="grid-2">${cards.join('')}</div>`;
}

export function buildHTMLReport(p, d, m, quad = null) {
  const timestamp = new Date().toLocaleString('ms-MY');
  const afName = (AIRFOIL_DB[p.airfoilType] || AIRFOIL_DB.clarkY).name;
  const diagHTML = (!m.diagnostics || m.diagnostics.length === 0)
    ? `<div class="ok-box">✓ Reka Bentuk Seimbang — Semua parameter aerodinamik, kebolehmampatan, dan nisbah tujahan-berat (TWR) berada dalam julat operasi selamat.</div>`
    : m.diagnostics.map((item) => `<div class="${item.level === 'error' ? 'err-box' : 'warn-box'}">${item.level === 'error' ? '⛔' : '⚠'} ${item.text}</div>`).join('');

  const minCellMm = d.enableDuct ? (d.tipClearance / 3).toFixed(2) : (m.diameterMm / 250).toFixed(2);
  const nRev = (p.rpm / 60).toFixed(2);
  const dMeters = (m.diameterMm / 1000).toFixed(4);
  const rMeters = (m.rTip / 1000).toFixed(4);
  const usableWh = (m.packVoltage * (p.batteryMah / 1000) * 0.80).toFixed(1);
  const drM = (m.span / 1000) / m.stations.length;

  // Jadual Penuh 20 Stesen BEMT dengan Bar Mikro & Sorotan Puncak/Stall
  const maxDT = Math.max(1, ...m.stations.map((s) => s.dTdr));
  let peakIdx = 0;
  m.stations.forEach((s, idx) => { if (s.dTdr > m.stations[peakIdx].dTdr) peakIdx = idx; });

  let sumDT = 0, sumDQ = 0;
  const full20RowsHTML = m.stations.map((s, idx) => {
    const dTseg = s.dTdr * drM;
    const dQseg = s.dQdr * drM;
    sumDT += dTseg;
    sumDQ += dQseg;
    const barW = Math.max(2, (s.dTdr / maxDT) * 100).toFixed(0);
    const isPeak = idx === peakIdx;
    const rowCls = isPeak ? 'row-peak' : (s.stalled ? 'row-stall' : '');
    const badge = isPeak
      ? '<span class="tag-peak">Puncak</span>'
      : (s.stalled ? '<span class="tag-warn">Stall</span>' : '<span class="tag-ok">Lancar</span>');
    return `<tr class="${rowCls}">
      <td>${idx + 1}</td>
      <td><strong>${Math.round(s.rOverR * 100)}%</strong> (${s.rMm.toFixed(1)})</td>
      <td>${s.chordMm.toFixed(1)}</td>
      <td>${s.betaDeg.toFixed(1)}°</td>
      <td>${s.phiDeg.toFixed(1)}°</td>
      <td><strong>${s.alphaDeg.toFixed(1)}°</strong></td>
      <td>${Math.round(s.Re).toLocaleString()}</td>
      <td>${s.cl.toFixed(2)} / ${s.cd.toFixed(3)}</td>
      <td>${s.F.toFixed(2)}</td>
      <td style="min-width:105px;">
        <div class="micro-wrap"><div class="micro-bar" style="width:${barW}%"></div><span>${s.dTdr.toFixed(1)}</span></div>
      </td>
      <td>${badge}</td>
    </tr>`;
  }).join('');

  const fmOrEtaCalc = m.figureOfMerit !== null
    ? `FM = T<sup>1.5</sup> / (P<sub>shaft</sub> · √(2·ρ·A)) = ${m.totalThrustN.toFixed(2)}<sup>1.5</sup> / (${m.shaftPowerW.toFixed(1)} · √(2 × ${m.rho.toFixed(3)} × ${m.discArea.toFixed(4)})) = <span class="mono">${(m.figureOfMerit * 100).toFixed(1)}%</span> (Mod Hover)`
    : `η<sub>prop</sub> = (T · V<sub>∞</sub>) / P<sub>shaft</sub> = (${m.totalThrustN.toFixed(2)} × ${p.flightSpeed.toFixed(1)}) / ${m.shaftPowerW.toFixed(1)} = <span class="mono">${(m.propEff * 100).toFixed(1)}%</span> (Mod Terbang Maju / Mendaki)`;

  const vInfContextNote = p.flightSpeed > 0.5
    ? `<div class="info-box"><strong>Nota Fizik Terbang Maju (V<sub>∞</sub> = ${p.flightSpeed.toFixed(1)} m/s):</strong> Apabila dron bergerak atau mendaki laju, udara masuk lebih cepat secara paksi lalu membesarkan sudut aliran (φ). Ini mengecilkan sudut serangan efektif (α = β − φ) dan menurunkan daya tujahan berbanding semasa <em>hover</em> (V<sub>∞</sub> = 0).</div>`
    : '';

  // Bar Penanda Aras Industri (Sanity Check Gauges)
  const fmVal = m.figureOfMerit !== null ? m.figureOfMerit * 100 : (m.propEff || 0) * 100;
  const fmLabel = m.figureOfMerit !== null ? 'Figure of Merit (FM)' : 'Kecekapan Propulsif';
  const gaugesHTML = `
    ${buildGaugeHTML('Nisbah Tujahan-Berat (TWR)', `${m.twr.toFixed(2)}:1`, (m.twr / 6) * 100, '#ef4444 0%, #f59e0b 28%, #10b981 42%, #10b981 100%', 'Sasaran selamat: ≥ 2.0:1 (Cruiser), ≥ 4.0:1 (FPV)')}
    ${buildGaugeHTML('Kecekapan Tujahan (gf/W)', `${m.effGfPerW.toFixed(2)} gf/W`, (m.effGfPerW / 12) * 100, '#f59e0b 0%, #3b82f6 35%, #10b981 70%, #10b981 100%', 'FPV 5": 3–6 gf/W | Long-Range 7"–10": 6–12+ gf/W')}
    ${buildGaugeHTML(fmLabel, `${fmVal.toFixed(1)}%`, fmVal, '#ef4444 0%, #f59e0b 45%, #10b981 60%, #10b981 100%', 'Julat aerodinamik sihat: 55% – 78%')}
    ${buildGaugeHTML('Tip Mach Number (M_tip)', `M = ${m.tipMach.toFixed(3)}`, (m.tipMach / 0.85) * 100, '#10b981 0%, #10b981 68%, #f59e0b 78%, #ef4444 86%', 'Had selamat industri: < 0.65 (elak bunyi & seretan gelombang)')}
  `;

  const statusShort = (!m.diagnostics || m.diagnostics.length === 0)
    ? '<span style="color:#059669">✓ SEIMBANG</span>'
    : (m.diagnostics.some((x) => x.level === 'error') ? '<span style="color:#dc2626">⛔ PERLU SEMAKAN</span>' : '<span style="color:#d97706">⚠ AMARAN RINGAN</span>');

  // Bina Bahagian 8: Pengesahan Kawalan Quadcopter & Kestabilan PID (Tab 3)
  const hoverUDefault = m.thrustGf > 1 ? Math.sqrt(((p.droneMassG || 650) / 4) / m.thrustGf) : 1.5;
  const qData = quad || {
    testedInTab3: false,
    throttlePct: Math.min(100, Math.round(hoverUDefault * 100)),
    pitchPct: 0,
    rollPct: 0,
    yawPct: 0,
    hoverThrottlePct: hoverUDefault * 100,
    headroomPct: Math.max(0, 100 - hoverUDefault * 100),
    fcEnabled: true,
    windMs: 0,
    rollErrDeg: 0,
    saturated: hoverUDefault > 1.0,
    isFreeFall: false,
    statusText: hoverUDefault > 1.0 ? 'TWR TIDAK MENCUKUPI' : 'HOVER PEGUN (LALAI)',
    totalThrustGf: m.thrustGf * Math.min(1, hoverUDefault) ** 2 * 4,
    weightGf: p.droneMassG || 650,
    motors: [0, 1, 2, 3].map((idx) => {
      const u = Math.min(1, hoverUDefault);
      const isCW = idx === 0 || idx === 3;
      return {
        id: `M${idx + 1}`,
        posLabel: ['Depan-Kiri', 'Depan-Kanan', 'Blkg-Kiri', 'Blkg-Kanan'][idx],
        dir: isCW ? 'CW' : 'CCW',
        u,
        rawU: hoverUDefault,
        rpm: p.rpm * u,
        thrustGf: m.thrustGf * (u * u)
      };
    })
  };

  const qHeadroomOk = qData.headroomPct >= 20 && !qData.saturated && !qData.isFreeFall;
  const qVerdictCls = (qData.saturated || qData.isFreeFall || !qData.fcEnabled)
    ? 'err-box'
    : (qHeadroomOk ? 'ok-box' : 'warn-box');
  const qVerdictText = qData.isFreeFall
    ? `⛔ AMARAN JATUH BEBAS: Rekod diambil pada Throttle ${qData.throttlePct}% (motor mati / tiada daya angkat). Flight Controller (PID) tidak mempunyai tork kawalan tanpa putaran asas rotor.`
    : (!qData.fcEnabled
      ? `⛔ FLIGHT CONTROLLER DIMATIKAN (FC: OFF): Tanpa gelung maklum balas PID, quadcopter bersifat tidak stabil secara semula jadi (ralat olengan semasa ${qData.rollErrDeg.toFixed(1)}°).`
      : (qData.saturated
        ? `⛔ KETEPUSAN MOTOR (UPPER-END SATURATION): Salah satu motor telah mencecah 100% had RPM semasa ujian (Angin ${qData.windMs.toFixed(1)} m/s, Throttle ${qData.throttlePct}%). Tingkatkan TWR propeller di Tab 1 atau kekalkan Throttle di bawah 80% untuk mengekalkan ruang kawalan PID.`
        : (qHeadroomOk
          ? `✓ PENGESAHAN KAWALAN LULUS: Propeller ini menyediakan ruang kawalan (Headroom) sebanyak +${qData.headroomPct.toFixed(0)}% di atas titik hover (${qData.hoverThrottlePct.toFixed(0)}%), mencukupi bagi Flight Controller (PID) menstabilkan dron terhadap angin lintang tanpa risiko ketepuan motor.`
          : `⚠ MARGIN KAWALAN SEMPIT: Throttle hover (${qData.hoverThrottlePct.toFixed(0)}%) meninggalkan headroom hanya +${qData.headroomPct.toFixed(0)}% (<20%). Dron berisiko mengalami ketepuan motor apabila ditempuh angin lintang kencang atau semasa mendaki.`)));

  const qMotorRowsHTML = (qData.motors || []).map((mot) => {
    const pct = Math.min(100, Math.round(mot.u * 100));
    const st = mot.u < 0.02 ? 'MATI' : (mot.rawU > 1.0 ? '<strong style="color:#dc2626;">TEPU 100%</strong>' : 'Normal');
    return `<tr>
      <td><strong>${mot.id}</strong> (${mot.posLabel})</td>
      <td>${mot.dir}</td>
      <td>${Math.round(mot.rpm).toLocaleString()} RPM</td>
      <td>${mot.thrustGf.toFixed(0)} gf</td>
      <td>${pct}%</td>
      <td>${st}</td>
    </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Lengkap Reka Bentuk Propeller Dron ${m.propCode}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 960px; margin: 20px auto; padding: 0 22px 48px; line-height: 1.55; background: #fff; font-size: 12.8px; }
    .hero { background: linear-gradient(135deg, #0f172a, #1d4ed8); color: #fff; border-radius: 12px; padding: 20px 24px; margin-bottom: 16px; }
    .hero h1 { font-size: 20px; margin: 0 0 4px; color: #fff; }
    .hero .meta { font-size: 12px; color: #dbeafe; margin: 0; }
    .print-btn { float: right; background: #fff; color: #1d4ed8; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 12px; }
    .print-btn:hover { background: #eff6ff; }
    .kpi-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; text-align: center; }
    .kpi-card .k-lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-card .k-val { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    h2 { font-size: 13.5px; margin-top: 22px; padding-bottom: 4px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; }
    h3 { font-size: 12.8px; margin: 12px 0 5px; color: #0f172a; }
    p { margin: 5px 0 9px; }
    ul, ol { margin: 5px 0 10px; padding-left: 20px; }
    li { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .row-peak td { background: #eff6ff !important; font-weight: 600; }
    .row-stall td { background: #fef2f2 !important; }
    .row-sum td { background: #f1f5f9 !important; font-weight: 800; border-top: 2px solid #64748b; }
    .micro-wrap { position: relative; background: #f1f5f9; border-radius: 3px; padding: 1px 5px; overflow: hidden; }
    .micro-bar { position: absolute; left: 0; top: 0; bottom: 0; background: #bfdbfe; z-index: 0; }
    .micro-wrap span { position: relative; z-index: 1; font-weight: 700; color: #0f172a; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 13px; }
    .card h4 { margin: 0 0 4px; font-size: 12.2px; color: #1d4ed8; }
    .gauge-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .gauge-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; }
    .gauge-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; }
    .gauge-bar { position: relative; height: 10px; border-radius: 99px; }
    .gauge-pin { position: absolute; top: -3px; width: 4px; height: 16px; background: #0f172a; border: 1.5px solid #fff; border-radius: 2px; transform: translateX(-50%); }
    .gauge-hint { font-size: 10px; color: #64748b; margin-top: 4px; }
    .bridge { font-style: italic; color: #475569; border-left: 3px solid #94a3b8; padding-left: 10px; margin: 8px 0 12px; font-size: 12.1px; }
    .intent-box { background: linear-gradient(135deg, #eff6ff, #f8fafc); border: 1.5px solid #93c5fd; border-left: 5px solid #1d4ed8; border-radius: 8px; padding: 11px 14px; margin: 10px 0 12px; font-size: 12px; }
    .intent-box h3 { margin: 0 0 6px; color: #1e3a8a; font-size: 12.6px; }
    .read-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 8px 12px; border-radius: 6px; margin: 4px 0 12px; font-size: 11.7px; color: #1e3a8a; }
    .card-bad { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 13px; }
    .card-bad h4 { margin: 0 0 4px; font-size: 12.1px; color: #b91c1c; }
    .card-good { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 13px; }
    .card-good h4 { margin: 0 0 4px; font-size: 12.1px; color: #047857; }
    .do-dont-acc { margin-top: 12px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 10px 14px; break-inside: avoid; }
    .do-dont-acc summary { cursor: pointer; font-weight: 800; font-size: 12.6px; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.3px; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .do-dont-acc summary::-webkit-details-marker { display: none; }
    .do-dont-acc summary::after { content: "▸ Klik untuk Buka"; font-size: 11px; font-weight: 700; color: #64748b; text-transform: none; white-space: nowrap; }
    .do-dont-acc[open] summary::after { content: "▾ Tutup"; }
    .acc-body { margin-top: 10px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
    .calc-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; background: #e2e8f0; padding: 1px 4px; border-radius: 3px; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .info-box { background: #eff6ff; border-left: 4px solid #2563eb; color: #1e3a8a; padding: 8px 12px; border-radius: 4px; margin-top: 8px; font-size: 12px; }
    .tag-ok { background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .tag-peak { background: #dbeafe; color: #1d4ed8; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .tag-warn { background: #fee2e2; color: #991b1b; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .svg-wrap { margin: 10px 0; break-inside: avoid; }
    .page-break { page-break-before: always; }
    @media print {
      .print-btn { display: none; }
      body { margin: 0; padding: 0; font-size: 10.5pt; }
      .hero { background: #0f172a !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .gauge-bar, .micro-bar, .row-peak td, .row-stall td, .read-box, .intent-box, .card-bad, .card-good { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card, .calc-box, .study-box, .svg-wrap { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <h1>Laporan Kejuruteraan Propeller Dron (UAV) &amp; Panduan Pembelajaran CFD</h1>
    <p class="meta">Dijana pada: ${timestamp} &nbsp;|&nbsp; Kod Industri: <strong>${m.propCode}</strong> &nbsp;|&nbsp; ${p.rpm.toLocaleString()} RPM, V<sub>∞</sub> = ${p.flightSpeed.toFixed(1)} m/s</p>
  </div>

  <!-- KAD RINGKASAN EKSEKUTIF -->
  <div class="kpi-grid">
    <div class="kpi-card"><div class="k-lbl">Kod Industri</div><div class="k-val">${m.propCode.split(' ')[0]}</div></div>
    <div class="kpi-card"><div class="k-lbl">Tujahan (1 Prop)</div><div class="k-val">${m.thrustGf.toFixed(0)} gf</div></div>
    <div class="kpi-card"><div class="k-lbl">Kecekapan</div><div class="k-val">${m.effGfPerW.toFixed(2)} gf/W</div></div>
    <div class="kpi-card"><div class="k-lbl">TWR Dron</div><div class="k-val">${m.twr.toFixed(2)}:1</div></div>
    <div class="kpi-card"><div class="k-lbl">${m.isHoverMode ? 'Anggaran Hover' : 'Masa Terbang'}</div><div class="k-val">${m.estHoverMin.toFixed(1)} min</div></div>
    <div class="kpi-card"><div class="k-lbl">Status</div><div class="k-val" style="font-size:11.5px;">${statusShort}</div></div>
  </div>

  <!-- BAHAGIAN 1: NIAT & FALSAFAH REKA BENTUK -->
  <h2>1. Niat Reka Bentuk (Design by Intent) &amp; Falsafah Geometri Propeller</h2>
  ${buildDesignIntentHTML(p, d, m)}
  <p>Propeller dron ialah <strong>sayap kapal terbang kecil yang berputar pada kelajuan tinggi</strong>. Empat prinsip fizikal di bawah menerangkan <em>mengapa</em> setiap tetapan geometri dalam aplikasi ini wujud:</p>
  <div class="grid-2">
    <div class="card">
      <h4>1.1 Penjanaan Tujahan &amp; Tork</h4>
      <p>Apabila bilah membelah udara, profil aerofoil menjana daya angkat (<em>Lift</em>) ke atas sebagai <strong>Daya Tujahan (Thrust)</strong>, manakala seretan (<em>Drag</em>) menghasilkan <strong>Tork (Torque)</strong> yang dilawan oleh motor elektrik.</p>
    </div>
    <div class="card">
      <h4>1.2 Mengapa Bilah Mesti Berpintal (Twist)</h4>
      <p>Hujung bilah bergerak jauh lebih laju (<em>U = ω·r</em>) berbanding pangkal. Pintalan hiperbolik <em>β(r) = arctan(Pitch / 2πr)</em> mengekalkan sudut serangan (α) dalam zon lancar sepanjang rentang bilah.</p>
    </div>
    <div class="card">
      <h4>1.3 Mengapa Pangkal Tebal &amp; Hujung Nipis</h4>
      <p>Pangkal menanggung beban lenturan dan daya emparan tertinggi (tebal 11%–16%). Hujung bergerak paling laju dan mesti nipis (6%–8%) untuk meminimumkan seretan serta mengelakkan had bunyi (<em>Tip Mach</em>).</p>
    </div>
    <div class="card">
      <h4>1.4 Trade-Off Saiz, Pitch &amp; Bilangan Bilah</h4>
      <p><strong>Diameter besar + 2 bilah + RPM rendah</strong> paling cekap (gf/W tinggi) untuk <em>long-range</em>. <strong>Diameter kecil + 3–4 bilah + Pitch tinggi</strong> memberi pecutan tork tangkas (FPV), tetapi penggunaan arus lebih tinggi.</p>
    </div>
  </div>
  <div class="svg-wrap">${buildBladeSchematicSVG(p, m)}</div>

  <!-- BAHAGIAN 2: GLOSARI -->
  <h2 class="page-break">2. Kamus Aerodinamik Propeller "Dari Sifar" (Definisi &amp; Simbol)</h2>
  <p class="bridge">Sebelum membedah graf dan jadual pengiraan, jadual di bawah merumuskan makna fizikal bagi setiap simbol dan parameter industri yang digunakan dalam laporan ini.</p>
  <table>
    <tr><th style="width:24%">Istilah / Simbol</th><th style="width:76%">Definisi Kejuruteraan &amp; Kepentingannya dalam Reka Bentuk Dron</th></tr>
    <tr><td><strong>Kod Industri (${m.propCode})</strong></td><td>Dua digit pertama = <strong>Diameter</strong> (×0.1"), dua digit kedua = <strong>Pitch</strong> (×0.1"), diikuti bilangan bilah (B) dan arah putaran. Dron wajib menggunakan pasangan <strong>CW</strong> dan <strong>CCW</strong> bagi membatalkan tork tindak balas supaya badan dron stabil.</td></tr>
    <tr><td><strong>Pitch Geometri (inci)</strong></td><td>Jarak teori ke hadapan bagi satu putaran penuh dalam medium pepejal. Pitch tinggi memberi kelajuan puncak tinggi, tetapi memerlukan lebih tork dan mudah <em>stall</em> semasa <em>hover</em>.</td></tr>
    <tr><td><strong>Sweep, Rake &amp; Tip Taper</strong></td><td><strong>Sweep</strong> = lengkungan sapuan hujung bilah untuk melemahkan bunyi tonal &amp; menurunkan Mach efektif (M·cosΛ). <strong>Rake</strong> = kecondongan paksi-Z bilah supaya daya emparan mengimbangi daya lenturan tujahan. <strong>Tip Taper</strong> = kuncupan hujung bilah (tirus untuk cekap, lebar untuk tujahan maksimum). <strong>Washout</strong> mengurangkan sudut hujung bagi elak <em>tip stall</em>.</td></tr>
    <tr><td><strong>Halaju Aruhan (v<sub>i</sub>)</strong></td><td>Kelajuan udara yang disedut ke bawah (<em>downwash</em>) oleh putaran propeller itu sendiri walaupun dron sedang terapung pegun (<em>hover</em>, V<sub>∞</sub> = 0).</td></tr>
    <tr><td><strong>Sudut Aliran (φ) &amp; AoA (α)</strong></td><td><strong>φ</strong> = sudut angin relatif hasil gabungan <em>U</em> dan <em>(V<sub>∞</sub> + v<sub>i</sub>)</em>. <strong>Sudut Serangan (α = β − φ)</strong> ialah sudut antara kord bilah dan angin relatif. Jika α melebihi had (~12°–14°), aliran terpisah dan berlaku <strong>Stall</strong>.</td></tr>
    <tr><td><strong>Nombor Reynolds (Re)</strong></td><td>Nisbah daya inersia kepada kelikatan (<em>Re = ρWc/μ</em>). Propeller dron beroperasi pada <em>Low-Re</em> (30k–150k), memerlukan aerofoil khusus seperti Clark Y atau Eppler E63.</td></tr>
    <tr><td><strong>Tip Mach (M<sub>tip</sub>) &amp; Prandtl (F)</strong></td><td><strong>M<sub>tip</sub></strong> = nisbah laju hujung bilah kepada kelajuan bunyi (had selamat &lt; 0.65). <strong>Faktor Prandtl (F)</strong> mengukur kehilangan angkatan di hujung bilah akibat pusaran hujung (<em>tip vortex</em>).</td></tr>
    <tr><td><strong>gf/W, FM &amp; η<sub>prop</sub></strong></td><td><strong>gf/W</strong> = gram tujahan per Watt elektrik. <strong>Figure of Merit (FM)</strong> = kecekapan aerodinamik semasa <em>hover</em> (baik: 55%–78%). <strong>η<sub>prop</sub></strong> = kecekapan semasa terbang maju (V<sub>∞</sub> &gt; 0).</td></tr>
    <tr><td><strong>C<sub>T</sub>, C<sub>P</sub>, J &amp; TWR</strong></td><td><strong>C<sub>T</sub></strong> (Pekali Tujahan), <strong>C<sub>P</sub></strong> (Pekali Kuasa), dan <strong>J</strong> (<em>Advance Ratio</em>) membolehkan perbandingan adil antara saiz berbeza. <strong>TWR</strong> = nisbah jumlah tujahan semua rotor kepada berat dron (selamat ≥ 2.0:1).</td></tr>
  </table>

  <!-- BAHAGIAN 3: VISUALISASI GRAF ANALITIKAL -->
  <h2 class="page-break">3. Membaca Peta Kesihatan Propeller (Graf Vektor &amp; Panduan Bacaan)</h2>
  <p class="bridge">Dengan istilah asas yang kini jelas, mari kita lihat bagaimana niat reka bentuk anda diterjemahkan kepada taburan beban sepanjang bilah (Graf 1), profil sudut aerodinamik (Graf 2), dan kelakuan kelajuan motor (Graf 3).</p>
  <div class="svg-wrap">${buildSpanLoadSVG(m)}</div>
  <div class="read-box"><strong>Cara Membaca Graf 1:</strong> Perhatikan 3 zon warna di bahagian atas. Zon Pangkal (kelabu) menyumbang tujahan kecil tetapi menanggung beban struktur; Zon Kerja Utama 60%–85%R (hijau) ialah "enjin" sebenar propeller; manakala di Zon Tip Loss &gt;90%R (merah muda), garisan Prandtl <em>F</em> menjunam akibat pusaran hujung dan mengheret <em>dT/dr</em> turun.</div>
  <div class="svg-wrap">${buildAnglesSVG(p, m)}</div>
  <div class="read-box"><strong>Cara Membaca Graf 2:</strong> Garisan oren ialah sudut serangan sebenar (<em>α = β − φ</em>). Mana-mana bahagian di atas garisan putus-putus merah mengalami <em>stall</em>. <em>Root stall</em> di pangkal (&lt;45%R) semasa <em>hover</em> adalah normal, tetapi pastikan zon kerja utama (60%–90%R) sentiasa berada di bawah garisan merah.</div>
  <div class="svg-wrap">${buildRpmSweepSVG(p, d, m)}</div>
  <div class="read-box"><strong>Cara Membaca Graf 3 (Hukum Afiniti):</strong> Apabila RPM meningkat, Tujahan (biru) naik secara kuadratik (<em>T ∝ N²</em>) tetapi Kuasa (oren) melonjak secara kubik (<em>P ∝ N³</em>). Akibatnya, Kecekapan gf/W (hijau) <em>sentiasa menurun</em> apabila motor dipaksa berputar terlalu laju.</div>

  <!-- BAHAGIAN 4: JADUAL PENUH 20 STESEN BEMT -->
  <h2 class="page-break">4. Jadual Penuh 20 Stesen BEMT (Integrasi Sepanjang Bilah)</h2>
  <p>Baris <strong>biru</strong> menandakan puncak penjanaan daya tujahan tempatan (<em>dT/dr</em>), manakala baris <strong>merah muda</strong> menandakan zon <em>stall</em> (biasa di pangkal bilah semasa <em>hover</em>). Jumlah integrasi di baris terakhir menyamai daya tujahan keseluruhan propeller:</p>
  <table>
    <tr>
      <th>#</th><th>r/R (mm)</th><th>Kord (mm)</th><th>β (°)</th><th>φ (°)</th><th>α (°)</th>
      <th>Reynolds</th><th>C<sub>L</sub> / C<sub>D</sub></th><th>Prandtl F</th><th>dT/dr (N/m)</th><th>Status</th>
    </tr>
    ${full20RowsHTML}
    <tr class="row-sum">
      <td colspan="9" style="text-align:right;">JUMLAH INTEGRASI 20 SEGMEN BILAH (Δr = ${(drM * 1000).toFixed(2)} mm/segmen):</td>
      <td colspan="2">T<sub>bilah</sub> = ${sumDT.toFixed(2)} N | Q = ${sumDQ.toFixed(4)} N·m</td>
    </tr>
    ${m.ductLipThrustN > 0.001 ? `<tr class="row-peak">
      <td colspan="9" style="text-align:right;">+ BONUS SEDUTAN INLET LIP DUCT (Prop Guard):</td>
      <td colspan="2">+${m.ductLipThrustN.toFixed(2)} N &nbsp;→&nbsp; <strong>Jumlah T = ${m.totalThrustN.toFixed(2)} N</strong></td>
    </tr>` : ''}
  </table>

  <!-- BAHAGIAN 5: PENGIRAAN LANGKAH DEMI LANGKAH & GERAK HATI JURUTERA -->
  <h2 class="page-break">5. Pengiraan Langkah demi Langkah &amp; Penanda Aras Industri</h2>
  <div class="calc-box">
    <p><strong>a) Kinematik &amp; Kebolehmampatan (Altitud ${p.altitudeM} m, ρ = ${m.rho.toFixed(3)} kg/m³, c<sub>sound</sub> = ${m.speedOfSound.toFixed(1)} m/s):</strong><br/>
      ω = 2π(${p.rpm})/60 = <span class="mono">${m.omega.toFixed(2)} rad/s</span> (n = ${nRev} rev/s) &nbsp;|&nbsp;
      U<sub>tip</sub> = ω·R = <span class="mono">${m.uTip.toFixed(1)} m/s</span> &nbsp;|&nbsp;
      M<sub>tip</sub> = <span class="mono">${m.tipMach.toFixed(3)}</span></p>
    <p><strong>b) Tujahan, Kuasa &amp; Kecekapan (${afName}, ${d.enableDuct ? `Duct Aktif Gap ${d.tipClearance}mm` : 'Open Rotor'}):</strong><br/>
      T = <span class="mono">${m.totalThrustN.toFixed(2)} N (${m.thrustGf.toFixed(0)} gf)</span> &nbsp;|&nbsp;
      Q = <span class="mono">${m.totalTorqueNm.toFixed(4)} N·m</span> &nbsp;|&nbsp;
      P<sub>shaft</sub> = Q·ω = <span class="mono">${m.shaftPowerW.toFixed(1)} W</span> &nbsp;|&nbsp;
      P<sub>elec</sub> (η80%) = <span class="mono">${m.elecPowerW.toFixed(1)} W</span><br/>
      Kecekapan = T<sub>gf</sub> / P<sub>elec</sub> = <span class="mono">${m.effGfPerW.toFixed(2)} gf/W</span> &nbsp;|&nbsp; ${fmOrEtaCalc}</p>
    <p><strong>c) Pekali Tak Berdimensi (D = ${dMeters} m) &amp; Sistem Kuasa (${p.rotorCount} Rotor, ${p.droneMassG}g, ${p.batteryCells}S ${p.batteryMah}mAh):</strong><br/>
      C<sub>T</sub> = <span class="mono">${m.ct.toFixed(4)}</span> &nbsp;|&nbsp;
      C<sub>P</sub> = <span class="mono">${m.cp.toFixed(4)}</span> &nbsp;|&nbsp;
      J = <span class="mono">${m.advanceRatioJ.toFixed(3)}</span> &nbsp;|&nbsp;
      TWR = <span class="mono">${m.twr.toFixed(2)}:1</span> &nbsp;|&nbsp;
      Arus = <span class="mono">${m.currentPerMotorA.toFixed(1)} A/motor</span> &nbsp;|&nbsp;
      ${m.isHoverMode ? 'Hover' : 'Masa Terbang'} (80% DoD, ${usableWh} Wh) = <span class="mono">${m.estHoverMin.toFixed(1)} min</span></p>
  </div>

  <h3>Jadual Penukaran Dwi-Konvensyen (Propeller UIUC vs. Rotorcraft NASA / Leishman)</h3>
  <p>Supaya pelajar tidak keliru apabila membandingkan laporan ini dengan pangkalan data terowong angin UIUC atau buku teks helikopter (Leishman / NASA):</p>
  <table>
    <tr><th>Kuantiti Fizikal</th><th>Konvensyen Propeller / UIUC (Digunakan Webapp)</th><th>Konvensyen Rotorcraft / NASA</th><th>Hubungan Penukaran Tepat</th></tr>
    <tr><td>Nisbah Aliran</td><td><strong>J = ${m.advanceRatioJ.toFixed(3)}</strong> (V<sub>∞</sub> / nD)</td><td><strong>λ<sub>c</sub> = ${m.lambdaC.toFixed(4)}</strong> (V<sub>∞</sub> / ΩR)</td><td>λ<sub>c</sub> = J / π</td></tr>
    <tr><td>Pekali Tujahan</td><td><strong>C<sub>T,prop</sub> = ${m.ct.toFixed(4)}</strong> (T / ρn²D⁴)</td><td><strong>C<sub>T,rotor</sub> = ${m.ctRotor.toFixed(5)}</strong> (T / ρA(ΩR)²)</td><td>C<sub>T,rotor</sub> = (4/π³) · C<sub>T,prop</sub></td></tr>
    <tr><td>Pekali Kuasa</td><td><strong>C<sub>P,prop</sub> = ${m.cp.toFixed(4)}</strong> (P / ρn³D⁵)</td><td><strong>C<sub>P,rotor</sub> = ${m.cpRotor.toFixed(5)}</strong> (P / ρA(ΩR)³)</td><td>C<sub>P,rotor</sub> = (4/π⁴) · C<sub>P,prop</sub></td></tr>
    <tr><td>Pekali Tork</td><td><strong>C<sub>Q,prop</sub> = ${m.cq.toFixed(4)}</strong> (Q / ρn²D⁵)</td><td><strong>C<sub>Q,rotor</sub> = ${m.cqRotor.toFixed(5)}</strong> (Q / ρA(ΩR)²R)</td><td>C<sub>P,prop</sub> = 2π·C<sub>Q,prop</sub> | C<sub>P,rotor</sub> = C<sub>Q,rotor</sub></td></tr>
  </table>

  <h3>Semakan Struktur, Bahan (${m.materialShort}) &amp; Imbangan Dinamik ISO 21940-11</h3>
  <table>
    <tr><th>Parameter Struktur &amp; Imbangan</th><th>Nilai Dikira</th><th>Nota Kejuruteraan &amp; Keselamatan Makmal</th></tr>
    <tr><td>Bahan &amp; Kondisi Persekitaran</td><td><strong>${m.materialName}</strong></td><td>${m.isTropical ? 'Mod Iklim Tropika / Lembap (&gt;80% RH) aktif — penurunan kekuatan/kekakuan Nylon diambil kira.' : 'Mod 23°C / 50% RH piawai.'}</td></tr>
    <tr><td>Kekuatan &amp; Modulus Efektif</td><td><strong>${m.effStrengthMpa.toFixed(1)} MPa</strong> | ${m.effModulusGpa.toFixed(2)} GPa</td><td>Kekuatan reka bentuk selepas <em>derating</em> kelembapan.</td></tr>
    <tr><td>Tegasan Emparan Pangkal (σ<sub>cf</sub>)</td><td><strong>${m.rootCentrifugalStressMpa.toFixed(2)} MPa</strong></td><td>Formula konservatif: σ<sub>cf</sub> = ½ ρ<sub>m</sub> V<sub>tip</sub>² [1 − (r<sub>hub</sub>/R)²].</td></tr>
    <tr><td>Faktor Keselamatan Statik (SF)</td><td><strong>SF = ${m.structuralSF.toFixed(1)}</strong> (Had Min: ${m.minSF.toFixed(1)})</td><td>${m.structuralSF >= m.minSF ? '<span class="tag-ok">SELAMAT</span> Melepasi had minimum kelas bahan.' : '<span class="tag-warn">KRITIKAL</span> Di bawah had keselamatan; tukar bahan atau turunkan RPM.'}</td></tr>
    <tr><td>Had Imbangan ISO 21940-11 (G 6.3)</td><td><strong>≤ ${m.isoG63_tipMg.toFixed(2)} mg</strong> di hujung bilah</td><td>Anggaran jisim: ${m.estMassG.toFixed(1)} g (U<sub>per</sub> = ${m.isoG63_uPerGmm.toFixed(3)} g·mm). Gred G 2.5 (gimbal/LIDAR): ≤ ${m.isoG25_tipMg.toFixed(2)} mg.</td></tr>
  </table>

  <h3>Penanda Aras Industri (Sanity Check Gauges)</h3>
  <div class="gauge-grid">${gaugesHTML}</div>

  <h3>Audit Niat Reka Bentuk vs. Realiti Fizik (Design Intent Check)</h3>
  <p class="bridge">Semakan automatik ini membandingkan tetapan geometri dan bahan yang anda pilih dengan had fizik sebenar:</p>
  ${buildDesignIntentAuditHTML(p, d, m)}

  <h3>Diagnostik Automatik Enjin BEMT &amp; Struktur</h3>
  ${diagHTML}
  ${vInfContextNote}

  <!-- BAHAGIAN 6: MODEL, ANDAIAN & LIMITASI -->
  <h2 class="page-break">6. Model Matematik, Andaian Fizikal &amp; Limitasi</h2>
  <div class="study-box">
    <p><strong>Enjin BEMT 20-Segmen:</strong> Menyelesaikan keseimbangan <em>dT<sub>BE</sub> = dT<sub>Mom</sub></em> secara berangka (<em>bisection</em> 22 langkah × 3 lelaran <em>a'</em>) dengan Faktor Kehilangan Prandtl (<em>F = F<sub>tip</sub>·F<sub>root</sub></em>).</p>
    <ul>
      <li><strong>Aliran 1D/Kuasi-3D Mantap:</strong> Mengabaikan aliran jejari (<em>spanwise cross-flow</em>), gangguan lengan dron (<em>arm blockage</em>), dan kesan tanah (<em>ground effect</em>).</li>
      <li><strong>Polar Aerofoil Semi-Empirikal:</strong> Menggunakan model analitikal <em>Low-Re</em> + peralihan pasca-<em>stall</em> Viterna (anggaran ralat lazim ±5–12% bagi tujahan dan ±10–20% bagi tork berbanding terowong angin penuh UIUC/XFOIL).</li>
      <li><strong>Kebolehmampatan &amp; Struktur:</strong> Penskalaan Prandtl–Glauert (<em>C<sub>L</sub> / √(1−M²)</em>) diaktifkan secara automatik apabila M &gt; 0.30 (sah sehingga M &lt; 0.72). Semakan struktur merangkumi tegasan emparan pangkal (<em>σ<sub>cf</sub></em>) dan imbangan ISO 21940-11, namun analisis lenturan aeroelastik penuh (FEA) masih perlu dijalankan untuk bilah besar.</li>
    </ul>
  </div>

  <!-- BAHAGIAN 7: PENGESAHAN KAWALAN QUADCOPTER & KESTABILAN PID (TAB 3) -->
  <h2 class="page-break">7. Pengesahan Kawalan Quadcopter &amp; Kestabilan Flight Controller (Tab 3)</h2>
  <p style="font-size:11.8px;color:#475569;margin-top:4px;">
    Bahagian ini menghubungkan prestasi aerodinamik 1 propeller (Tab 1) kepada dinamik sistem 4-rotor X-Frame (2×CW, 2×CCW) dan keupayaan gelung kawalan <strong>Flight Controller (PID)</strong> mengekalkan kestabilan penerbangan.
    ${qData.testedInTab3 ? '<em>(Direkod terus daripada sesi simulasi aktif Tab 3.)</em>' : '<em>(Anggaran automatik pada titik Hover Pegun berdasarkan prestasi Tab 1.)</em>'}
  </p>
  <div class="${qVerdictCls}" style="margin:8px 0 10px 0;">${qVerdictText}</div>
  <table>
    <tr>
      <th>Throttle Hover / Headroom</th>
      <th>Tetapan Ujian (Thr / Pit / Rol / Yaw)</th>
      <th>Flight Controller (PID) &amp; Angin</th>
      <th>Σ Tujahan vs. Berat (AUW)</th>
    </tr>
    <tr>
      <td><strong>${qData.hoverThrottlePct.toFixed(0)}%</strong> / <strong style="color:${qHeadroomOk ? '#059669' : '#d97706'};">+${qData.headroomPct.toFixed(0)}%</strong></td>
      <td>${qData.throttlePct}% / ${qData.pitchPct}% / ${qData.rollPct}% / ${qData.yawPct}%</td>
      <td>FC: <strong>${qData.fcEnabled ? 'ON' : 'OFF'}</strong> | Angin: <strong>${qData.windMs.toFixed(1)} m/s</strong> | θ: ${qData.rollErrDeg >= 0 ? '+' : ''}${qData.rollErrDeg.toFixed(1)}°</td>
      <td><strong>${qData.totalThrustGf.toFixed(0)} gf</strong> / ${qData.weightGf.toFixed(0)} gf (${qData.statusText})</td>
    </tr>
  </table>
  <h3 style="margin-top:10px;font-size:12.5px;">Taburan Beban 4 Motor (Motor Mixing X-Frame)</h3>
  <table>
    <tr><th>Motor &amp; Posisi</th><th>Arah Putaran</th><th>Kelajuan (RPM)</th><th>Tujahan (gf)</th><th>Beban (%)</th><th>Status Kawalan</th></tr>
    ${qMotorRowsHTML}
  </table>

  <!-- LAMPIRAN TAMBAHAN (ACCORDION TERTUTUP SECARA LALAI) -->
  <h2 style="margin-top:24px;">Lampiran Tambahan &amp; Rujukan Makmal (Klik untuk Buka)</h2>

  <!-- LAMPIRAN A: ANALISIS KEPEKAAN WHAT-IF -->
  <details class="do-dont-acc">
    <summary>Lampiran A: Analisis Kepekaan "Apa Akan Jadi Jika...?" (What-If Trade-Off)</summary>
    <div class="acc-body">
      <p style="font-size:11.8px;color:#475569;">Simulasi automatik terhadap reka bentuk semasa anda untuk melihat kesan langsung perubahan satu parameter terhadap tujahan, arus, dan masa terbang:</p>
      <table>
        <tr><th>Perubahan Eksperimen</th><th>Tujahan (1 Prop)</th><th>Arus / Motor</th><th>Kecekapan (gf/W)</th><th>Anggaran Hover</th></tr>
        ${buildWhatIfRows(p, d, m)}
      </table>
    </div>
  </details>

  <!-- LAMPIRAN B: PANDUAN PERSEDIAAN SIMULASI CFD -->
  <details class="do-dont-acc">
    <summary>Lampiran B: Panduan Persediaan Simulasi CFD (SolidWorks Flow Simulation / ANSYS)</summary>
    <div class="acc-body">
      <ol>
        <li><strong>Import Multi-Body (.STEP):</strong> Gunakan <em>STEP: Multi-Body CFD</em> untuk mendapatkan Propeller, Rotating Domain, dan Duct (jika aktif) pada paksi sama dalam unit <strong>mm</strong>.</li>
        <li><strong>Domain External Flow:</strong> Tetapkan ruang udara sekurang-kurangnya <strong>5×D</strong> di atas/tepi dan <strong>10×D</strong> di bawah (-Z) untuk aliran <em>downwash</em> penuh.</li>
        <li><strong>Rotating Region (MRF / Sliding):</strong> Tetapkan silinder domain sebagai <em>Local Rotating Region</em> dengan <strong>ω = ${m.omega.toFixed(2)} rad/s</strong> (${p.rotationDir === 'CCW' ? '+Z CCW' : '-Z CW'}), dan tandakan silinder sebagai <em>Disabled Solid</em>.</li>
        <li><strong>Model Gelora &amp; Mesh:</strong> Pada Re@75%R = ${Math.round(m.re75).toLocaleString()}, gunakan <strong>Laminar and Turbulent</strong> (SWFS) atau <strong>k-ω SST</strong> (ANSYS) dengan sel hujung bilah ≤ <strong>${minCellMm} mm</strong>.</li>
        <li><strong>Matlamat (Goals):</strong> Rekod <em>Surface Goal</em> bagi <strong>Force (Z)</strong> [Thrust] dan <strong>Torque (Z)</strong> [Tork] pada permukaan propeller sehingga menumpu.</li>
      </ol>
    </div>
  </details>

  <!-- LAMPIRAN C: JADUAL PENGESAHAN & SOALAN REFLEKSI -->
  <details class="do-dont-acc">
    <summary>Lampiran C: Jadual Pengesahan &amp; Soalan Refleksi Laporan Makmal</summary>
    <div class="acc-body">
      <table>
        <tr><th>Metrik Prestasi</th><th>Ramalan BEMT (Aplikasi)</th><th>Keputusan CFD / Thrust Stand</th><th>Perbezaan (%) &amp; Punca Fizikal</th></tr>
        <tr><td>Daya Tujahan (N / gf)</td><td>${m.totalThrustN.toFixed(2)} N (${m.thrustGf.toFixed(0)} gf)</td><td></td><td></td></tr>
        <tr><td>Tork Aci (N·m)</td><td>${m.totalTorqueNm.toFixed(4)} N·m</td><td></td><td></td></tr>
        <tr><td>Kuasa Mekanikal (W)</td><td>${m.shaftPowerW.toFixed(1)} W</td><td></td><td></td></tr>
        <tr><td>Kecekapan Tujahan (gf/W)</td><td>${m.effGfPerW.toFixed(2)} gf/W</td><td></td><td></td></tr>
      </table>
      <div class="study-box" style="margin-top:10px;">
        <h3>Soalan Panduan Perbincangan Pelajar</h3>
        <ol>
          <li>Merujuk <strong>Graf 1</strong> dan <strong>Jadual 20 Stesen</strong>, mengapakah daya tujahan memuncak di zon 65%–85%R dan menjunam mendadak apabila menghampiri 100% hujung bilah?</li>
          <li>Merujuk <strong>Graf 3 (RPM Sweep)</strong>, terangkan mengapa kecekapan (gf/W) sentiasa merosot apabila RPM dinaikkan, berdasarkan hubungan <em>T ∝ N<sup>2</sup></em> dan <em>P ∝ N<sup>3</sup></em>.</li>
          <li>Merujuk jadual <strong>What-If Trade-Off (Lampiran A)</strong>, apakah kompromi utama antara menaikkan <em>Pitch</em> berbanding menambah bilangan bilah?</li>
          <li>Bandingkan keputusan BEMT dengan simulasi CFD 3D anda—apakah punca utama perbezaan 5%–15% yang terhasil?</li>
          <li><strong>Justifikasi Niat Reka Bentuk (Design Intent):</strong> Berdasarkan <em>Profil Niat Reka Bentuk</em> (Bahagian 1) dan <em>Audit Fizik</em> (Bahagian 5), adakah tetapan Pitch, Sweep, Rake, Tip Taper, dan Bahan anda berjaya memenuhi misi penerbangan yang disasarkan? Jika tidak, parameter manakah yang akan anda ubah dan mengapa?</li>
          <li><strong>Integrasi Kawalan &amp; Kestabilan (Tab 3):</strong> Mengapakah quadcopter boleh mengalami <em>upper-end motor saturation</em> apabila Throttle dinaikkan hampir ke 100% dalam angin lintang walaupun TWR reka bentuk adalah tinggi? Seterusnya, terangkan apakah yang berlaku kepada arah relatif angin lintang terhadap badan dron (<em>Earth Frame vs. Body Frame</em>) sekiranya dron berpusing pada paksi Yaw (90°).</li>
        </ol>
      </div>
    </div>
  </details>

  <!-- LAMPIRAN D: DO & DON'T / SALAH VS. BETUL -->
  <details class="do-dont-acc">
    <summary>Lampiran D: Panduan "Do &amp; Don't" (Salah vs. Betul &amp; Perangkap Lazim)</summary>
    <p style="margin-top:8px;font-size:11.8px;color:#475569;">Ruangan ini diletakkan di pengakhiran laporan dalam bentuk <em>accordion</em> supaya bacaan utama kekal ringkas. Klik untuk menyemak 4 perangkap reka bentuk paling kerap dilakukan oleh pelajar:</p>
    <div class="grid-2">
      <div class="card-bad">
        <h4>✗ DON'T: Mengejar Tujahan dengan RPM &amp; Pitch Melampau</h4>
        <p>Menaikkan RPM atau Pitch secara agresif memang melonjakkan tujahan, tetapi kuasa elektrik naik mengikut kuasa tiga (<em>P ∝ N³</em>), menjatuhkan gf/W, memanaskan motor/ESC, dan mencetuskan <em>stall</em> pangkal yang luas semasa <em>hover</em>.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Besarkan Diameter &amp; Kekalkan RPM Sederhana untuk Cekap</h4>
        <p>Untuk masa terbang maksimum (<em>long-range / mapping</em>), pilih diameter terbesar yang muat pada rangka dron, 2 bilah, Pitch sederhana (P/D ≈ 0.4–0.55), dan hujung menirus (<em>Tip Taper &lt; 0.9×</em>).</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Guna Data Kering (Dry) Nylon di Iklim Lembap Malaysia</h4>
        <p>Nylon (PA6 / PA66) menyerap lembapan udara lalu kehilangan 24%–66% kekakuan. Mengira keselamatan struktur menggunakan spesifikasi kering menyebabkan bilah melentur dan berisiko gagal di lapangan.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Aktifkan Derating Tropika &amp; Pilih Bahan Mengikut Saiz</h4>
        <p>Gunakan <strong>Polycarbonate (PC)</strong> untuk FPV 3"–7" (tahan hentaman), <strong>PA612-CF30</strong> untuk dron komersial 8"–16" dalam cuaca lembap, dan <strong>CFRP</strong> bagi UAV besar (&gt;14").</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Terbang Terus Propeller Cetakan 3D FDM Tanpa Ujian</h4>
        <p>Lapisan cetak FDM mempunyai ikatan paksi-Z yang lemah terhadap daya emparan serta permukaan ber tangga yang merosakkan aerodinamik <em>Low-Re</em>—berisiko berkecai pada RPM tinggi.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Guna Resin SLA Tough, Imbangan ISO G6.3 &amp; Spin-Rig 1.5×</h4>
        <p>Untuk prototaip makmal, gunakan resin SLA, gosok basah permukaan, imbangkan mengikut had <strong>ISO 21940-11 G 6.3</strong> (miligram di tip), dan uji dalam kebuk pelindung pada ≥1.5× RPM operasi.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Campur Aduk Konvensyen UIUC &amp; Helikopter (NASA)</h4>
        <p>Menggunakan nilai <em>C<sub>T,prop</sub></em> (UIUC) terus ke dalam formula <em>C<sub>T,rotor</sub></em> (buku teks helikopter) menghasilkan ralat lebih 7× hingga 24× ganda pada ramalan kuasa dan <em>Figure of Merit</em>.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Semak Jadual Penukaran Dwi-Konvensyen Sebelum Banding</h4>
        <p>Sentiasa gunakan faktor penukaran tepat (<em>C<sub>T,rotor</sub> = (4/π³) C<sub>T,prop</sub></em>) apabila membandingkan data ujian aplikasi dengan kertas penyelidikan NASA atau terowong angin UIUC.</p>
      </div>
    </div>
  </details>
</body>
</html>`;
}

export function downloadHTMLReport(p, d, m, quad = null) {
  const html = buildHTMLReport(p, d, m, quad);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan_CFD_${m.propCode.replace(/[^a-zA-Z0-9-]/g, '_')}_${p.rpm}rpm.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

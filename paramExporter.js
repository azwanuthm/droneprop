// Penjana Rekod Parameter (.txt) & Laporan Pengiraan BEMT + Panduan CFD (.html)
import { AIRFOIL_DB } from './aeroMath.js';

export function buildReportText(p, d, m, exportType = 'Rekod Parameter & Panduan CFD') {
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
   - Planform / Skala Kord: ${p.planform} (${p.chordScale.toFixed(2)}x)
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
   - Cetakan 3D           : Resin SLA (Tough/Engineering) atau PA-CF, lakukan imbangan statik sebelum ujian.`;
}

export function buildHTMLReport(p, d, m) {
  const timestamp = new Date().toLocaleString('ms-MY');
  const afName = (AIRFOIL_DB[p.airfoilType] || AIRFOIL_DB.clarkY).name;
  const diagHTML = (!m.diagnostics || m.diagnostics.length === 0)
    ? `<div class="ok-box">✓ Reka Bentuk Seimbang — Semua parameter aerodinamik dan struktur berada dalam julat operasi selamat.</div>`
    : m.diagnostics.map((item) => `<div class="${item.level === 'error' ? 'err-box' : 'warn-box'}">${item.level === 'error' ? '⛔' : '⚠'} ${item.text}</div>`).join('');

  const minCellMm = d.enableDuct ? (d.tipClearance / 3).toFixed(2) : (m.diameterMm / 250).toFixed(2);

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Reka Bentuk Propeller Dron ${m.propCode}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 920px; margin: 24px auto; padding: 0 20px; line-height: 1.55; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #0f172a; }
    h2 { font-size: 14px; margin-top: 24px; padding-bottom: 4px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; }
    .meta { font-size: 12px; color: #64748b; margin-bottom: 18px; }
    .print-btn { float: right; background: #2563eb; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .calc-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-top: 8px; font-size: 12.5px; }
    .mono { font-family: Consolas, monospace; font-weight: 600; color: #0f172a; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    @media print { .print-btn { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  <h1>Laporan Kejuruteraan Propeller Dron (UAV) &amp; Panduan CFD</h1>
  <div class="meta">Dijana pada: ${timestamp} &nbsp;|&nbsp; Kod Industri: <strong>${m.propCode}</strong> &nbsp;|&nbsp; ${p.rpm} RPM</div>

  <h2>1. Spesifikasi Geometri &amp; Prop Guard</h2>
  <table>
    <tr><th>Parameter Propeller</th><th>Nilai</th><th>Parameter Profil &amp; Duct</th><th>Nilai</th></tr>
    <tr><td>Kod Piawai Industri</td><td><strong>${m.propCode}</strong></td><td>Profil Aerofoil</td><td>${afName}</td></tr>
    <tr><td>Diameter × Pitch</td><td>${p.diameterIn.toFixed(1)}" × ${p.pitchIn.toFixed(1)}" (${m.diameterMm.toFixed(1)} mm)</td><td>Planform &amp; Sapuan</td><td>${p.planform} (Sweep ${p.sweepAmp} mm)</td></tr>
    <tr><td>Pintalan (Root → 75% → Tip)</td><td>${m.rootPitch.toFixed(1)}° → ${m.pitch75.toFixed(1)}° → ${m.tipPitch.toFixed(1)}°</td><td>Ketebalan (Root → Tip)</td><td>${p.thickRoot}% → ${p.thickTip}% (TE ≥ ${p.teMin} mm)</td></tr>
    <tr><td>Hab &amp; Lubang Aci</td><td>Ø${p.hubDiam} × ${p.hubHeight} mm (Bore ${p.shaftBore} mm)</td><td>Prop Guard / Duct</td><td>${d.enableDuct ? `Aktif (Gap ${d.tipClearance} mm, ${d.strutCount} topang)` : 'Tidak Aktif (Open Rotor)'}</td></tr>
  </table>

  <h2>2. Ringkasan Pengiraan BEMT (20 Segmen + Prandtl Tip/Root Loss)</h2>
  <div class="calc-box">
    <p><strong>a) Kinematik &amp; Kebolehmampatan:</strong><br/>
      ω = 2π(${p.rpm})/60 = <span class="mono">${m.omega.toFixed(2)} rad/s</span> &nbsp;|&nbsp;
      U_tip = <span class="mono">${m.uTip.toFixed(1)} m/s</span> &nbsp;|&nbsp;
      M_tip = <span class="mono">${m.tipMach.toFixed(3)}</span> &nbsp;|&nbsp;
      Re@75%R = <span class="mono">${Math.round(m.re75).toLocaleString()}</span></p>
    <p><strong>b) Tujahan, Tork &amp; Kecekapan:</strong><br/>
      Thrust (T) = <span class="mono">${m.totalThrustN.toFixed(2)} N (${m.thrustGf.toFixed(0)} gf)</span> &nbsp;|&nbsp;
      Torque (Q) = <span class="mono">${m.totalTorqueNm.toFixed(4)} N·m</span><br/>
      Kuasa Aci = <span class="mono">${m.shaftPowerW.toFixed(1)} W</span> &nbsp;|&nbsp;
      Kuasa Elektrik (η=80%) = <span class="mono">${m.elecPowerW.toFixed(1)} W</span> &nbsp;|&nbsp;
      Kecekapan = <span class="mono">${m.effGfPerW.toFixed(2)} gf/W</span></p>
    <p><strong>c) Pekali Tak Berdimensi &amp; Prestasi Dron (${p.rotorCount} Rotor, ${p.droneMassG}g):</strong><br/>
      CT = <span class="mono">${m.ct.toFixed(4)}</span> &nbsp;|&nbsp;
      CP = <span class="mono">${m.cp.toFixed(4)}</span> &nbsp;|&nbsp;
      J = <span class="mono">${m.advanceRatioJ.toFixed(3)}</span> &nbsp;|&nbsp;
      ${m.figureOfMerit !== null ? `Figure of Merit (FM) = <span class="mono">${(m.figureOfMerit * 100).toFixed(1)}%</span>` : `η_prop = <span class="mono">${(m.propEff * 100).toFixed(1)}%</span>`}<br/>
      TWR = <span class="mono">${m.twr.toFixed(2)}:1</span> &nbsp;|&nbsp;
      Arus Penuh = <span class="mono">${m.currentPerMotorA.toFixed(1)} A/motor</span> &nbsp;|&nbsp;
      Anggaran Hover = <span class="mono">${m.estHoverMin.toFixed(1)} minit</span></p>
  </div>

  <h2>3. Diagnostik Kejuruteraan</h2>
  ${diagHTML}

  <h2>4. Panduan Persediaan Simulasi CFD (SolidWorks Flow Simulation / ANSYS)</h2>
  <ul>
    <li><strong>Import Multi-Body (.STEP):</strong> Gunakan butang <em>STEP: Multi-Body CFD</em> untuk mendapatkan Propeller, Rotating Domain (silinder), dan Duct pada sistem koordinat sama (unit <strong>mm</strong>).</li>
    <li><strong>Jenis Analisis:</strong> Pilih <strong>External Flow</strong> dengan domain pengiraan sekurang-kurangnya 5×D di atas/tepi dan 10×D di bawah (-Z) bagi memberi ruang penuh kepada aliran <em>downwash</em>.</li>
    <li><strong>Rotating Region (MRF / Sliding Mesh):</strong> Tetapkan jasad silinder Rotating Domain sebagai <em>Local Rotating Region</em> dengan halaju sudut <strong>ω = ${m.omega.toFixed(2)} rad/s</strong> (${p.rotationDir === 'CCW' ? '+Z' : '-Z'}).</li>
    <li><strong>Model Gelora &amp; Jaringan:</strong> Oleh kerana Re@75%R = ${Math.round(m.re75).toLocaleString()}, gunakan model <strong>Laminar and Turbulent</strong> (SWFS) atau <strong>k-ω SST</strong> (ANSYS). Haluskan sel di hujung bilah (≤ ${minCellMm} mm).</li>
    <li><strong>Matlamat Pengiraan (Goals):</strong> Tetapkan <em>Surface Goal</em> pada permukaan propeller untuk <strong>Force (Z)</strong> [Daya Tujahan] dan <strong>Torque (Z)</strong> [Tork Aci].</li>
  </ul>

  <h2>5. Jadual Pengesahan (Analitikal BEMT vs Simulasi CFD / Thrust Stand)</h2>
  <table>
    <tr><th>Metrik Prestasi</th><th>Ramalan BEMT (Aplikasi)</th><th>Keputusan CFD / Eksperimen</th><th>Perbezaan (%) &amp; Catatan Fizikal</th></tr>
    <tr><td>Daya Tujahan (N / gf)</td><td>${m.totalThrustN.toFixed(2)} N (${m.thrustGf.toFixed(0)} gf)</td><td></td><td></td></tr>
    <tr><td>Tork Aci (N·m)</td><td>${m.totalTorqueNm.toFixed(4)} N·m</td><td></td><td></td></tr>
    <tr><td>Kuasa Mekanikal (W)</td><td>${m.shaftPowerW.toFixed(1)} W</td><td></td><td></td></tr>
    <tr><td>Kecekapan (gf/W)</td><td>${m.effGfPerW.toFixed(2)} gf/W</td><td></td><td></td></tr>
  </table>
</body>
</html>`;
}

export function downloadHTMLReport(p, d, m) {
  const html = buildHTMLReport(p, d, m);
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

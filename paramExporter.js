// Penjana Rekod Parameter (.txt) & Laporan Kejuruteraan Lengkap 8-Bahagian ("Dari Sifar") + Panduan CFD (.html)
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
    ? `<div class="ok-box">✓ Reka Bentuk Seimbang — Semua parameter aerodinamik, kebolehmampatan, dan nisbah tujahan-berat (TWR) berada dalam julat operasi selamat.</div>`
    : m.diagnostics.map((item) => `<div class="${item.level === 'error' ? 'err-box' : 'warn-box'}">${item.level === 'error' ? '⛔' : '⚠'} ${item.text}</div>`).join('');

  const minCellMm = d.enableDuct ? (d.tipClearance / 3).toFixed(2) : (m.diameterMm / 250).toFixed(2);
  const nRev = (p.rpm / 60).toFixed(2);
  const dMeters = (m.diameterMm / 1000).toFixed(4);
  const rMeters = (m.rTip / 1000).toFixed(4);
  const usableWh = (m.packVoltage * (p.batteryMah / 1000) * 0.80).toFixed(1);

  // Pilih 5 stesen jejari utama daripada 20 segmen BEMT (indeks 2, 7, 11, 14, 18)
  const sampleIndices = [2, 7, 11, 14, 18];
  const stationRowsHTML = sampleIndices.map((idx) => {
    const s = m.stations[Math.min(m.stations.length - 1, idx)];
    const statusBadge = s.stalled
      ? '<span class="tag-warn">Stall</span>'
      : '<span class="tag-ok">Lancar</span>';
    return `<tr>
      <td><strong>${Math.round(s.rOverR * 100)}%</strong> (${s.rMm.toFixed(1)} mm)</td>
      <td>${s.chordMm.toFixed(1)} mm</td>
      <td>${s.betaDeg.toFixed(1)}°</td>
      <td>${s.phiDeg.toFixed(1)}°</td>
      <td><strong>${s.alphaDeg.toFixed(1)}°</strong></td>
      <td>${Math.round(s.Re).toLocaleString()}</td>
      <td>${s.cl.toFixed(2)} / ${s.cd.toFixed(3)}</td>
      <td>${s.F.toFixed(2)}</td>
      <td><strong>${s.dTdr.toFixed(1)}</strong></td>
      <td>${statusBadge}</td>
    </tr>`;
  }).join('');

  const fmOrEtaCalc = m.figureOfMerit !== null
    ? `FM = T<sup>1.5</sup> / (P<sub>shaft</sub> · √(2·ρ·A)) = ${m.totalThrustN.toFixed(2)}<sup>1.5</sup> / (${m.shaftPowerW.toFixed(1)} · √(2 × ${m.rho.toFixed(3)} × ${m.discArea.toFixed(4)})) = <span class="mono">${(m.figureOfMerit * 100).toFixed(1)}%</span> (Mod Hover)`
    : `η<sub>prop</sub> = (T · V<sub>∞</sub>) / P<sub>shaft</sub> = (${m.totalThrustN.toFixed(2)} × ${p.flightSpeed.toFixed(1)}) / ${m.shaftPowerW.toFixed(1)} = <span class="mono">${(m.propEff * 100).toFixed(1)}%</span> (Mod Terbang Maju / Mendaki)`;

  const vInfContextNote = p.flightSpeed > 0.5
    ? `<div class="info-box"><strong>Nota Fizik Terbang Maju (V<sub>∞</sub> = ${p.flightSpeed.toFixed(1)} m/s):</strong> Apabila dron bergerak atau mendaki laju, udara masuk lebih cepat secara paksi lalu membesarkan sudut aliran (φ). Ini mengecilkan sudut serangan efektif (α = β − φ) dan menurunkan daya tujahan berbanding semasa <em>hover</em> (V<sub>∞</sub> = 0). Untuk menyemak TWR berlepas sebenar, pastikan V<sub>∞</sub> ditetapkan kepada 0 m/s.</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Lengkap Reka Bentuk Propeller Dron ${m.propCode}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 960px; margin: 24px auto; padding: 0 22px 48px; line-height: 1.58; background: #fff; font-size: 13px; }
    .hero { background: linear-gradient(135deg, #0f172a, #1d4ed8); color: #fff; border-radius: 12px; padding: 22px 26px; margin-bottom: 22px; }
    .hero h1 { font-size: 21px; margin: 0 0 6px; color: #fff; }
    .hero .meta { font-size: 12px; color: #dbeafe; margin: 0; }
    .print-btn { float: right; background: #fff; color: #1d4ed8; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 12px; }
    .print-btn:hover { background: #eff6ff; }
    h2 { font-size: 14px; margin-top: 26px; padding-bottom: 5px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; }
    h3 { font-size: 13px; margin: 14px 0 6px; color: #0f172a; }
    p { margin: 6px 0 10px; }
    ul, ol { margin: 6px 0 12px; padding-left: 20px; }
    li { margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 9px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    tr:nth-child(even) td { background: #f8fafc; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 11px 14px; }
    .card h4 { margin: 0 0 4px; font-size: 12.5px; color: #1d4ed8; }
    .calc-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 16px; margin-top: 8px; font-size: 12.5px; }
    .calc-box p { margin: 8px 0; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px 16px; margin-top: 8px; font-size: 12.5px; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; background: #e2e8f0; padding: 1px 4px; border-radius: 3px; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 9px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 9px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 9px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .info-box { background: #eff6ff; border-left: 4px solid #2563eb; color: #1e3a8a; padding: 9px 12px; border-radius: 4px; margin-top: 8px; font-size: 12.2px; }
    .tag-ok { background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 11px; }
    .tag-warn { background: #fee2e2; color: #991b1b; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 11px; }
    .page-break { page-break-before: always; }
    @media print {
      .print-btn { display: none; }
      body { margin: 0; padding: 0; font-size: 11pt; }
      .hero { background: #0f172a !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card, .calc-box, .study-box, table { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <h1>Laporan Kejuruteraan Propeller Dron (UAV) &amp; Panduan Pembelajaran CFD</h1>
    <p class="meta">Dijana pada: ${timestamp} &nbsp;|&nbsp; Kod Piawai Industri: <strong>${m.propCode}</strong> &nbsp;|&nbsp; Titik Operasi: ${p.rpm.toLocaleString()} RPM, V<sub>∞</sub> = ${p.flightSpeed.toFixed(1)} m/s</p>
  </div>

  <!-- BAHAGIAN 1 -->
  <h2>1. Falsafah Reka Bentuk Propeller Dron (Memahami Fungsi Asas)</h2>
  <p>Bagi pelajar yang baru mengenali aerodinamik UAV, propeller dron bukanlah sekadar "kipas plastik", tetapi merupakan <strong>sayap kapal terbang kecil yang berputar pada kelajuan tinggi</strong>. Setiap ciri geometri yang anda laraskan dalam aplikasi ini wujud atas sebab fizik yang khusus:</p>
  <div class="grid-2">
    <div class="card">
      <h4>1.1 Penjanaan Tujahan &amp; Tork</h4>
      <p>Apabila bilah berpusing membelah udara, bentuk melengkung aerofoil menghasilkan tekanan rendah di atas dan tekanan tinggi di bawah. Daya angkat (<em>Lift</em>) bertindak ke atas sebagai <strong>Daya Tujahan (Thrust)</strong>, manakala seretan (<em>Drag</em>) menghasilkan <strong>Tork (Torque)</strong> yang mesti dilawan oleh motor elektrik.</p>
    </div>
    <div class="card">
      <h4>1.2 Mengapa Bilah Mesti Berpintal (Twist)</h4>
      <p>Hujung bilah bergerak jauh lebih laju (<em>U = ω·r</em>) berbanding pangkal bilah di hab. Jika sudut bilah sama rata, pangkal tidak akan mengangkat manakala hujung akan <em>stall</em>. Pintalan hiperbolik <em>β(r) = arctan(Pitch / 2πr)</em> memastikan sudut serangan (α) kekal seragam sepanjang bilah.</p>
    </div>
    <div class="card">
      <h4>1.3 Mengapa Pangkal Tebal &amp; Hujung Nipis</h4>
      <p>Pangkal bilah menanggung beban lenturan dan daya emparan (<em>centrifugal force</em>) paling tinggi, jadi ketebalannya besar (11%–16%). Hujung bilah pula bergerak paling laju dan mesti nipis (6%–8%) untuk meminimumkan seretan serta mengelakkan had kelajuan bunyi (<em>Tip Mach</em>).</p>
    </div>
    <div class="card">
      <h4>1.4 Trade-Off Saiz, Pitch &amp; Bilangan Bilah</h4>
      <p><strong>Diameter besar + 2 bilah + RPM rendah</strong> paling cekap (gf/W tinggi) kerana menolak jisim udara yang besar secara perlahan (<em>long-range</em>). <strong>Diameter kecil + 3–4 bilah + Pitch tinggi</strong> pula memberi pecutan tork pantas dan tindak balas tangkas (FPV), tetapi lebih menggunakan arus bateri.</p>
    </div>
  </div>
  <div class="info-box">
    <strong>Peranan Prop Guard / Cinewhoop Duct:</strong> Dinding <em>duct</em> bukan sahaja melindungi bilah daripada pelanggaran, malah menghalang udara bertekanan tinggi di bawah bilah daripada melencong ke atas melalui hujung bilah (<em>tip vortex</em>). Kesan positif aerodinamik ini hanya ketara apabila kelegaan hujung rapat (1.0–2.0 mm) dan dilengkapi <em>inlet lip</em> melengkung.
  </div>

  <!-- BAHAGIAN 2 -->
  <h2>2. Glosari &amp; Definisi Lengkap (Kamus "Dari Sifar")</h2>
  <table>
    <tr><th style="width:24%">Istilah / Simbol</th><th style="width:76%">Definisi Kejuruteraan &amp; Kepentingannya dalam Reka Bentuk Dron</th></tr>
    <tr><td><strong>Kod Industri (cth: ${m.propCode})</strong></td><td>Dua digit pertama ialah <strong>Diameter</strong> dalam inci (×0.1"), dua digit kedua ialah <strong>Pitch</strong> dalam inci (×0.1"), diikuti bilangan bilah (B) dan arah putaran. Dron berbilang rotor wajib menggunakan pasangan <strong>CW (Ikut Jam)</strong> dan <strong>CCW (Lawan Jam)</strong> bagi membatalkan tork tindak balas supaya badan dron tidak berpusing liar.</td></tr>
    <tr><td><strong>Pitch Geometri (inci)</strong></td><td>Jarak teori ke hadapan yang dilalui oleh propeller dalam satu putaran penuh jika bergerak dalam medium pepejal (seperti skru). Pitch tinggi memberi halaju atas lebih tinggi, tetapi memerlukan lebih tork dan mudah <em>stall</em> semasa <em>hover</em>.</td></tr>
    <tr><td><strong>Planform, Washout &amp; Sweep</strong></td><td><strong>Planform</strong> ialah bentuk luaran bilah dari atas (<em>Elliptical</em> untuk cekap, <em>Bullnose</em> untuk tujahan tinggi, <em>Scimitar</em> untuk senyap). <strong>Washout</strong> mengurangkan sudut bilah di hujung untuk elak <em>tip stall</em>. <strong>Sweep</strong> melengkungkan bilah untuk melemahkan gelombang bunyi.</td></tr>
    <tr><td><strong>Halaju Aruhan (v<sub>i</sub>)</strong></td><td>Kelajuan udara yang disedut ke bawah (<em>downwash</em>) oleh putaran propeller itu sendiri, walaupun dron sedang terapung pegun (<em>hover</em>, V<sub>∞</sub> = 0).</td></tr>
    <tr><td><strong>Sudut Aliran (φ) &amp; Sudut Serangan (α)</strong></td><td><strong>φ</strong> ialah sudut sebenar angin relatif yang menghentam bilah hasil gabungan laju putaran (U) dan aliran paksi (V<sub>∞</sub> + v<sub>i</sub>). <strong>Sudut Serangan (α = β − φ)</strong> ialah sudut antara garisan kord bilah dengan angin relatif. Jika α terlalu besar (&gt;12°–14°), aliran terpisah daripada permukaan bilah dan berlaku <strong>Stall</strong>.</td></tr>
    <tr><td><strong>Nombor Reynolds (Re)</strong></td><td>Nisbah daya inersia kepada daya kelikatan udara (<em>Re = ρWc/μ</em>). Propeller dron beroperasi dalam regim <em>Low-Re</em> (30,000 – 150,000), di mana geseran kelikatan tinggi dan memerlukan aerofoil khusus seperti Clark Y atau Eppler E63.</td></tr>
    <tr><td><strong>Tip Mach Number (M<sub>tip</sub>)</strong></td><td>Nisbah kelajuan hujung bilah kepada kelajuan bunyi (<em>M<sub>tip</sub> = U<sub>tip</sub> / c<sub>sound</sub></em>). Nilai selamat industri ialah <strong>&lt; 0.65</strong>; melebihi had ini menyebabkan seretan gelombang dan hingar nyaring melonjak mendadak.</td></tr>
    <tr><td><strong>Faktor Prandtl (F)</strong></td><td>Faktor pembetulan (0 hingga 1) yang mengukur kehilangan daya angkat berhampiran hujung dan pangkal bilah akibat kebocoran pusaran hujung (<em>tip vortex</em>).</td></tr>
    <tr><td><strong>Kecekapan Tujahan (gf/W)</strong></td><td>Gram daya tujahan yang terhasil bagi setiap 1 Watt kuasa elektrik. Metrik paling praktikal di industri dron (4–7 gf/W bagi FPV, 8–14 gf/W bagi dron <em>long-range</em>).</td></tr>
    <tr><td><strong>Figure of Merit (FM) &amp; η<sub>prop</sub></strong></td><td><strong>FM</strong> mengukur kecekapan aerodinamik semasa <em>hover</em> (nisbah kuasa unggul momentum kepada kuasa aci sebenar; julat baik 55%–78%). Apabila terbang maju (V<sub>∞</sub> &gt; 0), kecekapan diukur melalui <strong>Kecekapan Propulsif (η<sub>prop</sub> = T·V<sub>∞</sub> / P<sub>shaft</sub>)</strong>.</td></tr>
    <tr><td><strong>Pekali Tak Berdimensi (C<sub>T</sub>, C<sub>P</sub>, J)</strong></td><td><strong>C<sub>T</sub></strong> (Pekali Tujahan), <strong>C<sub>P</sub></strong> (Pekali Kuasa), dan <strong>J</strong> (<em>Advance Ratio</em> = V<sub>∞</sub>/nD) membolehkan jurutera membandingkan prestasi propeller berlainan saiz dan RPM secara adil.</td></tr>
    <tr><td><strong>TWR (Thrust-to-Weight Ratio)</strong></td><td>Nisbah jumlah tujahan maksimum semua rotor kepada berat keseluruhan dron (AUW). Dron stabil memerlukan sekurang-kurangnya <strong>TWR ≥ 2.0:1</strong> (bermaksud ia boleh <em>hover</em> pada sekitar 50% pendikit).</td></tr>
  </table>

  <!-- BAHAGIAN 3 -->
  <h2 class="page-break">3. Spesifikasi Geometri Reka Bentuk Anda</h2>
  <table>
    <tr><th>Parameter Propeller</th><th>Nilai</th><th>Parameter Profil &amp; Prop Guard</th><th>Nilai</th></tr>
    <tr><td>Kod Piawai Industri</td><td><strong>${m.propCode}</strong></td><td>Profil Aerofoil</td><td>${afName}</td></tr>
    <tr><td>Diameter × Pitch</td><td>${p.diameterIn.toFixed(1)}" × ${p.pitchIn.toFixed(1)}" (${m.diameterMm.toFixed(1)} mm)</td><td>Planform &amp; Sapuan (Sweep)</td><td>${p.planform} (${p.sweepAmp.toFixed(1)} mm)</td></tr>
    <tr><td>Pintalan (Root → 75% → Tip)</td><td>${m.rootPitch.toFixed(1)}° → ${m.pitch75.toFixed(1)}° → ${m.tipPitch.toFixed(1)}° (Washout ${p.washoutDeg}°)</td><td>Ketebalan (Root → Tip)</td><td>${p.thickRoot}% → ${p.thickTip}% (TE Min ≥ ${p.teMin} mm)</td></tr>
    <tr><td>Hab &amp; Lubang Aci</td><td>Ø${p.hubDiam} × ${p.hubHeight} mm (Bore ${p.shaftBore} mm)</td><td>Prop Guard / Duct</td><td>${d.enableDuct ? `Aktif (Tip Gap ${d.tipClearance} mm, Tinggi ${d.ductHeight} mm, ${d.strutCount} topang)` : 'Tidak Aktif (Open Rotor)'}</td></tr>
  </table>

  <!-- BAHAGIAN 4 -->
  <h2>4. Pengiraan Langkah demi Langkah &amp; Taburan Sepanjang Bilah (BEMT)</h2>
  <div class="calc-box">
    <p><strong>a) Kinematik Putaran &amp; Had Kebolehmampatan (Altitud ${p.altitudeM} m, ρ = ${m.rho.toFixed(3)} kg/m³, c<sub>sound</sub> = ${m.speedOfSound.toFixed(1)} m/s):</strong><br/>
      ω = 2πN / 60 = 2π(${p.rpm}) / 60 = <span class="mono">${m.omega.toFixed(2)} rad/s</span> &nbsp;(n = ${nRev} rev/s)<br/>
      U<sub>tip</sub> = ω · R = ${m.omega.toFixed(2)} × ${rMeters} = <span class="mono">${m.uTip.toFixed(1)} m/s</span> &nbsp;→&nbsp;
      M<sub>tip</sub> = U<sub>tip</sub> / c<sub>sound</sub> = <span class="mono">${m.tipMach.toFixed(3)}</span></p>

    <p><strong>b) Integrasi Daya Tujahan, Tork &amp; Kecekapan (Hasil 20 Segmen BEMT):</strong><br/>
      Daya Tujahan (1 Propeller), T = Σ dT = <span class="mono">${m.totalThrustN.toFixed(2)} N = ${m.thrustGf.toFixed(0)} gf</span> &nbsp;|&nbsp;
      Beban Cakera (T/A) = <span class="mono">${m.discLoadingNm2.toFixed(1)} N/m²</span><br/>
      Tork Aci, Q = Σ dQ = <span class="mono">${m.totalTorqueNm.toFixed(4)} N·m</span> &nbsp;→&nbsp;
      Kuasa Aci, P<sub>shaft</sub> = Q · ω = <span class="mono">${m.shaftPowerW.toFixed(1)} W</span><br/>
      Kuasa Elektrik (η<sub>motor+ESC</sub> = 80%), P<sub>elec</sub> = P<sub>shaft</sub> / 0.80 = <span class="mono">${m.elecPowerW.toFixed(1)} W</span> &nbsp;→&nbsp;
      Kecekapan = T<sub>gf</sub> / P<sub>elec</sub> = <span class="mono">${m.effGfPerW.toFixed(2)} gf/W</span><br/>
      ${fmOrEtaCalc}</p>

    <p><strong>c) Pekali Tak Berdimensi Industri (D = ${dMeters} m):</strong><br/>
      C<sub>T</sub> = T / (ρ·n²·D⁴) = <span class="mono">${m.ct.toFixed(4)}</span> &nbsp;|&nbsp;
      C<sub>P</sub> = P<sub>shaft</sub> / (ρ·n³·D⁵) = <span class="mono">${m.cp.toFixed(4)}</span> &nbsp;|&nbsp;
      J = V<sub>∞</sub> / (n·D) = <span class="mono">${m.advanceRatioJ.toFixed(3)}</span></p>

    <p><strong>d) Padanan Sistem Kuasa Dron (${p.rotorCount} Rotor, Berat AUW = ${p.droneMassG} g, Bateri ${p.batteryCells}S ${p.batteryMah} mAh):</strong><br/>
      Jumlah Tujahan = ${p.rotorCount} × ${m.thrustGf.toFixed(0)} gf = <span class="mono">${m.totalDroneThrustGf.toFixed(0)} gf</span> &nbsp;→&nbsp;
      TWR = ${m.totalDroneThrustGf.toFixed(0)} / ${p.droneMassG} = <span class="mono">${m.twr.toFixed(2)}:1</span><br/>
      Arus Penuh = P<sub>elec</sub> / V<sub>pack</sub> = ${m.elecPowerW.toFixed(1)} / ${m.packVoltage.toFixed(1)} = <span class="mono">${m.currentPerMotorA.toFixed(1)} A/motor</span> (Jumlah: ${m.totalCurrentA.toFixed(1)} A)<br/>
      Tenaga Guna Bateri (80% DoD) = <span class="mono">${usableWh} Wh</span> &nbsp;→&nbsp;
      Anggaran Masa Hover (skala P ∝ T<sup>1.5</sup>) = <span class="mono">${m.estHoverMin.toFixed(1)} minit</span></p>
  </div>

  <h3>Jadual Taburan Aerodinamik Sepanjang Bilah (5 Stesen Utama daripada 20 Segmen BEMT)</h3>
  <p>Perhatikan bagaimana daya tujahan tempatan (<em>dT/dr</em>) memuncak di zon 65%–85% jejari dan menurun mendadak di hujung (95%R) akibat kejatuhan Faktor Prandtl (<em>F</em>):</p>
  <table>
    <tr>
      <th>Stesen (r/R)</th><th>Kord (c)</th><th>Pintalan (β)</th><th>Aliran (φ)</th><th>AoA (α)</th>
      <th>Reynolds</th><th>C<sub>L</sub> / C<sub>D</sub></th><th>Prandtl (F)</th><th>dT/dr (N/m)</th><th>Status</th>
    </tr>
    ${stationRowsHTML}
  </table>

  <!-- BAHAGIAN 5 -->
  <h2>5. Diagnostik Kejuruteraan &amp; Semakan Keselamatan</h2>
  ${diagHTML}
  ${vInfContextNote}

  <!-- BAHAGIAN 6 -->
  <h2>6. Model Matematik, Andaian Fizikal &amp; Limitasi (Ketelusan Saintifik)</h2>
  <div class="study-box">
    <h3>6.1 Enjin Penyelesai BEMT Berulang (20 Segmen)</h3>
    <p>Bagi setiap segmen jejari <em>dr</em>, enjin menyelesaikan keseimbangan antara daya elemen bilah dan teori momentum anulus secara berangka (kaedah <em>bisection</em> 22 langkah × 3 lelaran faktor aruhan tangensial <em>a'</em>):</p>
    <p class="mono" style="display:block; padding:8px 10px; background:#fff; border:1px solid #cbd5e1;">
      dT<sub>BE</sub> = ½ ρ W² B c (C<sub>L</sub> cos φ − C<sub>D</sub> sin φ) dr &nbsp;=&nbsp; dT<sub>Mom</sub> = 4π r ρ (V<sub>∞</sub> + v<sub>i</sub>) v<sub>i</sub> F dr
    </p>
    <p>Faktor kehilangan hujung dan pangkal Prandtl (<em>F = F<sub>tip</sub> · F<sub>root</sub></em>) mengambil kira pusaran hujung bilah terbuka. Jika <em>Prop Guard Duct</em> diaktifkan, pemulihan separa pusaran hujung dan daya sedutan <em>inlet lip</em> dimodelkan berdasarkan nisbah <em>tip clearance</em>.</p>

    <h3>6.2 Andaian Fizikal &amp; Limitasi Utama Model</h3>
    <ul>
      <li><strong>Aliran 1D/Kuasi-3D Mantap:</strong> Mengandaikan setiap anulus jejari bebas antara satu sama lain. Kesan aliran jejari (<em>spanwise cross-flow</em>), gangguan lengan rangka dron (<em>arm blockage</em>), dan kesan tanah (<em>ground effect</em>) tidak dimodelkan.</li>
      <li><strong>Polar Aerofoil Semi-Empirikal:</strong> Pekali <em>C<sub>L</sub></em> dan <em>C<sub>D</sub></em> menggunakan model analitikal <em>Low-Re</em> dengan peralihan pasca-<em>stall</em> Viterna, bukan jadual eksperimen terowong angin penuh (XFOIL/UIUC).</li>
      <li><strong>Kebolehmampatan &amp; Atmosfera ISA:</strong> Ketumpatan udara dikira mengikut altitud piawai ISA, tetapi pembetulan kebolehmampatan penuh (Prandtl–Glauert) tidak diterapkan—hanya dipantau melalui amaran <em>M<sub>tip</sub></em>.</li>
      <li><strong>Kecekapan Sistem Kuasa Tetap:</strong> Pengiraan kuasa elektrik mengandaikan kecekapan gabungan motor BLDC + ESC sebanyak 80%, dan masa terbang mengandaikan 80% kapasiti guna bateri (DoD) tanpa mengambil kira kejatuhan voltan (<em>voltage sag</em>).</li>
      <li><strong>Tiada Analisis Struktur (FEA):</strong> Aplikasi tidak mengira tegasan emparan pada pangkal bilah, lenturan hujung bilah (<em>flutter</em>), atau kekuatan bahan cetakan 3D.</li>
    </ul>
  </div>

  <!-- BAHAGIAN 7 -->
  <h2 class="page-break">7. Panduan Persediaan Simulasi CFD (SolidWorks Flow Simulation / ANSYS)</h2>
  <ol>
    <li><strong>Import Geometri Multi-Body (.STEP):</strong> Klik <em>STEP: Multi-Body CFD</em> dalam aplikasi untuk mendapatkan Propeller, Silinder <em>Rotating Domain</em>, dan <em>Prop Guard Duct</em> (jika aktif) pada paksi yang sama dalam unit <strong>Milimeter (mm)</strong>.</li>
    <li><strong>Jenis Analisis &amp; Domain Luar:</strong> Pilih mod <strong>External Flow</strong>. Tetapkan domain udara sekurang-kurangnya <strong>5×D</strong> di bahagian atas/sisi dan <strong>10×D</strong> di bahagian bawah (-Z) supaya aliran <em>downwash</em> berkembang sepenuhnya tanpa pantulan sempadan.</li>
    <li><strong>Rotating Region (MRF / Sliding Mesh):</strong> Tetapkan jasad silinder Rotating Domain sebagai <em>Local Rotating Region</em> dengan halaju sudut tepat <strong>ω = ${m.omega.toFixed(2)} rad/s</strong> mengelilingi Paksi-Z (arah <strong>${p.rotationDir === 'CCW' ? '+Z (CCW)' : '-Z (CW)'}</strong>). Pastikan jasad silinder itu sendiri ditetapkan sebagai <em>Disabled Solid</em> (zon bendalir).</li>
    <li><strong>Model Gelora &amp; Kehalusan Jaringan (Mesh):</strong> Oleh kerana Re@75%R = ${Math.round(m.re75).toLocaleString()} (regim peralihan <em>Low-Re</em>), aktifkan <strong>Laminar and Turbulent</strong> (dalam SWFS) atau model <strong>k-ω SST</strong> (dalam ANSYS Fluent). Letakkan <em>local mesh refinement</em> di sekitar bilah dan hujung bilah (saiz sel ≤ <strong>${minCellMm} mm</strong>).</li>
    <li><strong>Matlamat Pengiraan (Goals):</strong> Tetapkan <em>Surface Goal</em> pada semua permukaan propeller untuk merekod <strong>Force (Z)</strong> [Daya Tujahan, N] dan <strong>Torque (Z)</strong> [Tork Aci, N·m]. Jalankan pengiraan sehingga kedua-dua graf matlamat menumpu (<em>converged</em>).</li>
  </ol>

  <!-- BAHAGIAN 8 -->
  <h2>8. Jadual Pengesahan &amp; Soalan Refleksi Laporan Makmal</h2>
  <table>
    <tr><th>Metrik Prestasi</th><th>Ramalan BEMT (Aplikasi)</th><th>Keputusan CFD / Thrust Stand</th><th>Perbezaan (%) &amp; Punca Fizikal</th></tr>
    <tr><td>Daya Tujahan (N / gf)</td><td>${m.totalThrustN.toFixed(2)} N (${m.thrustGf.toFixed(0)} gf)</td><td></td><td></td></tr>
    <tr><td>Tork Aci (N·m)</td><td>${m.totalTorqueNm.toFixed(4)} N·m</td><td></td><td></td></tr>
    <tr><td>Kuasa Mekanikal (W)</td><td>${m.shaftPowerW.toFixed(1)} W</td><td></td><td></td></tr>
    <tr><td>Kecekapan Tujahan (gf/W)</td><td>${m.effGfPerW.toFixed(2)} gf/W</td><td></td><td></td></tr>
  </table>

  <div class="study-box" style="margin-top:12px;">
    <h3>Soalan Panduan Perbincangan untuk Laporan Pelajar</h3>
    <ol>
      <li>Berdasarkan Jadual Stesen Bilah (Bahagian 4), di zon jejari (<em>r/R</em>) manakah daya tujahan tertinggi dijana, dan mengapakah tujahan menjunam menghampiri <em>r/R = 100%</em>?</li>
      <li>Bandingkan keputusan BEMT dengan simulasi CFD 3D (atau ujian <em>thrust stand</em>). Mengapakah perbezaan sekitar 5%–15% lazim berlaku? Kaitkan dengan andaian 1D dalam Bahagian 6.2.</li>
      <li>Jika anda menaikkan <em>Pitch</em> atau bilangan bilah (contoh: 2 bilah ke 3 bilah), apakah yang berlaku kepada <strong>TWR</strong> berbanding <strong>Kecekapan (gf/W)</strong> dan anggaran masa terbang?</li>
      <li>Bagaimanakah pemasangan <em>Prop Guard Duct</em> (dengan <em>tip clearance</em> rapat vs longgar) mempengaruhi pusaran hujung bilah (<em>tip vortex</em>) dalam plot kontur halaju CFD anda?</li>
    </ol>
  </div>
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

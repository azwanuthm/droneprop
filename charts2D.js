// Visualisasi 2D: Profil Aerofoil UAV, Segi Tiga Halaju (dengan v_i), & Taburan Tujahan dT/dr
import { generateAirfoil2D } from './aeroMath.js';

export function drawCharts2D(p, m, stationIdx, canvasAirfoil, canvasTriangle, canvasSpan, badgeEl) {
  const stations = m.stations;
  if (!stations || stations.length === 0) return;

  const idx = Math.max(0, Math.min(stations.length - 1, stationIdx));
  const st = stations[idx];
  const thick = p.thickRoot + (p.thickTip - p.thickRoot) * st.u;

  if (badgeEl) {
    if (st.stalled) {
      badgeEl.textContent = `⚠ STALL (α=${st.alphaDeg.toFixed(1)}°)`;
      badgeEl.className = 'rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700';
    } else {
      badgeEl.textContent = `Re=${(st.Re / 1000).toFixed(0)}k | α=${st.alphaDeg.toFixed(1)}° | F=${st.F.toFixed(2)}`;
      badgeEl.className = 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700';
    }
  }

  // 1. Kanvas Profil Aerofoil
  if (canvasAirfoil) {
    const ctx = canvasAirfoil.getContext('2d');
    const W = canvasAirfoil.width;
    const H = canvasAirfoil.height;
    ctx.clearRect(0, 0, W, H);

    const pts = generateAirfoil2D(st.chordMm, p.airfoilType, thick, p.teMin, 28);
    const scale = (W * 0.72) / Math.max(8, st.chordMm);
    const cx = W * 0.44;
    const cy = H * 0.56;

    ctx.strokeStyle = '#cbd5e1';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - st.chordMm * 0.35 * scale, cy);
    ctx.lineTo(cx + st.chordMm * 0.65 * scale, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#bfdbfe';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const px = cx + pt.x * scale;
      const py = cy - pt.y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillText(`c=${st.chordMm.toFixed(1)}mm | t/c=${thick.toFixed(1)}% | CL=${st.cl.toFixed(2)}`, 8, H - 7);
  }

  // 2. Kanvas Segi Tiga Halaju (U, V_inf + v_i, W)
  if (canvasTriangle) {
    const ctx = canvasTriangle.getContext('2d');
    const W = canvasTriangle.width;
    const H = canvasTriangle.height;
    ctx.clearRect(0, 0, W, H);

    const vT = Math.max(1, st.U);
    const vA = Math.max(0.5, st.vAxial);
    const scale = Math.min((W - 64) / vT, (H - 46) / Math.max(vA, vT * 0.25));
    const x0 = 24;
    const y0 = H - 22;
    const xU = x0 + vT * scale;
    const yVa = y0 - vA * scale;

    const arrow = (x1, y1, x2, y2, color, lbl, lx, ly) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 6 * Math.cos(ang - 0.4), y2 - 6 * Math.sin(ang - 0.4));
      ctx.lineTo(x2 - 6 * Math.cos(ang + 0.4), y2 - 6 * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.fillText(lbl, lx, ly);
    };

    arrow(x0, y0, xU, y0, '#2563eb', `U=${st.U.toFixed(1)} m/s`, (x0 + xU) / 2 - 26, y0 + 13);
    arrow(xU, y0, xU, yVa, '#059669', `Va=${st.vAxial.toFixed(1)}`, Math.min(W - 56, xU + 4), (y0 + yVa) / 2 + 3);
    arrow(x0, y0, xU, yVa, '#4f46e5', `W=${st.W.toFixed(1)}`, (x0 + xU) / 2 - 30, (y0 + yVa) / 2 - 5);

    ctx.fillStyle = '#475569';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(`β=${st.betaDeg.toFixed(1)}° | φ=${st.phiDeg.toFixed(1)}° | vi=${st.vi.toFixed(1)} m/s`, 8, 13);
  }

  // 3. Graf Taburan Sepanjang Bilah: dT/dr (Biru) & AoA α (Oren) vs r/R
  if (canvasSpan) {
    const ctx = canvasSpan.getContext('2d');
    const W = canvasSpan.width;
    const H = canvasSpan.height;
    ctx.clearRect(0, 0, W, H);

    const padL = 28, padR = 24, padT = 16, padB = 18;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    // Paksi asas
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, H - padB);
    ctx.lineTo(W - padR, H - padB);
    ctx.stroke();

    const maxDT = Math.max(1, ...stations.map((s) => s.dTdr));
    const maxA = Math.max(16, ...stations.map((s) => Math.abs(s.alphaDeg)));

    // Lengkung dT/dr (N/m)
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    stations.forEach((s, i) => {
      const px = padL + s.rOverR * plotW;
      const py = H - padB - (Math.max(0, s.dTdr) / maxDT) * plotH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Lengkung AoA (darjah)
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    stations.forEach((s, i) => {
      const px = padL + s.rOverR * plotW;
      const py = H - padB - (Math.max(0, s.alphaDeg) / maxA) * plotH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Penanda stesen aktif
    const selX = padL + st.rOverR * plotW;
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(selX, padT);
    ctx.lineTo(selX, H - padB);
    ctx.stroke();

    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillStyle = '#2563eb';
    ctx.fillText('— dT/dr (Tujahan)', padL + 2, 11);
    ctx.fillStyle = '#ea580c';
    ctx.fillText('-- α (AoA)', W - padR - 50, 11);
    ctx.fillStyle = '#64748b';
    ctx.fillText('r/R: 0.2', padL, H - 4);
    ctx.fillText('1.0 (Tip)', W - padR - 36, H - 4);
  }
}

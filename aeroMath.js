// Enjin Matematik Aerodinamik Propeller Dron (UAV)
// Berasaskan Iterative Blade Element Momentum Theory (BEMT) dengan Prandtl Tip & Root Loss
// Menyokong Hover (V_inf = 0) & Terbang Maju / Mendaki (V_inf > 0), Profil Low-Re UAV & Padanan Motor

const G_ACCEL = 9.80665;
const MU_AIR = 1.849e-5; // Pa·s

export const AIRFOIL_DB = {
  clarkY: {
    name: 'Clark Y (Standard UAV)',
    camberPct: 3.4,
    maxCamberPos: 0.40,
    alpha0Deg: -3.2,
    clSlope: 5.65,
    clMaxBase: 1.32,
    alphaStallDeg: 13.5,
    cd0Base: 0.018
  },
  naca4412: {
    name: 'NACA 4412 (High Lift)',
    camberPct: 4.0,
    maxCamberPos: 0.40,
    alpha0Deg: -4.0,
    clSlope: 5.75,
    clMaxBase: 1.42,
    alphaStallDeg: 14.0,
    cd0Base: 0.020
  },
  eppler63: {
    name: 'Eppler E63 (Low-Re Cruiser)',
    camberPct: 4.3,
    maxCamberPos: 0.45,
    alpha0Deg: -4.2,
    clSlope: 5.55,
    clMaxBase: 1.35,
    alphaStallDeg: 12.5,
    cd0Base: 0.015
  },
  thinCamber: {
    name: 'Thin Cambered (Micro/FPV)',
    camberPct: 5.0,
    maxCamberPos: 0.42,
    alpha0Deg: -4.5,
    clSlope: 5.45,
    clMaxBase: 1.25,
    alphaStallDeg: 11.5,
    cd0Base: 0.017
  }
};

// Sifat atmosfera berdasarkan ketinggian (ISA)
export function getAtmosphere(altitudeM = 0) {
  const h = Math.max(0, Math.min(5000, altitudeM || 0));
  const tempK = 288.15 - 0.0065 * h;
  const rho = 1.225 * Math.pow(tempK / 288.15, 4.256);
  const speedOfSound = Math.sqrt(1.4 * 287.05 * tempK);
  return { rho, tempK, speedOfSound };
}

// Kod tatanama industri automatik (contoh: 5045-3B CCW)
export function getPropCode(p) {
  const dCode = Math.round(p.diameterIn * 10);
  const pCode = Math.round(p.pitchIn * 10);
  const dStr = dCode < 100 ? String(dCode) : String(dCode);
  const pStr = pCode < 10 ? `0${pCode}` : String(pCode);
  return `${dStr}${pStr}-${p.blades}B (${p.rotationDir})`;
}

// Kekangan geometri supaya model 3D & eksport STEP sentiasa sah
export function enforceConstraints(rawP, rawD = null) {
  const p = { ...rawP };
  p.diameterIn = Math.max(2.0, Math.min(18.0, Number(p.diameterIn) || 5.0));
  p.pitchIn = Math.max(1.0, Math.min(p.diameterIn * 1.3, Number(p.pitchIn) || 4.5));
  p.blades = Math.max(2, Math.min(6, Math.round(Number(p.blades) || 3)));
  const dMm = p.diameterIn * 25.4;
  p.hubDiam = Math.max(6.0, Math.min(dMm * 0.24, Number(p.hubDiam) || 13.5));
  p.shaftBore = Math.max(0, Math.min(p.hubDiam - 2.4, Number(p.shaftBore) || 5.0));
  p.hubHeight = Math.max(3.5, Math.min(25.0, Number(p.hubHeight) || 7.0));
  p.thickRoot = Math.max(7.0, Math.min(22.0, Number(p.thickRoot) || 13.0));
  p.thickTip = Math.max(4.5, Math.min(p.thickRoot, Number(p.thickTip) || 7.5));
  p.teMin = Math.max(0.25, Math.min(1.2, Number(p.teMin) || 0.45));

  if (!rawD) return { p };

  const d = { ...rawD };
  d.tipClearance = Math.max(0.6, Math.min(8.0, Number(d.tipClearance) || 1.5));
  d.wallThick = Math.max(1.2, Math.min(6.0, Number(d.wallThick) || 2.2));
  d.ductHeight = Math.max(12.0, Math.min(60.0, Number(d.ductHeight) || 22.0));
  d.strutCount = Math.max(2, Math.min(6, Math.round(Number(d.strutCount) || 3)));
  d.motorMountDiam = Math.max(p.hubDiam + 2.0, Math.min(dMm * 0.45, Number(d.motorMountDiam) || 22.0));
  return { p, d };
}

export function getRadii(p) {
  const rTip = (p.diameterIn * 25.4) / 2;
  const rHub = p.hubDiam / 2;
  const span = Math.max(8, rTip - rHub);
  return { rHub, rTip, span, diameterMm: rTip * 2 };
}

// Taburan kord mengikut bentuk planform industri (mm)
export function getChordMm(u, p) {
  const { diameterMm } = getRadii(p);
  const uClamped = Math.max(0, Math.min(1, u));
  // Kord asas rujukan (skala terhadap diameter dron)
  const baseMaxChord = diameterMm * 0.125 * (p.chordScale || 1.0) * Math.pow(3 / p.blades, 0.22);

  let shapeFactor = 1.0;
  if (p.planform === 'elliptical') {
    // Profil eliptikal licin (cekap untuk long-range)
    const rootBlend = 0.55 + 0.45 * Math.sin(Math.PI * Math.pow(uClamped, 0.78));
    const tipFade = Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.max(0, (uClamped - 0.15) / 0.85), 2.1)));
    shapeFactor = Math.max(0.24, 0.52 * rootBlend + 0.62 * tipFade);
  } else if (p.planform === 'bullnose') {
    // Hujung lebar untuk tujahan maksimum pada diameter terhad (Cinewhoop/FPV)
    shapeFactor = 0.62 + 0.48 * Math.sin(Math.PI * Math.pow(uClamped, 0.65));
    if (uClamped > 0.75) {
      shapeFactor = Math.max(0.68, shapeFactor);
    }
  } else if (p.planform === 'scimitar') {
    // Ramping di pangkal, melebar di tengah, menirus tajam di hujung untuk senyap
    shapeFactor = 0.52 + 0.62 * Math.sin(Math.PI * Math.pow(uClamped, 0.85)) * (1 - 0.35 * Math.pow(uClamped, 2.5));
  } else {
    // Standard / APC Tapered
    shapeFactor = 0.56 + 0.54 * Math.sin(Math.PI * Math.pow(uClamped, 0.72)) * (1 - 0.28 * Math.pow(uClamped, 2.2));
  }

  return Math.max(4.0, baseMaxChord * shapeFactor);
}

// Lengkungan sapuan (Sweep) dalam mm — menggunakan lengkung monotonik / scimitar yang disahkan
export function getSweepMm(u, p) {
  const uPos = Math.max(0, Math.min(1, u));
  const amp = p.sweepAmp || 0;
  if (amp === 0) return 0;
  if (p.planform === 'scimitar') {
    return amp * (0.45 * Math.sin(Math.PI * uPos) - 1.15 * Math.pow(uPos, 1.85));
  }
  return amp * Math.pow(uPos, 1.6);
}

// Sudut pintalan geometri beta(r) = atan(Pitch / (2*pi*r)) dengan washout hujung
export function getPitchAngleDeg(rMm, u, p) {
  const pitchMm = p.pitchIn * 25.4;
  const rawDeg = (Math.atan2(pitchMm, Math.max(2.0, 2 * Math.PI * rMm)) * 180) / Math.PI;
  const washout = (p.washoutDeg || 0) * Math.pow(Math.max(0, u), 2.0);
  return Math.max(5.0, Math.min(62.0, rawDeg - washout));
}

// Penjana koordinat 2D aerofoil (NACA 4-digit camber + thickness + TE minimum untuk CAD/3D Print)
export function generateAirfoil2D(chord, airfoilType, thickPct, teMinMm, nPts = 26) {
  const af = AIRFOIL_DB[airfoilType] || AIRFOIL_DB.clarkY;
  const m = af.camberPct / 100;
  const pos = af.maxCamberPos;
  const tMax = Math.max(teMinMm, (thickPct / 100) * chord);

  const upper = [];
  const lower = [];

  for (let i = 0; i <= nPts; i++) {
    const thetaCos = (i / nPts) * Math.PI;
    const xNorm = 0.5 * (1 - Math.cos(thetaCos));
    // Paksi rujukan pada 35% kord (berhampiran pusat aerodinamik & emparan)
    const x = (xNorm - 0.35) * chord;

    let yc = 0;
    let dycDx = 0;
    if (m > 0 && pos > 0 && pos < 1) {
      if (xNorm < pos) {
        yc = (m / (pos * pos)) * (2 * pos * xNorm - xNorm * xNorm) * chord;
        dycDx = (2 * m / (pos * pos)) * (pos - xNorm);
      } else {
        yc = (m / Math.pow(1 - pos, 2)) * ((1 - 2 * pos) + 2 * pos * xNorm - xNorm * xNorm) * chord;
        dycDx = (2 * m / Math.pow(1 - pos, 2)) * (pos - xNorm);
      }
    }

    const x2 = xNorm * xNorm;
    const x3 = x2 * xNorm;
    const x4 = x2 * x2;
    const ytNaca = (tMax / 0.2) * (
      0.2969 * Math.sqrt(xNorm) -
      0.1260 * xNorm -
      0.3516 * x2 +
      0.2843 * x3 -
      0.1015 * x4
    );

    const yt = Math.max(0, ytNaca + 0.5 * teMinMm * x3);
    const angle = Math.atan(dycDx);
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    upper.push({ x: x - yt * sinA, y: yc + yt * cosA });
    lower.push({ x: x + yt * sinA, y: yc - yt * cosA });
  }

  const loop = [];
  for (let i = nPts; i >= 0; i--) loop.push(upper[i]);
  for (let i = 1; i <= nPts; i++) loop.push(lower[i]);
  return loop;
}

// Model pekali angkat (CL) & seretan (CD) khusus Low-Re UAV dengan peralihan pasca-stall licin
function evalAirfoilPolar(alphaDeg, Re, airfoilType) {
  const af = AIRFOIL_DB[airfoilType] || AIRFOIL_DB.clarkY;
  const reEff = Math.max(8000, Re);
  const reFactor = Math.min(1.0, Math.pow(reEff / 100000, 0.14));

  const alphaRad = (alphaDeg * Math.PI) / 180;
  const alpha0Rad = (af.alpha0Deg * Math.PI) / 180;
  const clLinear = af.clSlope * (alphaRad - alpha0Rad) * (0.88 + 0.12 * reFactor);

  // Model stall licin (gabungan linear + Viterna flat plate)
  const clMax = af.clMaxBase * (0.82 + 0.18 * reFactor);
  const clFlat = 1.05 * Math.sin(2 * alphaRad);

  let cl;
  if (alphaDeg >= -8 && alphaDeg <= af.alphaStallDeg) {
    cl = Math.max(-0.9, Math.min(clMax, clLinear));
  } else if (alphaDeg > af.alphaStallDeg) {
    const w = Math.min(1, (alphaDeg - af.alphaStallDeg) / 12.0);
    cl = (1 - w) * clMax + w * clFlat;
  } else {
    const w = Math.min(1, (-8 - alphaDeg) / 12.0);
    cl = (1 - w) * Math.max(-0.9, clLinear) + w * clFlat;
  }

  // Seretan profil (geseran Low-Re + seretan tekanan + seretan stall)
  const cd0 = af.cd0Base + 1600 / Math.pow(reEff, 0.92);
  const dAlpha = Math.max(0, Math.abs(alphaDeg - 2.0) - 4.0);
  const cdAlpha = 0.0022 * Math.pow(dAlpha, 1.75);
  const cdStall = alphaDeg > af.alphaStallDeg
    ? 0.035 * Math.pow(alphaDeg - af.alphaStallDeg, 1.35)
    : (alphaDeg < -8 ? 0.03 * Math.pow(-8 - alphaDeg, 1.3) : 0);

  const cd = Math.min(1.4, cd0 + cdAlpha + cdStall);
  return { cl, cd, stalled: alphaDeg > af.alphaStallDeg || alphaDeg < -6.0 };
}

// Penyelesai BEMT berulang lengkap (20 segmen jejari)
export function solveBEMT(rawP, rawD = null) {
  const { p, d } = enforceConstraints(rawP, rawD);
  const { rho, speedOfSound } = getAtmosphere(p.altitudeM);
  const { rHub, rTip, span, diameterMm } = getRadii(p);

  const R = rTip / 1000;
  const Rh = rHub / 1000;
  const discArea = Math.PI * R * R;
  const omega = (2 * Math.PI * p.rpm) / 60;
  const uTip = omega * R;
  const tipMach = uTip / speedOfSound;
  const vInf = Math.max(0, p.flightSpeed || 0);

  const nSeg = 20;
  const dr = (span / 1000) / nSeg;
  const stations = [];

  let totalThrustN = 0;
  let totalTorqueNm = 0;
  let stalledCount = 0;

  // Kesan Duct / Prop Guard (mengurangkan kehilangan pusaran hujung)
  const isDucted = Boolean(d && d.enableDuct);
  const ductGapRatio = isDucted ? d.tipClearance / rTip : 1.0;

  for (let i = 0; i < nSeg; i++) {
    const u = (i + 0.5) / nSeg;
    const rMm = rHub + u * span;
    const r = rMm / 1000;
    const chordMm = getChordMm(u, p);
    const c = chordMm / 1000;
    const betaDeg = getPitchAngleDeg(rMm, u, p);
    const betaRad = (betaDeg * Math.PI) / 180;
    const solidity = (p.blades * c) / (2 * Math.PI * r);

    const U = omega * r;

    // Fungsi baki BEMT: g(vi) = dT_bladeElement - dT_momentum
    let aPrime = 0.02;

    const evalAtVi = (vi, ap) => {
      const vAxial = vInf + vi;
      const vTang = Math.max(0.05, U * (1 - ap));
      const W = Math.hypot(vAxial, vTang);
      const phi = Math.atan2(vAxial, vTang);
      const sinPhi = Math.max(0.015, Math.sin(phi));
      const cosPhi = Math.cos(phi);

      // Faktor kehilangan hujung & pangkal Prandtl
      const fTip = (p.blades / 2) * ((R - r) / Math.max(1e-4, r * sinPhi));
      let Ftip = (2 / Math.PI) * Math.acos(Math.min(1, Math.exp(-Math.min(20, fTip))));
      if (isDucted) {
        // Duct rapat memulihkan sebahagian besar kehilangan hujung
        const recovery = Math.max(0.35, 1 - 12 * ductGapRatio);
        Ftip = Ftip + (1 - Ftip) * recovery;
      }

      const fRoot = (p.blades / 2) * ((r - Rh) / Math.max(1e-4, r * sinPhi));
      const Froot = (2 / Math.PI) * Math.acos(Math.min(1, Math.exp(-Math.min(20, fRoot))));
      const F = Math.max(0.06, Ftip * Froot);

      const alphaDeg = betaDeg - (phi * 180) / Math.PI;
      const Re = (rho * W * c) / MU_AIR;
      const { cl, cd, stalled } = evalAirfoilPolar(alphaDeg, Re, p.airfoilType);

      const q = 0.5 * rho * W * W;
      const dT_be = p.blades * q * c * (cl * cosPhi - cd * sinPhi) * dr;
      const dQ_be = p.blades * q * c * (cl * sinPhi + cd * cosPhi) * r * dr;
      const dT_mom = 4 * Math.PI * r * rho * vAxial * vi * F * dr;

      return { dT_be, dQ_be, dT_mom, W, phi, alphaDeg, Re, cl, cd, F, stalled, vAxial, vTang };
    };

    // 3 lelaran luar untuk kemas kini aPrime, setiap satu guna bisection 22 langkah untuk vi
    let res = null;
    let viSol = 0;

    for (let outer = 0; outer < 3; outer++) {
      let lo = 0.0;
      let hi = Math.max(12.0, 0.85 * U);

      for (let it = 0; it < 22; it++) {
        const mid = 0.5 * (lo + hi);
        const ev = evalAtVi(mid, aPrime);
        if (ev.dT_be - ev.dT_mom > 0) lo = mid;
        else hi = mid;
      }
      viSol = 0.5 * (lo + hi);
      res = evalAtVi(viSol, aPrime);

      const denomQ = 4 * Math.PI * r * r * r * rho * Math.max(0.2, res.vAxial) * Math.max(1, omega) * res.F * dr;
      const newAp = Math.max(0, Math.min(0.35, res.dQ_be / Math.max(1e-9, denomQ)));
      aPrime = 0.5 * aPrime + 0.5 * newAp;
    }

    totalThrustN += Math.max(0, res.dT_be);
    totalTorqueNm += Math.max(0, res.dQ_be);
    if (res.stalled && u > 0.35) stalledCount++;

    stations.push({
      u,
      rOverR: r / R,
      rMm,
      chordMm,
      betaDeg,
      phiDeg: (res.phi * 180) / Math.PI,
      alphaDeg: res.alphaDeg,
      U,
      vi: viSol,
      vAxial: res.vAxial,
      W: res.W,
      Re: res.Re,
      cl: res.cl,
      cd: res.cd,
      F: res.F,
      solidity,
      stalled: res.stalled,
      dTdr: res.dT_be / dr, // N/m
      dQdr: res.dQ_be / dr  // N·m/m
    });
  }

  // Simpan tujahan bilah tulen & bonus sedutan Inlet Lip Duct secara berasingan
  const bladeThrustN = totalThrustN;
  let ductLipThrustN = 0;
  if (isDucted && d.inletLip) {
    const lipBonus = Math.max(0.03, 0.14 * Math.max(0, 1 - 15 * ductGapRatio));
    ductLipThrustN = bladeThrustN * lipBonus;
    totalThrustN = bladeThrustN + ductLipThrustN;
  }

  const thrustGf = (totalThrustN / G_ACCEL) * 1000;
  const shaftPowerW = totalTorqueNm * omega;
  const motorEff = 0.80; // Motor BLDC dron berkualiti (~78–84%)
  const elecPowerW = shaftPowerW / motorEff;

  // Kecekapan & Pekali Tak Berdimensi Industri
  const effGfPerW = elecPowerW > 0.05 ? thrustGf / elecPowerW : 0;
  const idealHoverPowerW = totalThrustN > 0
    ? Math.pow(totalThrustN, 1.5) / Math.sqrt(2 * rho * discArea)
    : 0;
  const figureOfMerit = (vInf < 0.2 && shaftPowerW > 0.05)
    ? Math.min(0.95, idealHoverPowerW / shaftPowerW)
    : null;
  const propEff = (vInf >= 0.2 && shaftPowerW > 0.05)
    ? Math.min(0.95, (totalThrustN * vInf) / shaftPowerW)
    : null;

  const nRevPerSec = p.rpm / 60;
  const D = diameterMm / 1000;
  const advanceRatioJ = nRevPerSec > 0 ? vInf / (nRevPerSec * D) : 0;
  const ct = (nRevPerSec > 0 && D > 0)
    ? totalThrustN / (rho * Math.pow(nRevPerSec, 2) * Math.pow(D, 4))
    : 0;
  const cp = (nRevPerSec > 0 && D > 0)
    ? shaftPowerW / (rho * Math.pow(nRevPerSec, 3) * Math.pow(D, 5))
    : 0;
  const discLoadingNm2 = discArea > 0 ? totalThrustN / discArea : 0;

  // Aeroakustik UAV (BPF & Anggaran SPL dBA @ 1m)
  const bpfHz = (p.blades * p.rpm) / 60;
  const lpBase = 68.0
    + 50 * Math.log10(Math.max(10, uTip) / 120)
    + 10 * Math.log10(Math.max(1e-4, discArea) / 0.0127);
  const dLSweep = p.planform === 'scimitar' ? -2.8 : (p.sweepAmp > 2 ? -1.2 : 0);
  const dLDuct = isDucted ? (d.tipClearance < 1.5 ? 2.5 : 1.0) : 0;
  const dLMach = tipMach > 0.55 ? 18 * (tipMach - 0.55) : 0;
  const splDba = Math.max(35, lpBase + dLSweep + dLDuct + dLMach);

  // Padanan Sistem Kuasa Dron (Multi-rotor)
  const rotorCount = p.rotorCount || 4;
  const totalDroneThrustGf = thrustGf * rotorCount;
  const twr = p.droneMassG > 0 ? totalDroneThrustGf / p.droneMassG : 0;
  const packVoltage = (p.batteryCells || 6) * 3.7;
  const currentPerMotorA = packVoltage > 0 ? elecPowerW / packVoltage : 0;
  const totalCurrentA = currentPerMotorA * rotorCount;

  // Anggaran masa terbang: Mod Hover (V_inf <= 0.2 m/s, skala P ∝ T^1.5) vs Mod Terbang Maju (kuasa titik operasi semasa)
  const isHoverMode = vInf <= 0.2;
  const hoverThrustPerRotorGf = (p.droneMassG || 650) / rotorCount;
  const hoverThrottleRatio = thrustGf > 1 ? Math.pow(hoverThrustPerRotorGf / thrustGf, 0.5) : 1.5;
  const hoverPowerTotalW = isHoverMode
    ? (thrustGf > 1 ? (elecPowerW * rotorCount) * Math.pow(hoverThrustPerRotorGf / thrustGf, 1.5) : 0)
    : (elecPowerW * rotorCount);
  const usableWh = packVoltage * ((p.batteryMah || 1300) / 1000) * 0.80; // 80% DoD LiPo
  const estHoverMin = hoverPowerTotalW > 1 ? (usableWh / hoverPowerTotalW) * 60 : 0;

  // Stesen rujukan 75% jejari (piawai industri propeller)
  const st75 = stations[Math.min(nSeg - 1, Math.floor(nSeg * 0.75))];
  const stRoot = stations[0];
  const stTip = stations[nSeg - 1];

  // Enjin Diagnostik Kejuruteraan
  const diagnostics = [];
  if (tipMach > 0.70) {
    diagnostics.push({ level: 'error', text: `Tip Mach kritikal (M=${tipMach.toFixed(2)} > 0.70): Seretan gelombang melonjak & bunyi sangat nyaring. Turunkan RPM atau diameter.` });
  } else if (tipMach > 0.60) {
    diagnostics.push({ level: 'warn', text: `Tip Mach tinggi (M=${tipMach.toFixed(2)}): Mendekati had kebolehmampatan, kecekapan mula merosot.` });
  }

  if (stalledCount >= 5) {
    diagnostics.push({ level: 'error', text: `Stall meluas di zon kerja utama (${stalledCount}/13 segmen luar, u > 0.35): Pitch terlalu curam bagi kelajuan ini. Kurangkan Pitch atau naikkan V_inf.` });
  } else if (stalledCount >= 3) {
    diagnostics.push({ level: 'warn', text: `Stall separa di zon tengah bilah (${stalledCount}/13 segmen luar): Kecekapan mula merosot; pertimbangkan pengurangan Pitch atau tambah Washout.` });
  }

  if (twr < 1.2) {
    const vNote = vInf > 0.5
      ? ` (Nota: V∞=${vInf.toFixed(1)} m/s mengurangkan sudut serangan & tujahan; naikkan RPM atau uji pada V∞=0 untuk semakan hover).`
      : ' (sasaran selamat ≥ 2.0:1).';
    diagnostics.push({ level: 'error', text: `TWR terlalu rendah (${twr.toFixed(2)}:1): Dron tidak cukup daya tujahan pada titik operasi ini${vNote}` });
  } else if (twr < 1.8) {
    diagnostics.push({ level: 'warn', text: `TWR sederhana (${twr.toFixed(2)}:1): Cukup untuk hover tenang, tetapi margin kawalan angin terhad (sasaran ≥ 2.0:1).` });
  }

  if (p.teMin < 0.4) {
    diagnostics.push({ level: 'warn', text: `Pinggir belakang terlalu nipis (TE=${p.teMin.toFixed(2)}mm): Risiko koyak/melengkung semasa cetakan 3D (disyorkan ≥ 0.45mm).` });
  }

  if (st75.Re < 25000) {
    diagnostics.push({ level: 'warn', text: `Nombor Reynolds rendah di 75%R (Re=${Math.round(st75.Re).toLocaleString()}): Seretan kelikatan tinggi; pertimbangkan profil Eppler E63 atau Thin Cambered.` });
  }

  if (isDucted && d.tipClearance > 3.0) {
    diagnostics.push({ level: 'warn', text: `Tip clearance duct terlalu besar (${d.tipClearance.toFixed(1)}mm): Kelebihan aerodinamik duct hilang; sasarkan 1.0–2.0 mm.` });
  }

  return {
    propCode: getPropCode(p),
    rHub, rTip, span, diameterMm, discArea,
    rho, speedOfSound,
    omega, uTip, tipMach,
    bladeThrustN, ductLipThrustN, totalThrustN, thrustGf, totalDroneThrustGf, isHoverMode,
    totalTorqueNm, shaftPowerW, elecPowerW,
    effGfPerW, figureOfMerit, propEff,
    advanceRatioJ, ct, cp, discLoadingNm2,
    bpfHz, splDba,
    twr, packVoltage, currentPerMotorA, totalCurrentA,
    hoverThrottleRatio, estHoverMin,
    re75: st75.Re,
    pitch75: st75.betaDeg,
    alpha75: st75.alphaDeg,
    rootPitch: stRoot.betaDeg,
    tipPitch: stTip.betaDeg,
    stalledCount,
    stations,
    diagnostics
  };
}

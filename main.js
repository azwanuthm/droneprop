// Konduktor Utama: Studio Propeller Dron (BEMT) + Prop Guard Duct + Eksport STEP/STL
import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';

import { PRESETS } from './presets.js';
import { solveBEMT, enforceConstraints } from './aeroMath.js';
import { createViewer } from './viewer3D.js';
import { rebuildProp3D } from './propBuilder.js';
import { rebuildDuct3D } from './ductBuilder.js';
import { createQuadSystem, computeQuadMixing, createFcSimulator, drawQuadRightCharts } from './quadBuilder.js';
import { drawCharts2D } from './charts2D.js';
import { buildReportText, downloadHTMLReport } from './paramExporter.js';

const $ = (id) => document.getElementById(id);
const viewer = createViewer($('canvasWrap'));

let activeWorkspace = 'prop';
let lastMetrics = null;
const quadSystem = createQuadSystem(viewer.scene);
let lastQuadMix = null;
const fcSim = createFcSimulator();

function readState() {
  const rawP = {
    diameterIn: Number($('inpDiam').value),
    pitchIn: Number($('inpPitch').value),
    blades: Number($('inpBlades').value),
    rotationDir: $('selRotDir').value,
    airfoilType: $('selAirfoil').value,
    planform: $('selPlanform').value,
    chordScale: Number($('inpChordScale').value),
    washoutDeg: Number($('inpWashout').value),
    sweepAmp: Number($('inpSweep').value),
    rakeDeg: Number($('inpRake').value),
    tipTaper: Number($('inpTipTaper').value),
    thickRoot: Number($('inpThickRoot').value),
    thickTip: Number($('inpThickTip').value),
    teMin: Number($('inpTEMin').value),
    hubDiam: Number($('inpHubDiam').value),
    hubHeight: Number($('inpHubHeight').value),
    shaftBore: Number($('inpShaftBore').value),
    rpm: Number($('inpRPM').value),
    flightSpeed: Number($('inpVinf').value),
    altitudeM: Number($('inpAlt').value),
    droneMassG: Number($('inpMass').value),
    rotorCount: Number($('selRotors').value),
    batteryCells: Number($('selCells').value),
    batteryMah: Number($('inpMah').value),
    materialType: $('selMaterial').value,
    tropicalClimate: $('chkTropical').checked
  };

  const rawD = {
    enableDuct: $('chkEnableDuct').checked,
    tipClearance: Number($('inpDuctGap').value),
    ductHeight: Number($('inpDuctH').value),
    wallThick: Number($('inpDuctWall').value),
    inletLip: $('chkInletLip').checked,
    strutCount: Number($('inpStruts').value),
    strutWidth: Number($('inpStrutW').value),
    strutHeight: Number($('inpStrutH').value),
    motorMountDiam: Number($('inpMountDiam').value),
    showCfdDomain: $('chkCfdDomain').checked
  };

  return enforceConstraints(rawP, rawD);
}

function syncLabels(p, d, m) {
  $('propCodeBadge').textContent = m.propCode;
  $('valDiam').textContent = `${p.diameterIn.toFixed(1)}" (${m.diameterMm.toFixed(1)} mm)`;
  $('valPitch').textContent = `${p.pitchIn.toFixed(1)}"`;
  $('valBlades').textContent = p.blades;
  $('valRPM').textContent = `${p.rpm.toLocaleString()} rpm`;
  $('valVinf').textContent = p.flightSpeed <= 0.05 ? '0.0 m/s (Hover)' : `${p.flightSpeed.toFixed(1)} m/s`;
  $('valAlt').textContent = `${p.altitudeM} m`;
  $('valMass').textContent = `${p.droneMassG} g`;
  $('valMah').textContent = `${p.batteryMah} mAh`;

  $('valChordScale').textContent = `${p.chordScale.toFixed(2)}×`;
  $('valWashout').textContent = `${p.washoutDeg.toFixed(1)}°`;
  $('valSweep').textContent = `${p.sweepAmp.toFixed(1)} mm`;
  $('valRake').textContent = `${p.rakeDeg > 0 ? '+' : ''}${p.rakeDeg.toFixed(1)}°`;
  $('valTipTaper').textContent = `${p.tipTaper.toFixed(2)}×`;
  $('valThickRoot').textContent = `${p.thickRoot.toFixed(1)}%`;
  $('valThickTip').textContent = `${p.thickTip.toFixed(1)}%`;
  $('valTEMin').textContent = `${p.teMin.toFixed(2)} mm`;
  $('valShaftBore').textContent = `${p.shaftBore.toFixed(1)} mm`;
  $('valHubDiam').textContent = `${p.hubDiam.toFixed(1)} mm`;
  $('valHubHeight').textContent = `${p.hubHeight.toFixed(1)} mm`;

  // Label Duct
  $('valDuctGap').textContent = `${d.tipClearance.toFixed(1)} mm`;
  $('valDuctH').textContent = `${d.ductHeight.toFixed(0)} mm`;
  $('valDuctWall').textContent = `${d.wallThick.toFixed(1)} mm`;
  $('valStruts').textContent = d.strutCount;
  $('valStrutW').textContent = `${d.strutWidth.toFixed(1)} mm`;
  $('valStrutH').textContent = `${d.strutHeight.toFixed(1)} mm`;
  $('valMountDiam').textContent = `${d.motorMountDiam.toFixed(1)} mm`;

  $('syncProp').textContent = `${p.diameterIn.toFixed(1)}"`;
  $('syncBore').textContent = `${(m.diameterMm + 2 * d.tipClearance).toFixed(1)} mm`;
  $('syncGap').textContent = `${d.tipClearance.toFixed(1)} mm`;
  $('syncBlades').textContent = p.blades;
}

function renderDiagnostics(diags) {
  const box = $('diagBox');
  if (!diags || diags.length === 0) {
    box.className = 'rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[10.5px] leading-snug text-emerald-800 font-semibold';
    box.innerHTML = '✓ Reka Bentuk Seimbang (Dalam Julat Industri)';
    return;
  }
  const hasErr = diags.some((item) => item.level === 'error');
  box.className = hasErr
    ? 'rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[10.5px] leading-snug text-rose-800 space-y-1'
    : 'rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[10.5px] leading-snug text-amber-800 space-y-1';

  const top = [...diags]
    .sort((a, b) => (a.level === 'error' ? -1 : 1) - (b.level === 'error' ? -1 : 1))
    .slice(0, 3);
  box.innerHTML = top
    .map((item) => `<div class="font-semibold">${item.level === 'error' ? '⛔' : '⚠'} ${item.text}</div>`)
    .join('');
}

function updateAll() {
  const { p, d } = readState();
  const m = solveBEMT(p, d);
  lastMetrics = { p, d, m };

  syncLabels(p, d, m);
  renderDiagnostics(m.diagnostics);

  // Panel Metrik Kanan Bawah
  $('badgeFlightMode').textContent = p.flightSpeed <= 0.05 ? 'HOVER' : `CLIMB ${p.flightSpeed.toFixed(0)}m/s`;
  $('outThrust').textContent = `${m.thrustGf.toFixed(0)} gf (${m.totalThrustN.toFixed(2)} N)`;
  $('outPower').textContent = `${m.elecPowerW.toFixed(1)} W`;
  $('outEff').textContent = `${m.effGfPerW.toFixed(2)} gf/W`;

  if (m.figureOfMerit !== null) {
    $('lblFmEta').textContent = 'Figure of Merit (FM)';
    $('outFmEta').textContent = `${(m.figureOfMerit * 100).toFixed(1)}%`;
  } else {
    $('lblFmEta').textContent = 'Kecekapan Propulsif';
    $('outFmEta').textContent = `${(m.propEff * 100).toFixed(1)}%`;
  }

  const machEl = $('outMach');
  machEl.textContent = `${m.uTip.toFixed(0)} m/s (M=${m.tipMach.toFixed(2)})`;
  machEl.className = m.tipMach < 0.60 ? 'font-bold text-emerald-400' : (m.tipMach <= 0.70 ? 'font-bold text-amber-300' : 'font-bold text-rose-400');

  $('outCoeffs').textContent = `${m.ct.toFixed(3)} / ${m.cp.toFixed(3)} / ${m.advanceRatioJ.toFixed(2)}`;
  $('outNoise').textContent = `${m.splDba.toFixed(1)} dBA (${m.bpfHz.toFixed(0)} Hz)`;

  const twrEl = $('outTWR');
  twrEl.textContent = `${m.twr.toFixed(2)}:1`;
  twrEl.className = m.twr >= 2.0 ? 'font-bold text-emerald-400' : (m.twr >= 1.4 ? 'font-bold text-amber-300' : 'font-bold text-rose-400');

  $('outCurrent').textContent = `${m.currentPerMotorA.toFixed(1)} A / motor`;
  $('lblFlightTime').textContent = m.isHoverMode ? 'Anggaran Hover' : 'Masa Terbang (Semasa)';
  $('outFlightTime').textContent = `${m.estHoverMin.toFixed(1)} min`;

  const sfEl = $('outStructSF');
  sfEl.textContent = `${m.rootCentrifugalStressMpa.toFixed(1)} MPa (SF ${m.structuralSF.toFixed(1)})`;
  sfEl.className = m.structuralSF >= m.minSF ? 'font-bold text-emerald-400' : 'font-bold text-rose-400';
  $('outIsoBal').textContent = `≤ ${m.isoG63_tipMg.toFixed(2)} mg (${m.estMassG.toFixed(1)}g)`;

  // Bina semula 3D
  const isDuctWs = activeWorkspace === 'duct';
  const isQuadWs = activeWorkspace === 'quad';
  rebuildProp3D(p, viewer, {
    showRibs: !isDuctWs && !isQuadWs && $('chkRibs').checked,
    showAxis: !isQuadWs && $('chkAxis').checked,
    showContour: !isQuadWs && $('chkContour').checked,
    showLabels: !isQuadWs && $('chkLabels3D').checked,
    showVortex: !isQuadWs && $('chkVortex').checked,
    transparent: !isQuadWs && $('chkTransparent').checked,
    metrics: m
  });

  rebuildDuct3D(p, d, viewer, {
    visible: !isQuadWs && (d.enableDuct || isDuctWs),
    solidMode: isDuctWs
  });

  viewer.propGroup.visible = !isQuadWs;
  viewer.axisGroup.visible = !isQuadWs;
  quadSystem.quadRoot.visible = isQuadWs;

  if (isQuadWs) {
    quadSystem.rebuild(p, viewer.propGroup);
    updateQuadControlsUI(p, m);
  }

  // Graf 2D (Tab 1/2: Keratan & Span | Tab 3: FC PID & Segitiga Halaju Dinamik)
  if (!isQuadWs) {
    const stIdx = Number($('selStation').value);
    drawCharts2D(p, m, stIdx, $('canvasAirfoil'), $('canvasTriangle'), $('canvasSpan'), $('stationBadge'));
  }
}

// --- Penukar Workspace (3 Tab) ---
function syncYawLock() {
  const windActive = fcSim.sim.steadyWindMs > 0.05 || fcSim.sim.gustPulseMs > 0.2;
  const yawInput = $('inpQYaw');
  const lockBadge = $('yawLockBadge');
  if (!yawInput) return;
  if (windActive) {
    if (Number(yawInput.value) !== 0) yawInput.value = 0;
    yawInput.disabled = true;
    yawInput.className = 'w-full accent-amber-600 opacity-40 cursor-not-allowed';
    if (lockBadge) lockBadge.classList.remove('hidden');
  } else {
    yawInput.disabled = false;
    yawInput.className = 'w-full accent-amber-600';
    if (lockBadge) lockBadge.classList.add('hidden');
  }
}

function buildQuadSnapshot() {
  if (!lastMetrics) return null;
  const { p, m } = lastMetrics;
  // Jika pengguna belum pernah buka Tab 3, kira nilai hover lalai berasaskan Tab 1
  if (!lastQuadMix) {
    const hoverPct = Math.max(15, Math.min(95, Math.round(Math.sqrt(((p.droneMassG || 650) / 4) / Math.max(1, m.thrustGf)) * 100)));
    const mix = computeQuadMixing({ throttle: hoverPct, pitch: 0, roll: 0, yaw: 0 }, p, m, fcSim.sim);
    return {
      testedInTab3: false,
      throttlePct: hoverPct,
      pitchPct: 0,
      rollPct: 0,
      yawPct: 0,
      ...mix
    };
  }
  return {
    testedInTab3: true,
    throttlePct: Number($('inpQThrottle').value),
    pitchPct: Number($('inpQPitch').value),
    rollPct: Number($('inpQRoll').value),
    yawPct: Number($('inpQYaw').value),
    ...lastQuadMix
  };
}

function updateQuadControlsUI(p, m) {
  syncYawLock();
  const ctrl = {
    throttle: Number($('inpQThrottle').value),
    pitch: Number($('inpQPitch').value),
    roll: Number($('inpQRoll').value),
    yaw: Number($('inpQYaw').value)
  };
  $('valQThrottle').textContent = `${ctrl.throttle}%`;
  $('valQPitch').textContent = `${ctrl.pitch > 0 ? '+' : ''}${ctrl.pitch}%`;
  $('valQRoll').textContent = `${ctrl.roll > 0 ? '+' : ''}${ctrl.roll}%`;
  $('valQYaw').textContent = `${ctrl.yaw > 0 ? '+' : ''}${ctrl.yaw}%`;

  const mix = computeQuadMixing(ctrl, p, m, fcSim.sim);
  lastQuadMix = mix;
  quadSystem.updateVisuals(mix, p);

  const badge = $('qStatusBadge');
  badge.textContent = mix.statusText;
  badge.className = `font-extrabold text-[10px] ${mix.statusColor}`;

  const hud = $('quadHudBanner');
  if (hud) {
    hud.textContent = mix.hudTitle;
    const hudStyles = {
      ok: 'bg-emerald-50/95 text-emerald-800 border-emerald-300',
      info: 'bg-blue-50/95 text-blue-800 border-blue-300',
      warn: 'bg-amber-50/95 text-amber-900 border-amber-300',
      error: 'bg-rose-600/95 text-white border-rose-700 animate-pulse'
    };
    hud.className = `${activeWorkspace !== 'quad' ? 'hidden ' : ''}fixed top-14 left-1/2 -translate-x-1/2 z-20 rounded-xl px-4 py-1.5 text-xs font-extrabold shadow-md backdrop-blur-md border transition-all ${hudStyles[mix.hudLevel] || hudStyles.ok}`;
  }
  $('quadTipBox').textContent = mix.tipText;
  $('qThrustVsW').textContent = `${mix.totalThrustGf.toFixed(0)} / ${mix.weightGf.toFixed(0)} gf`;
  $('qHoverMargin').textContent = `${mix.hoverThrottlePct.toFixed(0)}% / +${mix.headroomPct.toFixed(0)}%`;
  $('qNetYaw').textContent = `${mix.netYawTorqueNm >= 0 ? '+' : ''}${mix.netYawTorqueNm.toFixed(4)} N·m`;

  mix.motors.forEach((mot, idx) => {
    const el = $(`qM${idx + 1}`);
    if (el) {
      el.textContent = `${Math.round(mot.rpm).toLocaleString()} rpm (${mot.thrustGf.toFixed(0)}g)`;
      el.className = mot.rawU > 1.0 ? 'text-rose-400 font-bold' : (mot.isFightingWind ? 'text-amber-300 font-bold' : 'text-slate-200');
    }
  });

  drawQuadRightCharts(
    p, m, mix, fcSim.sim,
    $('canvasAirfoil'), $('canvasTriangle'), $('canvasSpan'), $('stationBadge'), $('pidCaption')
  );
}

function setQuadScenario(sceneKey) {
  const hoverPct = lastMetrics
    ? Math.max(15, Math.min(95, Math.round(Math.sqrt(((lastMetrics.p.droneMassG || 650) / 4) / Math.max(1, lastMetrics.m.thrustGf)) * 100)))
    : 50;

  let t = hoverPct, pit = 0, rol = 0, yaw = 0;
  if (sceneKey === 'climb') t = Math.min(95, hoverPct + 22);
  else if (sceneKey === 'pitch') pit = 65;
  else if (sceneKey === 'roll') rol = 65;
  else if (sceneKey === 'yaw') {
    yaw = 70;
    // Kosongkan angin lintang secara automatik supaya demonstrasi Yaw berjalan lancar
    $('inpWindSteady').value = 0;
    $('valWindSteady').textContent = '0.0 m/s';
    fcSim.sim.steadyWindMs = 0;
    fcSim.reset();
    syncYawLock();
  }

  $('inpQThrottle').value = t;
  $('inpQPitch').value = pit;
  $('inpQRoll').value = rol;
  $('inpQYaw').value = yaw;

  document.querySelectorAll('.qscene-btn').forEach((btn) => {
    const active = btn.dataset.qscene === sceneKey;
    const span2 = btn.dataset.qscene === 'yaw' ? ' col-span-2' : '';
    btn.className = active
      ? `qscene-btn rounded-lg border border-blue-500 bg-blue-600 px-1.5 py-1.5 text-[10.5px] font-bold text-white shadow-sm${span2}`
      : `qscene-btn rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-[10.5px] font-bold text-slate-700 hover:bg-blue-50${span2}`;
  });

  if (lastMetrics) updateQuadControlsUI(lastMetrics.p, lastMetrics.m);
}

function switchWorkspace(ws) {
  activeWorkspace = ws;
  const isProp = ws === 'prop';
  const isDuct = ws === 'duct';
  const isQuad = ws === 'quad';

  $('wsProp').classList.toggle('hidden', !isProp);
  $('wsDuct').classList.toggle('hidden', !isDuct);
  $('wsDuct').classList.toggle('flex', isDuct);
  $('wsQuad').classList.toggle('hidden', !isQuad);
  $('wsQuad').classList.toggle('flex', isQuad);
  if ($('quadHudBanner')) $('quadHudBanner').classList.toggle('hidden', !isQuad);
  if ($('topPropVisBar')) $('topPropVisBar').classList.toggle('hidden', isQuad);
  if ($('wrapLbl3D')) $('wrapLbl3D').classList.toggle('hidden', isQuad);
  if ($('wrapTrans')) $('wrapTrans').classList.toggle('hidden', isQuad);
  if ($('rightPanelTitle')) {
    $('rightPanelTitle').textContent = isQuad ? 'FC (PID) & Segitiga Halaju' : 'Analisis Keratan & Span';
  }
  if ($('selStation')) $('selStation').classList.toggle('hidden', isQuad);
  if ($('pidCaption')) $('pidCaption').classList.toggle('hidden', !isQuad);
  if (isQuad) fcSim.reset();

  const activeCls = 'rounded-lg bg-white py-1.5 text-[11px] font-extrabold text-blue-700 shadow-sm';
  const idleCls = 'rounded-lg py-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900';
  $('tabProp').className = isProp ? activeCls : idleCls;
  $('tabDuct').className = isDuct ? activeCls : idleCls;
  $('tabQuad').className = isQuad ? activeCls : idleCls;

  updateAll();
  if (isQuad && lastMetrics) {
    setQuadScenario('hover');
    viewer.setCameraView('iso', quadSystem.getArmLen() * 1.65);
  } else if (lastMetrics) {
    viewer.setCameraView('iso', (lastMetrics.p.diameterIn * 25.4) / 2);
  }
}

$('tabProp').addEventListener('click', () => switchWorkspace('prop'));
$('tabDuct').addEventListener('click', () => switchWorkspace('duct'));
$('tabQuad').addEventListener('click', () => switchWorkspace('quad'));

document.querySelectorAll('.qscene-btn').forEach((btn) => {
  btn.addEventListener('click', () => setQuadScenario(btn.dataset.qscene));
});
$('btnQuadNeutral').addEventListener('click', () => setQuadScenario('hover'));
['inpQThrottle', 'inpQPitch', 'inpQRoll', 'inpQYaw'].forEach((id) => {
  $(id).addEventListener('input', () => {
    if (lastMetrics) updateQuadControlsUI(lastMetrics.p, lastMetrics.m);
  });
});
$('chkFcPid').addEventListener('change', (e) => {
  fcSim.sim.fcEnabled = e.target.checked;
  $('lblFcState').textContent = e.target.checked ? 'FC: ON' : 'FC: OFF';
  $('lblFcState').parentElement.className = e.target.checked
    ? 'inline-flex items-center gap-1.5 text-[10.5px] font-extrabold text-emerald-800 bg-white border border-emerald-300 rounded-full px-2 py-0.5 cursor-pointer'
    : 'inline-flex items-center gap-1.5 text-[10.5px] font-extrabold text-rose-700 bg-rose-50 border border-rose-300 rounded-full px-2 py-0.5 cursor-pointer';
});
$('btnWindGust').addEventListener('click', () => {
  fcSim.triggerGust(9.0);
  syncYawLock();
});
$('btnFcReset').addEventListener('click', () => {
  $('inpWindSteady').value = 0;
  $('valWindSteady').textContent = '0.0 m/s';
  fcSim.sim.steadyWindMs = 0;
  fcSim.reset();
  if (lastMetrics) updateQuadControlsUI(lastMetrics.p, lastMetrics.m);
});
$('inpWindSteady').addEventListener('input', (e) => {
  const w = Number(e.target.value);
  fcSim.sim.steadyWindMs = w;
  $('valWindSteady').textContent = `${w.toFixed(1)} m/s`;
  syncYawLock();
});

// --- Pratetap Industri ---
function applyPreset(key) {
  const pr = PRESETS[key];
  if (!pr) return;
  const v = pr.values;
  const d = pr.duct;

  $('presetTitle').textContent = pr.title;
  $('presetCat').textContent = pr.category;
  $('presetNote').textContent = pr.note;

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const active = btn.dataset.preset === key;
    btn.className = active
      ? 'preset-btn rounded-lg border border-blue-500 bg-blue-600 px-2 py-1.5 text-[11px] font-bold text-white shadow-sm' + (btn.dataset.preset === 'quiet5136' ? ' col-span-2' : '')
      : 'preset-btn rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:border-blue-400 hover:bg-blue-50' + (btn.dataset.preset === 'quiet5136' ? ' col-span-2' : '');
  });

  $('inpDiam').value = v.diameterIn;
  $('inpPitch').value = v.pitchIn;
  $('inpBlades').value = v.blades;
  $('selRotDir').value = v.rotationDir;
  $('selAirfoil').value = v.airfoilType;
  $('selPlanform').value = v.planform;
  $('inpChordScale').value = v.chordScale;
  $('inpWashout').value = v.washoutDeg;
  $('inpSweep').value = v.sweepAmp;
  $('inpThickRoot').value = v.thickRoot;
  $('inpThickTip').value = v.thickTip;
  $('inpTEMin').value = v.teMin;
  $('inpHubDiam').value = v.hubDiam;
  $('inpHubHeight').value = v.hubHeight;
  $('inpShaftBore').value = v.shaftBore;
  $('inpRPM').value = v.rpm;
  $('inpVinf').value = v.flightSpeed;
  $('inpAlt').value = v.altitudeM;
  $('inpMass').value = v.droneMassG;
  $('selRotors').value = v.rotorCount;
  $('selCells').value = v.batteryCells;
  $('inpMah').value = v.batteryMah;

  $('chkEnableDuct').checked = d.enableDuct;
  $('inpDuctGap').value = d.tipClearance;
  $('inpDuctH').value = d.ductHeight;
  $('inpDuctWall').value = d.wallThick;
  $('chkInletLip').checked = d.inletLip;
  $('inpStruts').value = d.strutCount;
  $('inpStrutW').value = d.strutWidth;
  $('inpStrutH').value = d.strutHeight;
  $('inpMountDiam').value = d.motorMountDiam;
  $('chkCfdDomain').checked = d.showCfdDomain;

  updateAll();
  viewer.setCameraView('iso', (v.diameterIn * 25.4) / 2);
}

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

document.querySelectorAll('.view-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const distRef = activeWorkspace === 'quad'
      ? quadSystem.getArmLen() * 1.65
      : (Number($('inpDiam').value) * 25.4) / 2;
    viewer.setCameraView(btn.dataset.view, distRef);
  });
});

$('chkSectionCut').addEventListener('change', (e) => {
  viewer.setSectionCut(e.target.checked);
});

// --- Eksport Fail & Web Worker STEP ---
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBaseName(prefix) {
  const code = lastMetrics ? lastMetrics.m.propCode.replace(/[^a-zA-Z0-9-]/g, '_') : 'Prop';
  return `${prefix}_${code}`;
}

let cadWorker = null;
function setStepBusy(busy, msg = '') {
  ['btnStepBlade', 'btnStepProp', 'btnStepCFD', 'btnStepDuct'].forEach((id) => {
    $(id).disabled = busy;
  });
  $('cadStatus').textContent = msg;
  $('cadStatus').classList.toggle('hidden', !msg || activeWorkspace !== 'prop');
  $('ductCadStatus').textContent = msg;
  $('ductCadStatus').classList.toggle('hidden', !msg || activeWorkspace !== 'duct');
}

function requestSTEP(mode, prefix) {
  if (!cadWorker) {
    cadWorker = new Worker(new URL('./cad.worker.js', import.meta.url), { type: 'module' });
  }
  const { p, d } = readState();
  const baseName = getBaseName(prefix);
  setStepBusy(true, 'Memulakan enjin OpenCascade...');

  cadWorker.onmessage = (e) => {
    const { type, message, buffer } = e.data;
    if (type === 'progress') setStepBusy(true, message);
    else if (type === 'done') {
      downloadBlob(new Blob([buffer], { type: 'application/step' }), `${baseName}.step`);
      setStepBusy(false);
    } else if (type === 'error') {
      alert('Ralat menjana STEP: ' + message);
      setStepBusy(false);
    }
  };
  cadWorker.onerror = (err) => {
    alert('Ralat Web Worker / OpenCascade WASM: ' + (err?.message || 'Gagal memuatkan enjin CAD. Sila muat semula halaman.'));
    setStepBusy(false);
  };
  cadWorker.postMessage({ mode, params: p, ductParams: d });
}

$('btnStepBlade').addEventListener('click', () => requestSTEP('blade', 'Bilah'));
$('btnStepProp').addEventListener('click', () => requestSTEP('propeller', 'Propeller'));
$('btnStepCFD').addEventListener('click', () => requestSTEP('cfd_assembly', 'CFD_MultiBody'));
$('btnStepDuct').addEventListener('click', () => requestSTEP('duct', 'PropGuard_Duct'));

$('btnStlBlade').addEventListener('click', () => {
  viewer.singleBladeGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.singleBladeGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('Bilah')}.stl`);
});
$('btnStlProp').addEventListener('click', () => {
  viewer.propGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.propGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('Propeller')}.stl`);
});
$('btnObjProp').addEventListener('click', () => {
  viewer.propGroup.updateMatrixWorld(true);
  // Tapis keluar garisan visual (Pusaran Tip & Ribs) supaya fail .OBJ hanya mengandungi mesh pepejal bersih
  const cleanGroup = new THREE.Group();
  viewer.propGroup.children.forEach((child) => {
    if (child.isMesh) cleanGroup.add(child.clone());
  });
  cleanGroup.updateMatrixWorld(true);
  const txt = new OBJExporter().parse(cleanGroup);
  downloadBlob(new Blob([txt], { type: 'text/plain' }), `${getBaseName('Propeller')}.obj`);
});
$('btnStlDuct').addEventListener('click', () => {
  viewer.ductGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.ductGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('PropGuard_Duct')}.stl`);
});

$('btnReportHTML').addEventListener('click', () => {
  if (lastMetrics) downloadHTMLReport(lastMetrics.p, lastMetrics.d, lastMetrics.m, buildQuadSnapshot());
});
if ($('btnReportHTMLQuad')) {
  $('btnReportHTMLQuad').addEventListener('click', () => {
    if (lastMetrics) downloadHTMLReport(lastMetrics.p, lastMetrics.d, lastMetrics.m, buildQuadSnapshot());
  });
}

$('btnParamModal').addEventListener('click', () => {
  if (!lastMetrics) return;
  $('paramContent').textContent = buildReportText(lastMetrics.p, lastMetrics.d, lastMetrics.m, 'Rekod Parameter & Panduan CFD', buildQuadSnapshot());
  $('paramModal').classList.remove('hidden');
  $('paramModal').classList.add('flex');
});
$('btnCloseModal').addEventListener('click', () => {
  $('paramModal').classList.add('hidden');
  $('paramModal').classList.remove('flex');
});
$('btnCopyParam').addEventListener('click', () => {
  navigator.clipboard.writeText($('paramContent').textContent);
  $('btnCopyParam').textContent = 'Disalin!';
  setTimeout(() => ($('btnCopyParam').textContent = 'Salin Teks'), 1500);
});
$('btnDownloadParam').addEventListener('click', () => {
  downloadBlob(new Blob([$('paramContent').textContent], { type: 'text/plain;charset=utf-8' }), `${getBaseName('Prop')}_Params.txt`);
});

// Event Listeners
let debounceTimer;
function scheduleUpdate() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updateAll, 25);
}
const QUAD_ONLY_IDS = new Set([
  'chkSectionCut', 'chkSpin', 'inpQThrottle', 'inpQPitch', 'inpQRoll', 'inpQYaw', 'chkFcPid', 'inpWindSteady'
]);
document.querySelectorAll('input, select').forEach((el) => {
  if (!QUAD_ONLY_IDS.has(el.id)) {
    el.addEventListener('input', scheduleUpdate);
    el.addEventListener('change', scheduleUpdate);
  }
});

// Loop Animasi
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (lastMetrics) {
    if (activeWorkspace === 'quad') {
      fcSim.step(dt, lastMetrics.p, lastMetrics.m, Number($('inpQThrottle').value));
      updateQuadControlsUI(lastMetrics.p, lastMetrics.m);
      quadSystem.stepSpin(lastQuadMix, dt);
      quadSystem.stepWind(fcSim.sim.windEffMs, dt);
    } else if ($('chkSpin').checked) {
      const dir = lastMetrics.p.rotationDir === 'CW' ? -1 : 1;
      viewer.propGroup.rotation.z += dir * lastMetrics.m.omega * dt * 0.008;
    }
  }
  viewer.controls.update();
  viewer.renderer.render(viewer.scene, viewer.camera);
}

applyPreset('fpv5045');
animate();

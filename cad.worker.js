// Web Worker Enjin CAD (.STEP Multi-Body & NURBS) berasaskan OpenCascade / Replicad
// Hab (Hub) & setiap Bilah dieksport sebagai Solid Bodies berasingan (makeCompound)
// Menyokong Sweep, Rake (Pre-coning), dan Tip Taper industri
import opencascade from 'replicad-opencascadejs/src/replicad_single.js';
import opencascadeWasm from 'replicad-opencascadejs/src/replicad_single.wasm?url';
import {
  setOC,
  makeCylinder,
  cast,
  makeLine,
  assembleWire,
  draw,
  makeCompound
} from 'replicad';
import {
  enforceConstraints,
  getRadii,
  getChordMm,
  getSweepMm,
  getRakeMm,
  getPitchAngleDeg,
  generateAirfoil2D
} from './aeroMath.js';
import { getDuctWallProfile2D } from './ductBuilder.js';

let ocReady = null;

async function initCAD() {
  if (!ocReady) {
    ocReady = opencascade({
      locateFile: () => opencascadeWasm
    }).then((oc) => {
      setOC(oc);
      return oc;
    });
  }
  return ocReady;
}

function makeBladeSectionWire(u, p) {
  const { rHub, span } = getRadii(p);
  const uClamped = Math.max(0, Math.min(1, u));
  const r = Math.max(rHub * 0.65, rHub + u * span);

  const chord = getChordMm(uClamped, p);
  const thick = p.thickRoot + (p.thickTip - p.thickRoot) * uClamped;
  const sweep = getSweepMm(uClamped, p);
  const rakeZ = getRakeMm(uClamped, p);
  const pitchDeg = getPitchAngleDeg(Math.max(rHub, r), uClamped, p);

  const loop2D = generateAirfoil2D(chord, p.airfoilType, thick, p.teMin, 24);
  const betaRad = (pitchDeg * Math.PI) / 180;
  const cosB = Math.cos(betaRad);
  const sinB = Math.sin(betaRad);
  const dirSign = p.rotationDir === 'CW' ? -1 : 1;

  const pts = loop2D.map(({ x, y }) => {
    const tangLocal = -x * cosB - y * sinB + sweep;
    const axial = -x * sinB + y * cosB + rakeZ;
    const tang = dirSign * tangLocal;
    return [r, tang, axial];
  });

  if (dirSign < 0) pts.reverse();

  const edges = [];
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]) > 1e-4) {
      edges.push(makeLine(p1, p2));
    }
  }
  return assembleWire(edges).wrapped;
}

function buildBladeSolid(oc, p) {
  const thru = new oc.BRepOffsetAPI_ThruSections(true, false, 1e-3);
  const stations = [-0.05, 0.06, 0.22, 0.42, 0.62, 0.82, 0.94, 1.0];
  for (const u of stations) {
    thru.AddWire(makeBladeSectionWire(u, p));
  }
  thru.Build(new oc.Message_ProgressRange_1());
  const solid = cast(thru.Shape());
  thru.delete();
  return solid;
}

// Memulangkan [hub, bilah_1, bilah_2, ...] sebagai jasad berasingan (Multi-Body)
function buildPropellerBodies(oc, p) {
  const { rHub } = getRadii(p);
  const blade = buildBladeSolid(oc, p);
  let hub = makeCylinder(rHub, p.hubHeight, [0, 0, -p.hubHeight / 2], [0, 0, 1]);

  if (p.shaftBore > 0.5 && p.shaftBore / 2 < rHub - 0.8) {
    const bore = makeCylinder(p.shaftBore / 2, p.hubHeight + 4, [0, 0, -p.hubHeight / 2 - 2], [0, 0, 1]);
    hub = hub.cut(bore);
  }

  const bodies = [hub];
  for (let i = 0; i < p.blades; i++) {
    const deg = (i * 360) / p.blades;
    const rotated = i === 0 ? blade : blade.clone().rotate(deg, [0, 0, 0], [0, 0, 1]);
    bodies.push(rotated);
  }
  return bodies;
}

function buildDuctSolid(p, d) {
  const { rTip } = getRadii(p);
  const rInner = rTip + d.tipClearance;
  const halfH = d.ductHeight / 2;

  const profPts = getDuctWallProfile2D(rInner, d.wallThick, d.ductHeight, d.inletLip);
  let pen = draw(profPts[0]);
  for (let i = 1; i < profPts.length; i++) pen = pen.lineTo(profPts[i]);
  let duct = pen.close().sketchOnPlane('XZ').revolve([0, 0, 1]);

  const zBase = -halfH;
  const rMount = d.motorMountDiam / 2;
  let mount = makeCylinder(rMount, d.strutHeight, [0, 0, zBase], [0, 0, 1]);
  const holeR = Math.max(2.5, rMount * 0.35);
  mount = mount.cut(makeCylinder(holeR, d.strutHeight + 4, [0, 0, zBase - 2], [0, 0, 1]));
  duct = duct.fuse(mount);

  const rStart = rMount * 0.78;
  const rEnd = rInner + d.wallThick * 0.55;
  const halfW = d.strutWidth / 2;
  const baseStrut = draw([rStart, -halfW])
    .lineTo([rEnd, -halfW])
    .lineTo([rEnd, halfW])
    .lineTo([rStart, halfW])
    .close()
    .sketchOnPlane('XY', zBase)
    .extrude(d.strutHeight);

  for (let i = 0; i < d.strutCount; i++) {
    const deg = (i * 360) / d.strutCount;
    const st = i === 0 ? baseStrut : baseStrut.clone().rotate(deg, [0, 0, 0], [0, 0, 1]);
    duct = duct.fuse(st);
  }
  return duct;
}

self.onmessage = async (e) => {
  const { mode, params: rawP, ductParams: rawD } = e.data;
  const { p, d } = enforceConstraints(rawP, rawD);

  try {
    self.postMessage({ type: 'progress', message: 'Memuatkan enjin OpenCascade (WASM)...' });
    const oc = await initCAD();

    let finalShape;
    if (mode === 'blade') {
      self.postMessage({ type: 'progress', message: 'Menjana permukaan NURBS 1 bilah...' });
      finalShape = buildBladeSolid(oc, p);
    } else if (mode === 'propeller') {
      self.postMessage({ type: 'progress', message: 'Membina Multi-Body Propeller (Hab + Bilah berasingan)...' });
      finalShape = makeCompound(buildPropellerBodies(oc, p));
    } else if (mode === 'duct') {
      self.postMessage({ type: 'progress', message: 'Membina pepejal Prop Guard / Duct...' });
      finalShape = buildDuctSolid(p, d);
    } else if (mode === 'cfd_assembly') {
      self.postMessage({ type: 'progress', message: 'Membina Multi-Body CFD (Hab + Bilah + Rotating Domain)...' });
      const propBodies = buildPropellerBodies(oc, p);
      const { rTip } = getRadii(p);
      const rDom = rTip + Math.min(d.tipClearance * 0.55, 2.5);
      const hDom = Math.max(p.hubHeight * 2.2, d.ductHeight * 0.72);
      const rotDomain = makeCylinder(rDom, hDom, [0, 0, -hDom / 2], [0, 0, 1]);

      const bodies = [...propBodies, rotDomain];
      if (d.enableDuct) {
        self.postMessage({ type: 'progress', message: 'Menambah Prop Guard Duct ke Multi-Body...' });
        bodies.push(buildDuctSolid(p, d));
      }
      finalShape = makeCompound(bodies);
    }

    self.postMessage({ type: 'progress', message: 'Mengeksport fail .STEP (mm)...' });
    const blob = finalShape.blobSTEP();
    const buffer = await blob.arrayBuffer();
    self.postMessage({ type: 'done', buffer }, [buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};

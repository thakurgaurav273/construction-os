'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * A frame structure going up one level at a time under a slewing tower crane, drawn like a
 * site drawing: flat fills, ink edges, a fogged survey grid. The last slab is mid-pour in
 * signal amber, and the caption below the canvas counts up with it.
 *
 * Runs once on load, then only the crane keeps moving. Pauses off-screen and in hidden tabs;
 * with reduced motion it renders the finished frame once and stops.
 */

const COLOR = {
  paper: 0xf3f4f1,
  sheet: 0xfbfbf9,
  ink: 0x18222a,
  column: 0x3a4650,
  rule: 0xc5cbc7,
  ruleSoft: 0xdde1dd,
  signal: 0xe2a31b,
  crane: 0x2f5f80,
};

const BAY = 4;
const BAYS_X = 4;
const BAYS_Z = 3;
const W = BAY * BAYS_X;
const D = BAY * BAYS_Z;
const STOREY = 3.2;
const LEVELS = 7; // level 7 is the slab being poured
const POUR_TARGET = 0.62;

const LEVEL_START = 0.35;
const LEVEL_GAP = 0.5;
const COLUMN_TIME = 0.4;
const SLAB_DELAY = 0.28;
const SLAB_TIME = 0.35;
const POUR_START = LEVEL_START + (LEVELS - 1) * LEVEL_GAP + SLAB_DELAY;
const POUR_TIME = 1.6;
const BUILD_END = POUR_START + POUR_TIME;

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

const EDGE_FADE: React.CSSProperties = {
  maskImage: 'linear-gradient(to right, transparent, #000 14%, #000 94%, transparent), linear-gradient(to bottom, #000 78%, transparent)',
  WebkitMaskImage:
    'linear-gradient(to right, transparent, #000 14%, #000 94%, transparent), linear-gradient(to bottom, #000 78%, transparent)',
  maskComposite: 'intersect',
  WebkitMaskComposite: 'source-in',
};

interface HeroSceneProps {
  /** Receives the pour percentage as it counts up, for the caption under the canvas. */
  onPour?: (percent: number) => void;
}

export default function HeroScene({ onPour }: HeroSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onPourRef = useRef(onPour);
  onPourRef.current = onPour;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      onPourRef.current?.(Math.round(POUR_TARGET * 100));
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(COLOR.paper, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(COLOR.paper, 105, 190);

    const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
    const target = new THREE.Vector3(-3, 13.5, 0);

    // ---------- materials ----------
    const mat = {
      column: new THREE.MeshBasicMaterial({ color: COLOR.column }),
      slab: new THREE.MeshBasicMaterial({
        color: COLOR.sheet,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
      edge: new THREE.LineBasicMaterial({ color: COLOR.ink, transparent: true }),
      beam: new THREE.LineBasicMaterial({ color: COLOR.rule, transparent: true }),
      grid: new THREE.LineBasicMaterial({ color: COLOR.ruleSoft }),
      boundary: new THREE.LineDashedMaterial({ color: COLOR.rule, dashSize: 1, gapSize: 0.8 }),
      formwork: new THREE.LineDashedMaterial({ color: COLOR.ink, dashSize: 0.5, gapSize: 0.35, transparent: true }),
      pour: new THREE.MeshBasicMaterial({
        color: COLOR.signal,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
      crane: new THREE.LineBasicMaterial({ color: COLOR.crane }),
      craneSolid: new THREE.MeshBasicMaterial({ color: COLOR.crane }),
      cable: new THREE.LineBasicMaterial({ color: COLOR.ink, transparent: true, opacity: 0.6 }),
    };
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const own = <T extends THREE.BufferGeometry>(g: T) => {
      ownedGeometries.push(g);
      return g;
    };

    // ---------- ground ----------
    const gridPts: number[] = [];
    const GRID = 72;
    for (let v = -GRID; v <= GRID; v += BAY) {
      gridPts.push(-GRID, 0, v, GRID, 0, v, v, 0, -GRID, v, 0, GRID);
    }
    const gridGeo = own(new THREE.BufferGeometry());
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    scene.add(new THREE.LineSegments(gridGeo, mat.grid));

    const bx = W / 2 + 7;
    const bz = D / 2 + 9;
    const boundaryGeo = own(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-bx - 6, 0.02, -bz),
        new THREE.Vector3(bx, 0.02, -bz),
        new THREE.Vector3(bx, 0.02, bz),
        new THREE.Vector3(-bx - 6, 0.02, bz),
        new THREE.Vector3(-bx - 6, 0.02, -bz),
      ]),
    );
    const boundary = new THREE.Line(boundaryGeo, mat.boundary);
    boundary.computeLineDistances();
    scene.add(boundary);

    // ---------- structure ----------
    const columnGeo = own(new THREE.BoxGeometry(0.42, 1, 0.42).translate(0, 0.5, 0));
    const slabGeo = own(new THREE.BoxGeometry(W + 0.8, 0.32, D + 0.8));
    const slabEdgeGeo = own(new THREE.EdgesGeometry(slabGeo));

    const beamPts: number[] = [];
    for (let i = 0; i <= BAYS_X; i++) {
      const x = -W / 2 + i * BAY;
      beamPts.push(x, -0.17, -D / 2, x, -0.17, D / 2);
    }
    for (let k = 0; k <= BAYS_Z; k++) {
      const z = -D / 2 + k * BAY;
      beamPts.push(-W / 2, -0.17, z, W / 2, -0.17, z);
    }
    const beamGeo = own(new THREE.BufferGeometry());
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(beamPts, 3));

    const plinth = new THREE.Group();
    plinth.add(new THREE.Mesh(slabGeo, mat.slab), new THREE.LineSegments(slabEdgeGeo, mat.edge));
    plinth.position.y = 0.16;
    scene.add(plinth);

    interface Level {
      columns: THREE.Mesh[];
      slab: THREE.Group | null;
      slabMaterials: THREE.Material[];
    }
    const levels: Level[] = [];

    for (let l = 1; l <= LEVELS; l++) {
      const columns: THREE.Mesh[] = [];
      for (let i = 0; i <= BAYS_X; i++) {
        for (let k = 0; k <= BAYS_Z; k++) {
          const c = new THREE.Mesh(columnGeo, mat.column);
          c.position.set(-W / 2 + i * BAY, (l - 1) * STOREY + 0.32, -D / 2 + k * BAY);
          c.scale.y = 0.0001;
          c.visible = false;
          scene.add(c);
          columns.push(c);
        }
      }

      let slab: THREE.Group | null = null;
      const slabMaterials: THREE.Material[] = [];
      if (l < LEVELS) {
        slab = new THREE.Group();
        const fill = mat.slab.clone();
        fill.transparent = true;
        const edge = mat.edge.clone();
        const beam = mat.beam.clone();
        slabMaterials.push(fill, edge, beam);
        slab.add(new THREE.Mesh(slabGeo, fill), new THREE.LineSegments(slabEdgeGeo, edge), new THREE.LineSegments(beamGeo, beam));
        slab.position.y = l * STOREY + 0.32;
        slab.visible = false;
        scene.add(slab);
      }
      levels.push({ columns, slab, slabMaterials });
    }

    // Level being poured: dashed formwork outline plus an amber fill that grows along x.
    const pourY = LEVELS * STOREY + 0.32;
    const formworkGeo = own(new THREE.EdgesGeometry(slabGeo));
    const formwork = new THREE.LineSegments(formworkGeo, mat.formwork);
    formwork.computeLineDistances();
    formwork.position.y = pourY;
    formwork.visible = false;
    scene.add(formwork);

    const pourGeo = own(new THREE.BoxGeometry(W + 0.8, 0.32, D + 0.8).translate((W + 0.8) / 2, 0, 0));
    const pour = new THREE.Mesh(pourGeo, mat.pour);
    pour.position.set(-(W + 0.8) / 2, pourY, 0);
    pour.scale.x = 0.0001;
    pour.visible = false;
    scene.add(pour);

    // ---------- tower crane ----------
    const crane = new THREE.Group();
    crane.position.set(-W / 2 - 8, 0, -D / 2 - 3);
    scene.add(crane);

    const MAST_H = LEVELS * STOREY + 7;
    const MAST_W = 1.1;
    const mastPts: number[] = [];
    const h = MAST_W / 2;
    const corners: [number, number][] = [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ];
    for (const [x, z] of corners) mastPts.push(x, 0, z, x, MAST_H, z);
    const PANEL = 1.4;
    for (let y = 0, n = 0; y < MAST_H - 0.01; y += PANEL, n++) {
      const y2 = Math.min(y + PANEL, MAST_H);
      for (let f = 0; f < 4; f++) {
        const [ax, az] = corners[f];
        const [bx2, bz2] = corners[(f + 1) % 4];
        mastPts.push(ax, y, az, bx2, y, bz2);
        if (n % 2 === 0) mastPts.push(ax, y, az, bx2, y2, bz2);
        else mastPts.push(bx2, y, bz2, ax, y2, az);
      }
    }
    const mastGeo = own(new THREE.BufferGeometry());
    mastGeo.setAttribute('position', new THREE.Float32BufferAttribute(mastPts, 3));
    crane.add(new THREE.LineSegments(mastGeo, mat.crane));

    const slew = new THREE.Group();
    slew.position.y = MAST_H;
    crane.add(slew);

    const JIB = 30;
    const COUNTER = 9;
    const JIB_H = 1.1;
    const jibPts: number[] = [];
    // Triangular jib: two bottom chords and one top chord, laced every 1.5 units.
    const half = 0.5;
    jibPts.push(-COUNTER, 0, -half, JIB, 0, -half, -COUNTER, 0, half, JIB, 0, half, -COUNTER, JIB_H, 0, JIB, JIB_H * 0.4, 0);
    for (let x = -COUNTER, n = 0; x < JIB; x += 1.5, n++) {
      const topY = x < 0 ? JIB_H : JIB_H - (JIB_H * 0.6 * x) / JIB;
      jibPts.push(x, 0, -half, x, 0, half);
      jibPts.push(x, 0, n % 2 ? -half : half, x + 0.75, topY, 0);
    }
    // Apex and pendant ties
    jibPts.push(0, JIB_H, 0, 0, JIB_H + 3.2, 0, 0, JIB_H + 3.2, 0, JIB * 0.55, JIB_H * 0.67, 0, 0, JIB_H + 3.2, 0, -COUNTER, JIB_H, 0);
    const jibGeo = own(new THREE.BufferGeometry());
    jibGeo.setAttribute('position', new THREE.Float32BufferAttribute(jibPts, 3));
    slew.add(new THREE.LineSegments(jibGeo, mat.crane));

    const weightGeo = own(new THREE.BoxGeometry(2.4, 1.4, 1.4));
    const weight = new THREE.Mesh(weightGeo, mat.craneSolid);
    weight.position.set(-COUNTER + 1.6, -0.5, 0);
    slew.add(weight);

    const cabGeo = own(new THREE.BoxGeometry(1.3, 1.1, 1.1));
    const cab = new THREE.Mesh(cabGeo, mat.craneSolid);
    cab.position.set(1.2, -0.6, 0.9);
    slew.add(cab);

    const trolley = new THREE.Group();
    slew.add(trolley);
    const cableGeo = own(new THREE.BufferGeometry());
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3));
    const cable = new THREE.LineSegments(cableGeo, mat.cable);
    trolley.add(cable);
    const loadGeo = own(new THREE.BoxGeometry(2.2, 0.35, 0.6));
    const load = new THREE.Mesh(loadGeo, mat.column);
    trolley.add(load);

    // ---------- sizing ----------
    let distance = 82;
    const resize = () => {
      const { clientWidth: w, clientHeight: hgt } = host;
      if (!w || !hgt) return;
      renderer.setSize(w, hgt, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${hgt}px`;
      camera.aspect = w / hgt;
      // Narrow canvases need the camera further back to keep the crane's jib in frame.
      distance = camera.aspect < 1 ? 128 : camera.aspect < 1.3 ? 104 : 92;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(() => {
      resize();
      if (!running) frame(lastNow);
    });
    ro.observe(host);

    // ---------- interaction ----------
    const pointer = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.x = clamp01((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = clamp01((e.clientY - r.top) / r.height) * 2 - 1;
    };
    if (!reduceMotion) window.addEventListener('pointermove', onPointer, { passive: true });

    // ---------- animation ----------
    let lastReported = -1;
    const report = (p: number) => {
      const pct = Math.round(p * 100);
      if (pct !== lastReported) {
        lastReported = pct;
        onPourRef.current?.(pct);
      }
    };

    const applyBuild = (t: number) => {
      levels.forEach((lvl, idx) => {
        const start = LEVEL_START + idx * LEVEL_GAP;
        const cp = easeOut((t - start) / COLUMN_TIME);
        for (const c of lvl.columns) {
          c.visible = cp > 0;
          c.scale.y = Math.max(cp * STOREY, 0.0001);
        }
        if (lvl.slab) {
          const sp = easeOut((t - start - SLAB_DELAY) / SLAB_TIME);
          lvl.slab.visible = sp > 0;
          lvl.slab.position.y = (idx + 1) * STOREY + 0.32 + (1 - sp) * 1.2;
          const [fill, edge, beam] = lvl.slabMaterials as [THREE.MeshBasicMaterial, THREE.LineBasicMaterial, THREE.LineBasicMaterial];
          fill.opacity = sp;
          fill.transparent = sp < 1;
          edge.opacity = sp * 0.85;
          beam.opacity = sp;
        }
      });

      const fp = easeOut((t - POUR_START + 0.2) / SLAB_TIME);
      formwork.visible = fp > 0;
      mat.formwork.opacity = fp * 0.7;

      const pp = clamp01((t - POUR_START) / POUR_TIME);
      const poured = POUR_TARGET * (1 - Math.pow(1 - pp, 2));
      pour.visible = pp > 0;
      pour.scale.x = Math.max(poured, 0.0001);
      report(t <= POUR_START ? 0 : poured);
    };

    const startTime = performance.now();
    let lastNow = startTime;
    let running = false;
    let raf = 0;

    const frame = (now: number) => {
      lastNow = now;
      const t = reduceMotion ? BUILD_END + 1 : (now - startTime) / 1000;
      applyBuild(t);

      // Crane slews back and forth over the frame; the trolley runs out and back along the jib.
      const ct = reduceMotion ? 2.2 : t;
      slew.rotation.y = -0.55 + Math.sin(ct * 0.16) * 0.5;
      const tx = 15 + Math.sin(ct * 0.23 + 1) * 7;
      const drop = 9 + Math.sin(ct * 0.31) * 2.5;
      trolley.position.set(tx, 0, 0);
      const pos = cableGeo.getAttribute('position') as THREE.BufferAttribute;
      pos.setY(1, -drop);
      pos.needsUpdate = true;
      load.position.y = -drop - 0.2;

      eased.x += (pointer.x - eased.x) * 0.04;
      eased.y += (pointer.y - eased.y) * 0.04;
      const az = THREE.MathUtils.degToRad(38 + eased.x * 5);
      const el = THREE.MathUtils.degToRad(24 - eased.y * 3);
      camera.position.set(
        target.x + distance * Math.cos(el) * Math.sin(az),
        target.y + distance * Math.sin(el),
        target.z + distance * Math.cos(el) * Math.cos(az),
      );
      camera.lookAt(target);
      renderer.render(scene, camera);

      if (running) raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || reduceMotion) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    frame(performance.now());

    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting && !document.hidden ? start() : stop()), {
      threshold: 0.01,
    });
    io.observe(host);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      for (const lvl of levels) lvl.slabMaterials.forEach((m) => m.dispose());
      Object.values(mat).forEach((m) => m.dispose());
      ownedGeometries.forEach((g) => g.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // Fade the survey grid out at the canvas edges so the drawing sits on the page instead of in a box.
  return (
    <div ref={hostRef} className="absolute inset-0" style={EDGE_FADE} />
  );
}

"use client";
// The 3D layer of the India map, on a night-sky panel: India as a dot-matrix that glows warmer near
// startup cities, with a beam of light rising from each city (taller = more startups).
// Loaded only on the landing page (next/dynamic, no SSR). Pauses rendering when off-screen.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { CityPin } from "@/lib/cities";
import { COS, heatColor, LAT0, LON0, type Dot } from "./india-map";

gsap.registerPlugin(ScrollTrigger);

const K = 0.25, SLAB = 0.14;
const P = (lon: number, lat: number) => new THREE.Vector2((lon - LON0) * COS * K, (lat - LAT0) * K);

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const dotTex = () => canvasTexture(64, 64, (g) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); });
const glowTex = () => canvasTexture(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
// Bright at the ground, fading out as the beam rises (cylinder UV v: 0 bottom → 1 top; canvas top = v 1)
const beamTex = () => canvasTexture(4, 128, (g) => {
  const r = g.createLinearGradient(0, 0, 0, 128);
  r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.7, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,1)");
  g.fillStyle = r; g.fillRect(0, 0, 4, 128);
});

type Props = { polygons: number[][][]; pins: CityPin[]; dots: Dot[]; selected: string | null; onSelect: (c: string) => void; onReady: () => void };
const RANI = new THREE.Color("#ff2e93"), GOLD = new THREE.Color("#ff9500");

export default function Map3D({ polygons, pins, dots, selected, onSelect, onReady }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const sel = useRef(selected), pick = useRef(onSelect), ready = useRef(onReady);
  sel.current = selected; pick.current = onSelect; ready.current = onReady;

  useEffect(() => {
    const el = box.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "pan-y";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, -10, 10.9);
    camera.lookAt(0, 0.9, 0);
    const world = new THREE.Group();
    scene.add(world);

    // A thin dark slab with a gold coastline, so the dots sit on something
    const shapes = polygons.map((poly) => new THREE.Shape(poly.map(([lon, lat]) => P(lon, lat))));
    world.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shapes, { depth: SLAB, bevelEnabled: false }),
      [new THREE.MeshBasicMaterial({ color: "#170a26" }), new THREE.MeshBasicMaterial({ color: "#0b0313" })]));
    for (const poly of polygons) {
      const pts = poly.map(([lon, lat]) => { const v = P(lon, lat); return new THREE.Vector3(v.x, v.y, SLAB + 0.004); });
      world.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#ffb000", transparent: true, opacity: 0.6 })));
    }

    // Dot-matrix land, coloured by heat
    const pos = new Float32Array(dots.length * 3), col = new Float32Array(dots.length * 3);
    dots.forEach((d, i) => {
      const v = P(d.lon, d.lat), c = heatColor(d.heat);
      pos.set([v.x, v.y, SLAB + 0.02], i * 3);
      col.set(new THREE.Color(`rgb(${c.join(",")})`).toArray(), i * 3);
    });
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dotGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const dotMat = new THREE.PointsMaterial({ size: 0.2, map: dotTex(), vertexColors: true, transparent: true, alphaTest: 0.4, sizeAttenuation: true });
    world.add(new THREE.Points(dotGeo, dotMat));

    // Light beams
    const max = Math.max(...pins.map((p) => p.count));
    const glow = glowTex(), beamMap = beamTex();
    const hits: THREE.Mesh[] = [];
    const items = pins.map((p, i) => {
      const v = P(p.lon, p.lat), s = Math.sqrt(p.count / max), h = 0.5 + s * 2.6;
      const g = new THREE.Group();
      g.position.set(v.x, v.y, SLAB + 0.02);
      const beamMat = new THREE.MeshBasicMaterial({ map: beamMap, color: RANI.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.025 + s * 0.02, 0.06 + s * 0.06, h, 24, 1, true), beamMat);
      beam.rotation.x = Math.PI / 2; beam.position.z = h / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 6), new THREE.MeshBasicMaterial({ color: "#fff8ec" }));
      core.rotation.x = Math.PI / 2; core.position.z = h / 2;
      const capMat = new THREE.SpriteMaterial({ map: glow, color: RANI.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const cap = new THREE.Sprite(capMat); cap.scale.setScalar(0.35 + s * 0.35); cap.position.z = h;
      const baseMat = new THREE.MeshBasicMaterial({ map: glow, color: RANI.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), baseMat); base.scale.setScalar(0.6 + s * 1.4); base.position.z = 0.015;
      const ringMat = new THREE.MeshBasicMaterial({ color: RANI.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.125, 48), ringMat);
      ring.position.z = 0.01;
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, h + 0.4, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.rotation.x = Math.PI / 2; hit.position.z = h / 2;
      hit.userData.city = p.city;
      hits.push(hit);
      g.add(base, ring, beam, core, cap, hit);
      world.add(g);
      return { p, g, h, beamMat, capMat, baseMat, ring, ringMat, i };
    });

    // Hover or tap a beam to select its city; the map leans gently toward the pointer
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9), tilt = { y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      tilt.y = mouse.x * 0.08;
      ray.setFromCamera(mouse, camera);
      const city = ray.intersectObjects(hits)[0]?.object.userData.city as string | undefined;
      renderer.domElement.style.cursor = city ? "pointer" : "";
      if (city && city !== sel.current) pick.current(city);
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onMove);

    const size = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(size); ro.observe(el); size();

    // Scroll in: the map tips up, the dots fade in and the beams shoot up, biggest city first
    const ctx = gsap.context(() => {
      gsap.fromTo(world.rotation, { x: -0.45 }, { x: 0, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 30%", scrub: true } });
      gsap.from(items.map((it) => it.g.scale), { z: 0.001, duration: 1, stagger: 0.09, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 75%" } });
      gsap.from(dotMat, { opacity: 0, size: 0, duration: 1.2, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 80%" } });
    });

    // Every city gets a label. Selected first, then biggest: each takes the first spot near its beam top that
    // doesn't overlap a label already placed (Mumbai, Pune and Surat sit close together).
    const v = new THREE.Vector3(), clock = new THREE.Clock();
    const SPOTS = [[0, 0], [0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2]];
    const placeLabels = () => {
      const placed: number[][] = [];
      const order = [...items].sort((a, b) => Number(b.p.city === sel.current) - Number(a.p.city === sel.current) || b.p.count - a.p.count);
      for (const it of order) {
        const label = labels.current[it.i];
        if (!label) continue;
        v.set(0, 0, it.h + 0.15); it.g.localToWorld(v).project(camera);
        const x = ((v.x + 1) / 2) * el.clientWidth, y = ((1 - v.y) / 2) * el.clientHeight;
        const w = label.offsetWidth + 4, h = label.offsetHeight + 3;
        let r = [x - w / 2, y - h - 4, w, h];
        for (const [dx, dy] of SPOTS) {
          const c = [x - w / 2 + dx * (w / 2 + 6), y - h - 4 + dy * h, w, h];
          if (!placed.some((q) => c[0] < q[0] + q[2] && q[0] < c[0] + c[2] && c[1] < q[1] + q[3] && q[1] < c[1] + c[3])) { r = c; break; }
        }
        placed.push(r);
        label.style.transform = `translate(${r[0] + 2}px, ${r[1]}px)`;
        label.style.opacity = "1";
        label.dataset.on = it.p.city === sel.current ? "1" : "";
      }
    };
    let raf = 0, first = true;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = clock.getElapsedTime();
      world.rotation.y = THREE.MathUtils.lerp(world.rotation.y, tilt.y * 0.35, 0.06);
      for (const it of items) {
        const on = it.p.city === sel.current, c = on ? GOLD : RANI, f = (t * 0.5 + it.i * 0.31) % 1;
        for (const m of [it.beamMat, it.capMat, it.baseMat, it.ringMat]) m.color.lerp(c, 0.15);
        it.beamMat.opacity = on ? 0.8 : 0.75 + Math.sin(t * 2 + it.i) * 0.1;
        it.ring.scale.setScalar(1 + f * (on ? 6 : 3.5)); it.ringMat.opacity = (1 - f) * (on ? 1 : 0.6);
      }
      placeLabels();
      renderer.render(scene, camera);
      if (first) { first = false; ready.current(); }
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) { clock.start(); frame(); }
    });
    io.observe(el);

    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); ctx.revert();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onMove);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((mat) => { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose(); });
      });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [polygons, pins, dots]);

  return (
    <div ref={box} className="absolute inset-0">
      {pins.map((p, i) => (
        <div key={p.city} ref={(d) => { labels.current[i] = d; }} style={{ opacity: 0 }}
          className={`pointer-events-none absolute top-0 left-0 rounded-full border-2 border-aubergine bg-haldi font-bold whitespace-nowrap text-aubergine shadow-[2px_2px_0_var(--color-rani)] transition-opacity data-[on=1]:bg-marigold ${p.count >= 10 ? "px-2.5 py-0.5 text-xs" : "px-1.5 text-[10px]"}`}>
          {p.city} <span className="tabular-nums">{p.count}</span>
        </div>
      ))}
    </div>
  );
}

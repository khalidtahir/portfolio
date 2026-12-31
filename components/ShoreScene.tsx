'use client';
import { useEffect, useRef } from 'react';

/** Evening at the water's edge, drawn in code on a 2D canvas. One still frame when motion is reduced. */
export default function ShoreScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, x = c.getContext('2d');
    if (!x) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0, raf = 0, last = 0, seen = true;
    const rand = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
    const fill = (y0: number, y1: number, stops: string[]) => {
      const g = x.createLinearGradient(0, y0, 0, y1);
      stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
      x.fillStyle = g; x.fillRect(0, y0, w, y1 - y0);
    };
    // where the water meets the sand, at a point across the screen
    const edge = (u: number, t: number) => h * (.855 - .045 * u) + Math.sin(u * 7 + 1) * h * .008 + Math.sin(u * 17 - t * .7) * h * .004 + Math.sin(t * .55) * h * .014;
    function shoreline(t: number, lift: number) {
      x!.beginPath();
      for (let i = 0; i <= 60; i++) { const u = i / 60, y = edge(u, t) + lift; i ? x!.lineTo(u * w, y) : x!.moveTo(0, y); }
    }
    function draw(t: number) {
      const sea = h * .6, sx = w * (w < 760 ? .7 : .72), sr = Math.min(w, h) * .075;
      fill(0, sea, ['#141c3c', '#2f2f5a', '#6b4668', '#b65f6a', '#ee8b66', '#ffc97a']);
      const glow = x!.createRadialGradient(sx, sea, 0, sx, sea, h * .55);
      glow.addColorStop(0, 'rgba(255,214,140,.75)'); glow.addColorStop(.3, 'rgba(255,150,100,.22)'); glow.addColorStop(1, 'rgba(255,120,100,0)');
      x!.fillStyle = glow; x!.fillRect(0, 0, w, sea);
      x!.fillStyle = '#ffe3ac'; x!.beginPath(); x!.arc(sx, sea - sr * .25, sr, Math.PI, 0); x!.fill();
      // long thin clouds
      for (let i = 0; i < 7; i++) {
        const cy = h * (.3 + rand(i) * .22), cw = w * (.18 + rand(i + 9) * .3), cx = ((rand(i + 3) * w + t * (2 + i * .4)) % (w + cw)) - cw / 2;
        x!.fillStyle = `rgba(70,40,82,${.16 + rand(i + 5) * .18})`;
        x!.beginPath(); x!.ellipse(cx, cy, cw / 2, 2 + rand(i + 7) * h * .006, 0, 0, 7); x!.fill();
      }
      // far headland
      x!.fillStyle = '#33274a';
      x!.beginPath(); x!.moveTo(0, sea);
      for (let i = 0; i <= 24; i++) { const u = i / 24; x!.lineTo(u * w * .42, sea - Math.max(0, (1 - u) * h * .07 + Math.sin(u * 11) * h * .009 * (1 - u))); }
      x!.fill();
      fill(sea, h, ['#c9786a', '#6d5070', '#1f4358', '#0c2b3b', '#081d29']);
      // water: strokes that drift and brighten, gathered under the sun
      for (let i = 0; i < 360; i++) {
        const d = Math.pow(rand(i + 1), 1.4), y = sea + 2 + d * (h * .28);
        const sun = i % 2 === 0;
        const spread = sun ? sr * (.8 + d * 5) : w * .6;
        const px = sun ? sx + (rand(i + 2) - .5) * spread * 2 : rand(i + 2) * w;
        const len = 4 + d * (sun ? 34 : 70) * rand(i + 4) + 4;
        const pulse = .5 + .5 * Math.sin(t * (.8 + rand(i + 5)) + i);
        x!.fillStyle = sun ? `rgba(255,${200 + Math.round(30 * (1 - d))},140,${pulse * (.75 - d * .4)})` : `rgba(255,205,185,${pulse * .14 * (1 - d * .5)})`;
        x!.fillRect(px - len / 2 + Math.sin(t * .5 + i) * (2 + d * 8), y, len, 1 + d * 1.6);
      }
      // wet sand, then dry
      shoreline(t, 0); x!.lineTo(w, h); x!.lineTo(0, h); x!.closePath();
      const sand = x!.createLinearGradient(0, h * .8, 0, h);
      sand.addColorStop(0, '#5a4250'); sand.addColorStop(.35, '#2a2430'); sand.addColorStop(1, '#0d1820');
      x!.fillStyle = sand; x!.fill();
      const wet = x!.createRadialGradient(sx, h * .83, 0, sx, h * .83, h * .2);
      wet.addColorStop(0, 'rgba(255,170,110,.3)'); wet.addColorStop(1, 'rgba(255,170,110,0)');
      x!.save(); x!.clip(); x!.fillStyle = wet; x!.fillRect(0, h * .75, w, h * .25); x!.restore();
      for (let k = 0; k < 3; k++) {
        const phase = calm.matches ? k / 3 : (t * .09 + k / 3) % 1;
        shoreline(t + k * 2, -(1 - phase) * h * .06);
        x!.strokeStyle = `rgba(255,232,214,${Math.sin(phase * Math.PI) * .45})`; x!.lineWidth = 1 + phase * 2; x!.stroke();
      }
      shoreline(t, 0); x!.strokeStyle = 'rgba(255,236,220,.55)'; x!.lineWidth = 2; x!.stroke();
      // a shade behind the words
      const shade = x!.createLinearGradient(0, 0, w * .7, 0);
      shade.addColorStop(0, 'rgba(8,12,32,.55)'); shade.addColorStop(1, 'rgba(8,12,32,0)');
      x!.fillStyle = shade; x!.fillRect(0, 0, w, sea);
      // melt into the page below
      fill(h * .92, h, ['rgba(7,21,32,0)', '#071520']);
    }
    function frame(now: number) {
      raf = 0;
      if (now - last > 30) { last = now; draw(now / 1000); }
      play();
    }
    function play() { if (!raf && seen && !calm.matches && !document.hidden) raf = requestAnimationFrame(frame); }
    function size() {
      const r = c!.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height; c!.width = w * k; c!.height = h * k; x!.setTransform(k, 0, 0, k, 0, 0);
      draw(calm.matches ? 4 : performance.now() / 1000); play();
    }
    const watch = new ResizeObserver(size); watch.observe(c);
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; play(); }); view.observe(c);
    document.addEventListener('visibilitychange', play); calm.addEventListener('change', size);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); view.disconnect(); document.removeEventListener('visibilitychange', play); calm.removeEventListener('change', size); };
  }, []);
  return <canvas ref={ref} className="scene" aria-hidden="true" />;
}

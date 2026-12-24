import { useEffect, useRef, useState } from 'react';
import { createScene, DURATION, readings } from './tankerScene.js';

const STAGES = [
  ['Tanker arrives', 'You booked a time that was free.', 0],
  ['Water is measured', 'The tank sensor reads the level while the tanker unloads.', 0.36],
  ['You confirm', 'Only your 4-digit code closes the order.', 0.83],
];
const DEVICES = [
  ['sensors', 'Tank level sensor', 'ESP32 + JSN-SR04T ultrasonic', 'Measures how much water the tanker really delivered.'],
  ['water_pump', 'Lane watch', 'TUF-2000M clamp-on flow meter + pressure sensor', 'Shows where water goes missing between the lane entry and the far end.'],
  ['flood', 'Flood alert post', 'A02YYUW water level sensor + siren', 'Warns the street when water starts to rise.'],
];

export default function SmartDelivery() {
  const canvas = useRef(null);
  const elapsed = useRef(0);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let scene;
    try {
      scene = createScene(canvas.current);
    } catch {
      setFailed(true); // no WebGL: the text and device cards still work
      return undefined;
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) elapsed.current = DURATION * 0.62;
    let frame = 0;
    let last = 0;
    let visible = false;
    const draw = () => {
      const p = (elapsed.current % DURATION) / DURATION;
      scene.render(p, elapsed.current);
      setProgress(Math.round(p * 300) / 300);
    };
    const loop = (now) => {
      elapsed.current += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw();
      frame = visible && !still ? requestAnimationFrame(loop) : 0;
    };
    const sizes = new ResizeObserver(() => {
      scene.resize(canvas.current.clientWidth, canvas.current.clientHeight);
      draw();
    });
    sizes.observe(canvas.current);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) {
        last = 0;
        frame = requestAnimationFrame(loop);
      }
    }, { threshold: 0.15 });
    sight.observe(canvas.current);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      scene.dispose();
    };
  }, []);

  const { fill, litres, distance, stage } = readings(progress);
  const jump = (at) => { elapsed.current = DURATION * at; };

  return (
    <section id="delivery" className="scroll-mt-16 bg-gradient-to-b from-light-surface to-[#dbe8f5] py-16">
      <div className="mx-auto max-w-6xl px-gutter-md">
        <h2 className="font-headline text-[clamp(1.75rem,3.5vw,2.75rem)] font-bold leading-tight text-deep-navy">Smart delivery: the tank tells you how much water came</h2>
        <p className="mt-gutter-sm max-w-2xl text-body-lg text-light-on-surface-variant">A sensor under the tank lid measures the water level while the tanker unloads.</p>

        <div className="relative mt-gutter-lg overflow-hidden rounded-xl bg-[#dbe8f5] shadow-2xl ring-1 ring-black/5">
          <canvas ref={canvas} role="img" aria-label="A water tanker unloads into an underground tank while a sensor measures the water level" className="block aspect-[4/5] w-full sm:aspect-[16/9]" />
          {failed && <p className="absolute inset-0 flex items-center justify-center text-label-lg text-deep-navy">The 3D view needs a browser with WebGL.</p>}
          <div className="absolute left-3 top-3 w-44 rounded-lg bg-white/85 p-gutter-md shadow-lg backdrop-blur sm:w-60">
            <p className="text-label-md text-light-on-surface-variant">Tank sensor reading</p>
            <p className="font-mono text-[1.9rem] font-bold leading-tight text-deep-navy sm:text-[2.4rem]">{litres.toLocaleString()} L</p>
            <div className="mt-gutter-xs h-2 overflow-hidden rounded-full bg-water-blue-container"><div className="h-full bg-water-blue" style={{ width: `${fill * 100}%` }} /></div>
            <p className="mt-gutter-sm text-label-md text-light-on-surface-variant">Water is {distance} cm below the sensor</p>
          </div>
          {stage === 2 && (
            <div className="absolute right-3 top-3 rounded-lg bg-status-fixed-container p-gutter-md text-on-status-fixed-container shadow-lg">
              <p className="text-label-md">Confirmed with code</p>
              <p className="font-mono text-[1.6rem] font-bold tracking-[0.3em]">4827</p>
            </div>
          )}
        </div>

        <div className="mt-gutter-md grid gap-gutter-md sm:grid-cols-3">
          {STAGES.map(([title, text, at], i) => (
            <button key={title} type="button" onClick={() => jump(at)} aria-current={i === stage} className={`rounded-lg border-t-4 p-gutter-md text-left transition-colors ${i === stage ? 'border-water-blue bg-white shadow-md' : 'border-light-outline-variant'}`}>
              <span className="block font-title text-title-lg text-deep-navy">{title}</span>
              <span className="mt-gutter-xs block text-label-md text-light-on-surface-variant">{text}</span>
            </button>
          ))}
        </div>

        <h3 className="mt-16 font-headline text-headline-lg text-deep-navy">Our IoT devices</h3>
        <p className="muted">Planned. Not installed yet. The readings above are a demonstration.</p>
        <div className="mt-gutter-lg grid gap-gutter-lg md:grid-cols-3">
          {DEVICES.map(([icon, title, parts, text]) => (
            <div key={title} className="card">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-deep-navy text-water-blue"><span className="material-symbols-outlined text-headline-md" aria-hidden="true">{icon}</span></span>
              <h4 className="mt-gutter-md font-title text-title-lg text-deep-navy">{title}</h4>
              <p className="font-mono text-mono-md text-light-secondary">{parts}</p>
              <p className="mt-gutter-sm">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";

const COLORS = ["bg-violet", "bg-lime", "bg-coral", "bg-sky", "bg-amber", "bg-pink"];
// Fixed spread so server and client agree; looks random enough at this size.
const PIECES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.3;
  const dist = 70 + ((i * 37) % 60);
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 30, r: ((i * 53) % 360) - 180, delay: (i % 5) * 30, color: COLORS[i % COLORS.length], round: i % 2 === 0 };
});

/** A one-off burst, shown once per session for a given moment (`id`). */
export function Confetti({ id }: { id: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const key = `pola:confetti:${id}`;
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
      sessionStorage.setItem(key, "1");
    } catch {}
    if (seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = requestAnimationFrame(() => setShow(true));
    const stop = setTimeout(() => setShow(false), 1800);
    return () => {
      cancelAnimationFrame(start);
      clearTimeout(stop);
    };
  }, [id]);

  if (!show) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10">
      {PIECES.map((p, i) => (
        <span
          key={i}
          className={`absolute h-2 w-2 ${p.round ? "rounded-full" : "rounded-[2px]"} ${p.color} animate-[burst_1.1s_cubic-bezier(0.16,1,0.3,1)_both]`}
          style={{ "--x": `${p.x}px`, "--y": `${p.y}px`, "--r": `${p.r}deg`, animationDelay: `${p.delay}ms` } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

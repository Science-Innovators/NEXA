"use client";

import React, { useEffect, useRef } from "react";

interface ParticleBackdropProps {
  hue: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  depth: number;
}

function getResolvedTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "dark";
  const meta = document
    .querySelector('meta[name="color-scheme"]')
    ?.getAttribute("content");
  if (meta === "light") return "light";
  if (meta === "dark") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function ParticleBackdrop({ hue }: ParticleBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cx = cv.getContext("2d");
    if (!cx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let particles: Particle[] = [];
    let rafId = 0;
    let isDark = getResolvedTheme() === "dark";
    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.floor(W * dpr);
      cv.height = Math.floor(H * dpr);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = W < 700 ? 48 : 96;
      particles = Array.from({ length: count }, () => {
        const depth = 0.45 + Math.random() * 0.75;
        return {
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.48 * depth,
          vy: (Math.random() - 0.5) * 0.48 * depth,
          r: (Math.random() * 1.8 + 0.8) * depth,
          depth,
        };
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const drawFrame = () => {
      cx.clearRect(0, 0, W, H);

      const maxDist = W < 700 ? 115 : 140;

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        if (!reducedMotion) {
          a.x = (a.x + a.vx + W) % W;
          a.y = (a.y + a.vy + H) % H;
        }
      }

      cx.lineWidth = 1;
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];

        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < maxDist) {
            const strength = 1 - d / maxDist;
            const alpha = Math.min(
              0.65,
              (isDark ? 0.44 : 0.28) * strength * ((a.depth + b.depth) * 0.55)
            );
            cx.strokeStyle = isDark
              ? `rgba(45, 226, 201, ${alpha})`
              : `rgba(13, 148, 136, ${alpha})`;
            cx.beginPath();
            cx.moveTo(a.x, a.y);
            cx.lineTo(b.x, b.y);
            cx.stroke();
          }
        }

        if (pointer.active) {
          const pd = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (pd < maxDist * 1.15) {
            const alpha = (isDark ? 0.48 : 0.36) * (1 - pd / (maxDist * 1.15));
            cx.strokeStyle = isDark
              ? `rgba(245, 184, 61, ${alpha})`
              : `rgba(194, 120, 3, ${alpha})`;
            cx.beginPath();
            cx.moveTo(a.x, a.y);
            cx.lineTo(pointer.x, pointer.y);
            cx.stroke();
          }
        }
      }

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        cx.fillStyle = isDark
          ? `rgba(45, 226, 201, ${0.18 * a.depth})`
          : `rgba(109, 40, 217, ${0.14 * a.depth})`;
        cx.beginPath();
        cx.arc(a.x, a.y, a.r * 2.4, 0, Math.PI * 2);
        cx.fill();

        cx.fillStyle = isDark
          ? `rgba(243, 241, 255, ${0.7 + 0.25 * a.depth})`
          : `rgba(18, 21, 54, ${0.42 + 0.24 * a.depth})`;
        cx.beginPath();
        cx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        cx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const refreshTheme = () => {
      isDark = getResolvedTheme() === "dark";
      if (reducedMotion) drawFrame();
    };

    const metaEl = document.querySelector('meta[name="color-scheme"]');
    const observer = metaEl
      ? new MutationObserver(refreshTheme)
      : null;
    if (metaEl && observer) {
      observer.observe(metaEl, { attributes: true, attributeFilter: ["content"] });
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", refreshTheme);
    window.addEventListener("nexa-theme-change", refreshTheme);

    resize();
    drawFrame();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("nexa-theme-change", refreshTheme);
      mq.removeEventListener("change", refreshTheme);
      observer?.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none z-0"
      />
      <div
        aria-hidden="true"
        className="nexa-blobs"
        style={{ filter: `hue-rotate(${hue}deg)` }}
      >
        <div className="nexa-blob nexa-blob-1" />
        <div className="nexa-blob nexa-blob-2" />
        <div className="nexa-blob nexa-blob-3" />
      </div>
    </>
  );
}

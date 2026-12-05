"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from "lucide-react";
import { ARTIMIND_SLIDESHOW, type ArtimindSlide } from "@/lib/nexa-data";

interface ArtimindSlideshowProps {
  onUsePrompt: (prompt: string) => void;
}

export function ArtimindSlideshow({ onUsePrompt }: ArtimindSlideshowProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % ARTIMIND_SLIDESHOW.length);
    }, 4500);
    return () => clearInterval(id);
  }, [paused]);

  const current: ArtimindSlide =
    ARTIMIND_SLIDESHOW[index] ?? ARTIMIND_SLIDESHOW[0];

  const step = (dir: 1 | -1) => {
    setIndex(
      (prev) =>
        (prev + dir + ARTIMIND_SLIDESHOW.length) % ARTIMIND_SLIDESHOW.length
    );
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-[var(--line)] bg-[#0d1030] shadow-2xl">
      {ARTIMIND_SLIDESHOW.map((slide, idx) => (
        <div
          key={slide.id}
          aria-hidden={idx !== index}
          className={`absolute inset-0 transition-opacity duration-700 ${
            idx === index ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          <Image
            src={slide.imageUrl}
            alt={`${slide.title} — ${slide.prompt}`}
            fill
            unoptimized
            className="nexa-living-media object-cover"
          />
        </div>
      ))}

      {/* Subtle readability gradient */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A1F]/95 via-[#080A1F]/25 to-[#080A1F]/35" />

      {/* Top Controls: Showcase badge + Pause/Play & Arrows */}
      <div className="absolute inset-x-2.5 sm:inset-x-3 top-2.5 sm:top-3 flex items-center justify-between gap-1.5 sm:gap-2">
        <span className="inline-flex min-w-0 max-w-[60%] items-center gap-1 rounded-md border border-white/20 bg-[#080A1F]/70 px-2 sm:px-2.5 py-1 font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#2DE2C9] backdrop-blur-md">
          <Sparkles className="h-3 w-3 shrink-0 text-[#F5B83D]" />
          <span className="truncate">
            <span className="hidden sm:inline">Inspiration • </span>
            {current.style}
          </span>
        </span>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous artwork idea"
            className="cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-[#080A1F]/70 text-white hover:border-[#2DE2C9] backdrop-blur-md"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            title={paused ? "Play slideshow" : "Pause slideshow"}
            className="cursor-pointer inline-flex h-7 items-center gap-1 rounded-md border border-white/20 bg-[#080A1F]/70 px-2 text-[11px] font-medium text-white hover:border-[#F5B83D] backdrop-blur-md"
          >
            {paused ? (
              <Play className="h-3 w-3" />
            ) : (
              <Pause className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">
              {paused ? "Play" : "Pause"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next artwork idea"
            className="cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-[#080A1F]/70 text-white hover:border-[#2DE2C9] backdrop-blur-md"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Prompt Caption & Remix CTA */}
      <div className="absolute inset-x-2.5 sm:inset-x-3 bottom-2.5 sm:bottom-3 flex flex-col gap-1.5 sm:gap-2 text-left">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xs sm:text-base font-bold text-white truncate">
              {current.title}
            </p>
            <p className="text-[10px] sm:text-xs text-[#F3F1FF]/85 line-clamp-1 sm:line-clamp-2">
              “{current.prompt}”
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUsePrompt(current.prompt)}
            className="cursor-pointer shrink-0 rounded-lg border border-white/25 bg-white/15 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-[#2DE2C9] hover:bg-[#2DE2C9]/25"
          >
            Generate this
          </button>
        </div>

        {/* Slide dots */}
        <div className="flex items-center justify-center gap-1.5">
          {ARTIMIND_SLIDESHOW.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`View slide ${idx + 1}: ${slide.title}`}
              onClick={() => setIndex(idx)}
              className={`cursor-pointer h-1.5 rounded-full transition-all ${
                idx === index
                  ? "w-6 bg-[#F5B83D]"
                  : "w-1.5 bg-white/35 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

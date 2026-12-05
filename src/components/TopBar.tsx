"use client";

import React, { useSyncExternalStore } from "react";
import {
  HelpCircle,
  Moon,
  RotateCcw,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { NexaLanguage } from "@/types/nexa";

interface TopBarProps {
  visitorName: string | null;
  liveAvailable: boolean;
  language: NexaLanguage;
  onSelectLanguage: (lang: NexaLanguage) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onNewVisitor: () => void;
  onOpenGuide: () => void;
  onGoHome: () => void;
}

const LANGUAGES: Array<{ code: NexaLanguage; label: string; title: string }> = [
  { code: "en", label: "EN", title: "English" },
  { code: "yo", label: "YO", title: "Yoruba" },
  { code: "ha", label: "HA", title: "Hausa" },
];

const THEME_STORAGE_KEY = "nexa-color-scheme";

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getThemeSnapshot(): "light" | "dark" {
  if (typeof document === "undefined") return "dark";
  const metaContent = document
    .querySelector('meta[name="color-scheme"]')
    ?.getAttribute("content");
  if (metaContent === "light" || metaContent === "dark") {
    return metaContent;
  }
  return getSystemScheme();
}

function subscribeTheme(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      const next = e.newValue;
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (next === "light" || next === "dark") {
        meta?.setAttribute("content", next);
        document.documentElement.dataset.theme = next;
      } else {
        meta?.setAttribute("content", "light dark");
        delete document.documentElement.dataset.theme;
      }
      window.dispatchEvent(new Event("nexa-theme-change"));
    }
    onChange();
  };
  mq.addEventListener("change", onChange);
  window.addEventListener("nexa-theme-change", onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    mq.removeEventListener("change", onChange);
    window.removeEventListener("nexa-theme-change", onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function TopBar({
  visitorName,
  liveAvailable,
  language,
  onSelectLanguage,
  isMuted,
  onToggleMute,
  onNewVisitor,
  onOpenGuide,
  onGoHome,
}: TopBarProps) {
  const activeTheme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => "dark"
  );

  const toggleTheme = () => {
    const target: "light" | "dark" = activeTheme === "dark" ? "light" : "dark";
    const systemScheme = getSystemScheme();
    const meta = document.querySelector('meta[name="color-scheme"]');

    try {
      if (target === systemScheme) {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, target);
      }
    } catch {
      // Storage blocked; still apply theme to current session
    }

    if (target === systemScheme) {
      meta?.setAttribute("content", "light dark");
      delete document.documentElement.dataset.theme;
    } else {
      meta?.setAttribute("content", target);
      document.documentElement.dataset.theme = target;
    }

    window.dispatchEvent(new Event("nexa-theme-change"));
  };

  return (
    <header className="fixed inset-x-0 top-0 z-20 pointer-events-none">
      <div className="mx-auto flex items-center justify-between gap-1.5 px-2.5 py-2.5 sm:px-6">
        {/* Left Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="pointer-events-auto flex items-baseline gap-3 text-left cursor-pointer bg-transparent border-0 p-0 focus-visible:rounded-md shrink-0"
        >
          <b className="font-display text-sm sm:text-lg tracking-[0.18em] text-[var(--text)]">
            NEXA
          </b>
          <span className="hidden lg:inline text-xs sm:text-sm text-[var(--dim)]">
            Kwabafest exhibition
          </span>
        </button>

        {/* Right Utility Cluster */}
        <div className="pointer-events-auto nexa-nav-pill flex items-center gap-1 sm:gap-1.5 rounded-lg p-1">
          <div
            title={
              liveAvailable
                ? "Live AI services active"
                : "Demo Studio (Built-in offline + free fallbacks)"
            }
            className={`hidden md:inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-mono ${
              liveAvailable
                ? "border-[var(--teal)]/40 bg-[var(--teal)]/12 text-[var(--teal)]"
                : "border-[var(--line)] bg-[var(--panel)] text-[var(--dim)]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-xs ${
                liveAvailable ? "bg-[var(--teal)]" : "bg-[var(--gold)]"
              }`}
            />
            <span>{liveAvailable ? "Live AI" : "Demo Studio"}</span>
          </div>

          <div className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--panel)] px-1.5 sm:px-2 text-xs text-[var(--text)]">
            <UserCheck className="h-3.5 w-3.5 text-[var(--gold)] shrink-0" />
            <span className="max-w-[50px] sm:max-w-[105px] truncate font-semibold">
              {visitorName ?? "Guest"}
            </span>
          </div>

          {/* Language Switcher EN | YO | HA */}
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex h-7 items-center rounded-md border border-[var(--line)] bg-[var(--panel)] p-0.5"
          >
            {LANGUAGES.map((lang) => {
              const active = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  title={lang.title}
                  onClick={() => onSelectLanguage(lang.code)}
                  className={`cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                    active
                      ? "bg-[var(--gold)]/20 text-[var(--gold)]"
                      : "text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onNewVisitor}
            title="Reset conversation for a new visitor"
            className="cursor-pointer inline-flex h-7 items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Visitor</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              activeTheme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={
              activeTheme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            className="cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-[var(--text)] transition-colors hover:border-[var(--gold)]"
          >
            {activeTheme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-[var(--gold)]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[var(--violet)]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Unmute NEXA voice" : "Mute NEXA voice"}
            title={isMuted ? "Unmute voice" : "Mute voice"}
            className="cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-[var(--text)] transition-colors hover:border-[var(--teal)]"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[var(--pink)]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[var(--teal)]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Open Kwabafest exhibition guide"
            title="Exhibition & setup guide"
            className="cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-[var(--dim)] transition-colors hover:border-[var(--teal)] hover:text-[var(--text)]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}

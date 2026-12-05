"use client";

import React, { useEffect, useRef } from "react";
import { CheckCircle2, KeyRound, Sparkles, X } from "lucide-react";

interface GuideDialogProps {
  open: boolean;
  liveAvailable: boolean;
  imageProvider?: string;
  onClose: () => void;
}

export function GuideDialog({
  open,
  liveAvailable,
  imageProvider = "pollinations",
  onClose,
}: GuideDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="guide-title"
      className="nexa-dialog m-auto w-[min(92vw,600px)] max-h-[88dvh] overflow-y-auto nexa-scroll rounded-[26px] p-5 sm:p-6 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--teal)]/15 border border-[var(--teal)]/40 text-[var(--teal)]">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2
              id="guide-title"
              className="font-display text-lg font-bold text-[var(--text)]"
            >
              NEXA • Kwabafest Companion Guide
            </h2>
            <p className="text-xs text-[var(--dim)]">
              Exhibition Experience &amp; Free AI Provider Setup
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close guide"
          className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--panel)] p-2 text-[var(--dim)] hover:text-[var(--text)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-3 text-left text-xs sm:text-sm text-[var(--dim)] leading-relaxed">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
          <div className="flex items-center gap-2 font-semibold text-[var(--text)] mb-1">
            <CheckCircle2 className="h-4 w-4 text-[var(--teal)]" />
            Current Mode:{" "}
            {liveAvailable
              ? "Live AI Connected"
              : "Interactive Demo Studio"}
          </div>
          <p>
            {liveAvailable
              ? `Groq/Gemini Live AI is active and ARTIMIND is using ${imageProvider} (with automatic local Demo Canvas fallback if offline).`
              : `Every section—Talk, Voice Mic, Library of Imagination, ARTIMIND (${imageProvider}), Knowledge Orbit, Creativity Spark, and Gallery—works out of the box.`}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[var(--text)]">
            <KeyRound className="h-4 w-4 text-[var(--gold)]" />
            No-Credit-Card API Setup (.env.local)
          </div>
          <p>
            • <strong>Text Chat:</strong>{" "}
            <code className="rounded bg-[var(--panel-strong)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
              GROQ_API_KEY
            </code>{" "}
            (free developer tier).
          </p>
          <p>
            • <strong>Live Voice:</strong>{" "}
            <code className="rounded bg-[var(--panel-strong)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
              GEMINI_API_KEY
            </code>{" "}
            (falls back to browser speech in Demo mode).
          </p>
          <p>
            • <strong>ARTIMIND Images:</strong> Works free via Pollinations FLUX, or plug in{" "}
            <code className="rounded bg-[var(--panel-strong)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
              CLOUDFLARE_ACCOUNT_ID
            </code>{" "}
            +{" "}
            <code className="rounded bg-[var(--panel-strong)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
              CLOUDFLARE_API_TOKEN
            </code>{" "}
            (10k neurons/day free, no card) or{" "}
            <code className="rounded bg-[var(--panel-strong)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
              HF_TOKEN
            </code>
            .
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
          <p className="font-semibold text-[var(--text)] mb-1">
            Exhibition Booth Controls
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              Scroll vertically, use the bottom pill tabs, or tap the right-hand
              dots to explore all 7 worlds.
            </li>
            <li>
              Switch between <strong>Light &amp; Dark mode</strong> or{" "}
              <strong>EN / YO / HA</strong> in the top bar anytime.
            </li>
            <li>
              Tap <strong>New Visitor</strong> in the top bar when a new guest
              arrives.
            </li>
          </ul>
        </div>
      </div>
    </dialog>
  );
}

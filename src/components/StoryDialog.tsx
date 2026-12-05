"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Feather,
  MessageCircle,
  Play,
  Square,
  X,
} from "lucide-react";
import { AFRICAN_AUTHORS, CURATED_FOLKTALES } from "@/lib/nexa-data";
import type { FolktaleStory } from "@/types/nexa";

interface StoryDialogProps {
  open: boolean;
  initialStoryId?: string;
  initialTab?: "story" | "authors";
  isSpeaking: boolean;
  onNarrate: (text: string) => void;
  onStopNarration: () => void;
  onAskNexa: (prompt: string) => void;
  onClose: () => void;
}

export function StoryDialog({
  open,
  initialStoryId,
  initialTab = "story",
  isSpeaking,
  onNarrate,
  onStopNarration,
  onAskNexa,
  onClose,
}: StoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [tab, setTab] = useState<"story" | "authors">(initialTab);
  const [story, setStory] = useState<FolktaleStory>(
    () =>
      CURATED_FOLKTALES.find((s) => s.id === initialStoryId) ??
      CURATED_FOLKTALES[0]
  );
  const [sceneIdx, setSceneIdx] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const currentScene = story.scenes[sceneIdx] ?? story.scenes[0];

  const handleSwitchStory = (next: FolktaleStory) => {
    onStopNarration();
    setStory(next);
    setSceneIdx(0);
  };

  const handleSceneChange = (nextIdx: number) => {
    onStopNarration();
    setSceneIdx(nextIdx);
  };

  const handleClose = () => {
    onStopNarration();
    onClose();
  };

  const handleAsk = (prompt: string) => {
    onStopNarration();
    onClose();
    onAskNexa(prompt);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      aria-labelledby="story-dialog-title"
      className="nexa-dialog m-auto w-[min(94vw,780px)] max-h-[90dvh] overflow-y-auto nexa-scroll rounded-[26px] p-4 sm:p-6 shadow-2xl"
    >
      <div className="space-y-4 text-left">
        {/* Header + Mode Tabs */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--gold)]">
              The Library of Imagination
            </span>
            <h2
              id="story-dialog-title"
              className="font-display text-lg sm:text-xl font-bold text-[var(--text)]"
            >
              {tab === "story" ? story.title : "African Authors & Book Picks"}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close library dialog"
            className="cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2 text-[var(--dim)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2-Tab Bar */}
        <div className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--panel)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab("story")}
            className={`cursor-pointer inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "story"
                ? "bg-gradient-to-r from-[#2DE2C9]/25 to-[#7B5CFF]/25 text-[var(--text)] border border-[var(--line)]"
                : "text-[var(--dim)] hover:text-[var(--text)]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Story Comes Alive
          </button>
          <button
            type="button"
            onClick={() => {
              onStopNarration();
              setTab("authors");
            }}
            className={`cursor-pointer inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "authors"
                ? "bg-gradient-to-r from-[#F5B83D]/25 to-[#FF4D8D]/25 text-[var(--text)] border border-[var(--line)]"
                : "text-[var(--dim)] hover:text-[var(--text)]"
            }`}
          >
            <Feather className="h-3.5 w-3.5" />
            Authors &amp; Recommendations
          </button>
        </div>

        {tab === "story" ? (
          <>
            {/* Story selector pills */}
            <div className="flex flex-wrap gap-2">
              {CURATED_FOLKTALES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchStory(item)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    item.id === story.id
                      ? "border border-[var(--teal)]/50 bg-[var(--teal)]/18 text-[var(--text)]"
                      : "border border-[var(--line)] bg-[var(--panel)] text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>

            {/* Illustrated Scene */}
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl border border-[var(--line)] bg-[#050717]">
              <Image
                src={currentScene.illustrationSvg}
                alt={currentScene.title}
                fill
                unoptimized
                className="object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#050717]/95 via-[#050717]/55 to-transparent p-3.5">
                <p className="text-xs sm:text-sm font-semibold text-[#F5B83D]">
                  Scene {sceneIdx + 1}: {currentScene.title}
                </p>
                <p className="text-xs text-[#F3F1FF]/90">
                  {currentScene.caption}
                </p>
              </div>
            </div>

            <p className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 text-sm leading-relaxed text-[var(--text)]">
              {currentScene.narration}
            </p>

            {/* Playback & Scene Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={sceneIdx === 0}
                  onClick={() => handleSceneChange(sceneIdx - 1)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={sceneIdx === story.scenes.length - 1}
                  onClick={() => handleSceneChange(sceneIdx + 1)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] disabled:opacity-35"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  isSpeaking
                    ? onStopNarration()
                    : onNarrate(currentScene.narration)
                }
                className="nexa-btn inline-flex items-center gap-2 !py-2 !px-4 text-xs sm:text-sm"
              >
                {isSpeaking ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Narration
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Narrate with NEXA
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {AFRICAN_AUTHORS.map((author) => (
                <div
                  key={author.name}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"
                >
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--gold)]">
                      {author.country}
                    </span>
                    <h3 className="mt-1 font-display text-base font-bold text-[var(--text)]">
                      {author.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                      {author.highlight}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {author.notableWorks.map((work) => (
                        <span
                          key={work}
                          className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-0.5 text-[11px] text-[var(--text)]"
                        >
                          {work}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAsk(author.promptHook)}
                    className="cursor-pointer mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--teal)]/35 bg-[var(--teal)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--teal)] hover:bg-[var(--teal)]/25 transition-colors"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Ask NEXA about {author.name.split(" ")[0]}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
              <p className="text-xs sm:text-sm text-[var(--text)]">
                Want personalized book picks for your age or favorite genre?
              </p>
              <button
                type="button"
                onClick={() =>
                  handleAsk("Give me 3 exciting Nigerian book recommendations!")
                }
                className="nexa-btn !py-2 !px-4 text-xs"
              >
                Get Book Recommendations
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

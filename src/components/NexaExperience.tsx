"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Download,
  Home,
  Images,
  MessageCircle,
  Mic,
  MicOff,
  Palette,
  Sparkles,
  X,
} from "lucide-react";
import { ArtimindSlideshow } from "@/components/ArtimindSlideshow";
import { GuideDialog } from "@/components/GuideDialog";
import { NexaRobot } from "@/components/NexaRobot";
import { ParticleBackdrop } from "@/components/ParticleBackdrop";
import { StoryDialog } from "@/components/StoryDialog";
import { TopBar } from "@/components/TopBar";
import { useNexaLiveVoice } from "@/hooks/useNexaLiveVoice";
import { useNexaVoice } from "@/hooks/useNexaVoice";
import { runDemoCompanionTurn } from "@/lib/demo-engine";
import {
  getGalleryServerSnapshot,
  getGallerySnapshot,
  saveGalleryArtwork,
  subscribeGallery,
} from "@/lib/gallery-storage";
import { extractVisitorName } from "@/lib/nexa-persona";
import type {
  GalleryArtwork,
  NexaExpression,
  NexaLanguage,
  NexaMessage,
  NexaSectionId,
} from "@/types/nexa";

const SECTIONS: Array<{
  id: NexaSectionId;
  name: string;
  hue: number;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", name: "Home", hue: 0, icon: Home },
  { id: "talk", name: "Talk", hue: 70, icon: MessageCircle },
  { id: "books", name: "Books", hue: 140, icon: BookOpen },
  { id: "art", name: "ARTIMIND", hue: 215, icon: Palette },
  { id: "know", name: "Knowledge", hue: 290, icon: Compass },
  { id: "create", name: "Creativity", hue: 330, icon: Sparkles },
  { id: "gallery", name: "Gallery", hue: 40, icon: Images },
];

const BOOK_SHELVES = [
  {
    image: "/images/books/african-folktales.jpg",
    emotionTag: "Ancestral Wonder",
    title: "African folktales",
    desc: "Tales of Anansi, tortoises and clever hunters.",
    meaning:
      "Warmth around the moonlit fire—where elders pass courage, humor, and wisdom to wide-eyed children.",
    tab: "story" as const,
    storyId: "tortoise-magic-drum",
  },
  {
    image: "/images/books/nigerian-literature.jpg",
    emotionTag: "Living Heritage",
    title: "Nigerian literature",
    desc: "Meet the books that shaped a nation.",
    meaning:
      "Every page bridges yesterday's courtyards and tomorrow's skylines, preserving a nation's resilience and soul.",
    tab: "authors" as const,
    storyId: "tortoise-magic-drum",
  },
  {
    image: "/images/books/famous-authors.svg",
    emotionTag: "Timeless Mentorship",
    title: "Famous authors",
    desc: "Learn about Achebe, Adichie, Soyinka and more.",
    meaning:
      "Quiet nights lit by a single lamp—where fearless African voices inspire the next dreamer to write.",
    tab: "authors" as const,
    storyId: "tortoise-magic-drum",
  },
  {
    image: "/images/books/story-comes-alive.svg",
    emotionTag: "Pure Enchantment",
    title: "Story Comes Alive",
    desc: "NEXA narrates while pictures appear.",
    meaning:
      "Joyful wonder as imagination bursts off the page—technology and human heart dreaming side by side.",
    tab: "story" as const,
    storyId: "city-of-talking-stars",
  },
];

const ORBIT_PLANETS = [
  "Science",
  "Technology",
  "History",
  "Art",
  "Literature",
  "Innovation",
];

const ART_STYLES = [
  "Afrofuturism",
  "Storybook",
  "Ankara Pop-Art",
  "Poem-to-Art",
] as const;

const ART_CHIPS = [
  "A city floating above the clouds",
  "A baobab tree that glows at night",
  "A market on the moon",
  "A river made of music",
];

const CREATIVE_SPARKS = [
  "Invent a machine that turns dreams into songs.",
  "Design a school where every classroom is a different country.",
  "Write a story about a drum that remembers every village it visited.",
  "Imagine a bridge between two planets. Who walks across it?",
  "Create a superhero powered by kindness.",
  "A city in 2100 where buildings float, trees generate electricity, and cars fly.",
];

const TALK_GREETING: Record<NexaLanguage, string> = {
  en: "Hello! Welcome to the world of imagination and innovation. What’s your name?",
  yo: "Ẹ káàbọ̀ sí Kwabafest! Èmi ni NEXA, ọ̀rẹ́ rẹ olóye. Kí ni orúkọ rẹ?",
  ha: "Sannu da zuwa Kwabafest! Sunana NEXA. Menene sunanka?",
};

function rngHash(seedText: string) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    return h / 4294967296;
  };
}

export function NexaExperience() {
  const [activeSection, setActiveSection] = useState<NexaSectionId>("home");
  const [expression, setExpression] = useState<NexaExpression>("welcoming");
  const [visitorName, setVisitorName] = useState<string | null>(null);
  const [language, setLanguage] = useState<NexaLanguage>("en");
  const [chatMode, setChatMode] = useState<"text" | "voice">("text");
  const [messages, setMessages] = useState<NexaMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [liveVoiceAvailable, setLiveVoiceAvailable] = useState(false);
  const [imageProvider, setImageProvider] = useState("pollinations");

  // ARTIMIND state
  const [artPrompt, setArtPrompt] = useState(ART_CHIPS[0]);
  const [artStyle, setArtStyle] = useState<string>(ART_STYLES[0]);
  const [isPainting, setIsPainting] = useState(false);
  const [hasCreatedArt, setHasCreatedArt] = useState(false);
  const [artNotice, setArtNotice] = useState<string | null>(null);
  const [selectedArtwork, setSelectedArtwork] =
    useState<GalleryArtwork | null>(null);

  // Persisted Gallery across refreshes
  const gallery = useSyncExternalStore(
    subscribeGallery,
    getGallerySnapshot,
    getGalleryServerSnapshot
  );

  // Creativity Spark state
  const [sparkIndex, setSparkIndex] = useState(-1);

  // Modals
  const [guideOpen, setGuideOpen] = useState(false);
  const [storyModal, setStoryModal] = useState<{
    open: boolean;
    storyId: string;
    tab: "story" | "authors";
  }>({ open: false, storyId: "tortoise-magic-drum", tab: "story" });

  // Refs
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const galleryDialogRef = useRef<HTMLDialogElement | null>(null);

  const greetedRef = useRef(false);
  const lastActivityRef = useRef(0);
  const handleSendRef = useRef<(text: string) => void>(() => {});
  const wheelAccumRef = useRef(0);
  const navLockUntilRef = useRef(0);
  const touchStartRef = useRef<{
    y: number;
    scrollableEl: HTMLElement | null;
    startedAtTop: boolean;
    startedAtBottom: boolean;
  } | null>(null);

  useEffect(() => {
    lastActivityRef.current = Date.now();
  }, []);

  // Check backend capabilities (Groq chat, Gemini Live Voice, Free Image Providers)
  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => res.json())
      .then(
        (data: {
          liveAvailable?: boolean;
          liveVoiceAvailable?: boolean;
          imageProvider?: string;
        }) => {
          if (!active) return;
          if (typeof data.liveAvailable === "boolean") {
            setLiveAvailable(data.liveAvailable);
          }
          if (typeof data.liveVoiceAvailable === "boolean") {
            setLiveVoiceAvailable(data.liveVoiceAvailable);
          }
          if (data.imageProvider) {
            setImageProvider(data.imageProvider);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const voice = useNexaVoice({
    language,
    onTranscript: (spokenText) => {
      handleSendRef.current(spokenText);
    },
  });

  const handleLiveTranscriptTurn = useCallback(
    (role: "user" | "nexa", text: string) => {
      lastActivityRef.current = Date.now();
      if (role === "user") {
        const found = extractVisitorName(text);
        if (found) setVisitorName(found);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `lv-${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text,
          timestamp: Date.now(),
          expression: role === "nexa" ? "speaking" : undefined,
        },
      ]);
    },
    []
  );

  const liveVoice = useNexaLiveVoice({
    visitorName,
    language,
    onTranscriptTurn: handleLiveTranscriptTurn,
  });

  const isAnyListening = liveVoice.isListening || voice.isListening;
  const isAnySpeaking = liveVoice.isSpeaking || voice.isSpeaking;
  const activeAudioLevel = liveVoice.isListening || liveVoice.isSpeaking
    ? liveVoice.audioLevel
    : voice.audioLevel;
  const isMuted = voice.isMuted || liveVoice.isMuted;

  const activeExpression: NexaExpression = isAnyListening
    ? "listening"
    : isThinking
      ? "thinking"
      : isAnySpeaking
        ? storyModal.open
          ? "storytelling"
          : "speaking"
        : expression;

  const goToSection = useCallback(
    (id: NexaSectionId) => {
      lastActivityRef.current = Date.now();
      navLockUntilRef.current = Date.now() + 720;
      wheelAccumRef.current = 0;
      setActiveSection(id);

      if (id === "talk" && !greetedRef.current) {
        greetedRef.current = true;
        const greetText = TALK_GREETING[language];
        setTimeout(() => {
          setMessages((prev) => {
            if (prev.length > 0) return prev;
            return [
              {
                id: `greet-${Date.now()}`,
                role: "nexa",
                text: greetText,
                timestamp: Date.now(),
                expression: "welcoming",
              },
            ];
          });
          if (chatMode === "text") {
            voice.speak(greetText, {
              onEnd: () => setExpression("idle"),
            });
          }
        }, 550);
      }
    },
    [chatMode, language, voice]
  );

  // Scroll chat to bottom whenever messages update
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isThinking]);

  // Lightbox modal control
  useEffect(() => {
    const dlg = galleryDialogRef.current;
    if (!dlg) return;
    if (selectedArtwork && !dlg.open) {
      dlg.showModal();
    } else if (!selectedArtwork && dlg.open) {
      dlg.close();
    }
  }, [selectedArtwork]);

  // ARTIMIND painter (supports Cloudflare / Hugging Face / Pollinations + seamless procedural Canvas fallback)
  const paintArtwork = useCallback(
    async (customPrompt?: string, addToGallery = true) => {
      const promptText =
        (customPrompt ?? artPrompt).trim() || "a world of imagination";
      const canvas = artCanvasRef.current;
      if (!canvas || isPainting) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      lastActivityRef.current = Date.now();
      setArtNotice(null);
      setHasCreatedArt(true);
      setIsPainting(true);
      setExpression("imagining");

      let finalImageUrl = "";
      let usedProvider = "Demo Canvas";

      try {
        const res = await fetch("/api/artimind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: promptText, style: artStyle }),
        });
        const data = (await res.json()) as {
          demoFallback?: boolean;
          imageUrl?: string;
          provider?: string;
        };
        if (!data.demoFallback && data.imageUrl) {
          await new Promise<void>((resolve, reject) => {
            const img = new window.Image();
            img.onload = () => {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              resolve();
            };
            img.onerror = () => reject(new Error("Image load failed"));
            img.src = data.imageUrl!;
          });
          finalImageUrl = data.imageUrl;
          usedProvider = data.provider || "ARTIMIND";
        }
      } catch {
        // Fallback smoothly to procedural canvas below
      }

      if (!finalImageUrl) {
        setArtNotice("Using offline Demo Canvas painter");
        const r = rngHash(`${artStyle}:${promptText}`);
        const w = canvas.width;
        const h = canvas.height;
        const styleHueOffset =
          artStyle === "Poem-to-Art"
            ? 280
            : artStyle === "Ankara Pop-Art"
              ? 24
              : artStyle === "Storybook"
                ? 195
                : 165;
        const hue = (styleHueOffset + r() * 140) % 360;

        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, `hsl(${hue}, 70%, 16%)`);
        bgGrad.addColorStop(1, `hsl(${hue + 60}, 80%, 42%)`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 95; i += 1) {
          ctx.fillStyle = `rgba(255,255,255,${r() * 0.85})`;
          ctx.fillRect(r() * w, r() * h * 0.65, 1.8, 1.8);
        }

        for (let i = 0; i < 7; i += 1) {
          const x = r() * w;
          const y = r() * h * 0.6;
          const rad = 32 + r() * 75;
          const orbGrad = ctx.createRadialGradient(x, y, 0, x, y, rad);
          orbGrad.addColorStop(0, `hsla(${hue + r() * 160}, 90%, 66%, 0.8)`);
          orbGrad.addColorStop(1, "transparent");
          ctx.fillStyle = orbGrad;
          ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }

        for (let i = 0; i < 12; i += 1) {
          const x = i * 55 + r() * 20;
          const bh = 42 + r() * 155;
          ctx.fillStyle = `hsla(${hue + 200}, 60%, ${10 + r() * 15}%, 0.92)`;
          ctx.fillRect(x, h - bh, 38, bh);
        }

        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.font = "600 18px sans-serif";
        ctx.fillText(promptText.slice(0, 48), 18, h - 16);

        finalImageUrl = canvas.toDataURL("image/png");
      }

      if (addToGallery && finalImageUrl) {
        saveGalleryArtwork({
          id: `art-${Date.now()}`,
          title:
            promptText.length > 42
              ? `${promptText.slice(0, 42)}…`
              : promptText,
          prompt: promptText,
          style: `${artStyle} • ${usedProvider}`,
          creatorName: visitorName ?? "Kwabafest Visitor",
          imageUrl: finalImageUrl,
          createdAt: Date.now(),
        });
      }

      setIsPainting(false);
      setExpression("happy");
      setTimeout(() => setExpression("idle"), 2400);
    },
    [artPrompt, artStyle, isPainting, visitorName]
  );

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean || isThinking) return;

      lastActivityRef.current = Date.now();
      voice.stopSpeaking();

      const userMsg: NexaMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: clean,
        timestamp: Date.now(),
      };

      const lastNexa = [...messages].reverse().find((m) => m.role === "nexa");
      const justAskedName = Boolean(
        lastNexa?.text.toLowerCase().includes("what’s your name") ||
          lastNexa?.text.toLowerCase().includes("what's your name") ||
          lastNexa?.text.toLowerCase().includes("orúkọ rẹ") ||
          lastNexa?.text.toLowerCase().includes("sunanka")
      );

      setMessages((prev) => [...prev, userMsg]);
      setChatInput("");
      setIsThinking(true);
      setExpression("thinking");

      let replyText = "";
      let nextExpr: NexaExpression = "speaking";
      let nextName = visitorName;
      let suggestedSection: NexaSectionId | undefined;
      let actionLabel: string | undefined;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: clean,
            visitorName,
            language,
            history: messages
              .filter((m) => m.role === "user" || m.role === "nexa")
              .slice(-12)
              .map(({ role, text }) => ({ role, text })),
          }),
        });
        const data = (await res.json()) as {
          demoFallback?: boolean;
          text?: string;
          detectedName?: string | null;
        };

        if (res.ok && !data.demoFallback && data.text) {
          replyText = data.text;
          const found = data.detectedName ?? extractVisitorName(clean);
          if (found) nextName = found;
        } else {
          await new Promise((r) => setTimeout(r, 420));
          const demo = runDemoCompanionTurn({
            input: clean,
            visitorName,
            justAskedName,
            language,
          });
          replyText = demo.text;
          nextExpr = demo.expression;
          suggestedSection = demo.suggestedSection;
          actionLabel = demo.actionLabel;
          if (demo.detectedName) nextName = demo.detectedName;
        }
      } catch {
        const demo = runDemoCompanionTurn({
          input: clean,
          visitorName,
          justAskedName,
          language,
        });
        replyText = demo.text;
        nextExpr = demo.expression;
        suggestedSection = demo.suggestedSection;
        actionLabel = demo.actionLabel;
        if (demo.detectedName) nextName = demo.detectedName;
      }

      if (nextName !== visitorName) {
        setVisitorName(nextName);
      }

      const nexaMsg: NexaMessage = {
        id: `n-${Date.now()}`,
        role: "nexa",
        text: replyText,
        timestamp: Date.now(),
        expression: nextExpr,
        suggestedSection,
        actionLabel,
      };

      setMessages((prev) => [...prev, nexaMsg]);
      setIsThinking(false);
      setExpression(nextExpr);

      voice.speak(replyText, {
        onEnd: () => setExpression("idle"),
      });
    },
    [isThinking, language, messages, visitorName, voice]
  );

  useEffect(() => {
    handleSendRef.current = handleSendMessage;
  }, [handleSendMessage]);

  const handleToggleVoiceMic = useCallback(async () => {
    lastActivityRef.current = Date.now();
    if (chatMode === "voice" && liveVoiceAvailable) {
      const started = await liveVoice.toggleListening();
      if (!started) {
        voice.toggleListening();
      }
      return;
    }
    voice.toggleListening();
  }, [chatMode, liveVoice, liveVoiceAvailable, voice]);

  const handleSelectLanguage = (nextLang: NexaLanguage) => {
    lastActivityRef.current = Date.now();
    if (liveVoice.isListening) {
      liveVoice.stopListening();
    }
    setLanguage(nextLang);
    if (nextLang !== "en") {
      const label = nextLang === "yo" ? "Yoruba" : "Hausa";
      const greet =
        nextLang === "yo"
          ? `Ẹ káàbọ̀${visitorName ? `, ${visitorName}` : ""}! Switched to ${label} mode.`
          : `Sannu da zuwa${visitorName ? `, ${visitorName}` : ""}! Switched to ${label} mode.`;
      setMessages((prev) => [
        ...prev,
        {
          id: `lang-${Date.now()}`,
          role: "nexa",
          text: greet,
          timestamp: Date.now(),
          expression: "happy",
        },
      ]);
      voice.speak(greet);
    }
  };

  const handleNewVisitor = useCallback(() => {
    voice.stopSpeaking();
    voice.stopListening();
    liveVoice.stopListening();
    setVisitorName(null);
    setLanguage("en");
    setMessages([]);
    setHasCreatedArt(false);
    setArtNotice(null);
    greetedRef.current = false;
    setExpression("welcoming");
    lastActivityRef.current = Date.now();
    goToSection("home");
  }, [goToSection, liveVoice, voice]);

  // Auto-reset kiosk session after 120s of inactivity
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        Date.now() - lastActivityRef.current > 120_000 &&
        (visitorName || messages.length > 1)
      ) {
        handleNewVisitor();
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [handleNewVisitor, messages.length, visitorName]);

  // Tactile wheel & touch resistance (no scrollbar, deliberate step threshold)
  const stepSection = useCallback(
    (direction: 1 | -1) => {
      const idx = SECTIONS.findIndex((s) => s.id === activeSection);
      const nextIdx = Math.max(
        0,
        Math.min(SECTIONS.length - 1, idx + direction)
      );
      if (nextIdx !== idx) {
        goToSection(SECTIONS[nextIdx].id);
      }
    },
    [activeSection, goToSection]
  );

  const handleWheel = (e: React.WheelEvent<HTMLElement>) => {
    if (guideOpen || storyModal.open || selectedArtwork) return;

    const scrollable = (e.target as HTMLElement | null)?.closest(
      ".nexa-scroll"
    ) as HTMLElement | null;
    if (scrollable && scrollable.scrollHeight > scrollable.clientHeight) {
      const atTop = scrollable.scrollTop <= 1;
      const atBottom =
        scrollable.scrollTop + scrollable.clientHeight >=
        scrollable.scrollHeight - 1;
      if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
        wheelAccumRef.current = 0;
        return;
      }
    }

    const now = Date.now();
    if (now < navLockUntilRef.current) {
      wheelAccumRef.current = 0;
      return;
    }

    wheelAccumRef.current += e.deltaY;
    if (Math.abs(wheelAccumRef.current) >= 160) {
      const dir: 1 | -1 = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      stepSection(dir);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const y = e.touches[0]?.clientY;
    if (y === undefined) return;
    const scrollable = (e.target as HTMLElement | null)?.closest(
      ".nexa-scroll"
    ) as HTMLElement | null;
    const canScroll = Boolean(
      scrollable && scrollable.scrollHeight > scrollable.clientHeight + 2
    );
    touchStartRef.current = {
      y,
      scrollableEl: canScroll ? scrollable : null,
      startedAtTop: scrollable ? scrollable.scrollTop <= 2 : true,
      startedAtBottom: scrollable
        ? scrollable.scrollTop + scrollable.clientHeight >=
          scrollable.scrollHeight - 2
        : true,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    if (guideOpen || storyModal.open || selectedArtwork) return;
    if (Date.now() < navLockUntilRef.current) return;

    const endY = e.changedTouches[0]?.clientY ?? start.y;
    const diff = start.y - endY;
    if (Math.abs(diff) < 85) return;

    if (start.scrollableEl) {
      if (diff > 0 && !start.startedAtBottom) return;
      if (diff < 0 && !start.startedAtTop) return;
    }

    stepSection(diff > 0 ? 1 : -1);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (
        e.code === "Space" &&
        !e.repeat &&
        tag !== "BUTTON" &&
        activeSection === "talk"
      ) {
        e.preventDefault();
        void handleToggleVoiceMic();
      } else if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        stepSection(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        stepSection(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSection, handleToggleVoiceMic, stepSection]);

  const activeIdx = SECTIONS.findIndex((s) => s.id === activeSection);
  const activeHue = SECTIONS[activeIdx]?.hue ?? 0;

  const sparkText =
    sparkIndex < 0
      ? "Tap the button for an idea."
      : CREATIVE_SPARKS[sparkIndex % CREATIVE_SPARKS.length];

  const handleSparkToArt = () => {
    if (sparkIndex < 0) return;
    setArtPrompt(sparkText);
    goToSection("art");
    setTimeout(() => {
      void paintArtwork(sparkText, true);
    }, 500);
  };

  return (
    <>
      <ParticleBackdrop hue={activeHue} />

      <TopBar
        visitorName={visitorName}
        liveAvailable={liveAvailable}
        language={language}
        onSelectLanguage={handleSelectLanguage}
        isMuted={isMuted}
        onToggleMute={() => {
          const nextMuted = !isMuted;
          if (nextMuted) voice.stopSpeaking();
          voice.setIsMuted(nextMuted);
          liveVoice.setIsMuted(nextMuted);
        }}
        onNewVisitor={handleNewVisitor}
        onOpenGuide={() => setGuideOpen(true)}
        onGoHome={() => goToSection("home")}
      />

      {/* Right Side Vertical Dots */}
      <nav className="nexa-dots" aria-label="Page navigation">
        {SECTIONS.map((s) => {
          const isOn = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              title={s.name}
              aria-label={`Go to ${s.name}`}
              aria-current={isOn ? "page" : undefined}
              onClick={() => goToSection(s.id)}
              className={isOn ? "on" : ""}
            />
          );
        })}
      </nav>

      {/* Translucent Icon Bottom Nav Bar */}
      <nav
        aria-label="Quick section switcher"
        className="nexa-nav-pill fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] left-1/2 z-25 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 sm:gap-1.5 rounded-2xl p-1.5"
      >
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const isOn = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              title={s.name}
              aria-label={s.name}
              aria-current={isOn ? "page" : undefined}
              onClick={() => goToSection(s.id)}
              className={`cursor-pointer inline-flex min-h-[38px] sm:min-h-[40px] items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3.5 py-2 text-xs sm:text-[13px] font-semibold transition-all ${
                isOn
                  ? "border border-[var(--line)] bg-gradient-to-r from-[#2DE2C9]/28 via-[#F5B83D]/22 to-[#FF4D8D]/28 text-[var(--text)] shadow-[0_0_14px_rgba(45,226,201,0.2)]"
                  : "border border-transparent bg-transparent text-[var(--dim)] hover:bg-[var(--panel-strong)] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="hidden md:inline">{s.name}</span>
            </button>
          );
        })}
      </nav>

      {/* Controlled 7-Page Deck */}
      <main
        className="nexa-snap"
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="nexa-track"
          style={{
            transform: `translate3d(0, -${activeIdx * 100}dvh, 0)`,
          }}
        >
          {/* 1. HOME */}
          <section
            id="home"
            className={`nexa-section !gap-5 ${activeSection === "home" ? "on" : ""}`}
          >
            <div className="rv">
              <NexaRobot
                expression={activeExpression}
                audioLevel={activeAudioLevel}
                size="hero"
                onTap={() => goToSection("talk")}
              />
            </div>
            <h1 className="nexa-h1 rv">NEXA</h1>
            <p className="nexa-lead nexa-home-lead rv">
              Your intelligent creative companion. Talk to me, hear a story, or
              turn your imagination into art.
            </p>
            <button
              type="button"
              onClick={() => goToSection("talk")}
              className="nexa-btn nexa-btn-hero rv"
            >
              Say hello
            </button>
          </section>

          {/* 2. TALK */}
          <section
            id="talk"
            className={`nexa-section ${activeSection === "talk" ? "on" : ""}`}
          >
            <div className="rv">
              <NexaRobot
                expression={activeExpression}
                audioLevel={activeAudioLevel}
                size="small"
                onTap={() => void handleToggleVoiceMic()}
              />
            </div>
            <div className="rv flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <h2 className="nexa-h2">Talk to NEXA</h2>
              <div
                role="tablist"
                aria-label="Conversation mode"
                className="inline-flex rounded-full border border-[var(--line)] bg-[var(--panel)] p-0.5 backdrop-blur-md"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatMode === "text"}
                  onClick={() => {
                    liveVoice.stopListening();
                    setChatMode("text");
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    chatMode === "text"
                      ? "bg-gradient-to-r from-[#2DE2C9]/28 to-[#7B5CFF]/28 text-[var(--text)]"
                      : "text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  Text chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatMode === "voice"}
                  onClick={() => {
                    voice.stopSpeaking();
                    voice.stopListening();
                    setChatMode("voice");
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    chatMode === "voice"
                      ? "bg-gradient-to-r from-[#F5B83D]/28 to-[#FF4D8D]/28 text-[var(--text)]"
                      : "text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  Voice chat
                </button>
              </div>
            </div>

            <div
              ref={chatScrollRef}
              aria-live="polite"
              className="nexa-glass nexa-scroll rv flex flex-1 min-h-[110px] max-h-[min(30dvh,275px)] w-full max-w-[740px] flex-col gap-3 overflow-y-auto p-3.5 sm:p-5 text-left"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`nexa-msg-pop max-w-[85%] rounded-[18px] px-4 py-3 text-sm sm:text-base leading-relaxed ${
                    msg.role === "user"
                      ? "self-end bg-[var(--gold)]/22 text-[var(--text)] border border-[var(--gold)]/25"
                      : "self-start bg-gradient-to-br from-[#2DE2C9]/22 to-[#7B5CFF]/22 text-[var(--text)] border border-[var(--line)]"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.role === "nexa" && msg.suggestedSection && (
                    <button
                      type="button"
                      onClick={() => goToSection(msg.suggestedSection!)}
                      className="cursor-pointer mt-2 inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--panel-strong)] px-2.5 py-1 text-xs font-semibold text-[var(--teal)] hover:border-[var(--teal)] transition-colors"
                    >
                      <span>{msg.actionLabel ?? "Explore"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {isThinking && (
                <div className="self-start rounded-[18px] bg-[var(--panel-strong)] px-4 py-2.5 text-sm text-[var(--teal)] inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 animate-spin" />
                  NEXA is thinking...
                </div>
              )}
            </div>

            {chatMode === "voice" ? (
              <div className="rv flex w-full max-w-[740px] flex-col items-center gap-2">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => void handleToggleVoiceMic()}
                    aria-label={
                      isAnyListening ? "Stop voice chat" : "Start voice chat"
                    }
                    className={`nexa-mic ${isAnyListening ? "live" : ""}`}
                  >
                    {isAnyListening ? (
                      <MicOff className="h-7 w-7 text-white" />
                    ) : (
                      <Mic className="h-7 w-7 text-white" />
                    )}
                  </button>
                  <div className="text-left">
                    <p
                      className="text-xs sm:text-sm font-semibold text-[var(--text)]"
                      aria-live="polite"
                    >
                      {liveVoice.voiceError || voice.voiceError
                        ? liveVoice.voiceError || voice.voiceError
                        : isAnySpeaking
                          ? "NEXA is speaking..."
                          : isAnyListening
                            ? "Listening — speak naturally"
                            : liveVoiceAvailable
                              ? "Tap mic for real-time Gemini Live voice"
                              : "Tap mic to speak to NEXA"}
                    </p>
                    <p className="text-[11px] text-[var(--dim)]">
                      {voice.interimTranscript
                        ? `Hearing: "${voice.interimTranscript}"`
                        : "Spoken turns appear in the conversation box above."}
                    </p>
                  </div>
                </div>
                <div
                  className={`nexa-wave ${
                    isAnyListening || isAnySpeaking ? "live" : ""
                  }`}
                  aria-hidden="true"
                >
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendMessage(chatInput);
                  }}
                  className="rv flex w-full max-w-[740px] items-center gap-2"
                >
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={
                      voice.interimTranscript
                        ? `Listening: "${voice.interimTranscript}"`
                        : "Type a message, or tap the microphone"
                    }
                    aria-label="Message NEXA"
                    className="min-w-0 flex-1 rounded-full border border-[var(--line)] bg-[var(--panel)] px-5 py-3 sm:py-3.5 text-sm sm:text-base text-[var(--text)] placeholder:text-[var(--dim)] backdrop-blur-md focus:border-[var(--teal)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isThinking}
                    className="nexa-btn-ghost text-sm sm:text-base"
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleVoiceMic()}
                    aria-label={
                      isAnyListening ? "Stop listening" : "Speak to NEXA"
                    }
                    className={`nexa-mic ${isAnyListening ? "live" : ""}`}
                  >
                    {isAnyListening ? (
                      <MicOff className="h-7 w-7 text-white" />
                    ) : (
                      <Mic className="h-7 w-7 text-white" />
                    )}
                  </button>
                </form>

                {voice.voiceError || liveVoice.voiceError ? (
                  <p className="text-xs sm:text-sm text-[var(--pink)]">
                    {voice.voiceError || liveVoice.voiceError}
                  </p>
                ) : (
                  <div
                    className={`nexa-wave rv ${
                      isAnyListening || isAnySpeaking ? "live" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                )}
              </>
            )}
          </section>

          {/* 3. BOOKS — THE LIBRARY OF IMAGINATION */}
          <section
            id="books"
            className={`nexa-section ${activeSection === "books" ? "on" : ""}`}
          >
            <h2 className="nexa-h2 rv">The Library of Imagination</h2>
            <p className="nexa-lead rv">
              Pick a shelf. Feel the story behind every page as NEXA brings
              words and pictures alive.
            </p>
            <div className="nexa-scroll rv grid max-h-[64dvh] sm:max-h-[58dvh] w-full max-w-[1140px] grid-cols-2 gap-2.5 sm:gap-3.5 overflow-y-auto p-1 lg:grid-cols-4">
              {BOOK_SHELVES.map((shelf) => (
                <button
                  key={shelf.title}
                  type="button"
                  onClick={() =>
                    setStoryModal({
                      open: true,
                      storyId: shelf.storyId,
                      tab: shelf.tab,
                    })
                  }
                  className="nexa-book-card nexa-glass group"
                >
                  <div className="relative aspect-[16/10] sm:aspect-video w-full min-h-[88px] sm:min-h-[120px] shrink-0 overflow-hidden bg-[#06081a]">
                    <Image
                      src={shelf.image}
                      alt={`${shelf.title} — ${shelf.meaning}`}
                      fill
                      unoptimized
                      className="nexa-living-media object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080A1F]/90 via-[#080A1F]/20 to-transparent" />
                    <span className="absolute left-2 sm:left-3 bottom-1.5 sm:bottom-2.5 max-w-[calc(100%-1rem)] truncate rounded-md border border-white/20 bg-[#080A1F]/75 px-1.5 sm:px-2 py-0.5 font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#F5B83D] backdrop-blur-sm">
                      {shelf.emotionTag}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-2.5 sm:p-4">
                    <b className="font-display text-xs sm:text-base lg:text-lg text-[var(--text)] group-hover:text-[var(--teal)] transition-colors leading-tight">
                      {shelf.title}
                    </b>
                    <span className="mt-1 text-[11px] sm:text-sm font-medium text-[var(--text)]/90 leading-snug line-clamp-2">
                      {shelf.desc}
                    </span>
                    <span className="mt-2 hidden sm:block text-xs leading-relaxed text-[var(--dim)]">
                      {shelf.meaning}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 4. ARTIMIND */}
          <section
            id="art"
            className={`nexa-section ${activeSection === "art" ? "on" : ""}`}
          >
            <h2 className="nexa-h2 rv">ARTIMIND</h2>
            <p className="nexa-lead rv">
              Describe a world or paste a poem. Watch it turn into a picture.
            </p>

            <div className="rv relative w-[min(90vw,440px,42dvh)] sm:w-full sm:max-w-[min(100%,510px,46dvh)] aspect-[3/2] shrink-0">
              <canvas
                ref={artCanvasRef}
                width={600}
                height={400}
                aria-label="Your artwork"
                className={`h-full w-full rounded-[22px] border border-[var(--line)] bg-[#0d1030] shadow-2xl ${
                  hasCreatedArt ? "block" : "hidden"
                }`}
              />
              {!hasCreatedArt && (
                <ArtimindSlideshow
                  onUsePrompt={(prompt) => {
                    setArtPrompt(prompt);
                    void paintArtwork(prompt, true);
                  }}
                />
              )}
              {hasCreatedArt && !isPainting && (
                <button
                  type="button"
                  onClick={() => setHasCreatedArt(false)}
                  className="cursor-pointer absolute right-3 top-3 rounded-md border border-white/20 bg-[#080A1F]/70 px-2.5 py-1 text-[11px] font-semibold text-[#F3F1FF] backdrop-blur-md transition-colors hover:border-[#2DE2C9]"
                >
                  View Showcase
                </button>
              )}
              {isPainting && (
                <div className="absolute inset-0 flex items-center justify-center rounded-[22px] bg-[#080A1F]/75 backdrop-blur-sm">
                  <span className="inline-flex items-center gap-2 font-display text-sm sm:text-base text-[#2DE2C9]">
                    <Sparkles className="h-5 w-5 animate-spin" />
                    Painting in {artStyle}...
                  </span>
                </div>
              )}
            </div>

            {artNotice && (
              <p className="text-[11px] font-mono text-[var(--gold)]">
                {artNotice}
              </p>
            )}

            {/* Compact Style Selector */}
            <div className="rv flex w-full max-w-[660px] flex-wrap items-center justify-center gap-1.5">
              {ART_STYLES.map((styleName) => {
                const active = artStyle === styleName;
                return (
                  <button
                    key={styleName}
                    type="button"
                    onClick={() => setArtStyle(styleName)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      active
                        ? "border-[var(--gold)] bg-[var(--gold)]/20 text-[var(--gold)]"
                        : "border-[var(--line)] bg-[var(--panel)] text-[var(--dim)] hover:text-[var(--text)]"
                    }`}
                  >
                    {styleName}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void paintArtwork(artPrompt, true);
              }}
              className="rv flex w-full max-w-[660px] flex-wrap sm:flex-nowrap items-center justify-center gap-2"
            >
              <input
                value={artPrompt}
                onChange={(e) => setArtPrompt(e.target.value)}
                placeholder={
                  artStyle === "Poem-to-Art"
                    ? "Write or paste a short poem (e.g. Golden rain over Lagos)…"
                    : "A city in 2100 where buildings float…"
                }
                aria-label="Describe your picture"
                className="min-w-0 flex-1 rounded-full border border-[var(--line)] bg-[var(--panel)] px-5 py-3 text-sm sm:text-base text-[var(--text)] placeholder:text-[var(--dim)] backdrop-blur-md focus:border-[var(--teal)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isPainting}
                className="nexa-btn text-sm sm:text-base whitespace-nowrap"
              >
                {isPainting ? "Creating..." : "Create art"}
              </button>
            </form>

            <div className="rv flex w-full max-w-[700px] flex-wrap justify-center gap-1.5 sm:gap-2">
              {ART_CHIPS.map((chip, idx) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setArtPrompt(chip);
                    void paintArtwork(chip, true);
                  }}
                  className={`cursor-pointer rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-sm text-[var(--text)] transition-colors hover:border-[var(--teal)] ${
                    idx >= 2 ? "hidden sm:inline-flex" : ""
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </section>

          {/* 5. KNOWLEDGE EXPLORER */}
          <section
            id="know"
            className={`nexa-section ${activeSection === "know" ? "on" : ""}`}
          >
            <h2 className="nexa-h2 rv">Knowledge Explorer</h2>
            <p className="nexa-lead rv">
              Tap a planet and ask NEXA anything about it.
            </p>

            <div className="nexa-orbit rv">
              <div className="nexa-orbit-core">Ask me</div>
              {ORBIT_PLANETS.map((topic, idx) => (
                <button
                  key={topic}
                  type="button"
                  style={
                    {
                      "--a": `${(idx * 360) / ORBIT_PLANETS.length}deg`,
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    goToSection("talk");
                    setTimeout(
                      () => void handleSendMessage(`Teach me about ${topic}`),
                      700
                    );
                  }}
                  className="nexa-planet"
                >
                  {topic}
                </button>
              ))}
            </div>
          </section>

          {/* 6. CREATIVITY SPARK */}
          <section
            id="create"
            className={`nexa-section ${activeSection === "create" ? "on" : ""}`}
          >
            <h2 className="nexa-h2 rv">Creativity Spark</h2>
            <div className="nexa-glass rv grid min-h-[5.5em] max-w-[26ch] place-items-center px-7 py-6 font-display text-[clamp(1.2rem,3.6vw,2.05rem)] leading-snug text-[var(--text)]">
              {sparkText}
            </div>
            <div className="rv flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => setSparkIndex((prev) => prev + 1)}
                className="nexa-btn text-sm sm:text-base"
              >
                Spark an idea
              </button>
              <button
                type="button"
                onClick={handleSparkToArt}
                disabled={sparkIndex < 0}
                className="nexa-btn-ghost text-sm sm:text-base disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Turn it into art
              </button>
            </div>
          </section>

          {/* 7. GALLERY OF IMAGINATION */}
          <section
            id="gallery"
            className={`nexa-section ${activeSection === "gallery" ? "on" : ""}`}
          >
            <h2 className="nexa-h2 rv">Gallery of Imagination</h2>
            <p className="nexa-lead rv">
              Everything visitors create today appears here (saved across
              refreshes).
            </p>

            <div className="nexa-scroll rv grid max-h-[54dvh] w-full max-w-[960px] grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(175px,1fr))] gap-2.5 sm:gap-4 overflow-y-auto p-1">
              {gallery.length === 0 ? (
                <div className="col-span-full py-10 text-base text-[var(--dim)]">
                  No artwork yet. Create one in ARTIMIND.
                </div>
              ) : (
                gallery.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => setSelectedArtwork(art)}
                    className="cursor-pointer group flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel)] text-left transition-transform hover:-translate-y-1 hover:border-[var(--gold)]"
                  >
                    <div className="relative aspect-[3/2] w-full shrink-0">
                      <Image
                        src={art.imageUrl}
                        alt={art.title}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <p className="truncate px-3 py-2 text-xs sm:text-sm font-medium text-[var(--text)]">
                      {art.title}
                    </p>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Story Comes Alive & Authors Modal */}
      <StoryDialog
        key={`${storyModal.storyId}-${storyModal.tab}-${storyModal.open}`}
        open={storyModal.open}
        initialStoryId={storyModal.storyId}
        initialTab={storyModal.tab}
        isSpeaking={voice.isSpeaking}
        onNarrate={(text) => {
          setExpression("storytelling");
          voice.speak(text, {
            rate: 0.96,
            pitch: 1.03,
            onEnd: () => setExpression("idle"),
          });
        }}
        onStopNarration={() => {
          voice.stopSpeaking();
          setExpression("idle");
        }}
        onAskNexa={(prompt) => {
          goToSection("talk");
          setTimeout(() => void handleSendMessage(prompt), 550);
        }}
        onClose={() => setStoryModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Gallery Lightbox Modal */}
      <dialog
        ref={galleryDialogRef}
        onClose={() => setSelectedArtwork(null)}
        aria-labelledby="lightbox-title"
        className="nexa-dialog m-auto w-[min(92vw,720px)] rounded-[26px] p-4 sm:p-6 shadow-2xl"
      >
        {selectedArtwork && (
          <div className="space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--teal)]">
                  {selectedArtwork.style} • {selectedArtwork.creatorName}
                </span>
                <h2
                  id="lightbox-title"
                  className="font-display text-lg font-bold text-[var(--text)]"
                >
                  {selectedArtwork.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArtwork(null)}
                aria-label="Close preview"
                className="cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--panel)] p-2 text-[var(--dim)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-[3/2] w-full shrink-0 overflow-hidden rounded-2xl border border-[var(--line)]">
              <Image
                src={selectedArtwork.imageUrl}
                alt={selectedArtwork.title}
                fill
                unoptimized
                className="object-cover"
              />
            </div>

            <p className="text-xs sm:text-sm text-[var(--dim)]">
              <strong className="text-[var(--text)]">Prompt:</strong>{" "}
              {selectedArtwork.prompt}
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = selectedArtwork.imageUrl;
                  link.download = `nexa-${selectedArtwork.id}.png`;
                  link.click();
                }}
                className="nexa-btn inline-flex items-center gap-2 !py-2 !px-4 text-xs sm:text-sm"
              >
                <Download className="h-4 w-4" />
                Download Artwork
              </button>
            </div>
          </div>
        )}
      </dialog>

      <GuideDialog
        open={guideOpen}
        liveAvailable={liveAvailable}
        imageProvider={imageProvider}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}

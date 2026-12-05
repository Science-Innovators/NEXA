import { connection } from "next/server";

export async function GET() {
  await connection();

  const chatAvailable = Boolean(process.env.GROQ_API_KEY?.trim());
  const liveVoiceAvailable = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasCloudflare = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      process.env.CLOUDFLARE_API_TOKEN?.trim()
  );
  const hasHuggingFace = Boolean(process.env.HF_TOKEN?.trim());
  const hasPollinationsFallback =
    process.env.ARTIMIND_FREE_FALLBACK?.trim().toLowerCase() !== "off";

  const imageProvider = hasCloudflare
    ? "cloudflare"
    : hasHuggingFace
      ? "huggingface"
      : hasPollinationsFallback
        ? "pollinations"
        : "canvas";

  const imageAvailable = hasCloudflare || hasHuggingFace || hasPollinationsFallback;
  const liveAvailable = chatAvailable || liveVoiceAvailable;

  return Response.json({
    liveAvailable,
    chatAvailable,
    liveVoiceAvailable,
    imageAvailable,
    imageProvider,
    mode:
      chatAvailable && liveVoiceAvailable
        ? "live"
        : liveAvailable || hasCloudflare || hasHuggingFace
          ? "partial"
          : "demo",
    models: {
      chat: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b",
      live: process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-3.8-live",
      image: hasCloudflare
        ? process.env.CLOUDFLARE_IMAGE_MODEL?.trim() ||
          "@cf/black-forest-labs/flux-1-schnell"
        : hasHuggingFace
          ? process.env.HF_IMAGE_MODEL?.trim() ||
            "black-forest-labs/FLUX.1-schnell"
          : hasPollinationsFallback
            ? "pollinations/flux"
            : "demo-canvas",
    },
  });
}

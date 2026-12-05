import {
  buildNexaSystemInstruction,
  extractVisitorName,
} from "@/lib/nexa-persona";
import type { NexaLanguage } from "@/types/nexa";

type HistoryMessage = {
  role: "user" | "nexa";
  text: string;
};

interface ChatRequestBody {
  message?: string;
  visitorName?: string | null;
  language?: NexaLanguage;
  history?: HistoryMessage[];
}

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { demoFallback: true, reason: "GROQ_API_KEY not configured" },
      { status: 200 }
    );
  }

  try {
    const body = (await req.json()) as ChatRequestBody;
    const userMessage = body.message?.trim();

    if (!userMessage) {
      return Response.json({ error: "Message is required." }, { status: 400 });
    }
    if (userMessage.length > 6000) {
      return Response.json(
        { error: "Please keep your message under 6,000 characters." },
        { status: 413 }
      );
    }

    const detectedName = extractVisitorName(userMessage);
    const activeVisitorName = detectedName ?? body.visitorName ?? null;
    const language: NexaLanguage = body.language ?? "en";

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is HistoryMessage =>
              Boolean(item) &&
              (item.role === "user" || item.role === "nexa") &&
              typeof item.text === "string"
          )
          .slice(-12)
          .map((item) => ({
            role: item.role === "nexa" ? ("assistant" as const) : ("user" as const),
            content: item.text.slice(0, 6000),
          }))
      : [];

    const messages = [
      {
        role: "system" as const,
        content: buildNexaSystemInstruction({
          visitorName: activeVisitorName,
          language,
        }),
      },
      ...history,
      { role: "user" as const, content: userMessage },
    ];

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b",
        messages,
        temperature: 0.7,
        max_tokens: 500,
        stream: false,
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!response.ok) {
      const providerMessage = await response.text();
      console.error(
        "NEXA Groq error:",
        response.status,
        providerMessage.slice(0, 1000)
      );
      return Response.json(
        {
          error:
            response.status === 429
              ? "NEXA is busy right now. Please try again shortly."
              : "NEXA couldn't reach its AI service. Please try again.",
        },
        { status: response.status === 429 ? 429 : 502 }
      );
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = result.choices?.[0]?.message?.content?.trim();

    if (!text) {
      return Response.json(
        { error: "NEXA didn't receive a usable reply. Try again." },
        { status: 502 }
      );
    }

    return Response.json({ demoFallback: false, text, detectedName });
  } catch (err) {
    console.error("NEXA /api/chat error:", err);
    return Response.json(
      { error: "NEXA couldn't complete that message. Please try again." },
      { status: 500 }
    );
  }
}

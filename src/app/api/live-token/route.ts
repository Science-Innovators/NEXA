import { GoogleGenAI, Modality } from "@google/genai";
import { buildNexaSystemInstruction } from "@/lib/nexa-persona";
import type { NexaLanguage } from "@/types/nexa";

interface TokenRequestBody {
  visitorName?: string | null;
  language?: NexaLanguage;
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { demoFallback: true, reason: "GEMINI_API_KEY not configured" },
      { status: 200 }
    );
  }

  const model = process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-3.8-live";

  try {
    const body = (await req.json().catch(() => ({}))) as TokenRequestBody;
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();

    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model,
          config: {
            sessionResumption: {},
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [
                {
                  text: buildNexaSystemInstruction({
                    visitorName: body.visitorName ?? null,
                    language: body.language ?? "en",
                  }),
                },
              ],
            },
          },
        },
      },
    });

    if (!token.name) {
      console.error("Gemini returned no ephemeral token name.");
      return Response.json(
        { error: "Gemini couldn't authorize voice chat." },
        { status: 502 }
      );
    }

    return Response.json({
      demoFallback: false,
      token: token.name,
      model,
      expiresAt: expireTime,
    });
  } catch (err) {
    console.error("NEXA /api/live-token error:", err);
    return Response.json(
      { error: "Unable to provision Live API ephemeral token." },
      { status: 502 }
    );
  }
}

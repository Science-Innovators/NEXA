interface ArtimindRequestBody {
  prompt?: string;
  style?: string;
}

interface CloudflareImageResponse {
  success?: boolean;
  result?: {
    image?: string;
  };
  errors?: Array<{
    message?: string;
  }>;
}

function buildEnhancedPrompt(rawPrompt: string, style: string): string {
  return [
    "Create one original, exceptionally polished, visually coherent image.",
    `Art direction: ${style}.`,
    `Visitor's idea: ${rawPrompt}`,
    "Preserve the meaning and important details. Use professional composition, realistic lighting, rich balanced colors, fine textures, and convincing depth.",
    "When appropriate, include thoughtful African and Nigerian visual inspiration without stereotypes.",
    "Make it imaginative, family-friendly, and suitable for a student innovation exhibition.",
    "No captions, watermarks, signatures, logos, borders, or random text.",
  ].join("\n\n");
}

async function generateWithCloudflare(
  enhancedPrompt: string,
  accountId: string,
  apiToken: string
): Promise<{ imageUrl: string; provider: string } | null> {
  const model =
    process.env.CLOUDFLARE_IMAGE_MODEL?.trim() ||
    "@cf/black-forest-labs/flux-1-schnell";
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/ai/run/${encodeURIComponent(model)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt: enhancedPrompt.slice(0, 2048),
      steps: 4,
    }),
    signal: AbortSignal.timeout(60000),
    cache: "no-store",
  });

  const data = (await response.json()) as CloudflareImageResponse;
  if (!response.ok || !data.success || !data.result?.image) {
    console.error(
      "ARTIMIND Cloudflare error:",
      response.status,
      data.errors?.map((item) => item.message).filter(Boolean)
    );
    return null;
  }

  return {
    imageUrl: `data:image/jpeg;base64,${data.result.image}`,
    provider: "Cloudflare FLUX",
  };
}

async function generateWithHuggingFace(
  enhancedPrompt: string,
  hfToken: string
): Promise<{ imageUrl: string; provider: string } | null> {
  const model =
    process.env.HF_IMAGE_MODEL?.trim() || "black-forest-labs/FLUX.1-schnell";
  const endpoint = `https://router.huggingface.co/hf-inference/models/${model}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${hfToken}`,
      "Content-Type": "application/json",
      Accept: "image/jpeg",
    },
    body: JSON.stringify({
      inputs: enhancedPrompt.slice(0, 1500),
      parameters: {
        width: 768,
        height: 512,
        num_inference_steps: 4,
      },
    }),
    signal: AbortSignal.timeout(60000),
    cache: "no-store",
  });

  if (!response.ok) {
    console.error("ARTIMIND Hugging Face error:", response.status);
    return null;
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return null;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) return null;

  return {
    imageUrl: `data:${contentType};base64,${buffer.toString("base64")}`,
    provider: "Hugging Face FLUX",
  };
}

async function generateWithPollinations(
  rawPrompt: string,
  style: string
): Promise<{ imageUrl: string; provider: string } | null> {
  const compactPrompt = `${style} digital art illustration, ${rawPrompt}, vibrant lighting, family-friendly, no text or watermarks`;
  const seed = Math.floor(Math.random() * 1_000_000);
  const url = `https://gen.pollinations.ai/image/${encodeURIComponent(
    compactPrompt.slice(0, 500)
  )}?model=flux&width=768&height=512&nologo=true&seed=${seed}`;

  const apiKey = process.env.POLLINATIONS_API_KEY?.trim();
  const headers: Record<string, string> = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
  });

  if (!response.ok) {
    console.error("ARTIMIND Pollinations error:", response.status);
    return null;
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return null;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) return null;

  return {
    imageUrl: `data:${contentType};base64,${buffer.toString("base64")}`,
    provider: "Pollinations FLUX",
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ArtimindRequestBody;
    const rawPrompt = body.prompt?.trim();
    const style = body.style?.trim() || "Afrofuturism";

    if (!rawPrompt) {
      return Response.json(
        { error: "Describe the artwork you want to create." },
        { status: 400 }
      );
    }

    if (rawPrompt.length > 1200) {
      return Response.json(
        { error: "Please shorten your art description to 1,200 characters." },
        { status: 413 }
      );
    }

    const enhancedPrompt = buildEnhancedPrompt(rawPrompt, style);

    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const cfApiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    if (cfAccountId && cfApiToken) {
      const cfResult = await generateWithCloudflare(
        enhancedPrompt,
        cfAccountId,
        cfApiToken
      ).catch(() => null);
      if (cfResult) {
        return Response.json({
          demoFallback: false,
          enhancedPrompt,
          imageUrl: cfResult.imageUrl,
          provider: cfResult.provider,
        });
      }
    }

    const hfToken = process.env.HF_TOKEN?.trim();
    if (hfToken) {
      const hfResult = await generateWithHuggingFace(
        enhancedPrompt,
        hfToken
      ).catch(() => null);
      if (hfResult) {
        return Response.json({
          demoFallback: false,
          enhancedPrompt,
          imageUrl: hfResult.imageUrl,
          provider: hfResult.provider,
        });
      }
    }

    const freeFallbackEnabled =
      process.env.ARTIMIND_FREE_FALLBACK?.trim().toLowerCase() !== "off";
    if (freeFallbackEnabled) {
      const pollResult = await generateWithPollinations(rawPrompt, style).catch(
        () => null
      );
      if (pollResult) {
        return Response.json({
          demoFallback: false,
          enhancedPrompt,
          imageUrl: pollResult.imageUrl,
          provider: pollResult.provider,
        });
      }
    }

    return Response.json(
      {
        demoFallback: true,
        enhancedPrompt,
        reason: "No live image provider available; using Demo Canvas.",
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("NEXA /api/artimind error:", err);
    return Response.json(
      {
        demoFallback: true,
        reason: "Image request failed; using Demo Canvas.",
      },
      { status: 200 }
    );
  }
}

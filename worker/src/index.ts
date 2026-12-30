export interface Env {
  GEMINI_API_KEY: string;
  CLASS_PASSCODE: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_MODEL?: string;
}

const MAX_PROMPT_LENGTH = 32000;

function parseAllowedOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function isOriginAllowed(origin: string | null, allowed: string[]): boolean {
  if (!origin) return false;
  if (allowed.includes("*")) return true;
  return allowed.includes(origin);
}

function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const allowOrigin = origin && isOriginAllowed(origin, allowed) ? origin : "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Class-Passcode",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (allowOrigin) {
    headers["Access-Control-Allow-Origin"] = allowOrigin;
  }
  return headers;
}

async function verifyPasscode(provided: string, expected: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const viewA = new Uint8Array(a);
  const viewB = new Uint8Array(b);
  return crypto.subtle.timingSafeEqual(viewA, viewB);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
    const cors = corsHeaders(origin, allowedOrigins);

    if (request.method === "OPTIONS") {
      if (!isOriginAllowed(origin, allowedOrigins)) {
        return new Response("Forbidden origin", { status: 403 });
      }
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    if (!isOriginAllowed(origin, allowedOrigins)) {
      return new Response(JSON.stringify({ error: "Origin not allowed" }), {
        status: 403,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    let body: { prompt?: unknown; passcode?: unknown };
    try {
      body = (await request.json()) as { prompt?: unknown; passcode?: unknown };
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const passcode = String(
      request.headers.get("X-Class-Passcode") || body.passcode || ""
    ).trim();
    const ok = await verifyPasscode(passcode, env.CLASS_PASSCODE || "");
    if (!ok) {
      return new Response(JSON.stringify({ error: "課堂通行碼不正確" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return new Response(JSON.stringify({ error: "缺少提示詞內容" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return new Response(
        JSON.stringify({ error: `提示詞過長（上限 ${MAX_PROMPT_LENGTH} 字元）` }),
        {
          status: 413,
          headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "伺服器未設定 GEMINI_API_KEY" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const model = (env.GEMINI_MODEL || "gemini-2.5-flash").trim();
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const upstream = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => "");
      return new Response(
        JSON.stringify({
          error: `Gemini API 錯誤 (${upstream.status})`,
          detail: errText.slice(0, 300),
        }),
        {
          status: upstream.status || 502,
          headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  },
};

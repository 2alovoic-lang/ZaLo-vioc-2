import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

function fail(res: any, status: number, error: string) {
  return res.status(status).json({ error });
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");
  if (req.method !== "POST") return fail(res, 405, "Method not allowed");

  const auth = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return fail(res, 401, "تحتاج إلى تسجيل الدخول أولاً.");

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return fail(res, 401, "انتهت جلسة الدخول. سجّل الدخول مجدداً.");

  const apiKey = process.env.FREE_AI_API_KEY;
  if (!apiKey) return fail(res, 503, "خدمة النطق الصوتي غير مهيأة على خادم المعاينة.");

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 1800) return fail(res, 400, "النص فارغ أو يتجاوز 1800 حرف.");

  const configuredVoice = process.env.FREE_AI_TTS_VOICE?.trim();
  const model = (process.env.FREE_AI_TTS_MODEL || "chatterbox-multi").trim();
  try {
    const ttsRequest: Record<string, string> = { text, model, format: "mp3" };
    // Chatterbox Multilingual uses its built-in default voice unless a supported voice is explicitly configured.
    if (configuredVoice) ttsRequest.voice = configuredVoice;
    const upstream = await fetch("https://api.free.ai/v1/tts/", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(ttsRequest),
      signal: AbortSignal.timeout(45_000),
    });
    const result = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      console.error("Free.ai TTS failed", { status: upstream.status, userId: user.id });
      return fail(res, upstream.status === 429 ? 429 : 502, upstream.status === 429 ? "انتهت حصة النطق المجانية مؤقتاً. حاول لاحقاً." : "تعذّر توليد الصوت حالياً.");
    }
    const audioUrl = result?.audio_url || result?.output_url || result?.url;
    if (typeof audioUrl !== "string" || !audioUrl.startsWith("https://")) return fail(res, 502, "لم تُرجع خدمة الصوت رابطاً صالحاً.");
    return res.status(200).json({ audioUrl, model: result?.model || model, voice: result?.voice || configuredVoice || "default" });
  } catch (err) {
    console.error("Zine TTS request failed", { name: err instanceof Error ? err.name : "UnknownError", userId: user.id });
    return fail(res, 502, "تعذّر الاتصال بخدمة النطق الصوتي. حاول مجدداً.");
  }
}

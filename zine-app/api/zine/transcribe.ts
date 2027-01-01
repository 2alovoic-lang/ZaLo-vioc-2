import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

export const config = { api: { bodyParser: { sizeLimit: "5mb" } } };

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
  if (!apiKey) return fail(res, 503, "خدمة تحويل الصوت إلى نص غير مهيأة على خادم المعاينة.");

  const audioBase64 = req.body?.audioBase64;
  const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "audio/webm";
  if (typeof audioBase64 !== "string" || audioBase64.length < 100 || audioBase64.length > 4_000_000) {
    return fail(res, 400, "التسجيل الصوتي فارغ أو يتجاوز الحد المسموح (3 ميغابايت).");
  }

  try {
    const bytes = Buffer.from(audioBase64, "base64");
    if (!bytes.length || bytes.length > 3 * 1024 * 1024) return fail(res, 413, "حجم التسجيل أكبر من المسموح.");
    const form = new FormData();
    form.append("audio", new Blob([bytes.buffer as ArrayBuffer], { type: mimeType }), "zine-voice.webm");
    form.append("model", process.env.FREE_AI_STT_MODEL || "whisper");
    const language = ["ar", "fr", "en"].includes(req.body?.language) ? req.body.language : "auto";
    form.append("language", language);

    const upstream = await fetch("https://api.free.ai/v1/stt/", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
    const result = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      console.error("Free.ai STT failed", { status: upstream.status, userId: user.id });
      return fail(res, upstream.status === 429 ? 429 : 502, upstream.status === 429 ? "انتهت حصة الصوت المجانية مؤقتاً. حاول لاحقاً." : "تعذّر فهم التسجيل الصوتي حالياً.");
    }
    const transcript = result?.text ?? result?.transcript;
    if (typeof transcript !== "string" || !transcript.trim()) return fail(res, 502, "لم نتمكن من استخراج كلام واضح من التسجيل.");
    return res.status(200).json({ transcript: transcript.trim(), model: result?.model || "whisper" });
  } catch (err) {
    console.error("Zine STT request failed", { name: err instanceof Error ? err.name : "UnknownError", userId: user.id });
    return fail(res, 502, "تعذّر الاتصال بخدمة فهم الصوت. حاول مجدداً.");
  }
}

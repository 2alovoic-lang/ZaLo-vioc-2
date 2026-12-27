import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authorization = req.headers.authorization || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return res.status(401).json({ error: "تحتاج إلى تسجيل الدخول أولاً." });

  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) return res.status(401).json({ error: "انتهت جلسة الدخول. سجّل الدخول مجدداً." });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "لم يُضف GEMINI_API_KEY إلى إعدادات خادم المعاينة بعد." });

  try {
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
    const interaction = await ai.interactions.create({
      model: "gemini-live-1",
      store: false,
      system_instruction: [
        "You are the real-time voice channel for the Zine app.",
        "Speak naturally and concisely in the user's language, prioritizing Algerian Arabic when the user speaks Arabic.",
        "You are currently a voice-channel test, not the user's existing Aplite/OpenClaw agent. Do not claim access to Zine's persistent memory, tasks, team, files, or prior conversations unless supplied in this session.",
        "For requests requiring the existing Zine agent's memory or actions, explain briefly that the manager connection is still being integrated."
      ].join(" "),
      generation_config: {
        thinking_level: "low",
        speech_config: [{ voice: "Fola", language: "ar" }]
      },
      api_version: "v1beta"
    });
    if (!interaction.id) throw new Error("Gemini did not return an interaction ID.");
    const token = await ai.interactions.authTokens.create(interaction.id, { api_version: "v1beta" });
    if (!token.auth_token) throw new Error("Gemini did not return an ephemeral token.");
    return res.status(200).json({
      interactionId: interaction.id,
      authToken: token.auth_token,
      expiresAt: token.expires_at,
      model: "gemini-live-1"
    });
  } catch (error) {
    console.error("Gemini Live session creation failed", error);
    return res.status(502).json({ error: "تعذّر بدء جلسة الصوت حالياً. حاول مرة أخرى." });
  }
}

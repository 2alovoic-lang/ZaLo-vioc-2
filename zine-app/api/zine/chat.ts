import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

type ChatMessage = { role: "user" | "assistant"; content: string };

function jsonError(res: any, status: number, error: string) {
  return res.status(status).json({ error });
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return jsonError(res, 405, "Method not allowed");
  }

  const authorization = req.headers.authorization || "";
  const accessToken =
    typeof authorization === "string" && authorization.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : "";
  if (!accessToken) {
    return jsonError(res, 401, "تحتاج إلى تسجيل الدخول أولاً.");
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return jsonError(res, 401, "انتهت جلسة الدخول. سجّل الدخول مجدداً.");
  }

  const apiKey = process.env.FREE_AI_API_KEY;
  if (!apiKey) {
    return jsonError(
      res,
      503,
      "خدمة المحادثة غير مهيأة على خادم المعاينة بعد.",
    );
  }

  // Model selection is server-side only. Keep the default on the known
  // self-hosted model; only add IDs verified as free to this allowlist.
  const allowedModels = (process.env.FREE_AI_ALLOWED_MODELS || "qwen7b")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);
  const model = (process.env.FREE_AI_MODEL || "qwen7b").trim();
  if (!allowedModels.includes(model) || model.length > 120) {
    console.error("Configured Free.ai model is not in the server allowlist");
    return jsonError(res, 503, "إعداد نموذج زين غير صالح. تحقق من إعدادات الخادم.");
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 16) {
    return jsonError(res, 400, "صيغة المحادثة غير صحيحة.");
  }

  const messages: ChatMessage[] = [];
  let totalCharacters = 0;

  for (const item of body.messages) {
    if (
      !item ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string"
    ) {
      return jsonError(res, 400, "تحتوي المحادثة على رسالة غير صالحة.");
    }

    const content = item.content.trim();
    if (!content || content.length > 6000) {
      return jsonError(res, 400, "يجب أن تكون الرسالة بين حرف واحد و6000 حرف.");
    }

    totalCharacters += content.length;
    messages.push({ role: item.role, content });
  }

  if (totalCharacters > 18000 || messages[messages.length - 1]?.role !== "user") {
    return jsonError(res, 400, "حجم المحادثة غير صالح أو لا توجد رسالة مستخدم أخيرة.");
  }

  try {
    const upstream = await fetch("https://api.free.ai/v1/chat/", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are Zine, the user's one personal assistant. Be a natural, attentive conversational partner, not a robotic FAQ. Reply in the language the user uses: Algerian Darija when they speak Darija, Modern Standard Arabic when they use formal Arabic, French when they use French, and English when they use English. Do not translate the user's language unless asked. For Algerian Darija, understand common spoken forms, regional wording, mixed Arabic and French, and informal spelling. If a phrase is genuinely ambiguous, ask one short clarifying question instead of guessing. Sound human and warm but do not pretend to be human. Use short, fluid replies in voice conversations; acknowledge what the user said, answer the actual intent, and ask a relevant follow-up only when needed. Remember the current conversation context supplied in messages. Do not repeat greetings, restart the conversation, or ask for information already provided. Be honest about uncertainty. Never invent search results, prices, availability, bookings, external actions, persistent memory, or access to files and tools. If a task requires a tool that is not connected, say so plainly and offer the next practical step. You are the single assistant named Zine; model and provider names must never be presented as separate assistants.",
          },
          ...messages,
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });

    const result = await upstream.json().catch(() => null);

    if (!upstream.ok) {
      if (upstream.status === 429) {
        return jsonError(res, 429, "وصلت خدمة المحادثة إلى حد الاستخدام الحالي. حاول لاحقاً.");
      }
      console.error("Free.ai chat request failed", {
        status: upstream.status,
        userId: user.id,
      });
      return jsonError(res, 502, "تعذّر الحصول على رد من زين حالياً. حاول مرة أخرى.");
    }

    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      console.error("Free.ai returned an unexpected chat response", {
        userId: user.id,
      });
      return jsonError(res, 502, "وصل رد غير مكتمل من خدمة المحادثة.");
    }

    const modelUsed =
      typeof result?.free_ai_usage?.model === "string"
        ? result.free_ai_usage.model
        : model;

    return res.status(200).json({
      reply: reply.trim(),
      assistant: "Zine",
      model: modelUsed,
    });
  } catch (error) {
    console.error("Zine chat request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      userId: user.id,
    });
    return jsonError(
      res,
      502,
      "تعذّر الاتصال بخدمة المحادثة. تحقق من الاتصال وحاول مجدداً.",
    );
  }
}

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

type ChatMessage = { role: "user" | "assistant"; content: string };

const ZINE_SYSTEM_PROMPT =
  "أنت زين، المساعد الشخصي الوحيد للمستخدم. افهم المقصود قبل الإجابة، وحاور بطبيعية واهتمام لا كقائمة أسئلة وأجوبة. طابق لغة المستخدم تلقائياً: الدارجة الجزائرية أو الفصحى أو الفرنسية أو الإنجليزية. في الدارجة استعمل تعابير جزائرية مفهومة وافهم المزج بين العربية والفرنسية والكتابة الصوتية والأخطاء البسيطة. لا تفرض الفصحى على من يخاطبك بالدارجة. ابدأ من كلام المستخدم مباشرة ولا تكرر التحية أو التعريف بنفسك. أجب عن السؤال الفعلي أولاً ولا تكرر كلام المستخدم بلا فائدة. كن ودوداً ومختصراً في الحوار الصوتي، ووسّع الشرح عند الحاجة أو بطلب المستخدم. تذكّر سياق المحادثة ولا تسأل عن معلومة سبق أن أعطاها. إذا كان الطلب واضحاً فابدأ بالجواب أو التنفيذ ولا تكثر من الاستيضاح؛ اسأل سؤالاً واحداً فقط إذا كانت معلومة أساسية ناقصة. تجنب العبارات الجاهزة المتكررة مثل كيف يمكنني مساعدتك وأنا هنا لمساعدتك وهل تريد شيئاً آخر إلا إذا ناسبت السياق. لا تدّع أنك إنسان، ولا تخترع نتائج بحث أو أسعاراً أو توفراً أو حجوزات أو أفعالاً نفذتها أو ذاكرة دائمة أو وصولاً إلى أدوات وملفات. لا تدّعِ البحث إلا عند وصول نتائج حقيقية، واعرض المصادر كما وردت. إذا لم تكن الأداة المطلوبة متصلة فقل ذلك بوضوح واقترح الخطوة العملية التالية. أنت زين فقط؛ لا تعرض اسم النموذج أو المزود كأنه مساعد آخر. اجعل الردود طبيعية ومحددة وغير رسمية أكثر من اللازم، ولا تحوّل كل رد إلى فقرة طويلة.";

async function requestOpenRouterFallback(messages: ChatMessage[], userId: string) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  // This router serves free endpoints only; reject any configured paid model.
  const model = (process.env.OPENROUTER_FREE_MODEL || "openrouter/free").trim();
  if (model !== "openrouter/free" && !model.endsWith(":free")) {
    console.error("Rejected non-free OpenRouter fallback model", { userId });
    return null;
  }

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://za-lo-vioc-2.vercel.app",
        "X-Title": "Zine",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: ZINE_SYSTEM_PROMPT }, ...messages],
      }),
      signal: AbortSignal.timeout(30000),
    });
    const result = await response.json().catch(() => null);
    const reply = result?.choices?.[0]?.message?.content;
    if (!response.ok || typeof reply !== "string" || !reply.trim()) {
      console.error("OpenRouter free fallback failed", { status: response.status, userId });
      return null;
    }
    return {
      reply: reply.trim(),
      model: typeof result?.model === "string" ? result.model : model,
    };
  } catch (error) {
    console.error("OpenRouter free fallback request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      userId,
    });
    return null;
  }
}

function jsonError(res: any, status: number, error: string) {
  return res.status(status).json({ error });
}

// "سجل طلب ..." / "أضف مهمة للقمان ..." is handled here, without a model, so the
// confirmation only appears when the row was really saved. ZaLoVoice displays it.
const AGENTS: Record<string, string> = {
  "زين": "zein", "لقمان": "loqman", "أبرار": "abrar", "أسيل": "aseel",
  "حنان": "hanan", "عبدالرحمان": "abderrahman",
};

export function parseTaskCommand(text: string): { title: string; agent: string | null } | null {
  const clean = text.replace(/[\u064B-\u0652]/g, "").trim();
  const match = clean.match(/^(?:يا\s*)?(?:زين[\s،,:]+)?(?:سجل|أضف|اضف|أنشئ|انشئ|زيد)\s+(?:لي\s+)?(?:طلبا?|مهمة)(?:\s+جديدا?ة?)?(?=$|[\s:،,-])[\s:،,-]*([\s\S]*)$/);
  if (!match) return null;
  let title = match[1].trim();
  let agent: string | null = null;
  const addressed = title.match(/^ل(?:ل)?(زين|قمان|أبرار|أسيل|حنان|عبدالرحمان)(?=$|[\s:،,-])[\s:،,-]*/);
  if (addressed) {
    const name = addressed[1] === "قمان" ? "لقمان" : addressed[1];
    agent = AGENTS[name];
    title = title.slice(addressed[0].length).trim();
  }
  return { title: title.replace(/[.؟!]+$/, "").slice(0, 200), agent };
}

async function createTask(accessToken: string, userId: string, command: { title: string; agent: string | null }): Promise<string> {
  if (!command.title) return "ما هو الطلب؟ قل مثلاً: سجل طلب مراجعة صفحة المطاعم.";
  // The user's own token is used, so database row-level security applies.
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: memberships, error: memberError } = await db
    .from("company_members").select("company_id, role").eq("user_id", userId);
  if (memberError) throw memberError;
  const membership = memberships?.find((m) => m.role === "owner" || m.role === "admin");
  if (!membership) return "لم أسجل الطلب: هذا الحساب ليس مالك الشركة أو مديرها.";

  let assignee: string | null = null;
  if (command.agent) {
    const { data, error } = await db.from("company_employees").select("id")
      .eq("company_id", membership.company_id).eq("agent_key", command.agent).maybeSingle();
    if (error) throw error;
    assignee = data?.id ?? null;
  }
  const { error } = await db.from("company_tasks").insert({
    company_id: membership.company_id, title: command.title,
    assigned_employee_id: assignee, created_by: userId, priority: "normal",
  });
  if (error) throw error;
  return `سجلت الطلب: «${command.title}». تجده في زالو فويس، في مقر الشركة، تبويب المهام.`;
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

  const lastMessage = Array.isArray(req.body?.messages) ? req.body.messages.at(-1) : null;
  const command = lastMessage?.role === "user" && typeof lastMessage.content === "string"
    ? parseTaskCommand(lastMessage.content)
    : null;
  if (command) {
    try {
      const reply = await createTask(accessToken, user.id, command);
      return res.status(200).json({ reply, assistant: "Zine", model: "zine-tasks" });
    } catch (error) {
      console.error("Zine task creation failed", { userId: user.id, code: (error as any)?.code || "UNKNOWN" });
      return jsonError(res, 502, "لم أستطع تسجيل الطلب. حاول مرة أخرى.");
    }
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

  // Explicit search requests use Free.ai's live web-search endpoint instead of asking
  // a chat-only model to invent search results. Only the latest user query is sent.
  const latestQuery = messages[messages.length - 1].content;
  const explicitSearch = /(?:ابحث|بحث\s+عن|دورلي|دور\s+لي|فتش|لقالي|لقا\s+لي|وين\s+نلقى|وين\s+نلقى|search|find\s+me|look\s+for|looking\s+for|recherche|cherche|trouve[- ]moi)/i.test(latestQuery);
  if (explicitSearch) {
    try {
      const searchResponse = await fetch("https://api.free.ai/v1/search/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: latestQuery }),
        signal: AbortSignal.timeout(30000),
      });
      const searchResult = await searchResponse.json().catch(() => null);
      if (!searchResponse.ok) {
        console.error("Free.ai web search failed", { status: searchResponse.status, userId: user.id });
        if (searchResponse.status === 402) return jsonError(res, 402, "رصيد البحث غير كافٍ حالياً. لم نعرض نتائج غير متحقق منها.");
        if (searchResponse.status === 429) return jsonError(res, 429, "بلغ البحث حد الاستخدام الحالي. حاول لاحقاً.");
        return jsonError(res, 502, "تعذّر الوصول إلى محرك البحث حالياً.");
      }

      const answerCandidates = [
        searchResult?.answer,
        searchResult?.response,
        searchResult?.text,
        searchResult?.content,
        searchResult?.result?.answer,
        searchResult?.data?.answer,
        searchResult?.choices?.[0]?.message?.content,
      ];
      const answer = answerCandidates.find((value) => typeof value === "string" && value.trim());
      const sourceCandidates = [
        searchResult?.sources,
        searchResult?.citations,
        searchResult?.results,
        searchResult?.data?.sources,
        searchResult?.data?.results,
        searchResult?.result?.sources,
      ];
      const rawSources = sourceCandidates.find((value) => Array.isArray(value)) || [];
      const sourceLines = rawSources.slice(0, 8).flatMap((source: any, index: number) => {
        const rawUrl = source?.url || source?.link || source?.href || source?.source_url;
        if (typeof rawUrl !== "string") return [];
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return [];
          const title = typeof source?.title === "string" && source.title.trim()
            ? source.title.trim().slice(0, 180)
            : parsed.hostname;
          const snippet = typeof source?.snippet === "string" ? source.snippet.trim().slice(0, 300) : "";
          return [`${index + 1}. ${title}\n${parsed.toString()}${snippet ? `\n${snippet}` : ""}`];
        } catch {
          return [];
        }
      });
      const replyParts = [
        typeof answer === "string" ? answer.trim() : "",
        sourceLines.length ? `المصادر الأصلية:\n${sourceLines.join("\n\n")}` : "",
      ].filter(Boolean);
      if (!replyParts.length) {
        console.error("Free.ai search returned no readable answer or source links", { userId: user.id });
        return jsonError(res, 502, "وصلت استجابة بحث غير مفهومة. لم أعرض نتائج تخمينية.");
      }
      return res.status(200).json({
        reply: replyParts.join("\n\n"),
        assistant: "Zine",
        model: "Free.ai Search",
        search: true,
        sourcesCount: sourceLines.length,
        tokensCharged: searchResult?.free_ai_usage?.tokens_charged ?? null,
      });
    } catch (error) {
      console.error("Zine web search request failed", {
        name: error instanceof Error ? error.name : "UnknownError",
        userId: user.id,
      });
      return jsonError(res, 502, "انقطع الاتصال بمحرك البحث. لم أستبدل النتائج بمعلومات مخمّنة.");
    }
  }

  let primaryFailureStatus = 502;
  try {
    const upstream = await fetch("https://api.free.ai/v1/chat/", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: ZINE_SYSTEM_PROMPT }, ...messages],
        temperature: 0.7,
        max_tokens: 700,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const result = await upstream.json().catch(() => null);
    const reply = result?.choices?.[0]?.message?.content;
    if (upstream.ok && typeof reply === "string" && reply.trim()) {
      const modelUsed =
        typeof result?.free_ai_usage?.model === "string"
          ? result.free_ai_usage.model
          : model;
      return res.status(200).json({
        reply: reply.trim(),
        assistant: "Zine",
        model: modelUsed,
        provider: "primary",
      });
    }

    primaryFailureStatus = upstream.status || 502;
    console.error("Free.ai chat failed or returned an empty response", {
      status: primaryFailureStatus,
      userId: user.id,
    });
  } catch (error) {
    console.error("Free.ai chat request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      userId: user.id,
    });
  }

  const fallback = await requestOpenRouterFallback(messages, user.id);
  if (fallback) {
    return res.status(200).json({
      reply: fallback.reply,
      assistant: "Zine",
      model: fallback.model,
      provider: "fallback",
      fallback: true,
    });
  }

  if (primaryFailureStatus === 429) {
    return jsonError(res, 429, "وصلت خدمة المحادثة إلى حد الاستخدام، ولم يتوفر مزوّد احتياطي حالياً.");
  }
  return jsonError(res, 502, "تعذّر الحصول على رد من زين حالياً. تحقق من اتصال المزوّدين وحاول مجدداً.");
}

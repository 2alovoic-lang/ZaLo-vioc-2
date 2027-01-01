import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";

function fail(res: any, status: number, error: string) {
  return res.status(status).json({ error });
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");
  if (req.method !== "GET" && req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return fail(res, 405, "Method not allowed");
  }

  const authorization = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return fail(res, 401, "تحتاج إلى تسجيل الدخول أولاً.");

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return fail(res, 401, "انتهت جلسة الدخول. سجّل الدخول مجدداً.");

  try {
    if (req.method === "DELETE") {
      const { error } = await supabase.from("zine_messages").delete().eq("user_id", user.id);
      if (error) throw error;
      return res.status(200).json({ deleted: true });
    }
    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("zine_messages")
        .select("client_message_id, role, content, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .order("client_message_id", { ascending: false })
        .limit(100);
      if (error) throw error;
      return res.status(200).json({
        messages: (data || []).reverse().map((row) => ({
          id: Number(row.client_message_id),
          role: row.role === "assistant" ? "zine" : "user",
          text: row.content,
        })),
      });
    }

    const input = req.body?.messages;
    if (!Array.isArray(input) || input.length > 100) {
      return fail(res, 400, "قائمة الرسائل غير صالحة أو تتجاوز 100 رسالة.");
    }
    const rows = input.map((item: any) => {
      const id = String(item?.id ?? "");
      const role = item?.role === "zine" ? "assistant" : item?.role;
      const content = typeof item?.text === "string" ? item.text.trim() : "";
      if (!/^\d{1,20}$/.test(id) || (role !== "user" && role !== "assistant") || !content || content.length > 6000) {
        throw new Error("INVALID_MESSAGE");
      }
      return { user_id: user.id, client_message_id: id, role, content };
    });
    if (rows.length) {
      const { error } = await supabase
        .from("zine_messages")
        .upsert(rows, { onConflict: "user_id,client_message_id", ignoreDuplicates: true });
      if (error) throw error;
    }
    return res.status(200).json({ saved: rows.length });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_MESSAGE") {
      return fail(res, 400, "تحتوي قائمة المحادثة على رسالة غير صالحة.");
    }
    console.error("Zine memory request failed", {
      userId: user.id,
      code: (error as any)?.code || "UNKNOWN",
    });
    return fail(res, 503, "ذاكرة زين السحابية غير جاهزة. تحقق من تطبيق ترحيل قاعدة البيانات.");
  }
}

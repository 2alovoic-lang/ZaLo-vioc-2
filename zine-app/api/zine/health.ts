export default function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://vutdjcgzrjijncvwjilf.supabase.co"
  );
  const supabaseKeyConfigured = Boolean(
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr"
  );

  return res.status(200).json({
    ok: true,
    service: "zine-api",
    checks: {
      supabaseUrl: supabaseConfigured,
      supabasePublishableKey: supabaseKeyConfigured,
      freeAiConfigured: Boolean(process.env.FREE_AI_API_KEY),
    },
    note: "Configuration check only; provider connectivity and database readiness are not tested.",
  });
}

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import { Fingerprint, Mail, ShieldCheck, Smartphone } from "lucide-react";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://vutdjcgzrjijncvwjilf.supabase.co";
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_fr2nd4m3i_7hpFVG9ijjQQ_8EixjhEr";
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
});

type AuthContextValue = { session: Session; signOut: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);
export const useZineAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useZineAuth must be used inside AuthGate");
  return value;
};

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setLoading(false); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    if (window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(setBioAvailable).catch(() => setBioAvailable(false));
    }
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); };
  const context = useMemo(() => session ? { session, signOut } : null, [session]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setMessage(data.session ? "تم إنشاء الحساب وتسجيل الدخول." : "أرسلنا رابط تأكيد إلى بريدك الإلكتروني. افتحه لإكمال التسجيل.");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage("إذا كان البريد مسجلاً، فسيصلك رابط إعادة تعيين كلمة المرور.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذّر إكمال العملية. حاول مجدداً.");
    } finally { setBusy(false); }
  };

  const google = async () => {
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin, queryParams: { access_type: "offline", prompt: "select_account" } }
    });
    if (error) { setMessage(error.message); setBusy(false); }
  };

  if (loading) return <div className="auth-loading" dir="rtl"><div className="auth-logo">Z</div><p>جارٍ تجهيز مساحة زين الآمنة…</p></div>;
  if (session && context) return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>;

  return <main className="auth-shell" dir="rtl">
    <div className="auth-glow auth-glow-a" /><div className="auth-glow auth-glow-b" />
    <section className="auth-card">
      <div className="auth-brand"><div className="auth-logo">Z</div><div><strong>Zine</strong><span>مساحتك الشخصية الآمنة</span></div></div>
      <div className="auth-heading"><span className="auth-kicker"><ShieldCheck size={14}/> تسجيل دخول محمي</span>
        <h1>{mode === "signup" ? "أنشئ حسابك" : mode === "reset" ? "استعادة كلمة المرور" : "مرحباً بعودتك"}</h1>
        <p>{mode === "signup" ? "أنشئ حساباً للوصول إلى مساحة زين من أجهزتك." : mode === "reset" ? "أدخل بريدك لإرسال رابط آمن لإعادة التعيين." : "سجّل الدخول للمتابعة إلى مساعدك زين."}</p>
      </div>
      <button className="google-auth" onClick={google} disabled={busy}><span className="google-g">G</span> المتابعة باستخدام Google</button>
      <div className="auth-divider"><span>أو باستخدام البريد الإلكتروني</span></div>
      <form className="auth-form" onSubmit={submit}>
        <label>البريد الإلكتروني</label>
        <div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required/></div>
        {mode !== "reset" && <><label>كلمة المرور</label><div className="auth-input"><ShieldCheck size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="8 أحرف على الأقل" minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} required/></div></>}
        <button className="auth-submit" disabled={busy}>{busy ? "جارٍ التنفيذ…" : mode === "signup" ? "إنشاء الحساب" : mode === "reset" ? "إرسال رابط الاستعادة" : "تسجيل الدخول"}</button>
      </form>
      {message && <div className="auth-message" role="status">{message}</div>}
      <div className="auth-links">
        {mode === "login" && <><button onClick={()=>{setMode("reset");setMessage("");}}>نسيت كلمة المرور؟</button><button onClick={()=>{setMode("signup");setMessage("");}}>إنشاء حساب جديد</button></>}
        {mode !== "login" && <button onClick={()=>{setMode("login");setMessage("");}}>العودة إلى تسجيل الدخول</button>}
      </div>
      <div className="biometric-info">
        <div className="biometric-icon"><Fingerprint size={23}/></div>
        <div><b>الدخول ببصمة الجهاز</b><p>{bioAvailable ? "جهازك يدعم المصادقة الحيوية. سنفعّل Passkey بعد تثبيت النطاق النهائي وإعداد التحقق الآمن." : "يمكن تفعيل البصمة أو قفل الجهاز بعد اعتماد النطاق النهائي ودعم الجهاز لها."}</p></div>
        <Smartphone size={17} className="biometric-device"/>
      </div>
      <p className="auth-footnote">لن نطلب منك رمز جسر زين أو أي مفتاح سري. بيانات الدخول تُدار عبر Supabase Auth.</p>
    </section>
  </main>;
}

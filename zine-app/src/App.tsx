import { useEffect, useRef, useState } from "react";
import { useZineAuth } from "./AuthGate";
import { Activity, ArrowUp, Bell, CircleHelp, Download, Headphones, History, Mic, MicOff, MoreHorizontal, Settings2, ShieldCheck, Sparkles, Volume2, Trash2 } from "lucide-react";

type Message = { id: number; role: "user" | "zine"; text: string };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: any) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const welcomeMessage: Message = {
  id: 1,
  role: "zine",
  text: "مرحباً، أنا زين. واجهتي الجديدة قيد التجهيز، وسنربطها بمساعدك الحالي بعد إكمال اختبار الاتصال."
};

export default function App() {
  const { session, signOut } = useZineAuth();
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem("zine-local-messages");
      return saved ? (JSON.parse(saved) as Message[]) : [welcomeMessage];
    } catch {
      return [welcomeMessage];
    }
  });
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("الاتصال بزين لم يُفعّل بعد");
  const [activeTab, setActiveTab] = useState<"zine" | "history" | "team" | "settings">("zine");
  const [voiceLanguage, setVoiceLanguage] = useState(() => localStorage.getItem("zine-voice-language") || "ar-DZ");
  const [autoSpeak, setAutoSpeak] = useState(() => localStorage.getItem("zine-auto-speak") === "true");
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastSpokenId = useRef<number | null>(messages[messages.length - 1]?.id ?? null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem("zine-local-messages", JSON.stringify(messages));
    } catch {
      setNotice("تعذّر حفظ سجل المحادثة محلياً على هذا الجهاز.");
    }
  }, [messages]);

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) {
      setNotice("القراءة الصوتية غير مدعومة في هذا المتصفح.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voiceLanguage;
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.role !== "zine" || !autoSpeak || lastSpokenId.current === latest.id) return;
    if (lastSpokenId.current === null) { lastSpokenId.current = latest.id; return; }
    lastSpokenId.current = latest.id;
    speak(latest.text);
  }, [messages, autoSpeak, voiceLanguage]);

  const startVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice("التعرّف الصوتي غير مدعوم في هذا المتصفح. يمكنك الكتابة الآن.");
      return;
    }
    const instance: SpeechRecognitionLike = new SpeechRecognition();
    instance.lang = voiceLanguage;
    instance.interimResults = false;
    instance.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) setDraft((current) => current ? current + " " + transcript : transcript);
    };
    instance.onerror = () => {
      setListening(false);
      setNotice("تعذّر التقاط الصوت. تحقق من إذن الميكروفون.");
    };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    try {
      instance.start();
      setListening(true);
      setNotice("أستمع إليك…");
    } catch {
      setNotice("تعذّر تشغيل الميكروفون.");
    }
  };

  const stopVoice = () => {
    recognition.current?.stop();
    setListening(false);
    setNotice("تم إيقاف الاستماع.");
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages((items) => [...items, { id: Date.now(), role: "user", text }]);
    setDraft("");
    setNotice("رسالتك محفوظة محلياً فقط؛ لم تُرسل إلى زين بعد.");
  };

  const exportHistory = () => {
    const payload = {
      app: "Zine",
      exported_at: new Date().toISOString(),
      messages,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zine-chat-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice("تم تجهيز نسخة من سجل المحادثة للتنزيل.");
  };

  useEffect(() => {
    return () => {
      recognition.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const clearHistory = () => {
    if (!window.confirm("هل تريد حذف سجل المحادثة المحفوظ على هذا الجهاز؟")) return;
    window.speechSynthesis?.cancel();
    localStorage.removeItem("zine-local-messages");
    setMessages([welcomeMessage]);
    setNotice("تم مسح السجل المحلي.");
  };

  return (
    <main className="shell">
      <header className="topbar">
        <button className="icon-button" aria-label="القائمة"><MoreHorizontal size={21} /></button>
        <div className="brand">
          <div className="brand-mark">Z</div>
          <div><strong>Zine</strong><span>مساعدك الشخصي</span></div>
        </div>
        <button className="icon-button" aria-label="الإشعارات" onClick={() => setNotice("الإشعارات ستُفعّل بعد ربط زين بالخادم.")}><Bell size={19} /></button>
      </header>

      <section className="welcome">
        <div className="eyebrow"><span className="live-dot" /> مساحة زين الشخصية</div>
        <h1>مرحباً، أنا <em>زين</em></h1>
        <p>تحدث معي أو اكتب ما تحتاجه.<br />سأكون معك خطوة بخطوة.</p>
        <div className="orb-wrap">
          <div className="orb-halo halo-one" /><div className="orb-halo halo-two" />
          <button className={`voice-orb ${listening ? "is-listening" : ""}`} onClick={listening ? stopVoice : startVoice} aria-label={listening ? "إيقاف الاستماع" : "ابدأ التحدث"}>
            {listening ? <Activity size={37} /> : <Mic size={37} />}
          </button>
        </div>
        <div className="voice-caption">{listening ? "أستمع إليك الآن" : "اضغط على الميكروفون للتحدث"}</div>
      </section>

      <section className="conversation">
        <div className="section-heading">
          <div><span className="section-kicker">مساحتك</span><h2>المحادثة</h2></div>
          <button className="subtle-button" onClick={clearHistory}><Trash2 size={14} /> مسح السجل</button>
        </div>
        <div className="messages">
          {messages.map((message) => (
            <article className={`message ${message.role}`} key={message.id}>
              {message.role === "zine" && <div className="mini-mark">Z</div>}
              <div className="bubble">
                <span>{message.role === "zine" ? "زين" : "أنت"}</span>
                <p>{message.text}</p>
                {message.role === "zine" && <button className="speak-button" onClick={() => speak(message.text)} aria-label="استمع إلى الرد"><Volume2 size={14} /> استمع</button>}
              </div>
            </article>
          ))}
          <div ref={endRef} />
        </div>
        <div className="composer">
          <button className={`mic-small ${listening ? "active" : ""}`} onClick={listening ? stopVoice : startVoice} aria-label="الميكروفون">
            {listening ? <MicOff size={19} /> : <Mic size={19} />}
          </button>
          <input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && send()} placeholder="اكتب رسالتك إلى زين…" aria-label="رسالتك" />
          <button className="send-button" onClick={send} disabled={!draft.trim()} aria-label="إرسال"><ArrowUp size={19} /></button>
        </div>
        <div className="notice"><ShieldCheck size={14} /><span>{notice}</span></div>
      </section>

      <section className="quick-actions">
        <div className="section-heading"><div><span className="section-kicker">ابدأ بسهولة</span><h2>ماذا تريد أن تفعل؟</h2></div></div>
        <div className="action-grid">
          <button onClick={() => setDraft("أعطني ملخصاً عن مهامي ومشاريعي")}><span><Activity /></span><b>ملخص مهامي</b><small>متابعة التقدم</small></button>
          <button onClick={() => setDraft("ساعدني في التخطيط ليومي")}><span><Sparkles /></span><b>خطط ليومي</b><small>تنظيم الأولويات</small></button>
          <button onClick={() => setDraft("أريد البحث عن معلومة")}><span><CircleHelp /></span><b>ابحث عن معلومة</b><small>اسأل زين</small></button>
          <button onClick={() => setDraft("أريد إدارة فريق العمل")}><span><Headphones /></span><b>فريق العمل</b><small>المهام والتنسيق</small></button>
        </div>
      </section>


      {activeTab === "team" && <section className="extra-panel">
        <div className="section-heading"><div><span className="section-kicker">فريق ZaLoVoice</span><h2>فريق العمل</h2></div><span className="local-tag">عرض تعريفي</span></div>
        <p className="panel-intro">هذه أدوار الفريق المعتمدة في المشروع. إدارة المهام والتواصل المباشر ستُفعّل بعد ربط الجسر.</p>
        <div className="team-list">
          <div className="team-member"><span className="team-avatar">Z</span><div><b>زين</b><small>المدير العام والمنسّق</small></div><span className="member-state">المساعد الحالي</span></div>
          <div className="team-member"><span className="team-avatar">H</span><div><b>حنان</b><small>التصميم وتجربة المستخدم</small></div></div>
          <div className="team-member"><span className="team-avatar">L</span><div><b>لقمان</b><small>التطوير والبرمجة</small></div></div>
          <div className="team-member"><span className="team-avatar">A</span><div><b>أبرار</b><small>اختبار الجودة</small></div></div>
          <div className="team-member"><span className="team-avatar">S</span><div><b>أسيل</b><small>البنية التحتية</small></div></div>
          <div className="team-member"><span className="team-avatar">ع</span><div><b>عبد الرحمن</b><small>الأمن والحماية</small></div></div>
        </div>
      </section>}

      {activeTab === "settings" && <section className="extra-panel">
        <div className="section-heading"><div><span className="section-kicker">تخصيص تجربتك</span><h2>الإعدادات</h2></div><Settings2 size={19}/></div>
        <label className="setting-row"><span><b>لغة التعرّف والقراءة</b><small>تُطبّق على الميكروفون والقراءة الصوتية</small></span>
          <select value={voiceLanguage} onChange={(event) => { setVoiceLanguage(event.target.value); localStorage.setItem("zine-voice-language", event.target.value); }}><option value="ar-DZ">العربية الجزائرية</option><option value="ar-SA">العربية</option><option value="fr-FR">Français</option><option value="en-US">English</option></select>
        </label>
        <div className="setting-row"><span><b>النطق التلقائي لردود زين</b><small>عند وصول رد جديد من زين، بعد تفعيل الربط</small></span><button className={"toggle " + (autoSpeak ? "on" : "")} onClick={() => { const next = !autoSpeak; setAutoSpeak(next); localStorage.setItem("zine-auto-speak", String(next)); }} aria-label="تبديل تفضيلات الصوت"><span/></button></div>
        <div className="privacy-note"><ShieldCheck size={17}/><span>تم تسجيل الدخول بحساب {session.user.email}. سجل المحادثة ما زال محلياً إلى حين إكمال الربط السحابي.</span></div>
        <button className="auth-signout" onClick={() => void signOut()}>تسجيل الخروج من حساب زين</button>
        <button className="clear-button" onClick={clearHistory}><Trash2 size={16}/> حذف سجل المحادثة من هذا الجهاز</button>
      </section>}

      {activeTab === "history" && <section className="extra-panel">
        <div className="section-heading"><div><span className="section-kicker">على هذا الجهاز</span><h2>سجل المحادثة</h2></div><History size={19}/></div>
        <p className="panel-intro">المحادثات المعروضة محلية على هذا المتصفح، وليست محفوظة في حساب سحابي.</p>
        <div className="history-count">{messages.length} رسالة محفوظة</div>
        <button className="export-button" onClick={exportHistory}><Download size={16}/> تنزيل نسخة من المحادثة بصيغة JSON</button>
        <button className="clear-button" onClick={() => setActiveTab("zine")}>العودة إلى المحادثة <ArrowUp size={15}/></button>
      </section>}

      <footer className="bottom-nav">
        <button className={activeTab === "zine" ? "selected" : ""} onClick={() => setActiveTab("zine")}><Sparkles /><span>زين</span></button>
        <button className={activeTab === "history" ? "selected" : ""} onClick={() => setActiveTab("history")}><History /><span>السجل</span></button>
        <button className={activeTab === "team" ? "selected" : ""} onClick={() => setActiveTab("team")}><Activity /><span>الفريق</span></button>
        <button className={activeTab === "settings" ? "selected" : ""} onClick={() => setActiveTab("settings")}><Settings2 /><span>الإعدادات</span></button>
      </footer>
    </main>
  );
}

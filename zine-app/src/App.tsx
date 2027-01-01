import { useEffect, useRef, useState } from "react";
import { useZineAuth } from "./AuthGate";
import { Activity, ArrowUp, Bell, CircleHelp, Download, Headphones, History, Mic, MicOff, Settings2, ShieldCheck, Sparkles, Volume2, Trash2, Menu, Home, MessageCircle, Users, LifeBuoy, BriefcaseBusiness, FileText, Star , UserRound, Facebook, Instagram } from "lucide-react";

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
  text: "أهلاً بك في ZaLoVoice! أنا زين، مساعدك الصوتي الذكي. تحدث معي بالدارجة الجزائرية أو العربية الفصحى أو الفرنسية أو الإنجليزية."
};

export default function App() {
  const { session, signOut } = useZineAuth();
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(`zine-local-messages:${session.user.id}`);
      return saved ? (JSON.parse(saved) as Message[]) : [welcomeMessage];
    } catch {
      return [welcomeMessage];
    }
  });
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("زين جاهز لاستقبال رسالتك.");
  const [activeTab, setActiveTab] = useState<"zine" | "history" | "team" | "settings" | "tasks" | "support" | "files" | "favorites" | "services">("zine");
  const [voiceLanguage, setVoiceLanguage] = useState(() => localStorage.getItem("zine-voice-language") || "ar-DZ");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(() => localStorage.getItem("zine-auto-speak") !== "false");
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const voiceStream = useRef<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastSpokenId = useRef<number | null>(messages[messages.length - 1]?.id ?? null);
  const [memoryReady, setMemoryReady] = useState(false);
  const [cloudMemory, setCloudMemory] = useState(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    let active = true;
    const loadMemory = async () => {
      try {
        const response = await fetch("/api/zine/history", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "تعذّر تحميل ذاكرة زين السحابية.");
        if (!active) return;
        if (Array.isArray(payload.messages) && payload.messages.length) {
          const restored = payload.messages
            .filter((item: any) => Number.isFinite(Number(item.id)) && (item.role === "user" || item.role === "zine") && typeof item.text === "string")
            .map((item: any) => ({ id: Number(item.id), role: item.role, text: item.text })) as Message[];
          if (restored.length) {
            lastSpokenId.current = restored[restored.length - 1].id;
            setMessages(restored);
          }
        } else if (messages.length > 1) {
          const seedResponse = await fetch("/api/zine/history", {
            method: "POST",
            headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ messages: messages.filter((item) => item.id !== welcomeMessage.id).slice(-100) }),
          });
          if (!seedResponse.ok) throw new Error("cloud memory seed failed");
        }
        setCloudMemory(true);
        setMemoryReady(true);
      } catch {
        if (!active) return;
        setCloudMemory(false);
        setMemoryReady(false);
        setNotice("الذاكرة السحابية غير مفعّلة بعد؛ محادثاتك ما زالت محفوظة محلياً على هذا الجهاز.");
      }
    };
    void loadMemory();
    return () => { active = false; };
  // Load once per signed-in session. The initial local snapshot is used only to seed an empty cloud history.
  }, [session.access_token]);

  useEffect(() => {
    if (!memoryReady || !cloudMemory) return;
    const syncMemory = async () => {
      try {
        const response = await fetch("/api/zine/history", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ messages: messages.filter((item) => item.id !== welcomeMessage.id).slice(-100) }),
        });
        if (!response.ok) throw new Error("memory sync failed");
      } catch {
        setCloudMemory(false);
        setNotice("تعذّر تحديث ذاكرة زين السحابية؛ احتفظنا بنسخة محلية من المحادثة.");
      }
    };
    void syncMemory();
  }, [messages, memoryReady, cloudMemory, session.access_token]);

  useEffect(() => {
    try {
      localStorage.setItem(`zine-local-messages:${session.user.id}`, JSON.stringify(messages));
    } catch {
      setNotice("تعذّر حفظ سجل المحادثة محلياً على هذا الجهاز.");
    }
  }, [messages]);

  const speak = async (text: string) => {
    if (!voiceLanguage.startsWith("ar")) {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = voiceLanguage;
        utterance.rate = 0.96;
        window.speechSynthesis.speak(utterance);
        return;
      }
    }
    try {
      const response = await fetch("/api/zine/speak", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || typeof payload.audioUrl !== "string") throw new Error(payload.error || "TTS unavailable");
      const audio = new Audio(payload.audioUrl);
      await audio.play();
    } catch {
      if (!("speechSynthesis" in window)) {
        setNotice("تعذّر تشغيل الصوت. يمكنك قراءة رد زين أو المحاولة لاحقاً.");
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voiceLanguage;
      utterance.rate = 0.96;
      window.speechSynthesis.speak(utterance);
      setNotice("يستخدم زين الصوت المتاح على جهازك كبديل مؤقت.");
    }
  };

  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.role !== "zine" || !autoSpeak || lastSpokenId.current === latest.id) return;
    if (lastSpokenId.current === null) { lastSpokenId.current = latest.id; return; }
    lastSpokenId.current = latest.id;
    speak(latest.text);
  }, [messages, autoSpeak, voiceLanguage]);

  const startVoice = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setNotice("التسجيل الصوتي غير مدعوم في هذا المتصفح. يمكنك الكتابة الآن.");
        return;
      }
      const instance: SpeechRecognitionLike = new SpeechRecognition();
      instance.lang = voiceLanguage;
      instance.interimResults = false;
      instance.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) setDraft((current) => current ? current + " " + transcript : transcript);
      };
      instance.onerror = () => { setListening(false); setNotice("تعذّر التقاط الصوت. تحقق من إذن الميكروفون."); };
      instance.onend = () => setListening(false);
      recognition.current = instance;
      try { instance.start(); setListening(true); setNotice("أستمع إليك…"); } catch { setNotice("تعذّر تشغيل الميكروفون."); }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      voiceStream.current = stream;
      const chunks: BlobPart[] = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStream.current = null;
        recorder.current = null;
        setRecording(false);
        setListening(false);
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
        if (!blob.size) { setNotice("لم يُلتقط صوت. حاول مرة أخرى."); return; }
        if (blob.size > 3 * 1024 * 1024) { setNotice("التسجيل طويل جداً؛ جرّب مقطعاً أقصر."); return; }
        setTranscribing(true);
        setNotice("زين يفهم كلامك عبر خدمة تحويل الصوت إلى نص…");
        try {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = "";
          bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
          const audioBase64 = btoa(binary);
          const response = await fetch("/api/zine/transcribe", {
            method: "POST",
            headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64, mimeType: blob.type || "audio/webm", language: voiceLanguage === "ar-DZ" ? "auto" : voiceLanguage.startsWith("ar") ? "ar" : voiceLanguage.startsWith("fr") ? "fr" : voiceLanguage.startsWith("en") ? "en" : "auto" }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok || typeof payload.transcript !== "string") throw new Error(payload.error || "تعذّر فهم التسجيل.");
          setDraft((current) => current ? current + " " + payload.transcript : payload.transcript);
          setNotice("تم فهم كلامك. زين يجهّز الرد الصوتي…");
          void send(payload.transcript.trim());
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "تعذّر تحويل الصوت إلى نص.");
        } finally { setTranscribing(false); }
      };
      recorder.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
      setListening(true);
      setNotice("زين يستمع إليك الآن. اضغط الميكروفون مرة أخرى لإنهاء التسجيل.");
    } catch {
      voiceStream.current?.getTracks().forEach((track) => track.stop());
      voiceStream.current = null;
      setListening(false);
      setNotice("تعذّر فتح الميكروفون. تحقق من إذن المتصفح.");
    }
  };

  const stopVoice = () => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    else recognition.current?.stop();
    setListening(false);
    if (!recording) setNotice("تم إيقاف الاستماع.");
  };

  const send = async (spokenText?: string) => {
    const text = (spokenText ?? draft).trim();
    if (!text || sending) return;

    const userMessage: Message = { id: Date.now(), role: "user", text };
    const previousMessages = messages
      .filter((message) => message.id !== welcomeMessage.id)
      .slice(-10);
    const requestMessages = [...previousMessages, userMessage].map((message) => ({
      role: message.role === "zine" ? "assistant" : "user",
      content: message.text,
    }));

    setMessages((items) => [...items, userMessage]);
    setDraft("");
    setSending(true);
    setNotice("أرسلنا رسالتك إلى زين…");

    try {
      const response = await fetch("/api/zine/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messages: requestMessages }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "تعذّر إرسال الرسالة إلى زين.");
      }
      if (typeof payload.reply !== "string" || !payload.reply.trim()) {
        throw new Error("وصل رد غير صالح من زين. حاول مرة أخرى.");
      }

      setMessages((items) => [...items, {
        id: Date.now() + 1,
        role: "zine",
        text: payload.reply.trim(),
      }]);
      setNotice(typeof payload.model === "string" && payload.model.trim() ? `وصل رد زين بنجاح · النموذج: ${payload.model}` : "وصل رد زين بنجاح.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذّر الاتصال بزين حالياً.");
    } finally {
      setSending(false);
    }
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
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
      voiceStream.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  const clearHistory = async () => {
    if (!window.confirm("هل تريد حذف سجل محادثات زين من هذا الجهاز ومن الذاكرة السحابية؟")) return;
    if (cloudMemory) {
      try {
        const response = await fetch("/api/zine/history", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!response.ok) throw new Error("cloud delete failed");
      } catch {
        setNotice("تعذّر حذف النسخة السحابية؛ لم نمسح النسخة المحلية حتى لا تفقد محادثاتك.");
        return;
      }
    }
    window.speechSynthesis?.cancel();
    localStorage.removeItem(`zine-local-messages:${session.user.id}`);
    setMessages([welcomeMessage]);
    setNotice(cloudMemory ? "تم حذف سجل المحادثة المحلي والسحابي." : "تم حذف سجل المحادثة المحلي.");
  };

  return (
    <main className="shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" aria-label="القائمة" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={21} /></button>
        <div className="brand">
          <div className="brand-mark">Z</div>
          <div><strong>Zine</strong><span>مساعدك الشخصي</span></div>
        </div>
        <div className="top-actions"><button className="icon-button" aria-label="الإشعارات" onClick={() => setNotificationsOpen(!notificationsOpen)}><Bell size={19} /></button><button className="icon-button" aria-label="الحساب" onClick={() => setProfileOpen(!profileOpen)}><UserRound size={18}/></button>{notificationsOpen && <div className="header-popover"><b>الإشعارات</b><p>لا توجد إشعارات جديدة حالياً.</p></div>}{profileOpen && <div className="header-popover profile-popover"><b>{session.user.email}</b><button onClick={() => setActiveTab("settings")}>إعدادات الحساب</button><button onClick={() => void signOut()}>تسجيل الخروج</button></div>}</div>
      </header>


      {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="إغلاق القائمة" />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-user"><div className="brand-mark">Z</div><div><b>مساحة زين</b><small>حساب شخصي</small></div></div>
        <span className="nav-caption">المساحة الشخصية</span>
        <button className={activeTab === "zine" ? "active" : ""} onClick={() => {setActiveTab("zine");setSidebarOpen(false)}}><Home/> الرئيسية</button>
        <button className={activeTab === "history" ? "active" : ""} onClick={() => {setActiveTab("history");setSidebarOpen(false)}}><MessageCircle/> المحادثات</button>
        <span className="nav-caption">إدارة العمل</span>
        <button className={activeTab === "tasks" ? "active" : ""} onClick={() => {setActiveTab("tasks");setSidebarOpen(false)}}><BriefcaseBusiness/> المهام</button>
        <button className={activeTab === "team" ? "active" : ""} onClick={() => {setActiveTab("team");setSidebarOpen(false)}}><Users/> فريق العمل</button>
        <button className={activeTab === "files" ? "active" : ""} onClick={() => {setActiveTab("files");setSidebarOpen(false)}}><FileText/> الملفات</button>
        <span className="nav-caption">الخدمات</span>\n        <button className={activeTab === "services" ? "active" : ""} onClick={() => {setActiveTab("services");setSidebarOpen(false)}}><CircleHelp/> خدمات أخرى</button>\n        <span className="nav-caption">شخصي</span>
        <button className={activeTab === "favorites" ? "active" : ""} onClick={() => {setActiveTab("favorites");setSidebarOpen(false)}}><Star/> المفضلة</button>
        <button className={activeTab === "settings" ? "active" : ""} onClick={() => {setActiveTab("settings");setSidebarOpen(false)}}><Settings2/> الإعدادات</button>
        <button className={activeTab === "support" ? "active" : ""} onClick={() => {setActiveTab("support");setSidebarOpen(false)}}><LifeBuoy/> المساعدة والدعم</button>
        <div className="sidebar-foot">● {cloudMemory ? "الذاكرة السحابية متصلة" : "الذاكرة المحلية"}</div>
      </aside>

      <section className="welcome">
        <div className="eyebrow"><span className="live-dot" /> مساحة زين الشخصية</div>
        <h1>مرحباً، أنا <em>زين</em></h1>
        <p>تحدث معي أو اكتب ما تحتاجه.<br />سأكون معك خطوة بخطوة.</p>
        <div className="orb-wrap">
          <div className="orb-halo halo-one" /><div className="orb-halo halo-two" />
          <button className={`voice-orb ${listening ? "is-listening" : ""}`} onClick={listening ? stopVoice : startVoice} aria-label={listening ? "إيقاف الاستماع" : "ابدأ التحدث"}>
            {recording ? <Activity size={37} /> : <Mic size={37} /> }
          </button>
        </div>
        <div className="voice-caption">{transcribing ? "أحوّل صوتك إلى نص…" : recording ? "أستمع إليك الآن" : "اضغط على الميكروفون للتحدث"}</div>
      </section>

      <section className="conversation">
        <div className="section-heading">
          <div><span className="section-kicker">مساحتك</span><h2>المحادثة</h2></div>
          <button className="subtle-button" onClick={clearHistory}><Trash2 size={14} /> حذف السجل</button>
        </div>
        <div className="messages">
          {messages.map((message) => (
            <article className={`message ${message.role}`} key={message.id}>
              {message.role === "zine" && <div className="mini-mark">Z</div>}
              <div className="bubble">
                <span>{message.role === "zine" ? "زين" : "أنت"}</span>
                <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.text.split(/(https?:\\/\\/[^\\s]+)/g).map((part, index) => {
                  if (/^https?:\\/\\//i.test(part)) {
                    try {
                      const parsed = new URL(part);
                      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
                        return <a key={index} href={parsed.toString()} target="_blank" rel="noopener noreferrer" className="source-link">{part}</a>;
                      }
                    } catch { /* Render invalid URLs as plain text. */ }
                  }
                  return <span key={index}>{part}</span>;
                })}</p>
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
          <input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && !sending && void send()} placeholder={transcribing ? "زين يحوّل صوتك إلى نص…" : sending ? "زين يجهّز الرد…" : "اكتب رسالتك إلى زين…"} aria-label="رسالتك" />
          <button className="send-button" onClick={() => void send()} disabled={!draft.trim() || sending || transcribing} aria-label="إرسال"><ArrowUp size={19} /></button>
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



      {activeTab === "services" && <section className="extra-panel"><div className="section-heading"><div><span className="section-kicker">ZaLoVoice</span><h2>خدمات أخرى</h2></div><CircleHelp/></div><p className="panel-intro">دليل الخدمات الجزائرية التي نعمل على إضافتها إلى زين. هذه الأقسام تعريفية حالياً؛ لا يتم تنفيذ حجز أو طلب أو دفع قبل ربط مزود موثوق والتحقق من توفر الخدمة.</p><div className="service-grid"><article><b>صيدليات الحراسة</b><p>البحث عن الصيدليات المناوبة وتوفر الأدوية من مصادر محلية موثوقة.</p><span className="local-tag">قيد التطوير</span></article><article><b>التبرع بالدم</b><p>معلومات مراكز التبرع وطلبات المتبرعين مع حماية بياناتهم.</p><span className="local-tag">قيد التطوير</span></article><article><b>السياحة والرحلات</b><p>اكتشاف الوجهات والإقامة والأنشطة السياحية داخل الجزائر وخارجها.</p><span className="local-tag">قيد التطوير</span></article><article><b>الوظائف وفرص العمل</b><p>البحث عن عروض العمل وفرزها حسب الولاية والمجال.</p><span className="local-tag">قيد التطوير</span></article><article><b>السكن والعقارات</b><p>البحث عن عروض البيع والكراء ومقارنة التفاصيل المتاحة.</p><span className="local-tag">قيد التطوير</span></article><article><b>النقل والتسوق والمطاعم</b><p>الوصول إلى خدمات محلية وحجوزات عند توفر شركاء ومصادر مؤكدة.</p><span className="local-tag">قيد التطوير</span></article></div></section>}\n\n      {activeTab === "tasks" && <section className="extra-panel"><div className="section-heading"><div><span className="section-kicker">إدارة العمل</span><h2>المهام</h2></div><BriefcaseBusiness/></div><p className="panel-intro">ستظهر هنا المهام المشتركة مع زين والفريق بعد تفعيل الجسر والتحقق من الصلاحيات. لا توجد مهام سحابية معروضة الآن.</p><span className="local-tag">قيد الربط</span></section>}
      {activeTab === "files" && <section className="extra-panel"><div className="section-heading"><div><span className="section-kicker">مساحتك الشخصية</span><h2>الملفات</h2></div><FileText/></div><p className="panel-intro">رفع الملفات والتخزين السحابي غير مفعّلين بعد. ستُضاف هذه الميزة بعد تحديد الصلاحيات وسياسة التخزين.</p></section>}
      {activeTab === "favorites" && <section className="extra-panel"><div className="section-heading"><div><span className="section-kicker">شخصي</span><h2>المفضلة</h2></div><Star/></div><p className="panel-intro">لا توجد عناصر محفوظة بعد. ستظهر هنا العناصر التي تختار إضافتها للمفضلة عند تفعيل الميزة.</p></section>}
      {activeTab === "support" && <section className="extra-panel support-panel"><div className="section-heading"><div><span className="section-kicker">مركز المساعدة</span><h2>المساعدة والدعم</h2></div><LifeBuoy/></div><p className="panel-intro">نجهّز قنوات دعم رسمية لتطبيق زين. لن نضع روابط حسابات اجتماعية غير مؤكدة؛ سنضيف روابط ZaLo الرسمية بعد اعتمادها.</p><div className="support-social"><span><Facebook/> Facebook</span><span><Instagram/> Instagram</span><span><MessageCircle/> WhatsApp</span></div><div className="support-faq"><b>كيف أتحدث مع زين؟</b><p>استخدم زر الميكروفون أو اكتب في صندوق المحادثة. تُرسل رسائلك النصية إلى واجهة زين الآمنة بعد تسجيل الدخول؛ وقد تتوقف الخدمة مؤقتاً عند بلوغ حصة مزود الذكاء الاصطناعي.</p><b>هل البصمة مفعّلة؟</b><p>لا، Passkey الحقيقي لم يُنفّذ بعد؛ لن نعرضه كميزة جاهزة قبل إكمال التحقق الآمن.</p><b>هل يمكنني التواصل مع الدعم الآن؟</b><p>قناة الدعم المباشر وروابط التواصل قيد الإعداد.</p></div></section>}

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
        <div className="privacy-note"><ShieldCheck size={17}/><span>تم تسجيل الدخول بحساب {session.user.email}. {cloudMemory ? "ذاكرة زين السحابية متصلة." : "سجل المحادثة محلي حتى تفعيل جدول الذاكرة في Supabase."}</span></div>
        <button className="auth-signout" onClick={() => void signOut()}>تسجيل الخروج من حساب زين</button>
        <button className="clear-button" onClick={clearHistory}><Trash2 size={16}/> حذف سجل المحادثة من هذا الجهاز</button>
      </section>}

      {activeTab === "history" && <section className="extra-panel">
        <div className="section-heading"><div><span className="section-kicker">{cloudMemory ? "ذاكرة زين السحابية" : "على هذا الجهاز"}</span><h2>سجل المحادثة</h2></div><History size={19}/></div>
        <p className="panel-intro">{cloudMemory ? "تُحمّل المحادثات من حسابك في Supabase وتُزامن بعد كل رسالة." : "المحادثات محفوظة محلياً حالياً؛ سيبدأ التخزين السحابي بعد تطبيق ترحيل الذاكرة."}</p>
        <div className="history-count">{messages.length} رسالة محفوظة</div>
        <button className="export-button" onClick={exportHistory}><Download size={16}/> تنزيل نسخة من المحادثة بصيغة JSON</button>
        <button className="clear-button" onClick={() => setActiveTab("zine")}>العودة إلى المحادثة <ArrowUp size={15}/></button>
      </section>}

      <footer className="bottom-nav">
        <button className={activeTab === "zine" ? "selected" : ""} onClick={() => setActiveTab("zine")}><Sparkles /><span>زين</span></button>
        <button className={activeTab === "history" ? "selected" : ""} onClick={() => setActiveTab("history")}><History /><span>السجل</span></button>
        <button className={activeTab === "team" ? "selected" : ""} onClick={() => setActiveTab("team")}><Activity /><span>الفريق</span></button>
        <button className={activeTab === "settings" ? "selected" : ""} onClick={() => setActiveTab("settings")}><Settings2 /><span>حسابي</span></button>
      </footer>
    </main>
  );
}

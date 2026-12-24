import { useEffect, useRef, useState } from "react";
import { Activity, ArrowUp, Bell, CircleHelp, Headphones, History, Mic, MicOff, MoreHorizontal, Settings2, ShieldCheck, Sparkles, Volume2, Trash2 } from "lucide-react";

type Message = { id: number; role: "user" | "zine"; text: string };
type SpeechRecognitionLike = {
  lang: string; interimResults: boolean; onresult: ((event: any) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void;
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "zine", text: "مرحباً، أنا زين. واجهتي الجديدة قيد التجهيز، وسنربطها بمساعدك الحالي بعد إكمال اختبار الاتصال." }
  ]);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("الاتصال بزين لم يُفعّل بعد");
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);\n  useEffect(() => {\n    try { localStorage.setItem("zine-local-messages", JSON.stringify(messages)); }\n    catch { setNotice("تعذّر حفظ سجل المحادثة محلياً على هذا الجهاز."); }\n  }, [messages]);\n\n  const speak = (text: string) => {\n    if (!(\"speechSynthesis\" in window)) { setNotice("القراءة الصوتية غير مدعومة في هذا المتصفح."); return; }\n    window.speechSynthesis.cancel();\n    const utterance = new SpeechSynthesisUtterance(text);\n    utterance.lang = "ar-DZ"; utterance.rate = 0.96;\n    window.speechSynthesis.speak(utterance);\n  };

  const startVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setNotice("التعرّف الصوتي غير مدعوم في هذا المتصفح. يمكنك الكتابة الآن."); return; }
    const instance: SpeechRecognitionLike = new SpeechRecognition();
    instance.lang = "ar-DZ"; instance.interimResults = false;
    instance.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) setDraft((current) => current ? current + " " + transcript : transcript);
    };
    instance.onerror = () => { setListening(false); setNotice("تعذّر التقاط الصوت. تحقق من إذن الميكروفون."); };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    try { instance.start(); setListening(true); setNotice("أستمع إليك…"); } catch { setNotice("تعذّر تشغيل الميكروفون."); }
  };

  const stopVoice = () => { recognition.current?.stop(); setListening(false); setNotice("تم إيقاف الاستماع."); };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages((items) => [...items, { id: Date.now(), role: "user", text }]);
    setDraft("");
    setNotice("حُفظت رسالتك في هذه الواجهة فقط. ننتظر ربطها بزين لإرسالها فعلياً.");
  };

  return <main className="shell">
    <header className="topbar">
      <button className="icon-button" aria-label="القائمة"><MoreHorizontal size={21}/></button>
      <div className="brand"><div className="brand-mark">Z</div><div><strong>Zine</strong><span>مساعدك الشخصي</span></div></div>
      <button className="icon-button" aria-label="الإشعارات"><Bell size={19}/></button>
    </header>

    <section className="welcome">
      <div className="eyebrow"><span className="live-dot"/> مساحة زين الشخصية</div>
      <h1>مرحباً، أنا <em>زين</em></h1>
      <p>تحدث معي أو اكتب ما تحتاجه.<br/>سأكون معك خطوة بخطوة.</p>
      <div className="orb-wrap">
        <div className="orb-halo halo-one"/><div className="orb-halo halo-two"/>
        <button className={`voice-orb ${listening ? "is-listening" : ""}`} onClick={listening ? stopVoice : startVoice} aria-label={listening ? "إيقاف الاستماع" : "ابدأ التحدث"}>
          {listening ? <Activity size={37}/> : <Mic size={37}/>}
        </button>
      </div>
      <div className="voice-caption">{listening ? "أستمع إليك الآن" : "اضغط على الميكروفون للتحدث"}</div>
    </section>

    <section className="conversation">
      <div className="section-heading"><div><span className="section-kicker">مساحتك</span><h2>المحادثة</h2></div><button className="subtle-button" onClick={() => { window.speechSynthesis?.cancel(); setMessages([messages[0]]); }}><History size={15}/> محادثة جديدة</button></div>
      <div className="messages">
        {messages.map((message) => <article className={`message ${message.role}`} key={message.id}>
          {message.role === "zine" && <div className="mini-mark">Z</div>}
          <div className="bubble"><span>{message.role === "zine" ? "زين" : "أنت"}</span><p>{message.text}</p>{message.role === "zine" && <button className="speak-button" onClick={() => speak(message.text)} aria-label="استمع إلى الرد"><Volume2 size={14}/> استمع</button>}</div>
        </article>)}
        <div ref={endRef}/>
      </div>
      <div className="composer">
        <button className={`mic-small ${listening ? "active" : ""}`} onClick={listening ? stopVoice : startVoice} aria-label="الميكروفون">{listening ? <MicOff size={19}/> : <Mic size={19}/>}</button>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && send()} placeholder="اكتب رسالتك إلى زين…" aria-label="رسالتك"/>
        <button className="send-button" onClick={send} disabled={!draft.trim()} aria-label="إرسال"><ArrowUp size={19}/></button>
      </div>
      <div className="notice"><ShieldCheck size={14}/><span>{notice}</span></div>
    </section>

    <section className="quick-actions">
      <div className="section-heading"><div><span className="section-kicker">ابدأ بسهولة</span><h2>ماذا تريد أن تفعل؟</h2></div></div>
      <div className="action-grid">
        <button onClick={() => setDraft("أعطني ملخصاً عن مهامي ومشاريعي")}><span><Activity/></span><b>ملخص مهامي</b><small>متابعة التقدم</small></button>
        <button onClick={() => setDraft("ساعدني في التخطيط ليومي")}><span><Sparkles/></span><b>خطط ليومي</b><small>تنظيم الأولويات</small></button>
        <button onClick={() => setDraft("أريد البحث عن معلومة")}><span><CircleHelp/></span><b>ابحث عن معلومة</b><small>اسأل زين</small></button>
        <button onClick={() => setDraft("أريد إدارة فريق العمل")}><span><Headphones/></span><b>فريق العمل</b><small>المهام والتنسيق</small></button>
      </div>
    </section>

    <footer className="bottom-nav">
      <button className="selected"><Sparkles/><span>زين</span></button>
      <button onClick={() => setNotice("المحادثات محفوظة محلياً على هذا الجهاز حالياً.")}><History/><span>السجل</span></button>
      <button onClick={() => setNotice("لوحة الفريق ستُفعّل بعد اختبار الجسر.")}><Activity/><span>الفريق</span></button>
      <button onClick={() => { if (window.confirm("هل تريد حذف سجل المحادثة المحفوظ على هذا الجهاز؟")) { localStorage.removeItem("zine-local-messages"); setMessages([messages[0]]); setNotice("تم مسح السجل المحلي."); } }}><Trash2/><span>مسح السجل</span></button>
    </footer>
  </main>;
}
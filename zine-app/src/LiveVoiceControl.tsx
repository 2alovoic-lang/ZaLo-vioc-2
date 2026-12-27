import { useEffect, useRef, useState } from "react";
import { GoogleGenAI, InteractionWebRTCTransport } from "@google/genai";
import { Headphones, PhoneOff, LoaderCircle } from "lucide-react";

type Props = { accessToken: string };

export default function LiveVoiceControl({ accessToken }: Props) {
  const [phase, setPhase] = useState<"offline" | "connecting" | "connected">("offline");
  const [message, setMessage] = useState("محادثة صوتية تجريبية عبر Gemini Live");
  const [caption, setCaption] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const sessionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const receiveRef = useRef(false);

  const stop = async () => {
    receiveRef.current = false;
    const active = sessionRef.current;
    sessionRef.current = null;
    const media = streamRef.current;
    streamRef.current = null;
    media?.getTracks().forEach((track) => track.stop());
    if (audioRef.current) audioRef.current.srcObject = null;
    try { await active?.complete(); } catch { /* session may already be closed */ }
    setPhase("offline");
    setMessage("انتهت المحادثة الصوتية التجريبية");
  };

  useEffect(() => () => {
    receiveRef.current = false;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const active = sessionRef.current;
    sessionRef.current = null;
    if (active?.complete) void active.complete().catch(() => {});
    if (audioRef.current) audioRef.current.srcObject = null;
  }, []);

  const start = async () => {
    if (phase !== "offline") return;
    setPhase("connecting");
    setCaption("");
    setMessage("جارٍ تأمين جلسة الصوت وطلب إذن الميكروفون…");
    try {
      const response = await fetch("/api/zine/live-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: "{}"
      });
      const payload = await response.json();
      if (!response.ok || !payload.interactionId || !payload.authToken) {
        throw new Error(payload.error || "تعذّر إنشاء جلسة صوت آمنة.");
      }

      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      streamRef.current = media;
      const ai = new GoogleGenAI({ apiKey: payload.authToken, apiVersion: "v1beta" });
      const audioElement = audioRef.current;
      if (!audioElement) throw new Error("عنصر تشغيل الصوت غير متاح.");
      const transport = new InteractionWebRTCTransport({ mediaStream: media, audioElement });
      const live = await ai.interactions.connect(
        payload.interactionId,
        { transport, api_version: "v1beta" },
        { timeout_ms: 30000 }
      );
      sessionRef.current = live;
      receiveRef.current = true;
      setPhase("connected");
      setMessage("أنت متصل الآن بمسار Gemini Live التجريبي. يمكنك التحدث.");

      void (async () => {
        try {
          for await (const raw of live.receive()) {
            if (!receiveRef.current) break;
            const event = raw as Record<string, any>;
            if (event.event_type === "output.transcript.delta" && typeof event.delta === "string") {
              setCaption((current) => current + event.delta);
            } else if (event.event_type === "output.transcript.start" && event.source === "model") {
              setCaption("");
            } else if (event.event_type === "interaction.requires_reconnection") {
              setMessage("انقطع الاتصال؛ أوقف الجلسة ثم ابدأ جلسة جديدة.");
              break;
            } else if (event.event_type === "interaction.complete") {
              break;
            }
          }
        } catch {
          if (receiveRef.current) setMessage("انقطع تدفق الصوت. أوقف الجلسة وأعد المحاولة.");
        } finally {
          if (receiveRef.current) {
            receiveRef.current = false;
            sessionRef.current = null;
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
            if (audioRef.current) audioRef.current.srcObject = null;
            setPhase("offline");
          }
        }
      })();
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setPhase("offline");
      setMessage(error instanceof Error ? error.message : "تعذّر بدء المحادثة الصوتية.");
    }
  };

  return (
    <div className="live-voice-control" dir="rtl">
      <audio ref={audioRef} autoPlay playsInline />
      <button className={`live-voice-button ${phase === "connected" ? "active" : ""}`} onClick={phase === "offline" ? start : stop} disabled={phase === "connecting"}>
        {phase === "connecting" ? <LoaderCircle size={17} className="spin" /> : phase === "connected" ? <PhoneOff size={17} /> : <Headphones size={17} />}
        {phase === "connecting" ? "جارٍ الاتصال…" : phase === "connected" ? "إنهاء المحادثة الصوتية" : "اختبار المحادثة الصوتية المباشرة"}
      </button>
      <small>{message}</small>
      {caption && <p className="live-caption" aria-live="polite">{caption}</p>}
      <small className="live-disclaimer">هذا مسار Gemini Live تجريبي مستقل مؤقتاً؛ لم يُربط بعد بذاكرة وكيل زين الحالي في Aplite.</small>
    </div>
  );
}

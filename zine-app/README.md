# Zine Companion App

Standalone mobile-first companion interface for the existing Zine agent.

## Current prototype
- Isolated under `zine-app/`; it does not replace or modify the existing ZaLoVoice app.
- Arabic RTL mobile interface with microphone input (browser speech recognition where supported).
- Browser text-to-speech playback, selectable Arabic/French/English voice locale, and optional auto-speech for future Zine replies.
- Local conversation history and preferences stored in this browser on this device only.
- Team directory for the existing ZaLoVoice roles.
- Installable standalone PWA with root-scoped manifest, icon, and navigation-safe offline fallback.
- Supabase Auth gate: email/password sign-up and sign-in, password reset, Google OAuth flow, persistent PKCE session, and sign-out.
- Browser uses only the Supabase publishable key; no service-role key or bridge token is shipped to the client.
- Google OAuth requires enabling Google in Supabase Auth and adding the staging/final app URL to allowed redirects; provider credentials are not present in this repository.
- Device biometric sign-in is deliberately not activated yet. Passkeys/WebAuthn need the final stable app domain plus server-side challenge and credential verification; the UI only reports device capability and does not claim biometric login is active.
- Experimental Gemini Live voice test: authenticated Vercel API route mints interaction-scoped ephemeral tokens; the long-lived Gemini API key remains server-side. The voice panel is intentionally labeled as a separate test until the existing Aplite/OpenClaw manager can be reached through a supported synchronous chat API.
- Typed chat is sent to the authenticated server route `/api/zine/chat`; the server validates the Supabase access token and calls Free.ai using a server-side API key. The default model is `qwen7b`; `FREE_AI_MODEL` and `FREE_AI_ALLOWED_MODELS` are server-side settings, and only verified API model IDs should be allowlisted. A successful Vercel build does not prove that the upstream chat API works; test with a real signed-in session.
- Zine's visible identity remains singular. Free.ai and any future model providers are backend engines, not separate assistants shown to the user.
- Voice input/output uses browser speech capabilities and supports Algerian Arabic (`ar-DZ`), Arabic (`ar-SA`), French (`fr-FR`), and English (`en-US`), subject to the voices and speech-recognition support available on the Android browser/device.
- The Services section currently presents the planned directory (on-call pharmacies, blood donation, tourism, jobs, housing, transport, shopping, and restaurants) as in-development information only. No booking, payment, pharmacy availability, or other real-world service is claimed active until a verified data/provider integration is completed.
- No secrets, Supabase service-role keys, or agent tokens are stored in the client.

## Security and integration plan
1. Verify the Aplite/OpenClaw-to-agent-bridge request path.
2. Configure Supabase Auth providers and final redirect URLs; complete passkey/WebAuthn using a stable app domain and server-side verification.
3. Add a server-side authenticated session/API layer; keep bridge tokens on the server only.
4. Connect message send/receive, team task status, and history through that server layer.
5. Test authorization, rate limits, input validation, and owner approvals.
6. Test voice recognition and available Arabic voices on Android; support varies by browser/device.
7. Package for Android only after build and device tests pass.

## Gemini Live preview setup
- Add `GEMINI_API_KEY` as a **Preview-only** environment variable to the `zine-companion-preview` Vercel project. Do not add it to the ZaLoVoice production project or to client-side `VITE_` variables.
- The preview API route `/api/zine/live-session` requires a valid Supabase Auth access token and returns only a short-lived Gemini Live token.
- Gemini Live requires an eligible paid-tier Gemini API key. Audio is streamed directly between the browser and Google using WebRTC; stop the session when finished.
- The app must be served over HTTPS and the user must grant microphone permission.

## Build
Run `npm install`, then `npm run build` from this directory.

A separate Vercel staging deployment is used to validate the standalone app without touching the ZaLoVoice production project.

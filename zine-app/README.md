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
- No agent API calls yet: messages typed here remain local and are not sent to Aplite, Zine, or Supabase.
- No secrets, Supabase service-role keys, or agent tokens are stored in the client.

## Security and integration plan
1. Verify the Aplite/OpenClaw-to-agent-bridge request path.
2. Configure Supabase Auth providers and final redirect URLs; complete passkey/WebAuthn using a stable app domain and server-side verification.
3. Add a server-side authenticated session/API layer; keep bridge tokens on the server only.
4. Connect message send/receive, team task status, and history through that server layer.
5. Test authorization, rate limits, input validation, and owner approvals.
6. Test voice recognition and available Arabic voices on Android; support varies by browser/device.
7. Package for Android only after build and device tests pass.

## Build
Run `npm install`, then `npm run build` from this directory.

A separate Vercel staging deployment is used to validate the standalone app without touching the ZaLoVoice production project.

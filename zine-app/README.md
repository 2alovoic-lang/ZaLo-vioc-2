# Zine Companion App

Standalone mobile-first companion interface for the existing Zine agent.

## Current prototype
- Isolated under `zine-app/`; it does not replace or modify the existing ZaLoVoice app.
- Arabic RTL mobile interface with microphone input (browser speech recognition where supported).
- Browser text-to-speech playback, selectable Arabic/French/English voice locale, and optional auto-speech for future Zine replies.
- Local conversation history and preferences stored in this browser on this device only.
- Team directory for the existing ZaLoVoice roles.
- Installable standalone PWA with root-scoped manifest, icon, and navigation-safe offline fallback.
- No agent API calls yet: messages typed here remain local and are not sent to Aplite, Zine, or Supabase.
- No secrets, Supabase service-role keys, or agent tokens are stored in the client.

## Security and integration plan
1. Verify the Aplite/OpenClaw-to-agent-bridge request path.
2. Add a server-side authenticated session/API layer; keep bridge tokens on the server only.
3. Connect message send/receive, team task status, and history through that server layer.
4. Test authorization, rate limits, input validation, and owner approvals.
5. Test voice recognition and available Arabic voices on Android; support varies by browser/device.
6. Package for Android only after build and device tests pass.

## Build
Run `npm install`, then `npm run build` from this directory.

A GitHub Actions workflow is included to type-check and build this sub-app on matching branch/PR changes. A separate Vercel staging deployment is used to validate the standalone app without touching the ZaLoVoice production project.

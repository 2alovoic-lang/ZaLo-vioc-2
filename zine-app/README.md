# Zine Companion App

Standalone mobile-first companion interface for the existing Zine agent.

## Current stage
- Isolated prototype under `zine-app/`; does not replace or modify ZaLoVoice's existing app.
- Arabic RTL responsive UI, microphone input using browser speech recognition when supported, and browser speech playback for message text.
- Conversation history is stored locally in this browser on this device. It is not synced to Aplite or Supabase.
- Installable PWA shell with a web manifest, app icon, and service worker for shell/offline caching.
- No agent API calls yet. Messages are local UI entries only until the authenticated bridge integration is implemented.
- No secrets, Supabase service-role keys, or agent tokens belong in the client app.

## Security and integration plan
1. Complete and verify the Aplite/OpenClaw-to-agent-bridge request path.
2. Add an authenticated server-side session/API layer; keep bridge tokens on the server only.
3. Connect message send/receive and task history through that server layer.
4. Test authorization, rate limits, input validation, and owner approvals.
5. Test voice recognition/playback on the owner's Android device; browser support and available Arabic voices vary by device.
6. Package for Android (Capacitor or a dedicated native shell) only after the web build and device tests pass.

## Build
Run `npm install`, then `npm run build` from this directory.

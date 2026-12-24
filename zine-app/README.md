# Zine Companion App

Standalone mobile-first companion interface for the existing Zine agent.

## Current stage
- Isolated prototype under `zine-app/`; does not replace or modify ZaLoVoice's existing app.
- Arabic RTL responsive UI, text composer, browser speech recognition input, and speech permission/error states.
- No agent API calls yet. The interface explicitly tells the user that messages are local until the authenticated bridge integration is implemented.
- No secrets, Supabase service-role keys, or agent tokens belong in the client app.

## Next steps
1. Complete and verify the Aplite/OpenClaw-to-agent-bridge request path.
2. Add an authenticated server-side session/API layer; keep bridge tokens on the server only.
3. Connect message send/receive and task history.
4. Add spoken responses and Android packaging (Capacitor or a dedicated native shell).
5. Test on the owner's Android device before any public release.

## Build
Run `npm install`, then `npm run build` from this directory.

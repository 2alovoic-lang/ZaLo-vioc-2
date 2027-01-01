# Zine Companion App

The single mobile-first Zine interface, deployed separately as a preview from `zine-app/`.

## Implemented in this branch
- Arabic RTL, mobile-first PWA interface. Zine is the only user-facing assistant identity.
- Supabase Auth: email/password, password reset, Google OAuth flow, PKCE session and sign-out. OAuth provider setup and redirect allowlisting remain external configuration.
- Authenticated text chat through `/api/zine/chat`. The server validates the Supabase access token and calls Free.ai with a server-side key. The configured model defaults to `qwen7b`; model IDs must be explicitly allowlisted.
- Explicit search requests are routed by the chat API to Free.ai's search endpoint. Provider request/response compatibility and real search quality have not yet passed end-to-end acceptance tests.
- Voice recording is sent to `/api/zine/transcribe`; speech output uses `/api/zine/speak` where configured, with browser speech synthesis as a fallback. Free.ai STT/TTS connectivity and natural Algerian Darija quality have not yet been verified with live provider calls.
- Conversation history is cached locally on the device. The app also attempts authenticated cloud history through `/api/zine/history`, but this requires the staged Supabase migrations to be applied and tested. Those migrations have not been applied to production.
- Service directory entries are informational/in-development only. No real booking, payment, transport, pharmacy availability, or marketplace result is claimed active without a verified integration.
- No provider secret, Supabase service-role key, or agent bridge token is shipped to the browser.

## Not implemented / not verified
- Aplite/OpenClaw is not connected as the chat transport. No undocumented Aplite endpoint is assumed.
- The existing agent bridge is not connected to browser chat or task actions.
- Cloud history is not confirmed until the migrations and authenticated read/write/delete tests pass.
- Free.ai chat, search, STT and TTS have not been end-to-end tested with live requests in this branch.
- Device speech support and Arabic voices vary by Android browser and device; phone acceptance testing is still required.
- No standalone Gemini Live experiment is included; the unused test route and UI were removed to avoid a second voice path and unapproved provider usage.

## Security boundaries
- Provider keys remain server-side.
- Paid providers must not be enabled without explicit owner approval.
- Do not apply Supabase migrations to production without explicit approval.
- Do not deploy this branch to production or publish to Play Store without separate approval.

## Build
Run `npm install`, then `npm run build` from this directory.

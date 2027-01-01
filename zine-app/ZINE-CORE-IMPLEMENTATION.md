# Zine Core — implementation boundary

## Identity and architecture
- Zine is the only user-facing assistant.
- `zine-app/` is the current mobile-first interface and its authenticated API routes.
- Aplite/OpenClaw remains unchanged and is not yet connected as the chat transport. Do not assume undocumented endpoints or overwrite its memory.
- The Supabase `agent-bridge` is a task/log bridge, not a general chat API.

## Current API paths
- `/api/zine/chat`: validates a Supabase access token, then calls Free.ai using the server-only `FREE_AI_API_KEY`. Explicit search phrases use Free.ai's search endpoint. This integration has not passed live end-to-end acceptance tests.
- `/api/zine/transcribe` and `/api/zine/speak`: authenticated Free.ai speech endpoints. Live provider connectivity and Algerian Darija quality are not yet verified.
- `/api/zine/history`: authenticated Supabase conversation history. It depends on the staged migrations in `supabase/migrations/`; the migrations have not been applied to production and cloud history is not yet confirmed.
- `/api/zine/health`: checks presence of configuration only; it does not prove provider connectivity or database readiness.

## Current limitations
- No Aplite chat adapter, task execution bridge, or external marketplace/booking integration is active.
- Planned services shown in the UI are not live services.
- Local conversation caching is active; cloud history remains conditional on the required schema and acceptance tests.
- No paid provider should be enabled without explicit owner approval. Do not consume external provider quota during tests without explicit consent.

## Safe rollout
1. Verify the preview build and authenticated API behavior without sending paid/provider requests.
2. Apply memory migrations only to a separate staging database after explicit confirmation; never to production without approval.
3. Obtain explicit approval before live Free.ai chat/search/STT/TTS tests that may consume quota.
4. Verify Aplite integration only through a documented, authenticated interface.
5. Test voice, history, search source links and failure handling on an Android device.
6. Keep production deployment and Play Store release separate and approval-gated.

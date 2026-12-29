# Zine Core — implementation boundary

## Identity and compatibility
- Zine remains the only user-facing assistant identity.
- The existing Aplite/OpenClaw agent remains the source of truth for its current identity and memory until a verified migration/import is available.
- No undocumented Aplite HTTP chat endpoint is assumed. The Aplite adapter stays unavailable until a supported interface and authentication flow are confirmed.
- The existing `agent-bridge` is a task/log bridge, not a general chat API. It must not be treated as a chat transport.

## Core layers
1. Zine Android/PWA client: text, device speech recognition, text-to-speech, image/file capture.
2. Authenticated Zine Core API: validates Supabase Auth, applies rate limits, selects a provider server-side, and normalizes responses.
3. Central Supabase memory: conversations, messages, and owner-scoped memory items. The initial schema is in `supabase/migrations/`.
4. Provider adapters: OpenAI, Gemini, Claude, DeepSeek, and Aplite when a supported adapter is verified.
5. Tools: task bridge, search, files, and approved actions with explicit authorization boundaries.

## Provider policy
- All providers are disabled by default.
- No billable provider can run unless paid usage has been explicitly approved in server-side configuration.
- The browser must never choose a provider, receive provider credentials, or call provider APIs directly for normal chat.
- The router foundation is in `src/core/providerRouter.ts`; server adapters are not yet enabled.

## Safe rollout sequence
1. Review this branch and the existing Supabase Auth/RLS configuration.
2. Apply the memory migration only to a separate staging database after explicit confirmation.
3. Implement authenticated chat API and one approved provider adapter, initially using a non-billable/test mode if the provider supports it.
4. Add provider failover, quotas, request limits, audit logs, and memory retrieval/write tests.
5. Verify Aplite integration independently; never overwrite the existing agent memory.
6. Run Android device tests, then create a preview build. Production deployment and Play Store release require separate approval.

## Current status
This branch contains the provider-selection foundation and a proposed owner-scoped memory schema. It does not yet connect chat messages to a model, does not migrate Aplite memory, does not activate billing, and has not been deployed.

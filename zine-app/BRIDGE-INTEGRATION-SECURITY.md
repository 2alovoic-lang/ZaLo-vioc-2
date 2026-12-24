# Zine bridge integration — security gate

## Current verified state
- The standalone Vite app builds successfully on Vercel Staging.
- The browser app stores only local conversation history and preferences.
- Supabase `agent-bridge` is an active server-side function using per-agent tokens and service-role access on the server.
- The browser must never receive `BRIDGE_OWNER_TOKEN`, `BRIDGE_APLITE_TOKEN`, `BRIDGE_CHATGPT_TOKEN`, a Supabase service-role key, or any equivalent credential.

## Required production-safe topology
```
Android/PWA
   | authenticated user session (short-lived)
   v
Zine app server API (Vercel server function)
   | validates user session, authorization, origin, rate limit
   | injects bridge token from server-only environment
   v
Supabase Edge Function: agent-bridge
   | validates X-Agent-Token and derives actor
   v
private.agent_bridge_* via restricted RPC
```

## Do not implement until all prerequisites exist
1. Choose and configure a real owner sign-in method for the app (Supabase Auth or another trusted identity provider).
2. Decide how the owner account is provisioned and recovered. Do not accept a user ID or role supplied by the browser as proof of identity.
3. Configure a dedicated Vercel server-only environment variable for the owner bridge token. Never use a `VITE_*` variable.
4. Add server-side session verification, strict action allowlists, payload limits, rate limiting, and audit logging.
5. Test that unauthenticated callers cannot create tasks, read tasks, or access logs.
6. Only then connect message and task actions to the existing bridge.

## Current deliberate limitation
No bridge token is bundled in the PWA, and no browser-to-bridge calls are made. The UI must continue to say that messages are local until the authenticated server path is implemented and tested. Do not weaken the existing bridge's authentication or expose its secrets to make the UI appear connected.

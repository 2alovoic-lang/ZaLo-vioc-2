# Zine bridge integration — security gate

## Current verified boundaries
- The Zine preview uses Supabase Auth and authenticated Vercel API routes for chat, speech and history.
- Chat and speech routes call Free.ai using server-side credentials; live provider connectivity and quota behavior have not yet been acceptance-tested.
- The history route depends on the migrations in `supabase/migrations/`. These migrations have not been applied to production; cloud persistence is not yet confirmed.
- The browser does not call the agent bridge and must never receive `BRIDGE_OWNER_TOKEN`, `BRIDGE_APLITE_TOKEN`, `BRIDGE_CHATGPT_TOKEN`, a Supabase service-role key, or equivalent credentials.
- Aplite/OpenClaw remains unchanged and is not a chat transport for this app yet.

## Required topology before bridge activation
```
Android/PWA
   | authenticated Supabase session
   v
Zine server API
   | verifies identity, owner permissions, allowlisted action and limits
   | injects server-only bridge token
   v
Supabase Edge Function: agent-bridge
   | validates X-Agent-Token and derives actor
   v
private agent bridge tables via restricted RPC
```

## Preconditions
1. Confirm owner identity and account recovery.
2. Configure a dedicated server-only bridge token in the preview environment; never use a `VITE_*` variable.
3. Enforce strict action allowlists, payload limits, rate limits, audit logging and owner approval.
4. Test that unauthenticated users cannot create tasks, read tasks or access logs.
5. Verify the bridge interface and permissions without changing Aplite/OpenClaw.
6. Keep bridge integration disabled until the checks above pass.

No bridge token is bundled in the PWA, and no browser-to-bridge calls are currently made. Do not weaken bridge authentication or expose secrets to make the UI appear connected.

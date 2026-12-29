/**
 * Zine Core provider routing contract.
 *
 * This module deliberately contains no API keys and no provider SDK calls.
 * Provider adapters are registered by the server only after their credentials,
 * billing mode, and permission policy have been verified.
 */
export type ProviderId = "openai" | "gemini" | "claude" | "deepseek" | "aplite";

export type ProviderCapability =
  | "text"
  | "vision"
  | "audio_input"
  | "audio_output"
  | "tool_calling";

export interface ProviderPolicy {
  /** Paid providers must remain false until the owner explicitly enables them. */
  enabled: boolean;
  /** Free quota/credit-backed providers may be selected only when this is true. */
  freeTierAllowed: boolean;
  /** True only after the owner explicitly approves billable usage. */
  paidUsageApproved: boolean;
  /** Optional hard ceiling enforced by the server adapter, never by the client. */
  maxCostPerRequestUsd?: number;
}

export interface ProviderDescriptor {
  id: ProviderId;
  label: string;
  capabilities: ReadonlySet<ProviderCapability>;
  policy: ProviderPolicy;
  priority: number;
}

export interface ProviderRequest {
  capability: ProviderCapability;
  preferred?: ProviderId[];
  excluded?: ProviderId[];
}

export type ProviderSelection =
  | { ok: true; provider: ProviderDescriptor }
  | {
      ok: false;
      reason:
        | "no_provider_registered"
        | "no_enabled_provider"
        | "capability_unavailable";
    };

function isEligible(provider: ProviderDescriptor): boolean {
  if (!provider.policy.enabled) return false;
  if (!provider.policy.freeTierAllowed && !provider.policy.paidUsageApproved) {
    return false;
  }
  return true;
}

/**
 * Deterministic, policy-first selection. Provider names never become separate
 * user-facing assistant identities; every response is presented as Zine.
 */
export function selectProvider(
  providers: readonly ProviderDescriptor[],
  request: ProviderRequest,
): ProviderSelection {
  if (providers.length === 0) {
    return { ok: false, reason: "no_provider_registered" };
  }

  const excluded = new Set(request.excluded ?? []);
  const preferred = request.preferred ?? [];

  const eligible = providers.filter(
    (provider) =>
      !excluded.has(provider.id) &&
      isEligible(provider) &&
      provider.capabilities.has(request.capability),
  );

  if (eligible.length === 0) {
    const enabled = providers.some(
      (provider) => !excluded.has(provider.id) && isEligible(provider),
    );
    return {
      ok: false,
      reason: enabled ? "capability_unavailable" : "no_enabled_provider",
    };
  }

  eligible.sort((a, b) => {
    const aPreference = preferred.indexOf(a.id);
    const bPreference = preferred.indexOf(b.id);
    const aRank = aPreference < 0 ? Number.MAX_SAFE_INTEGER : aPreference;
    const bRank = bPreference < 0 ? Number.MAX_SAFE_INTEGER : bPreference;
    return aRank - bRank || a.priority - b.priority;
  });

  return { ok: true, provider: eligible[0] };
}

/** Safe starter policy: no paid service can be selected without approval. */
export const DEFAULT_PROVIDER_POLICY: Readonly<ProviderPolicy> = Object.freeze({
  enabled: false,
  freeTierAllowed: false,
  paidUsageApproved: false,
});

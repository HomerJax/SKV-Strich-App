export const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
export type CampaignParams = Partial<Record<(typeof CAMPAIGN_KEYS)[number], string>>;

export function normalizeCampaign(input: Record<string, unknown>): CampaignParams {
  const clean: CampaignParams = {};
  for (const key of CAMPAIGN_KEYS) {
    const value = input[key];
    if (typeof value === "string" && /^[a-zA-Z0-9._-]{1,120}$/.test(value)) clean[key] = value;
  }
  return clean;
}

export function teamSignupHref(input: Record<string, unknown> = {}) {
  const params = new URLSearchParams({ next: "/club-setup" });
  for (const [key, value] of Object.entries(normalizeCampaign(input))) params.set(key, value);
  return `/signup?${params.toString()}`;
}

// Fixed product analytics vocabulary. Never record DOM text, form values or messages.
export const INTERACTION_EVENTS = [
  "popup_view", "popup_hidden", "popup_action", "recap_card_view",
  "recap_all_cards_viewed", "recap_end_reached", "recap_badge_view",
  "export_started", "export_ready", "export_failed", "export_cancelled",
  "share_requested", "share_returned", "share_cancelled", "share_failed",
  "download_requested", "feature_action"
] as const;
export type InteractionEvent = typeof INTERACTION_EVENTS[number];
const eventSet = new Set<string>(INTERACTION_EVENTS);
export function isInteractionEvent(value: unknown): value is InteractionEvent {
  return typeof value === "string" && eventSet.has(value);
}
const ids = /^[a-z][a-z0-9_]{1,63}$/;
export function cleanInteractionMetadata(value: unknown): Record<string, string | number> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.feature !== "string" || !ids.test(raw.feature)) return null;
  const clean: Record<string, string | number> = {feature: raw.feature};
  for (const key of ["action", "card", "format", "platform", "app_mode"] as const) {
    const v = raw[key];
    if (typeof v === "string" && ids.test(v)) clean[key] = v;
  }
  for (const key of ["position", "total", "year"] as const) {
    const v = raw[key];
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3000) clean[key] = v;
  }
  return clean;
}

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/send-push";
import {
  getStripeSubscription,
  getStripeSubscriptionSnapshot,
  verifyStripeWebhookSignature,
  type StripeWebhookEvent,
} from "@/lib/billing/stripe";

type BillingPatch = {
  club_id: string;
  plan_key?: "pro_monthly" | "pro_yearly";
  status: "active" | "expired" | "cancelled";
  trial_ends_at?: null;
  pro_ends_at: string | null;
  billing_note: string;
  billing_provider: "stripe";
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  cancel_at_period_end: boolean;
  updated_at: string;
};

function getExpandableId(value: unknown) {
  if (typeof value === "string") return value;
  if (
    value &&
    typeof value === "object" &&
    "id" in value &&
    typeof (value as { id?: unknown }).id === "string"
  ) {
    return (value as { id: string }).id;
  }
  return null;
}

function getMetadata(object: Record<string, unknown>) {
  const metadata = object.metadata;
  return metadata && typeof metadata === "object"
    ? (metadata as Record<string, string>)
    : {};
}

async function resolveClubId(input: {
  explicitClubId?: string | null;
  subscriptionId?: string | null;
  customerId?: string | null;
}) {
  if (input.explicitClubId) return input.explicitClubId;

  const admin = createAdminClient();

  if (input.subscriptionId) {
    const { data } = await admin
      .from("club_billing")
      .select("club_id")
      .eq("stripe_subscription_id", input.subscriptionId)
      .maybeSingle<{ club_id: string }>();

    if (data?.club_id) return data.club_id;
  }

  if (input.customerId) {
    const { data } = await admin
      .from("club_billing")
      .select("club_id")
      .eq("stripe_customer_id", input.customerId)
      .maybeSingle<{ club_id: string }>();

    if (data?.club_id) return data.club_id;
  }

  return null;
}

async function syncSubscription(
  rawSubscription: Record<string, unknown>,
  eventType: string,
  explicitClubId?: string | null,
) {
  const subscriptionId =
    typeof rawSubscription.id === "string" ? rawSubscription.id : null;

  if (!subscriptionId) {
    throw new Error("Stripe subscription event without subscription id.");
  }

  const subscription =
    "items" in rawSubscription
      ? (rawSubscription as Parameters<typeof getStripeSubscriptionSnapshot>[0])
      : await getStripeSubscription(subscriptionId);

  const snapshot = getStripeSubscriptionSnapshot(subscription);
  const clubId = await resolveClubId({
    explicitClubId: explicitClubId ?? snapshot.clubId,
    subscriptionId: snapshot.subscriptionId,
    customerId: snapshot.customerId,
  });

  if (!clubId) {
    throw new Error(`Could not resolve club for Stripe subscription ${snapshot.subscriptionId}.`);
  }

  const activeStatuses = new Set(["active", "trialing", "past_due"]);
  const isCancelled =
    eventType === "customer.subscription.deleted" ||
    snapshot.stripeStatus === "canceled";
  const appStatus: BillingPatch["status"] = isCancelled
    ? "cancelled"
    : activeStatuses.has(snapshot.stripeStatus)
      ? "active"
      : "expired";

  const planKey = snapshot.planKey;
  if (!planKey) {
    throw new Error(`Unknown Stripe price for subscription ${snapshot.subscriptionId}.`);
  }

  const patch: BillingPatch = {
    club_id: clubId,
    plan_key: planKey,
    status: appStatus,
    trial_ends_at: null,
    pro_ends_at:
      appStatus === "active"
        ? snapshot.periodEnd
        : new Date().toISOString(),
    billing_note:
      appStatus === "active"
        ? snapshot.cancelAtPeriodEnd
          ? "Stripe-Abo aktiv · Kündigung zum Periodenende vorgemerkt."
          : "Stripe-Abo aktiv."
        : appStatus === "cancelled"
          ? "Stripe-Abo beendet."
          : `Stripe-Abo nicht aktiv (${snapshot.stripeStatus}).`,
    billing_provider: "stripe",
    stripe_customer_id: snapshot.customerId,
    stripe_subscription_id: snapshot.subscriptionId,
    stripe_price_id: snapshot.priceId,
    cancel_at_period_end: snapshot.cancelAtPeriodEnd,
    updated_at: new Date().toISOString(),
  };

  const admin = createAdminClient();
  const { error } = await admin.from("club_billing").upsert(patch, {
    onConflict: "club_id",
  });

  if (error) {
    throw new Error(`Failed to sync Stripe subscription: ${error.message}`);
  }
}

// Only confirmed, non-zero live checkout payments trigger the operator alert.
// The existing unique notification key also deduplicates Stripe webhook retries.
async function notifyPowerUserOfPayment(object: Record<string, unknown>, clubId: string, subscriptionId: string) {
  if (process.env.VERCEL_ENV !== "production" || object.livemode !== true || object.payment_status !== "paid") return;
  const amount = object.amount_total;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0 || object.currency !== "eur") return;
  const db = createAdminClient();
  const [{ data: roles, error: roleError }, { data: club, error: clubError }] = await Promise.all([
    db.from("user_roles").select("user_id").eq("is_power_user", true),
    db.from("clubs").select("name,display_name").eq("id", clubId).maybeSingle(),
  ]);
  if (roleError || clubError) throw new Error("Could not load billing alert recipients or club");
  const title = "🎉 Ein neues zahlendes PRO-Team!";
  const price = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(amount / 100);
  const plan = getMetadata(object).plan_key;
  const label = plan === "pro_yearly" ? "Jahresabo" : plan === "pro_monthly" ? "Monatsabo" : "PRO-Abo";
  const body = `${club?.display_name || club?.name || "Ein Team"} · ${label} · ${price} bezahlt.`;
  for (const role of roles ?? []) {
    const { error } = await db.from("user_notifications").insert({
      user_id: role.user_id, club_id: clubId, type: "club_announcement",
      title, body, cta_href: "/power-user/pricing", cta_label: "PRO-Übersicht",
      dedupe_key: `stripe_paid_checkout:${subscriptionId}:${role.user_id}`,
    });
    if (error?.code === "23505") continue;
    if (error) throw new Error("Could not record paid checkout alert");
    try {
      const result = await sendPushToUsers({ userIds: [role.user_id], title, body, url: "/power-user/pricing" });
      if (!result.sent) console.warn("Paid checkout alert stored; no push delivered", { failed: result.failed });
    } catch (error) {
      // The in-app record survives a push outage. Do not retry the charge or
      // fail the billing webhook because of an optional notification.
      console.error("Paid checkout push failed", error);
    }
  }
}

async function handleCheckoutCompleted(
  object: Record<string, unknown>,
  eventType: string,
) {
  if (object.mode !== "subscription") {
    throw new Error("Stripe checkout event is not a subscription.");
  }

  const paymentStatus = object.payment_status;
  if (paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    // Checkout can complete before a delayed payment is settled. Wait for the
    // async payment event or the subscription's active update before granting Pro.
    return;
  }

  const metadata = getMetadata(object);
  const clubId =
    metadata.club_id ||
    (typeof object.client_reference_id === "string"
      ? object.client_reference_id
      : null);

  const subscriptionId = getExpandableId(object.subscription);
  const customerId = getExpandableId(object.customer);

  if (!clubId) {
    throw new Error("Stripe checkout completed without club id.");
  }

  if (!subscriptionId) {
    throw new Error("Stripe subscription checkout completed without subscription id.");
  }

  await syncSubscription(
    { id: subscriptionId, customer: customerId },
    eventType,
    clubId,
  );

  try {
    await notifyPowerUserOfPayment(object, clubId, subscriptionId);
  } catch (error) {
    console.error("Paid checkout alert failed", error);
  }
}

async function handleEvent(event: StripeWebhookEvent) {
  const object = event.data.object;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await handleCheckoutCompleted(object, event.type);
      break;

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(object, event.type);
      break;

    default:
      break;
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  let event: StripeWebhookEvent;
  try {
    event = verifyStripeWebhookSignature(
      rawBody,
      request.headers.get("stripe-signature"),
    );
  } catch (error) {
    console.error("stripe webhook signature rejected:", error);
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  try {
    await handleEvent(event);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("stripe webhook processing failed:", {
      eventId: event.id,
      eventType: event.type,
      error,
    });
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}

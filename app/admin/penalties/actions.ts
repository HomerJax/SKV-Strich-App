"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { parseEuroToCents } from "@/lib/cashbox/money";
import { getServerI18n } from "@/lib/i18n/server";
import { isPenaltyWorkflowClub } from "@/lib/cashbox/pilot-structure";
import { getClubBillingAccess } from "@/lib/billing/club-billing";

async function ctx() {
  const access = await requireCashboxAccess({ manage: true });
  return {
    ...access,
    supabase: createAdminClient(),
  };
}

function url(params: Record<string, string>, tab = "penalties") {
  return `/admin/penalties?${new URLSearchParams({ tab, ...params })}`;
}

function addDaysIso(days: number | null) {
  if (!days || days < 1) return null;
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function refresh() {
  revalidatePath("/admin/penalties");
  revalidatePath("/mannschaftskasse");
  revalidatePath("/home");
}

async function reverseCashTransaction(params: {
  supabase: ReturnType<typeof createAdminClient>;
  clubId: string;
  transactionId: number;
  userId: string;
  penaltyId: number;
}) {
  const { supabase, clubId, transactionId, userId, penaltyId } = params;
  const { data: original, error: originalError } = await supabase
    .from("cash_transactions")
    .select("id,amount_cents,category,title")
    .eq("club_id", clubId)
    .eq("id", transactionId)
    .maybeSingle<{
      id: number;
      amount_cents: number;
      category: string;
      title: string;
    }>();

  if (originalError) throw new Error(originalError.message);
  if (!original) return;

  const { data: existingReversal, error: reversalCheckError } = await supabase
    .from("cash_transactions")
    .select("id")
    .eq("club_id", clubId)
    .eq("reversed_transaction_id", transactionId)
    .maybeSingle<{ id: number }>();

  if (reversalCheckError) throw new Error(reversalCheckError.message);
  if (existingReversal) return;

  const { error } = await supabase.from("cash_transactions").insert({
    club_id: clubId,
    amount_cents: -original.amount_cents,
    kind: "reversal",
    category: original.category,
    title: `Storno: ${original.title}`,
    source_type: "penalty_reversal",
    source_id: penaltyId,
    source_key: `penalty:${penaltyId}:reversal:${Date.now()}`,
    reversed_transaction_id: transactionId,
    created_by: userId,
  });

  if (error) throw new Error(error.message);
}

export async function addPenaltyAction(formData: FormData) {
  const { t } = await getServerI18n();
  const { supabase, clubId } = await ctx();
  const playerId = Number(String(formData.get("player_id") ?? ""));

  if (!Number.isFinite(playerId)) {
    redirect(url({ error: t("cashAction.playerRequired") }));
  }

  const { data: player } = await supabase
    .from("players")
    .select("id")
    .eq("club_id", clubId)
    .eq("id", playerId)
    .eq("is_active", true)
    .maybeSingle();

  if (!player) {
    redirect(url({ error: t("cashAction.playerNotFound") }));
  }

  const billingAccess = await getClubBillingAccess(supabase, clubId);
  const presetKey = String(formData.get("preset") ?? "").trim();
  const { data: preset } = presetKey
    ? await supabase
        .from("penalty_rules")
        .select("reason,type,value,escalation_after_days,escalation_value")
        .eq("club_id", clubId)
        .eq("rule_key", presetKey)
        .eq("enabled", true)
        .maybeSingle()
    : { data: null };

  const reason =
    (preset?.reason ?? String(formData.get("reason") ?? "").trim()) || null;
  const typeRaw = preset?.type ?? String(formData.get("type") ?? "beer");
  const type: "beer" | "money" | "custom" =
    typeRaw === "money" || typeRaw === "custom" ? typeRaw : "beer";
  const value =
    (preset?.value ?? String(formData.get("value") ?? "").trim()) || null;

  if (!reason || !value) {
    redirect(url({ error: t("cashAction.reasonValueRequired") }));
  }

  const dueRaw = billingAccess.isPro ? String(formData.get("due_date") ?? "").trim() : "";
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const escalationDays = billingAccess.isPro
    ? preset?.escalation_after_days ?? (type === "beer" ? 28 : null)
    : null;
  const escalationValue = billingAccess.isPro
    ? preset?.escalation_value ?? (type === "beer" ? "+ 1 Sechserträger" : null)
    : null;

  const { data:createdPenalty,error } = await supabase.from("penalties").insert({
    club_id: clubId,
    player_id: playerId,
    reason,
    type,
    value,
    due_date: dueRaw || addDaysIso(escalationDays),
    notes,
    escalation_after_days: escalationDays,
    escalation_value: escalationValue,
  }).select("id").single();

  if (error || !createdPenalty) redirect(url({ error: error?.message||"Strafe konnte nicht erstellt werden." }));
  if (clubId === "12f0d9fe-9a79-4ea9-b8e9-c9d2cbba7c60" && presetKey && preset) {
    const { error:originError }=await supabase.from("pilot_penalty_rule_origins")
      .insert({club_id:clubId,penalty_id:createdPenalty.id,rule_key:presetKey});
    if(originError){
      // Do not create a catalog penalty without the matching wheel rule.
      await supabase.from("penalties").delete().eq("id",createdPenalty.id).eq("club_id",clubId);
      redirect(url({error:"Strafenkatalog-Zuordnung konnte nicht gespeichert werden."}));
    }
  }

  refresh();
  redirect(url({ saved: "1" }));
}

export async function savePenaltyRuleAction(formData: FormData) {
  const { t } = await getServerI18n();
  const { supabase, clubId } = await ctx();
  const billingAccess = await getClubBillingAccess(supabase, clubId);
  const ruleKey = String(formData.get("rule_key") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const value = String(formData.get("value") ?? "").trim();
  const typeRaw = String(formData.get("type") ?? "beer");
  const type =
    typeRaw === "money" || typeRaw === "custom" ? typeRaw : "beer";
  const daysRaw = billingAccess.isPro ? String(formData.get("escalation_after_days") ?? "").trim() : "";
  const days = daysRaw ? Math.max(1, Number(daysRaw)) : null;
  const escalationValue =
    String(formData.get("escalation_value") ?? "").trim() || null;
  const enabled = formData.get("enabled") === "on";
  if (!billingAccess.isPro && enabled) {
    const {count,error}=await supabase.from("penalty_rules").select("rule_key",{count:"exact",head:true}).eq("club_id",clubId).eq("enabled",true).neq("rule_key",ruleKey);
    if(error || (count??0)>=3) redirect(url({error:"Free erlaubt drei aktive Kabinenregeln."},"rules"));
  }

  if (
    !ruleKey ||
    !label ||
    !reason ||
    !value ||
    (daysRaw && !Number.isFinite(days))
  ) {
    redirect(url({ error: t("cashAction.ruleIncomplete") }, "rules"));
  }

  const { error } = await supabase
    .from("penalty_rules")
    .update({
      label,
      reason,
      type,
      value,
      enabled,
      ...(billingAccess.isPro ? {escalation_after_days: days, escalation_value: days ? escalationValue : null} : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("club_id", clubId)
    .eq("rule_key", ruleKey);

  if (error) redirect(url({ error: error.message }, "rules"));

  refresh();
  redirect(url({ saved: "1" }, "rules"));
}

async function change(
  formData: FormData,
  mode: "resolve" | "reopen" | "delete",
) {
  const { t } = await getServerI18n();
  const { supabase, clubId, user } = await ctx();
  // The pilot uses one atomic, audited settlement path. Prevent the legacy
  // resolve/reopen/delete handlers from bypassing cashier confirmation.
  if (isPenaltyWorkflowClub(clubId)) {
    redirect("/mannschaftskasse/strafen");
  }
  const id = Number(String(formData.get("penalty_id") ?? ""));

  if (!Number.isFinite(id)) {
    redirect(url({ error: t("cashAction.invalidFbzg") }));
  }

  const { data: penalty, error: penaltyError } = await supabase
    .from("penalties")
    .select("id,reason,type,value,resolved_at,cash_transaction_id")
    .eq("id", id)
    .eq("club_id", clubId)
    .maybeSingle<{
      id: number;
      reason: string | null;
      type: "beer" | "money" | "custom";
      value: string | null;
      resolved_at: string | null;
      cash_transaction_id: number | null;
    }>();

  if (penaltyError || !penalty) {
    redirect(url({ error: penaltyError?.message ?? t("cashAction.fbzgNotFound") }));
  }

  if (mode === "resolve" && penalty.resolved_at) {
    redirect(url({ saved: "1" }));
  }

  try {
    if (mode === "resolve") {
      let transactionId: number | null = null;
      const amountCents =
        penalty.type === "money" ? parseEuroToCents(penalty.value) : null;

      if (amountCents && amountCents > 0) {
        const { data: transaction, error: transactionError } = await supabase
          .from("cash_transactions")
          .insert({
            club_id: clubId,
            amount_cents: amountCents,
            kind: "income",
            category: "Strafen",
            title: penalty.reason || "FBZG-Geldbeitrag",
            source_type: "penalty",
            source_id: penalty.id,
            source_key: `penalty:${penalty.id}:payment:${Date.now()}`,
            created_by: user.id,
          })
          .select("id")
          .single<{ id: number }>();

        if (transactionError || !transaction) {
          throw new Error(
            transactionError?.message ?? t("cashAction.paymentFailed"),
          );
        }
        transactionId = transaction.id;
      }

      const { error } = await supabase
        .from("penalties")
        .update({
          resolved_at: new Date().toISOString(),
          cash_transaction_id: transactionId,
        })
        .eq("id", id)
        .eq("club_id", clubId);

      if (error) throw new Error(error.message);
    }

    if (mode === "reopen") {
      if (penalty.cash_transaction_id) {
        await reverseCashTransaction({
          supabase,
          clubId,
          transactionId: penalty.cash_transaction_id,
          userId: user.id,
          penaltyId: penalty.id,
        });
      }

      const { error } = await supabase
        .from("penalties")
        .update({
          resolved_at: null,
          cash_transaction_id: null,
        })
        .eq("id", id)
        .eq("club_id", clubId);

      if (error) throw new Error(error.message);
    }

    if (mode === "delete") {
      if (penalty.cash_transaction_id) {
        await reverseCashTransaction({
          supabase,
          clubId,
          transactionId: penalty.cash_transaction_id,
          userId: user.id,
          penaltyId: penalty.id,
        });
      }

      const { error } = await supabase
        .from("penalties")
        .delete()
        .eq("id", id)
        .eq("club_id", clubId);

      if (error) throw new Error(error.message);
    }
  } catch (error) {
    redirect(
      url({
        error:
          error instanceof Error ? error.message : t("cashAction.actionFailed"),
      }),
    );
  }

  refresh();
  redirect(url({ saved: "1" }));
}

export async function resolvePenaltyAction(formData: FormData) {
  return change(formData, "resolve");
}

export async function reopenPenaltyAction(formData: FormData) {
  return change(formData, "reopen");
}

export async function deletePenaltyAction(formData: FormData) {
  return change(formData, "delete");
}

/** Pilot catalog additions. Existing catalog editing is handled separately. */
export async function createPilotPenaltyRuleAction(formData:FormData){
  const {supabase,clubId}=await ctx();
  const billing=await getClubBillingAccess(supabase,clubId);
  if(!billing.isPro){const {count,error}=await supabase.from("penalty_rules").select("rule_key",{count:"exact",head:true}).eq("club_id",clubId).eq("enabled",true);if(error||(count??0)>=3)redirect(url({error:"Free erlaubt drei aktive Kabinenregeln."},"rules"));}
  const rule_key=String(formData.get("rule_key")??"").trim();
  const label=String(formData.get("label")??"").trim();
  const reason=String(formData.get("reason")??"").trim();
  const value=String(formData.get("value")??"").trim();
  const raw=String(formData.get("type")??"");
  const type=raw==="money"||raw==="beer"||raw==="custom"?raw:null;
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(rule_key)||label.length<2||label.length>80||
    reason.length<2||reason.length>150||value.length<1||value.length>100||!type){
    redirect(url({error:"Katalogeintrag unvollständig."},"rules"));
  }
  const {error}=await supabase.from("penalty_rules").insert({
    club_id:clubId,rule_key,label,reason,type,value,enabled:true,sort_order:100,
  });
  if(error)redirect(url({error:"Katalogeintrag konnte nicht gespeichert werden (Schlüssel bereits vorhanden?)."},"rules"));
  refresh();
  redirect(url({saved:"1"},"rules"));
}

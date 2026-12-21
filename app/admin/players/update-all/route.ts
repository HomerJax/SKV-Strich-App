import { NextRequest, NextResponse } from "next/server";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthContext } from "@/lib/auth/context";
import { AUTH_ROUTES } from "@/lib/auth/routes";
import { canManageClub } from "@/lib/auth/access";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { FREE_BALANCE_GROUP_LIMIT } from "@/lib/billing/product-limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExistingPlayer = {
  id: number;
  name: string;
  category_key: string | null;
  strength: number | null;
  balance_group: string | null;
};

function toText(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function toNullableText(value: FormDataEntryValue | null) {
  const text = toText(value);
  return text.length ? text : null;
}

function toBool(value: FormDataEntryValue | null) {
  return toText(value) === "1";
}

function redirectToAdminPlayers(request: NextRequest, params: Record<string, string>) {
  const url = new URL("/admin/players", request.url);

  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return NextResponse.redirect(url, { status: 303 });
}

async function requireAdminClubContext() {
  const ctx = await getAuthContext();

  if (!ctx.user) return { error: "login" as const };
  if (!ctx.player && !ctx.isPowerUser) return { error: "onboarding" as const };
  if (!ctx.activeClubId) return { error: "select_club" as const };

  const membership =
    ctx.memberships.find((item) => item.club_id === ctx.activeClubId) ??
    (ctx.isPowerUser ? { club_id: ctx.activeClubId, role: "power_user" } : null);

  if (!canManageClub({ isPowerUser: ctx.isPowerUser, role: membership?.role ?? null })) {
    return { error: "unauthorized" as const };
  }

  return { clubId: ctx.activeClubId, userId: ctx.user.id };
}

export async function POST(request: NextRequest) {
  const { t } = await getServerI18n();

  try {
    const access = await requireAdminClubContext();

    if ("error" in access) {
      if (access.error === "login") {
        return NextResponse.redirect(new URL(AUTH_ROUTES.login, request.url), { status: 303 });
      }
      if (access.error === "onboarding") {
        return NextResponse.redirect(new URL(AUTH_ROUTES.onboarding, request.url), { status: 303 });
      }
      if (access.error === "select_club") {
        return NextResponse.redirect(new URL(AUTH_ROUTES.selectClub, request.url), { status: 303 });
      }
      return NextResponse.redirect(new URL(AUTH_ROUTES.dashboard, request.url), { status: 303 });
    }

    const formData = await request.formData();
    const submittedPlayerIds = formData
      .getAll("player_id")
      .map((value) => Number(toText(value)))
      .filter((value) => Number.isFinite(value) && value > 0);

    const selected = toText(formData.get("save_player_id"));
    const playerIds = selected ? submittedPlayerIds.filter(id => String(id) === selected) : submittedPlayerIds;

    if (playerIds.length === 0) {
      return redirectToAdminPlayers(request, {
        error: t("adminPlayer.noneToSave"),
      });
    }

    const supabase = await createClient();
    const { data: existingPlayers, error: existingError } = await createAdminClient()
      .from("players")
      .select("id, name, category_key, strength, balance_group")
      .eq("club_id", access.clubId)
      .in("id", playerIds);

    if (existingError || (existingPlayers ?? []).length !== playerIds.length) {
      return redirectToAdminPlayers(request, {
        error: t("adminPlayer.squadCheckFailed"),
      });
    }

    const existingById = new Map(
      ((existingPlayers ?? []) as ExistingPlayer[]).map((player) => [player.id, player])
    );
    const seenEmails = new Map<string, number>();

    const updates = playerIds.map((playerId) => {
      const existing = existingById.get(playerId);
      if (!existing) throw new Error(t("adminPlayer.notFound"));

      const firstName = toNullableText(formData.get(`first_name_${playerId}`));
      const lastName = toNullableText(formData.get(`last_name_${playerId}`));
      const nickname = toNullableText(formData.get(`nickname_${playerId}`));
      const rawEmail = toNullableText(formData.get(`email_${playerId}`));
      const email = rawEmail ? rawEmail.toLowerCase() : null;
      const rosterRoleRaw = toNullableText(formData.get(`roster_role_${playerId}`));

      if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) {
        throw new Error("Ungültige E-Mail-Adresse.");
      }
      if (email) {
        const existingPlayerId = seenEmails.get(email);
        if (existingPlayerId && existingPlayerId !== playerId) {
          throw new Error(t("adminPlayer.duplicateEmail", { email }));
        }
        seenEmails.set(email, playerId);
      }

      const displayName = [firstName, lastName].filter(Boolean).join(" ").trim();
      const payload: Record<string, unknown> = {
        first_name: firstName,
        last_name: lastName,
        nickname,
        email,
        preferred_position: toNullableText(
          formData.get(`preferred_position_${playerId}`)
        ),
        balance_group: toNullableText(formData.get(`balance_group_${playerId}`)),
        roster_role: rosterRoleRaw === "staff" ? "staff" : "player",
        is_active: toBool(formData.get(`is_active_${playerId}`)),
        is_guest: toBool(formData.get(`is_guest_${playerId}`)),
        name: displayName || nickname || existing.name,
      };

      const categoryField = `category_key_${playerId}`;
      payload.category_key = formData.has(categoryField)
        ? toNullableText(formData.get(categoryField))
        : existing.category_key;

      const strengthField = `strength_${playerId}`;
      if (formData.has(strengthField)) {
        const strengthRaw = toNullableText(formData.get(strengthField));
        const parsedStrength = strengthRaw ? Number(strengthRaw) : null;
        payload.strength =
          parsedStrength != null && Number.isFinite(parsedStrength)
            ? parsedStrength
            : null;
      } else {
        payload.strength = existing.strength;
      }

      return { playerId, payload, oldBalanceGroup: existing.balance_group };
    });

    const billingAccess = await getClubBillingAccess(supabase, access.clubId);
    if (selected) {
      const { data: otherPlayers, error: otherError } = await createAdminClient().from("players").select("email, balance_group").eq("club_id", access.clubId).neq("id", playerIds[0]);
      if (otherError) throw otherError;
      if (updates[0].payload.email && (otherPlayers ?? []).some(p => p.email?.trim().toLowerCase() === updates[0].payload.email)) {
        return redirectToAdminPlayers(request, { error: t("adminPlayer.emailDuplicate") });
      }
      if (!billingAccess.isPro && updates[0].payload.balance_group && new Set([updates[0].payload.balance_group, ...(otherPlayers ?? []).map(p => p.balance_group)].filter(Boolean)).size > FREE_BALANCE_GROUP_LIMIT) {
        return redirectToAdminPlayers(request, { error: "Im Free-Plan ist 1 Balanced Group enthalten. Mit PRO kannst du mehrere Gruppen nutzen." });
      }
    }
    const requestedBalanceGroups = new Set(
      updates
        .map(({ payload }) => String(payload.balance_group ?? "").trim())
        .filter(Boolean)
    );

    if (!billingAccess.isPro && requestedBalanceGroups.size > FREE_BALANCE_GROUP_LIMIT) {
      return redirectToAdminPlayers(request, {
        error: "Im Free-Plan ist 1 Balanced Group enthalten. Mit PRO kannst du mehrere Gruppen nutzen.",
      });
    }

    const adminPlayersDb = createAdminClient();
    const results = await Promise.all(
      updates.map(({ playerId, payload }) =>
        adminPlayersDb
          .from("players")
          .update(payload)
          .eq("id", playerId)
          .eq("club_id", access.clubId)
      )
    );

    const failed = results.find((result) => result.error);
    if (failed?.error) {
      console.error("Bulk roster update failed", failed.error);
      return redirectToAdminPlayers(request, {
        error: t("adminPlayer.squadSaveFailed"),
      });
    }

    const balanceGroupChanges = updates
      .filter(({ payload, oldBalanceGroup }) => (payload.balance_group ?? null) !== (oldBalanceGroup ?? null))
      .map(({ playerId, payload, oldBalanceGroup }) => ({
        club_id: access.clubId,
        player_id: playerId,
        old_balance_group: oldBalanceGroup ?? null,
        new_balance_group: (payload.balance_group as string | null) ?? null,
        changed_by: access.userId,
      }));

    if (balanceGroupChanges.length > 0) {
      // Authorized club/admin context was checked before the privileged writes.
      // Audit inserts require the same scoped server client as player updates.
      const { error: auditError } = await adminPlayersDb
        .from("balance_group_audit_log")
        .insert(balanceGroupChanges);
      if (auditError) {
        console.error("Balance group audit log failed", auditError);
      }
    }

    return redirectToAdminPlayers(request, {
      message: t("adminPlayer.squadSaved", { count: playerIds.length }),
    });
  } catch (error) {
    console.error("POST /admin/players/update-all failed", error);
    const message =
      error instanceof Error && (error.message.startsWith("Doppelte E-Mail") || error.message === "Ungültige E-Mail-Adresse.")
        ? error.message
        : t("adminPlayer.squadSaveGeneric");
    return redirectToAdminPlayers(request, { error: message });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { canManageClub } from "@/lib/auth/access";
import { requireClub } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";

type Scope = "single" | "future" | "series";

type SessionScheduleRow = {
  id: number;
  date: string;
  start_time: string | null;
  series_id: string | null;
  winner_photo_path: string | null;
  cancelled_at: string | null;
};

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function normalizeScope(value: unknown): Scope {
  if (value === "future" || value === "series") return value;
  return "single";
}

function toUtcDate(date: string) {
  return new Date(`${date}T12:00:00Z`);
}

function shiftDate(date: string, dayDelta: number) {
  const value = toUtcDate(date);
  value.setUTCDate(value.getUTCDate() + dayDelta);
  return value.toISOString().slice(0, 10);
}

async function getTargetSessions(params: {
  admin: ReturnType<typeof createAdminClient>;
  clubId: string;
  current: SessionScheduleRow;
  scope: Scope;
}) {
  const { admin, clubId, current } = params;
  const scope = current.series_id ? params.scope : "single";

  if (scope === "single") {
    return [current];
  }

  let query = admin
    .from("sessions")
    .select("id,date,start_time,series_id,winner_photo_path,cancelled_at")
    .eq("club_id", clubId)
    .eq("series_id", current.series_id!).is("cancelled_at",null)
    .order("date", { ascending: true });

  if (scope === "future") {
    query = query.gte("date", current.date);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as SessionScheduleRow[];
}

async function requireAdminSession(sessionId: number) {
  const { t } = await getServerI18n();
  const ctx = await requireClub();
  if (
    !canManageClub({
      isPowerUser: ctx.isPowerUser,
      role: ctx.membership.role,
    })
  ) {
    return { error: t("scheduleApi.adminOnly"), status: 403 as const };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("sessions")
    .select("id,date,start_time,series_id,winner_photo_path,cancelled_at")
    .eq("id", sessionId)
    .eq("club_id", ctx.clubId)
    .maybeSingle<SessionScheduleRow>();

  if (error) {
    return { error: error.message, status: 500 as const };
  }

  if (!data) {
    return { error: t("scheduleApi.notFound"), status: 404 as const };
  }

  if(data.cancelled_at) return {error:"Termin wurde abgesagt.",status:409 as const};
  return { ctx, admin, session: data };
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { t } = await getServerI18n();
  const { id } = await context.params;
  const sessionId = Number(id);
  if (!Number.isFinite(sessionId)) {
    return NextResponse.json({ error: t("sessionAction.invalidId") }, { status: 400 });
  }

  const access = await requireAdminSession(sessionId);
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = (await request.json().catch(() => null)) as
    | { date?: string; startTime?: string; scope?: Scope }
    | null;
  const date = String(body?.date ?? "").trim();
  const startTime = String(body?.startTime ?? "").trim();
  const scope = normalizeScope(body?.scope);

  if (!isDate(date) || !isTime(startTime)) {
    return NextResponse.json(
      { error: t("scheduleApi.invalidDateTime") },
      { status: 400 },
    );
  }

  try {
    const targets = await getTargetSessions({
      admin: access.admin,
      clubId: access.ctx.clubId,
      current: access.session,
      scope,
    });

    const dayDelta = Math.round(
      (toUtcDate(date).getTime() - toUtcDate(access.session.date).getTime()) /
        86_400_000,
    );

    const updates = targets.map((target) => ({
      id: target.id,
      date:
        target.id === access.session.id
          ? date
          : shiftDate(target.date, dayDelta),
      start_time: startTime,
    }));

    for (const update of updates) {
      const { error } = await access.admin
        .from("sessions")
        .update({
          date: update.date,
          start_time: update.start_time,
        })
        .eq("id", update.id)
        .eq("club_id", access.ctx.clubId);

      if (error) throw new Error(error.message);
    }

    return NextResponse.json({
      ok: true,
      updated: updates.length,
      message:
        updates.length === 1
          ? t("scheduleApi.updatedOne")
          : t("scheduleApi.updatedMany", { count: updates.length }),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : t("scheduleApi.updateFailed"),
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { t } = await getServerI18n();
  const { id } = await context.params;
  const sessionId = Number(id);
  if (!Number.isFinite(sessionId)) {
    return NextResponse.json({ error: t("sessionAction.invalidId") }, { status: 400 });
  }

  const access = await requireAdminSession(sessionId);
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = (await request.json().catch(() => null)) as
    | { scope?: Scope }
    | null;
  const scope = normalizeScope(body?.scope);

  try {
    const targets = await getTargetSessions({
      admin: access.admin,
      clubId: access.ctx.clubId,
      current: access.session,
      scope,
    });
    const ids = targets.map((entry) => entry.id);
    const photoPaths = targets
      .map((entry) => entry.winner_photo_path)
      .filter((value): value is string => Boolean(value));

    if (photoPaths.length > 0) {
      await access.admin.storage.from("session-photos").remove(photoPaths);
    }

    const { error } = await access.admin
      .from("sessions")
      .delete()
      .eq("club_id", access.ctx.clubId)
      .in("id", ids);

    if (error) throw new Error(error.message);

    return NextResponse.json({
      ok: true,
      deleted: ids.length,
      message:
        ids.length === 1
          ? t("scheduleApi.deletedOne")
          : t("scheduleApi.deletedMany", { count: ids.length }),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : t("scheduleApi.deleteFailed"),
      },
      { status: 500 },
    );
  }
}

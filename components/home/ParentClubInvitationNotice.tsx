import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { isParentClubPilot } from "@/lib/cashbox/pilot-structure";
import { decidePilotTeamLinkAction } from "@/app/admin/organization/actions";

type ParentInvite = {
  id: string;
  owner_club_id: string;
};

export default async function ParentClubInvitationNotice({
  clubId,
  locale,
}: {
  clubId: string;
  locale: "de" | "en";
}) {
  const db = createAdminClient();
  const { data: pending, error } = await db
    .from("pilot_parent_club_team_links")
    .select("id,owner_club_id")
    .eq("target_club_id", clubId)
    .eq("status", "pending")
    .order("requested_at", { ascending: false })
    .limit(5);

  if (error) {
    console.error("Parent club invitation notice lookup failed", error.message);
    return null;
  }

  const invites = ((pending ?? []) as ParentInvite[]).filter((invite) =>
    isParentClubPilot(invite.owner_club_id)
  );
  if (!invites.length) return null;

  const { data: parents, error: parentsError } = await db
    .from("pilot_parent_clubs")
    .select("owner_club_id,name")
    .in("owner_club_id", invites.map((invite) => invite.owner_club_id));

  if (parentsError) {
    console.error("Parent club invitation notice parent lookup failed", parentsError.message);
    return null;
  }

  const parentNames = new Map(
    (parents ?? []).map((parent) => [parent.owner_club_id, parent.name])
  );
  const en = locale === "en";

  return (
    <div className="space-y-3">
      {invites.filter((invite) => parentNames.has(invite.owner_club_id)).map((invite) => (
        <section
          key={invite.id}
          aria-label={en ? "Parent club invitation" : "Einladung zum Dachverein"}
          className="rounded-2xl border border-teal-200 bg-white p-4 shadow-sm"
        >
          <p className="text-xs font-black uppercase tracking-wide text-teal-700">
            {en ? "Parent club invitation" : "Einladung zum Dachverein"}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            {parentNames.get(invite.owner_club_id)}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            {en
              ? "This parent club would like to link your team. Team settings, players, statistics and finances stay separate."
              : "Dieser Dachverein möchte deine Mannschaft aufnehmen. Teamverwaltung, Spieler, Statistiken und Kassen bleiben getrennt."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={decidePilotTeamLinkAction}>
              <input type="hidden" name="link_id" value={invite.id} />
              <input type="hidden" name="decision" value="accept" />
              <button type="submit" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white">
                {en ? "Accept" : "Annehmen"}
              </button>
            </form>
            <form action={decidePilotTeamLinkAction}>
              <input type="hidden" name="link_id" value={invite.id} />
              <input type="hidden" name="decision" value="decline" />
              <button type="submit" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">
                {en ? "Decline" : "Ablehnen"}
              </button>
            </form>
            <Link href={`/admin/organization/invite/${invite.id}`} className="self-center px-2 py-2 text-xs font-semibold text-slate-600 underline underline-offset-2">
              {en ? "Details" : "Details"}
            </Link>
          </div>
        </section>
      ))}
    </div>
  );
}

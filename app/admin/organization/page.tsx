import Link from "next/link";
import { redirect } from "next/navigation";
import { requireClub } from "@/lib/auth/guards";
import { canManageClub } from "@/lib/auth/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { isParentClubPilot } from "@/lib/cashbox/pilot-structure";
import { getServerI18n } from "@/lib/i18n/server";
import { createDuesBatchAction, saveParentDuesModeAction } from "@/app/mannschaftskasse/beitraege/actions";
import { formatCents } from "@/lib/cashbox/money";
import { managePilotOrganizationAction, requestPilotTeamLinkAction, cancelPilotTeamLinkAction, issueNewTeamInviteAction, revokeNewTeamInviteAction } from "./actions";

type Team = { id: string; name: string; status: "linked" | "planned"; clubId: string | null };
type Organization = {
  owner_club_id: string;
  name: string;
  teams: Team[];
  admin_user_ids: string[];
};
type Member = { userId: string; label: string; roles: string[] };
type LinkRow = { id: string; target_club_id: string; status: "pending" | "linked" | "declined" | "revoked" };
type ClubOption = { id: string; name: string | null; display_name: string | null };
type Props = { searchParams: Promise<{ saved?: string; error?: string; new_team_invite?: string; dues_notice?: string }> };

export default async function OrganizationPage({ searchParams }: Props) {
  const q = await searchParams;
  const { locale } = await getServerI18n();
  const en = locale === "en";
  const ctx = await requireClub();
  if (!isParentClubPilot(ctx.clubId) && !ctx.isPowerUser) redirect("/admin/settings");
  const teamAdmin = canManageClub({ isPowerUser: ctx.isPowerUser, role: ctx.membership.role });
  const db = createAdminClient();
  const [orgResult, clubResult, linkResult, candidatesResult, newInvitesResult, duesModeResult] = await Promise.all([
    db.from("pilot_parent_clubs").select("owner_club_id,name,teams,admin_user_ids").eq("owner_club_id", ctx.clubId).maybeSingle(),
    db.from("clubs").select("id,display_name,name").eq("id",ctx.clubId).maybeSingle(),
    db.from("pilot_parent_club_team_links").select("id,target_club_id,status").eq("owner_club_id",ctx.clubId),
    db.from("clubs").select("id,display_name,name").is("deleted_at",null).order("display_name", {ascending:true}),
    db.from("pilot_parent_new_team_invites").select("id,name_hint,planned_team_id,created_at,expires_at,status")
      .eq("owner_club_id",ctx.clubId).order("created_at",{ascending:false}).limit(20),
    db.from("membership_dues_parent_modes").select("management_mode").eq("parent_club_id",ctx.clubId).maybeSingle(),
  ]);
  if (orgResult.error || clubResult.error || linkResult.error || candidatesResult.error || newInvitesResult.error || duesModeResult.error)
    throw new Error("Vereinsverwaltung konnte nicht geladen werden.");
  const org = orgResult.data as Organization | null;
  const {data: existingDuesBatches,error: duesBatchesError}=org
    ?await db.from("membership_dues_batches").select("id,title,amount_cents,due_date,created_at").eq("scope_type","parent").eq("scope_id",ctx.clubId).order("created_at",{ascending:false}).limit(30)
    :{data:[],error:null};
  if(duesBatchesError)throw new Error("Vorhandene Jahresbeiträge konnten nicht geladen werden.");
  const orgAdmin = (org?.admin_user_ids?.includes(ctx.user.id) === true || ctx.isPowerUser) && !ctx.isSupportView;
  if (!teamAdmin && !orgAdmin) redirect("/home");
  const canEdit = org ? orgAdmin : teamAdmin;
  const ownerClubName = clubResult.data?.display_name || clubResult.data?.name || "1. FC Strikr 2026";
  const links = (linkResult.data ?? []) as LinkRow[];
  const linkedIds = links.filter(row => row.status === "linked").map(row => row.target_club_id);
  // Team admin names and roster may only be loaded for the team IDs that
  // explicitly accepted the parent link. No pending team's roster is exposed.
  const visibleClubIds = orgAdmin ? [ctx.clubId, ...linkedIds] : [ctx.clubId];
  const [{data: rosterData}, {data: membershipsData}] = await Promise.all([
    db.from("players").select("club_id,user_id,first_name,last_name,nickname,name")
      .in("club_id",visibleClubIds).eq("is_guest",false).not("user_id","is",null),
    db.from("club_memberships").select("club_id,user_id,role").in("club_id",visibleClubIds),
  ]);
  const clubs = (candidatesResult.data ?? []) as ClubOption[];
  const clubNames = new Map(clubs.map(club => [club.id, club.display_name || club.name || (en ? "Team" : "Mannschaft")]));
  const names = new Map((rosterData ?? []).map(player => [
    player.user_id,
    player.nickname?.trim() || [player.first_name,player.last_name].filter(Boolean).join(" ") || player.name || (en ? "Member" : "Mitglied"),
  ]));
  const roleMap = new Map<string,string[]>();
  for (const member of membershipsData ?? []) {
    if (member.role !== "admin") continue;
    const roles = roleMap.get(member.user_id) ?? [];
    roles.push((en ? "Team admin: " : "Teamadmin: ") + (clubNames.get(member.club_id) ?? ownerClubName));
    roleMap.set(member.user_id,roles);
  }
  const memberIds = new Set((membershipsData ?? []).map(member => member.user_id));
  const members: Member[] = [...memberIds].map(userId => ({
    userId,
    label: names.get(userId) || (en ? "Member" : "Mitglied"),
    roles: roleMap.get(userId) ?? [],
  })).sort((a,b)=>a.label.localeCompare(b.label,en?"en":"de"));
  const teams = org?.teams ?? [];
  const pendingNewInvites = orgAdmin ? (newInvitesResult.data ?? []).filter(invite => invite.status === "pending") : [];
  const realLinks = links.filter(link => link.status === "linked");
  const candidateTeams = clubs.filter(club => club.id !== ctx.clubId &&
    !links.some(link => link.target_club_id === club.id && ["linked","pending"].includes(link.status)));
  const input = "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950";
  const btn = "rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white";
  return (
    <main className="min-h-screen bg-neutral-100">
      <section className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-24">
        <Link href={teamAdmin ? "/admin/settings" : "/home"} className="text-sm font-bold text-slate-600">← {teamAdmin ? (en ? "Club settings" : "Club-Einstellungen") : "Home"}</Link>
        <header className="rounded-[28px] bg-slate-950 p-6 text-white">
          <p className="text-xs font-black uppercase tracking-[.18em] text-white/50">{en ? "Organization / parent club" : "Vereinsstruktur / Dachverein"}</p>
          <h1 className="mt-2 text-2xl font-black">{en ? "Manage your parent club" : "Dachverein verwalten"}</h1>
          <p className="mt-2 text-sm leading-6 text-white/70">{en
            ? "One organization can oversee several teams. Its administrators are assigned separately from team administrators."
            : "Ein Dachverein kann mehrere Mannschaften haben. Seine Vereinsadmins werden unabhängig von den jeweiligen Teamadmins ernannt."}</p>
        </header>
        {q.dues_notice ? <p role="status" className={`rounded-xl border p-3 text-sm font-bold ${q.dues_notice==="saved"?"border-emerald-200 bg-emerald-50 text-emerald-900":"border-amber-200 bg-amber-50 text-amber-900"}`}>{q.dues_notice==="saved"?"Mitgliedsbeitrags-Verwaltung gespeichert.":q.dues_notice==="existing"?"Wechsel nicht möglich: Es existieren bereits Beitragsforderungen.":"Die Änderung konnte nicht gespeichert werden. Bitte Berechtigung und Daten prüfen."}</p> : null}
        {q.saved ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">{en ? "Saved." : "Änderungen gespeichert."}</div> : null}
        {q.error ? <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-800">{en ? "Could not save. Please check names, members and permissions." : "Speichern fehlgeschlagen. Bitte Namen, Mitglieder und Berechtigungen prüfen."}</div> : null}

        {!org ? (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-black">{en ? "No parent club" : "Nein – eigenständige Mannschaft"}</h2>
              <p className="mt-2 text-sm text-slate-600">{en
                ? "The team keeps its own settings and cashbox. A parent club is optional and can be added later."
                : "Die Mannschaft verwaltet sich bisher eigenständig. Ein Dachverein ist optional und kann später eingerichtet werden."}</p>
            </section>
            {canEdit ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-black">{en ? "Yes – create a parent club" : "Ja – Dachverein anlegen"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{en
                  ? "Create the parent organization. You become its first organization admin. Additional team entries and admins can be added afterwards."
                  : "Lege den Dachverein an. Du wirst zunächst Vereinsadmin und kannst danach weitere Mannschaften und Vereinsadmins hinzufügen."}</p>
                <form action={managePilotOrganizationAction} className="mt-4 space-y-3">
                  <input type="hidden" name="intent" value="create" />
                  <label className="block text-sm font-bold">{en ? "Parent club name" : "Name des Dachvereins"}
                    <input required minLength={2} maxLength={100} name="name" defaultValue={ownerClubName} className={input} placeholder="z. B. 1. FC Strikr e. V."/>
                    <span className="mt-1 block text-xs font-medium text-slate-500">{en
                      ? "Your current team name is suggested. You may change it to the proper parent-club name."
                      : "Dein aktueller Club ist vorausgefüllt. Du kannst den Dachvereinsnamen jederzeit ändern."}</span>
                  </label>
                  <div className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">
                    <div className="font-black">{en ? "Initially linked team" : "Vorausgewählte Mannschaft"}</div>
                    <div className="mt-1">{ownerClubName}</div>
                    <div className="mt-2 text-xs">{en
                      ? "Your current team is included first. Additional existing teams can be invited after creating the parent club; they can decline or leave independently."
                      : "Deine aktuelle Mannschaft wird zunächst verknüpft. Weitere bestehende Teams kannst du anschließend einladen; deren Admins können die Verbindung bestätigen oder lösen."}</div>
                  </div>
                  <button className={btn}>{en ? "Create parent club" : "Dachverein anlegen"}</button>
                </form>
              </section>
            ) : null}
          </div>
        ) : (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-black uppercase tracking-[.15em] text-slate-500">{en ? "Parent club" : "Dachverein"}</p>
              <h2 className="mt-1 text-xl font-black">{org.name}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-100 p-3"><div className="text-2xl font-black">{teams.filter(team => team.status === "linked").length + realLinks.length}</div><div className="text-xs text-slate-600">{en ? "Linked teams" : "Verknüpfte Mannschaften"}</div></div>
                <div className="rounded-xl bg-slate-100 p-3"><div className="text-2xl font-black">{org.admin_user_ids.length}</div><div className="text-xs text-slate-600">{en ? "Organization admins" : "Vereinsadmins"}</div></div>
              </div>
            <section id="mitgliedsbeitraege" className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <span className="text-xs font-black uppercase tracking-widest text-sky-700">Dachverein · Mitgliedsbeiträge</span>
          <h2 className="mt-2 text-xl font-black text-slate-950">Mitgliedsbeiträge verwalten</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Hier legst du fest, wer für die Vereinsbeiträge verantwortlich ist. Das hat keinen Einfluss auf Bierkasse, Strafen oder andere Mannschaftskassen.</p>
          {orgAdmin ? <form action={saveParentDuesModeAction} className="mt-4 space-y-3">
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <input className="mt-1" type="radio" name="management_mode" value="team" defaultChecked={duesModeResult.data?.management_mode!=="central"} />
              <span><b className="block text-sm">Jede Mannschaft selbst</b><span className="text-xs text-slate-500">AH und WF führen getrennte Beitragslisten.</span></span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <input className="mt-1" type="radio" name="management_mode" value="central" defaultChecked={duesModeResult.data?.management_mode==="central"} />
              <span><b className="block text-sm">Zentral über den Dachverein</b><span className="text-xs text-slate-500">Eine gemeinsame Beitragsliste für die Mannschaften. Mitglieder zahlen den Vereinsbeitrag nur einmal.</span></span>
            </label>
            <button type="submit" className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Verwaltungsart speichern</button>
          </form> : <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Diese Einstellung kann nur ein Dachvereins-Admin ändern.</p>}
          {duesModeResult.data?.management_mode==="central"?<div className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="text-base font-black text-slate-950">Jahresbeitrag</h3>
            <p className="mt-1 text-sm text-slate-600">Ein Beitrag für alle Mitglieder aus den verknüpften Mannschaften. Registrierte Mitglieder mehrerer Mannschaften werden einmal erfasst.</p>
            {(existingDuesBatches??[]).length>0?<div className="mt-3 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Bereits angelegt</p>
              {(existingDuesBatches??[]).map(b=><Link key={b.id} href={`/mannschaftskasse/beitraege?scope=parent&batch=${b.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                <span><span className="block font-bold text-slate-950">{b.title}</span><span className="text-xs text-slate-500">{b.due_date?"Fällig: "+b.due_date:"Keine Fälligkeit angegeben"}</span></span>
                <span className="font-black text-slate-950">{formatCents(b.amount_cents)}</span>
              </Link>)}
            </div>:<p className="mt-3 text-sm text-slate-500">Noch kein Jahresbeitrag angelegt.</p>}
            {orgAdmin?<details className="mt-4 rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer text-sm font-black text-slate-950">+ Jahresbeitrag anlegen</summary>
              <form action={createDuesBatchAction} className="mt-4 space-y-3">
                <input type="hidden" name="scope" value="parent"/>
                <label className="block text-sm font-bold text-slate-900">Beitragsjahr / Bezeichnung
                  <input name="title" required maxLength={120} placeholder="z. B. Mitgliedsbeitrag 2027" className={input}/>
                </label>
                <label className="block text-sm font-bold text-slate-900">Betrag pro Mitglied (€)
                  <input name="amount" required inputMode="decimal" placeholder="z. B. 30,00" className={input}/>
                </label>
                <label className="block text-sm font-bold text-slate-900">Fällig bis (optional)
                  <input type="date" name="due_date" className={input}/>
                </label>
                <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">Speichern erstellt sofort echte offene Forderungen für alle aktuell aktiven Mitglieder des Dachvereins.</p>
                <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Jahresbeitrag anlegen & Liste öffnen</button>
              </form>
            </details>:null}
            <Link href="/mannschaftskasse/beitraege?scope=parent" className="mt-4 inline-flex text-sm font-bold text-sky-700">Beitragsliste mit Zahlungsstatus öffnen →</Link>
          </div>:<p className="mt-4 text-sm text-slate-500">Bei getrennter Verwaltung legt jede Mannschaft ihren Jahresbeitrag selbst fest. Für eine gemeinsame Beitragserhebung zuerst „Zentral über den Dachverein“ speichern.</p>}
        </section>
              {canEdit ? (
                <form action={managePilotOrganizationAction} className="mt-4 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="intent" value="rename"/>
                  <label className="min-w-[170px] flex-1 text-sm font-bold">{en ? "Rename parent club" : "Dachverein umbenennen"}
                    <input name="name" required minLength={2} maxLength={100} defaultValue={org.name} className={input}/>
                  </label>
                  <button className={btn}>{en ? "Save name" : "Name speichern"}</button>
                </form>
              ) : null}
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-black">{en ? "Teams under this parent club" : "Mannschaften im Dachverein"}</h2>
              <div className="mt-3 space-y-2">
                {teams.map(team => (
                  <div key={team.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-950">{team.name}</p>
                      <p className="text-xs text-slate-500">{team.status === "linked" ? (en ? "Linked test team" : "Verknüpftes Testteam") : (en ? "Planned – not linked to an actual team" : "Vorgemerkt – noch nicht mit einem echten Team verknüpft")}</p>
                    </div>
                    {canEdit && team.status === "planned" ? (
                      <form action={managePilotOrganizationAction}>
                        <input type="hidden" name="intent" value="remove_team"/>
                        <input type="hidden" name="team_id" value={team.id}/>
                        <button className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-black text-rose-700">{en ? "Remove" : "Entfernen"}</button>
                      </form>
                    ) : null}
                  </div>
                ))}
              </div>
              {realLinks.map(link => (
                <div key={link.id} className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-3">
                  <div>
                    <p className="text-sm font-black text-teal-950">{clubNames.get(link.target_club_id) ?? link.target_club_id}</p>
                    <p className="text-xs text-teal-800">{en ? "Linked after team-admin approval" : "Nach Freigabe durch Teamadmin verknüpft"}</p>
                  </div>
                  {canEdit ? <form action={cancelPilotTeamLinkAction}>
                    <input type="hidden" name="link_id" value={link.id}/>
                    <button className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-black text-rose-700">{en ? "Remove link" : "Verknüpfung lösen"}</button>
                  </form> : null}
                </div>
              ))}
              {canEdit ? (
                <form action={managePilotOrganizationAction} className="mt-4 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="intent" value="add_team"/>
                  <label className="min-w-[170px] flex-1 text-sm font-bold">{en ? "Add planned team" : "Weitere Mannschaft vormerken"}
                    <input required maxLength={100} minLength={2} name="name" className={input} placeholder={en ? "e.g. U32" : "z. B. Ü32"}/>
                  </label>
                  <button className={btn}>{en ? "Add" : "Hinzufügen"}</button>
                </form>
              ) : null}
              {canEdit ? (
                <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4">
                  <h3 className="text-sm font-black text-teal-950">{en ? "Link an existing strikr team" : "Bestehende strikr-Mannschaft verknüpfen"}</h3>
                  <p className="mt-2 text-xs leading-5 text-teal-900">{en
                    ? "Select an existing team and generate an invitation. Send the invitation link to that team's admin. Only the invited team admin may approve the link."
                    : "Bestehende Mannschaft auswählen und Anfrage erstellen. Den erzeugten Link an deren Teamadmin schicken. Erst dessen ausdrückliche Bestätigung verknüpft beide."}</p>
                  {candidateTeams.length ? (
                    <form action={requestPilotTeamLinkAction} className="mt-3 flex flex-wrap items-end gap-2">
                      <label className="min-w-[160px] flex-1 text-xs font-bold text-teal-950">{en ? "Team" : "Mannschaft"}
                        <select name="target_club_id" className={input} required defaultValue="">
                          <option value="" disabled>{en ? "Select team..." : "Mannschaft auswählen..."}</option>
                          {candidateTeams.map(club => <option key={club.id} value={club.id}>{clubNames.get(club.id)}</option>)}
                        </select>
                      </label>
                      <button className={btn}>{en ? "Request link" : "Anfrage erstellen"}</button>
                    </form>
                  ) : <p className="mt-2 text-xs text-teal-700">{en ? "No additional teams available." : "Keine weiteren Mannschaften verfügbar."}</p>}
                </div>
              ) : null}
              {orgAdmin ? links.filter(link => link.status === "pending").map(link => (
                <div key={link.id} className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-sm font-black text-amber-950">{clubNames.get(link.target_club_id)}</div>
                  <div className="mt-1 text-xs font-medium text-amber-800">{en ? "Waiting for invited team admin" : "Wartet auf Bestätigung durch den Teamadmin"}</div>
                  <label className="mt-2 block text-xs font-semibold text-amber-950">{en ? "Share this invitation URL" : "Diesen Einladungslink weitergeben"}
                    <input readOnly className={input} value={`https://strikr.team/admin/organization/invite/${link.id}`}/>
                  </label>
                  {canEdit ? <form action={cancelPilotTeamLinkAction} className="mt-2">
                    <input type="hidden" name="link_id" value={link.id}/>
                    <button className="text-xs font-black text-rose-700">{en ? "Cancel invitation" : "Anfrage zurückziehen"}</button>
                  </form> : null}
                </div>
              )) : null}
              <p className="mt-3 text-xs leading-5 text-amber-800">{en
                ? "A planned team is just a placeholder. An existing strikr team becomes linked only after its admin approves the invitation. No finance or sports data is merged."
                : "Ein vorgemerktes Team ist nur ein Platzhalter. Eine echte strikr-Mannschaft wird erst nach Freigabe ihres Teamadmins verknüpft. Sport- und Finanzdaten werden dabei nicht zusammengeführt."}</p>
            </section>
            {canEdit ? (
              <section className="rounded-2xl border border-cyan-200 bg-white p-5">
                <h2 className="text-lg font-black">{en ? "Invite a brand new team" : "Neue Mannschaft unter dem Dachverein gründen"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{en
                  ? "Generate a private 14-day link. The recipient signs in or registers, creates their own team, and automatically becomes its team admin. Club branding, category settings and training defaults are copied as editable starting values. Players, finances and subscriptions are never copied."
                  : "Erstelle einen 14 Tage gültigen Link. Der Empfänger meldet sich an oder registriert sich, gründet seine Mannschaft und wird automatisch Teamadmin. Vereinsfarben, Kategorien und Trainingseinstellungen dienen als Vorlage – Spieler, Finanzen und Abos werden nicht übernommen."}</p>
                {q.new_team_invite && /^[a-f0-9]{64}$/.test(q.new_team_invite) ? (
                  <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3">
                    <p className="text-sm font-black text-teal-950">{en ? "Invitation created – copy this link now" : "Einladung erstellt – Link jetzt kopieren"}</p>
                    <input readOnly aria-label={en ? "New team invitation URL" : "Einladungslink neue Mannschaft"}
                      className={input} value={`https://strikr.team/organization/new-team/${q.new_team_invite}`}/>
                    <a className="mt-3 inline-block text-xs font-black text-teal-900 underline underline-offset-2"
                      href={`https://wa.me/?text=${encodeURIComponent("Du bist eingeladen, eine Mannschaft bei strikr unter " + org.name + " zu gründen: https://strikr.team/organization/new-team/" + q.new_team_invite)}`}
                      target="_blank" rel="noopener noreferrer">{en ? "Share via WhatsApp" : "Per WhatsApp verschicken"}</a>
                    <p className="mt-2 text-xs text-teal-800">{en
                      ? "The secret link is shown only once. If lost, revoke the invitation and generate a new one."
                      : "Der geheime Link wird nur jetzt angezeigt. Falls du ihn verlierst, widerrufe die Einladung und erstelle eine neue."}</p>
                  </div>
                ) : null}
                {teams.filter(team => team.status === "planned").map(team => (
                  <form key={team.id} action={issueNewTeamInviteAction} className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3">
                    <input type="hidden" name="name_hint" value={team.name}/>
                    <input type="hidden" name="planned_team_id" value={team.id}/>
                    <span className="text-sm font-bold text-slate-800">{team.name}</span>
                    <button className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">{en ? "Invite founder" : "Gründung einladen"}</button>
                  </form>
                ))}
                <form action={issueNewTeamInviteAction} className="mt-4 flex flex-wrap items-end gap-2">
                  <label className="min-w-[175px] flex-1 text-sm font-bold">{en ? "Other new team name" : "Andere neue Mannschaft"}
                    <input name="name_hint" minLength={2} maxLength={80} required className={input} placeholder={en ? "e.g. U32" : "z. B. Ü32"}/>
                  </label>
                  <button className={btn}>{en ? "Create invitation link" : "Einladungslink erzeugen"}</button>
                </form>
                {pendingNewInvites.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">{en ? "Open invitations" : "Offene Einladungen"}</p>
                    {pendingNewInvites.map(invite => (
                      <div key={invite.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-950">{invite.name_hint}</div>
                          <div className="text-xs text-slate-500">{new Date(invite.expires_at) > new Date()
                            ? (en ? "Expires " : "Gültig bis ") + new Date(invite.expires_at).toLocaleDateString(en?"en-GB":"de-DE")
                            : (en?"Expired":"Abgelaufen")}</div>
                        </div>
                        <form action={revokeNewTeamInviteAction}>
                          <input type="hidden" name="id" value={invite.id}/>
                          <button className="text-xs font-black text-rose-700">{en ? "Revoke" : "Widerrufen"}</button>
                        </form>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-black">{en ? "Organization administrators" : "Vereinsadmins"}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">{en
                ? "Organization admins manage this parent club, its roster and governance. They do not automatically gain team admin rights or access to team cashboxes."
                : "Vereinsadmins pflegen den Dachverein, seine Mannschaftsübersicht und Zuständigkeiten. Sie bekommen dadurch nicht automatisch Teamadmin-Rechte oder Zugriff auf jede Mannschaftskasse."}</p>
              <form action={managePilotOrganizationAction} className="mt-4">
                <input type="hidden" name="intent" value="admins"/>
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {members.map(member => {
                    const selected = org.admin_user_ids.includes(member.userId);
                    return (
                      <label key={member.userId} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                        <input type="checkbox" name="admin_user_ids" value={member.userId} defaultChecked={selected} disabled={!canEdit}/>
                        <span className="flex-1 text-sm font-bold text-slate-900">{member.label}</span>
                        <div className="flex min-w-0 flex-col items-end gap-0.5">
                          {selected ? <span className="text-[10px] font-black text-teal-700">{en ? "Organization admin" : "Vereinsadmin"}</span> : null}
                          {member.roles.map(role => <span key={role} className="text-right text-[10px] font-bold text-slate-600">{role}</span>)}
                          {!selected && member.roles.length === 0 ? <span className="text-[10px] text-slate-500">{en?"Member":"Mitglied"}</span> : null}
                        </div>
                      </label>
                    );
                  })}
                </div>
                {canEdit ? <button className={btn+" mt-3"}>{en ? "Save organization admins" : "Vereinsadmins speichern"}</button> : null}
              </form>
              <p className="mt-3 text-xs text-slate-500">{en
                ? "In this pilot, members of the parent club and approved linked teams may be named organization admins. Team-admin roles remain separate."
                : "Im Pilot können Mitglieder des Dachvereins und bestätigter Mannschaften zu Vereinsadmins ernannt werden. Teamadmin-Rechte bleiben getrennt."}</p>
            </section>
          </>
        )}
        {!canEdit ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{en ? "Only designated organization admins can change this parent club." : "Nur ausdrücklich ernannte Vereinsadmins dürfen diesen Dachverein verändern. Teamadmins sind nicht automatisch Vereinsadmins."}</p> : null}
        <Link className="inline-flex text-sm font-bold text-slate-600 underline underline-offset-2" href="/mannschaftskasse/setup">{en ? "Continue with team cashbox setup" : "Zur Einrichtung der Mannschaftskasse"}</Link>
      </section>
    </main>
  );
}

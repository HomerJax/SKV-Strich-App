import Link from "next/link";
import { Cake, ChevronRight, Search, Users } from "lucide-react";
import { requireClub } from "@/lib/auth/guards";
import { canManageClub } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { getPlayerDisplayName } from "@/lib/player-display";
import { birthdayDetails } from "@/lib/players/birthdays";
import { getServerI18n } from "@/lib/i18n/server";

type Member = {
  id: number; name: string | null; first_name: string | null;
  last_name: string | null; nickname: string | null; birth_date: string | null;
  roster_role: string | null;
};
type Props = { searchParams?: Promise<{ sort?: string; q?: string }> };

export default async function PlayersPage({ searchParams }: Props) {
  const { locale, t } = await getServerI18n();
  const en = locale === "en";
  const { clubId, player: ownPlayer, membership, isPowerUser } = await requireClub();
  const params = await searchParams;
  const sort = params?.sort === "birthday" ? "birthday" : "name";
  const query = (params?.q ?? "").trim().slice(0, 120);
  const supabase = isPowerUser ? createAdminClient() : await createClient();
  // Explicit club scope and ordinary member RLS; no contacts or strengths are loaded.
  const { data, error } = await fetchAllPages((from, to) => supabase
    .from("players")
    .select("id, name, first_name, last_name, nickname, birth_date, roster_role")
    .eq("club_id", clubId).eq("is_active", true).eq("is_guest", false)
    .order("id", { ascending: true }).range(from, to));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const allMembers = ((data ?? []) as Member[]).map(member => ({
    ...member,
    displayName: getPlayerDisplayName(member),
    birthday: birthdayDetails(member.birth_date, today),
  }));
  const upcoming = [...allMembers].filter(member => member.birthday)
    .sort((a, b) => a.birthday!.daysAway - b.birthday!.daysAway ||
      a.displayName.localeCompare(b.displayName, locale)).slice(0, 3);
  const members = allMembers.filter(member =>
    [member.displayName, member.nickname].filter(Boolean).join(" ").toLocaleLowerCase(locale)
      .includes(query.toLocaleLowerCase(locale)))
    .sort((a, b) => (sort === "birthday"
      ? (a.birthday?.daysAway ?? Infinity) - (b.birthday?.daysAway ?? Infinity) : 0) ||
      a.displayName.localeCompare(b.displayName, locale));
  function sortHref(value: string) {
    const search = new URLSearchParams({ sort: value });
    if (query) search.set("q", query);
    return "/players?" + search.toString();
  }
  return <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-5 pb-24">
    <Link href="/home" className="text-sm font-semibold text-slate-500">← {t("players.backHome")}</Link>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2"><Users className="h-5 w-5 text-cyan-700" aria-hidden="true" />
          <h1 className="text-2xl font-black text-slate-950">{en ? "Our team" : "Unsere Mannschaft"}</h1></div>
        <p className="mt-1 text-sm text-slate-500">{en ? "All active members, birthdays and player passes." : "Alle aktiven Mitglieder, Geburtstage und Spielerpässe."}</p>
      </div>
      {canManageClub({ isPowerUser, role: membership.role }) ?
        <Link href="/players/new" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">{t("players.add")}</Link> : null}
    </div>
    {error ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{en ? "The team could not be loaded. Please try again." : "Die Mannschaft konnte nicht geladen werden. Bitte erneut versuchen."}</div> : <>
      {upcoming.length > 0 ? <section aria-labelledby="upcoming-birthdays" className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
        <h2 id="upcoming-birthdays" className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><Cake className="h-4 w-4 text-amber-700" aria-hidden="true" />{en ? "Upcoming birthdays" : "Nächste Geburtstage"}</h2>
        <ul className="space-y-2.5">{upcoming.map(member => <li key={member.id}>
          <Link href={`/players/${member.id}`} className="flex items-start gap-3 text-sm">
            <span className="shrink-0 rounded-lg bg-white px-2 py-1 font-bold tabular-nums text-slate-800">{member.birthday!.label}</span>
            <span className="min-w-0 flex-1 break-words py-1 font-semibold text-slate-800">{member.displayName}</span>
            {member.birthday!.daysAway === 0 ? <span className="shrink-0 rounded-full bg-amber-200 px-2 py-1 text-xs font-bold">{en ? "Today!" : "Heute!"}</span> : null}
          </Link>
        </li>)}</ul>
      </section> : null}
      <section aria-label={en ? "Team members" : "Mannschaftsmitglieder"} className="space-y-3">
        <form action="/players" method="get" className="flex gap-2">
          <input type="hidden" name="sort" value={sort} />
          <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
            <label htmlFor="member-search" className="sr-only">{en ? "Search members" : "Mitglieder suchen"}</label>
            <input id="member-search" name="q" defaultValue={query} maxLength={120} placeholder={en ? "Search name or nickname" : "Name oder Spitzname suchen"} className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm" /></div>
          <button type="submit" className="shrink-0 rounded-xl bg-slate-950 px-3 py-2.5 text-sm font-semibold text-white">{en ? "Search" : "Suchen"}</button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label={en ? "Sort members" : "Mitglieder sortieren"} className="flex rounded-xl bg-slate-100 p-1">
            {[["name", en ? "Names" : "Namen"], ["birthday", en ? "Birthdays" : "Geburtstage"]].map(([value, label]) =>
              <Link key={value} href={sortHref(value)} aria-current={sort === value ? "page" : undefined} className={`rounded-lg px-3 py-2 text-xs font-bold ${sort === value ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}>{label}</Link>)}
          </nav>
          <span className="text-xs text-slate-500">{query ? `${members.length} / ` : ""}{allMembers.length} {en ? "members" : "Mitglieder"}</span>
        </div>
        {members.length === 0 ? <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{query ? (en ? "No matching members." : "Keine passenden Mitglieder gefunden.") : t("players.empty")}</p> :
          <ul className="space-y-2">{members.map(member => <li key={member.id}>
            <Link href={`/players/${member.id}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-cyan-400">
              <div className="min-w-0 flex-1">
                <div className="break-words [overflow-wrap:anywhere] font-semibold text-slate-950">{member.displayName}
                  {ownPlayer?.id === member.id ? <span className="ml-2 inline-block text-xs font-medium text-cyan-700">{en ? "(you)" : "(du)"}</span> : null}</div>
                {member.nickname && member.nickname !== member.displayName ? <div className="mt-0.5 break-words text-xs text-slate-500">{member.nickname}</div> : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <Cake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{member.birthday ? (en ? "Birthday: " : "Geburtstag: ") + member.birthday.label : (en ? "Birthday not entered" : "Geburtstag nicht hinterlegt")}</span>
                  {member.birthday?.daysAway === 0 ? <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">{en ? "Today!" : "Heute!"}</span> : null}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </Link>
          </li>)}</ul>}
      </section>
    </>}
  </main>;
}

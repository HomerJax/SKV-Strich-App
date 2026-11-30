import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";
import { getDuesOrganizationMode, getMyOutstandingMembershipDues } from "@/lib/cashbox/membership-dues";

function money(amount: number) { return formatCents(amount); }

type RolePreview = "admin" | "kassenwart" | "spieler";

export default async function MannschaftskassePage({
  searchParams,
}: {
  searchParams: Promise<{ rolle?: string }>;
}) {

  const ctx = await requireCashboxAccess();
  // Preview is presentation-only. Server actions and API permissions always use
  // the real authenticated role from requireCashboxAccess().
  const params = await searchParams;
  const requestedRole = params.rolle;
  const previewRole: RolePreview = ctx.isClubAdmin && !ctx.isSupportView &&
    (requestedRole === "kassenwart" || requestedRole === "spieler")
    ? requestedRole
    : "admin";
  const isPreview = previewRole !== "admin";
  const viewCanManage = previewRole === "admin" ? ctx.canManageCashbox : previewRole === "kassenwart";
  const viewCanManageBeer = previewRole === "admin" ? ctx.canManageBeer : previewRole === "kassenwart";
  const db = createAdminClient();
  const billing = await getClubBillingAccess(db, ctx.clubId);
  const [duesOrg, outstandingMembershipDues] = await Promise.all([getDuesOrganizationMode(), getMyOutstandingMembershipDues()]);
  const [{ data: setupState }, { data: club }, { data: transactions, error: txError }, { data: penalties, error: penaltyError }, { data: settlements }, { data: beer, error: beerError }, { data: dues }, { data: members }] = await Promise.all([
    db.from("club_settings").select("cashbox_setup_completed").eq("club_id",ctx.clubId).maybeSingle(),
    db.from("clubs").select("display_name,name").eq("id",ctx.clubId).maybeSingle(),
    db.from("cash_transactions").select("id,amount_cents,title,kind,category,occurred_on").eq("club_id",ctx.clubId).order("created_at",{ascending:false}).limit(1000),
    db.from("penalties").select("id,player_id,resolved_at,type").eq("club_id",ctx.clubId).is("resolved_at",null).order("created_at",{ascending:false}).limit(1000),
    db.from("pilot_penalty_settlements").select("penalty_id,state").eq("club_id",ctx.clubId).limit(1000),
    db.from("beer_consumptions").select("id,player_id,payment_status").eq("club_id",ctx.clubId).eq("payment_status","pending").limit(1000),
    db.from("cash_contribution_members").select("player_id,status").eq("club_id",ctx.clubId).eq("status","open").limit(1000),
    db.from("pilot_parent_club_team_links").select("owner_club_id,target_club_id,status").eq("owner_club_id",ctx.clubId).eq("status","linked").limit(25),
  ]);
  if (txError || penaltyError || beerError) console.error("Cashbox dashboard data error", txError?.message, penaltyError?.message, beerError?.message);
  const review = new Map((settlements??[]).map(x=>[x.penalty_id,x.state]));
  const openPenalties=(penalties??[]).filter(p=>!["confirmed","cancelled"].includes(review.get(p.id)??"open"));
  const myPenaltyCount=openPenalties.filter(p=>p.player_id===ctx.player?.id).length;
  const myBeerCount=(beer??[]).filter(p=>p.player_id===ctx.player?.id).length;
  const myDues=(dues??[]).filter(p=>p.player_id===ctx.player?.id);
  const ownOpen=myPenaltyCount+myBeerCount+myDues.length+outstandingMembershipDues.charges.length;
  const posted=transactions??[];
  const canTakeOpeningBalance=viewCanManage&&!isPreview&&posted.length===0;
  const postedBalance=posted.reduce((sum,t)=>sum+t.amount_cents,0);
  const hasFullLedger=posted.length<1000;
  const needReview=openPenalties.filter(p=>review.get(p.id)==="reported").length+(beer??[]).length;
  const clubName=club?.display_name||club?.name||"Dein Team";
  const tiles=[
    {title:"Offene Posten",detail:viewCanManage?"Strafen und ausstehende Zahlungen prüfen":"Meine offenen Beträge, inklusive Mitgliedsbeiträge",href:"/mannschaftskasse/offen",accent:true},
    {title:"Verlauf",detail:"Buchungen und Zahlungen nachvollziehen",href:"/mannschaftskasse/verlauf"},
    ...(!viewCanManage?[{title:"Meine Beiträge",detail:"Mitgliedsbeiträge und Zahlungsstatus",href:duesOrg.hasParent&&duesOrg.mode==="central"?"/mannschaftskasse/beitraege?scope=parent":"/mannschaftskasse/beitraege"}]:[]),
    {title:"Bierkasse",detail:"Rangliste, Gönner und Zahlungen",href:"/mannschaftskasse/bier-rangliste"},
    {title:"Strafen",detail:"Kabinenregeln, Glücksrad und offene Strafen",href:"/mannschaftskasse/strafen"},
    ...(viewCanManage?[{title:"Mitgliedsbeiträge",detail:"Beiträge anlegen und Zahlungseingänge bestätigen",href:duesOrg.hasParent&&duesOrg.mode==="central"?"/mannschaftskasse/beitraege?scope=parent":"/mannschaftskasse/beitraege"}]:[]),
    ...(ctx.isClubAdmin&&previewRole==="admin"?[{title:billing.isPro?"Kassenkonten":"Kassenkonten · PRO",detail:billing.isPro?"Konten und Zuordnung verwalten":"Mehrere Kassenkonten mit PRO verwalten",href:billing.isPro?"/mannschaftskasse/konten":"/pro"}]:[]),
    ...(viewCanManageBeer?[{title:"Bierzahlungen",detail:"Zahlungen kontrollieren und bestätigen",href:"/mannschaftskasse/bier"}]:[]),
  ];
  return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28">
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/home" className="text-sm font-bold text-slate-500">← Home</Link>
      {ctx.isClubAdmin && !ctx.isSupportView ? <nav aria-label="Rollenansicht simulieren" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="mb-2 text-xs font-bold text-slate-600">Ansicht testen als</p>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {([
            ["admin", "Admin"],
            ["kassenwart", "Kassenwart"],
            ["spieler", "Spieler"],
          ] as const).map(([role, label]) => <Link
            key={role}
            href={role === "admin" ? "/mannschaftskasse" : `/mannschaftskasse?rolle=${role}`}
            aria-current={previewRole === role ? "page" : undefined}
            className={`rounded-lg px-2 py-2.5 text-center text-xs font-bold transition sm:text-sm ${previewRole === role ? "bg-slate-950 text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
          >{label}</Link>)}
        </div>
        {isPreview ? <p role="status" className="mt-3 text-xs leading-5 text-amber-800">Vorschau: So ist die Kassen-Startseite für {previewRole === "spieler" ? "Spieler" : "Kassenwarte"} aufgebaut. Deine echten Rechte bleiben unverändert. Aktionen sind in der Vorschau deaktiviert.</p> : null}
      </nav> : null}
      <header className="rounded-[28px] bg-slate-950 px-5 py-6 text-white shadow-xl shadow-slate-900/10">
        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-sky-300">strikr · {clubName}</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Mannschaftskasse</h1>
        <p className="mt-2 max-w-md text-sm text-slate-300">Alles Wichtige auf einen Blick. Bier, Strafen und Teamkasse bleiben getrennt.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-xs text-white/65">{viewCanManage?"Gebuchter Kassenstand":"Meine offenen Vorgänge"}</p>
            <p className="mt-1 text-2xl font-black">{viewCanManage?(hasFullLedger?money(postedBalance):"Im Verlauf"):ownOpen}</p>
            {viewCanManage?<p className="mt-1 text-[11px] text-white/60">{hasFullLedger?"Nur gebuchte Einnahmen und Ausgaben":"Mehr als 1.000 Buchungen – vollständigen Verlauf öffnen"}</p>:null}
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-xs text-white/65">{viewCanManage?"Zu prüfen":"Meine offenen Strafen"}</p>
            <p className="mt-1 text-2xl font-black">{viewCanManage?needReview:myPenaltyCount}</p>
            <p className="mt-1 text-[11px] text-white/60">Details unter Offene Posten</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {viewCanManage ? isPreview
            ? <span className="cursor-not-allowed rounded-xl bg-white/70 px-4 py-3 text-sm font-black text-slate-600" aria-disabled="true">+ Buchung erfassen</span>
            : <Link href="/mannschaftskasse/buchen" className="rounded-xl bg-white px-4 py-3 text-sm font-black text-slate-950">+ Buchung erfassen</Link>
            : null}
          {isPreview ? <span aria-disabled="true" className="cursor-not-allowed rounded-xl border border-white/25 px-4 py-3 text-sm font-bold text-white/70">Offene Posten ansehen</span> : <Link href="/mannschaftskasse/offen" className="rounded-xl border border-white/25 px-4 py-3 text-sm font-bold text-white">Offene Posten ansehen</Link>}
        </div>
      </header>
      {duesOrg.hasParent ? <section className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
        <p className="text-[11px] font-black uppercase tracking-widest text-sky-700">Dachverein · {duesOrg.parentName}</p>
        <h2 className="mt-1 text-lg font-black text-slate-950">Mitgliedsbeiträge</h2>
        <p className="mt-1 text-sm text-slate-600">{duesOrg.mode==="central"?"Die Beiträge werden zentral im Dachverein verwaltet.":"Aktuell verwaltet jede Mannschaft ihre Beiträge selbst."}</p>
        {isPreview ? <span className="mt-3 inline-flex cursor-not-allowed rounded-xl bg-slate-200 px-4 py-3 text-sm font-black text-slate-600" aria-disabled="true">Dachverein-Beiträge ansehen</span> : <Link href={duesOrg.canConfigure?"/admin/organization#mitgliedsbeitraege":"/mannschaftskasse/beitraege?scope=parent"} className="mt-3 inline-flex rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">{duesOrg.canConfigure?"Verwaltungsart festlegen →":"Dachverein-Beiträge ansehen →"}</Link>}
      </section> : null}
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black text-slate-950">Deine Bereiche</h2><span className="text-xs text-slate-500">Tippen zum Öffnen</span></div>
        <div className="grid gap-3 sm:grid-cols-2">{tiles.map(tile=>isPreview ? <div key={tile.title} className="flex min-h-28 cursor-not-allowed items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 opacity-80" aria-disabled="true">
          <span><span className="block text-base font-black text-slate-950">{tile.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{tile.detail}</span></span><span className="text-xs font-semibold text-slate-400">Vorschau</span>
        </div> : <Link key={tile.title} href={tile.href} className="group flex min-h-28 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
          <span><span className="block text-base font-black text-slate-950">{tile.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{tile.detail}</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
        </Link>)}</div>
      </section>
      {viewCanManage&&posted.length>0?<section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between"><h2 className="text-base font-black">Letzte Buchungen</h2>{!isPreview ? <Link href="/mannschaftskasse/verlauf" className="text-xs font-bold text-sky-700">Alle ansehen</Link> : null}</div>
        <div className="mt-3 divide-y divide-slate-100">{posted.slice(0,3).map(t=><div key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="block truncate font-semibold">{t.title}</span><span className="text-xs text-slate-500">{t.category}</span></span><span className="shrink-0 font-black tabular-nums">{money(t.amount_cents)}</span></div>)}</div>
      </section>:null}
      {!isPreview&&(members?.length??0)>0?<section className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="font-black">Dachverein</h2><p className="mt-1 text-sm text-slate-600">Die Mannschaften sind organisatorisch verknüpft. Ihre Kassen bleiben separat; hier wird nichts zusammengezählt.</p><Link className="mt-3 inline-block text-sm font-bold text-sky-700" href="/mannschaftskasse/dachverein">Mannschaften ansehen →</Link></section>:null}
      {!isPreview ? <section>
        <h2 className="mb-3 text-lg font-black text-slate-950">Weitere Funktionen</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/mannschaftskasse/kennenlernen" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">{ctx.isClubAdmin?"Einführung & Kasseneinstellungen":"Mannschaftskasse kennenlernen"}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{ctx.isClubAdmin?"Kasse verstehen oder Einstellungen verwalten":"So funktionieren Kasse, Beiträge und Zahlungen"}</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>
          {canTakeOpeningBalance?<Link href="/mannschaftskasse/anfangsbestand" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">Anfangsbestand übernehmen</span><span className="mt-1 block text-xs leading-5 text-slate-500">Vorhandenes Guthaben einmalig erfassen</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>:null}
        </div>
      </section> : null}
    </div>
  </main>;
}

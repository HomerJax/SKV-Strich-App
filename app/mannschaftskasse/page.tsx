import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";
import { getDuesOrganizationMode, getMyOutstandingMembershipDues } from "@/lib/cashbox/membership-dues";

function money(amount: number) { return formatCents(amount); }

export default async function MannschaftskassePage({searchParams}:{searchParams?:Promise<{setup_saved?:string;guide?:string}>}) {
  const query=await searchParams;
  const showGuide=query?.setup_saved==="1"||query?.guide==="1";
  const ctx = await requireCashboxAccess();
  const db = createAdminClient();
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
  const canTakeOpeningBalance=ctx.canManageCashbox&&posted.length===0;
  const postedBalance=posted.reduce((sum,t)=>sum+t.amount_cents,0);
  const hasFullLedger=posted.length<1000;
  const needReview=openPenalties.filter(p=>review.get(p.id)==="reported").length+(beer??[]).length;
  const clubName=club?.display_name||club?.name||"Dein Team";
  const tiles=[
    {title:"Offene Posten",detail:ctx.canManageCashbox?"Strafen und ausstehende Zahlungen prüfen":"Meine offenen Beträge, inklusive Mitgliedsbeiträge",href:"/mannschaftskasse/offen",accent:true},
    {title:"Verlauf",detail:"Buchungen und Zahlungen nachvollziehen",href:"/mannschaftskasse/verlauf"},
    ...(!ctx.canManageCashbox?[{title:"Meine Beiträge",detail:"Mitgliedsbeiträge und Zahlungsstatus",href:duesOrg.hasParent&&duesOrg.mode==="central"?"/mannschaftskasse/beitraege?scope=parent":"/mannschaftskasse/beitraege"}]:[]),
    {title:"Bierkasse",detail:"Rangliste, Gönner und Zahlungen",href:"/mannschaftskasse/bier-rangliste"},
    {title:"Strafen",detail:"Kabinenregeln, Glücksrad und offene Strafen",href:"/mannschaftskasse/strafen"},
    ...(ctx.canManageCashbox?[{title:"Mitgliedsbeiträge",detail:"Beiträge anlegen und Zahlungseingänge bestätigen",href:duesOrg.hasParent&&duesOrg.mode==="central"?"/mannschaftskasse/beitraege?scope=parent":"/mannschaftskasse/beitraege"}]:[]),
    ...(ctx.canManageBeer?[{title:"Bierzahlungen",detail:"Zahlungen kontrollieren und bestätigen",href:"/mannschaftskasse/bier"}]:[]),
  ];
  return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28">
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/home" className="text-sm font-bold text-slate-500">← Home</Link>
      <header className="rounded-[28px] bg-slate-950 px-5 py-6 text-white shadow-xl shadow-slate-900/10">
        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-sky-300">strikr · {clubName}</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Mannschaftskasse</h1>
        <p className="mt-2 max-w-md text-sm text-slate-300">Alles Wichtige auf einen Blick. Bier, Strafen und Teamkasse bleiben getrennt.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-xs text-white/65">{ctx.canManageCashbox?"Gebuchter Kassenstand":"Meine offenen Vorgänge"}</p>
            <p className="mt-1 text-2xl font-black">{ctx.canManageCashbox?(hasFullLedger?money(postedBalance):"Im Verlauf"):ownOpen}</p>
            {ctx.canManageCashbox?<p className="mt-1 text-[11px] text-white/60">{hasFullLedger?"Nur gebuchte Einnahmen und Ausgaben":"Mehr als 1.000 Buchungen – vollständigen Verlauf öffnen"}</p>:null}
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-xs text-white/65">{ctx.canManageCashbox?"Zu prüfen":"Meine offenen Strafen"}</p>
            <p className="mt-1 text-2xl font-black">{ctx.canManageCashbox?needReview:myPenaltyCount}</p>
            <p className="mt-1 text-[11px] text-white/60">Details unter Offene Posten</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {ctx.canManageCashbox?<Link href="/mannschaftskasse/buchen" className="rounded-xl bg-white px-4 py-3 text-sm font-black text-slate-950">+ Buchung erfassen</Link>:null}
          <Link href="/mannschaftskasse/offen" className="rounded-xl border border-white/25 px-4 py-3 text-sm font-bold text-white">Offene Posten ansehen</Link>
        </div>
      </header>
      {ctx.isClubAdmin && setupState?.cashbox_setup_completed!==true ? <section className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
        <p className="text-[11px] font-black uppercase tracking-widest text-sky-700">Erster Einstieg</p>
        <h2 className="mt-1 text-xl font-black text-slate-950">Richtet eure Mannschaftskasse ein</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Bereiche auswählen, Kassenwarte festlegen, fertig. Konten und Zahlungsarten könnt ihr auch später ergänzen.</p>
        <Link href="/mannschaftskasse/setup?module=full" className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Mannschaftskasse einrichten →</Link>
      </section> : null}
      {showGuide ? <section className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm" id="kassen-einfuehrung">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-black uppercase tracking-widest text-sky-700">{query?.setup_saved==="1"?"Einrichtung abgeschlossen":"Kurze Einführung"}</p><h2 className="mt-1 text-xl font-black text-slate-950">So funktioniert eure Kasse</h2></div>
          <Link href="/mannschaftskasse" className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700" aria-label="Einführung schließen">Schließen ×</Link>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-600">{ctx.canManageCashbox?"Du kannst jetzt Geldbewegungen erfassen und Zahlungseingänge prüfen. Mitglieder sehen ihre eigenen offenen Posten und die freigegebenen Übersichten.":"Hier findest du deine offenen Posten, kannst Zahlungen melden und siehst den Kassenverlauf."}</p>
        <div className="mt-4 grid gap-2">
          {canTakeOpeningBalance?<Link href="/mannschaftskasse/anfangsbestand" className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-bold text-slate-900">Optional · Vorhandenen Anfangsbestand übernehmen →<span className="mt-1 block text-xs font-normal text-slate-600">Nur falls ihr bereits Geld in der normalen Mannschaftskasse habt. Einmalig, vor der ersten Buchung.</span></Link>:null}
          {ctx.canManageCashbox?<Link href="/mannschaftskasse/buchen" className="rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-900">1 · Erste Einnahme oder Ausgabe buchen →</Link>:null}
          <Link href="/mannschaftskasse/offen" className="rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-900">{ctx.canManageCashbox?"2":"1"} · Offene Posten und Zahlungen ansehen →</Link>
          <Link href="/mannschaftskasse/verlauf" className="rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-900">{ctx.canManageCashbox?"3":"2"} · Buchungsverlauf kennenlernen →</Link>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-3">
          <p className="text-sm font-bold text-slate-900">Das sollten alle in der Mannschaft wissen</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">Spieler finden offene Posten unter „Offene Posten“ und melden dort Zahlungen. Kassenwarte prüfen den echten Geldeingang und bestätigen ihn anschließend. Die Bierkasse bleibt getrennt.</p>
        </div>
      </section> : null}
      {duesOrg.hasParent ? <section className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
        <p className="text-[11px] font-black uppercase tracking-widest text-sky-700">Dachverein · {duesOrg.parentName}</p>
        <h2 className="mt-1 text-lg font-black text-slate-950">Mitgliedsbeiträge</h2>
        <p className="mt-1 text-sm text-slate-600">{duesOrg.mode==="central"?"Die Beiträge werden zentral im Dachverein verwaltet.":"Aktuell verwaltet jede Mannschaft ihre Beiträge selbst."}</p>
        <Link href={duesOrg.canConfigure?"/admin/organization#mitgliedsbeitraege":"/mannschaftskasse/beitraege?scope=parent"} className="mt-3 inline-flex rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">{duesOrg.canConfigure?"Verwaltungsart festlegen →":"Dachverein-Beiträge ansehen →"}</Link>
      </section> : null}
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black text-slate-950">Deine Bereiche</h2><span className="text-xs text-slate-500">Tippen zum Öffnen</span></div>
        <div className="grid gap-3 sm:grid-cols-2">{tiles.map(tile=><Link key={tile.title} href={tile.href} className="group flex min-h-28 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
          <span><span className="block text-base font-black text-slate-950">{tile.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{tile.detail}</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
        </Link>)}</div>
      </section>
      {ctx.canManageCashbox&&posted.length>0?<section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between"><h2 className="text-base font-black">Letzte Buchungen</h2><Link href="/mannschaftskasse/verlauf" className="text-xs font-bold text-sky-700">Alle ansehen</Link></div>
        <div className="mt-3 divide-y divide-slate-100">{posted.slice(0,3).map(t=><div key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="block truncate font-semibold">{t.title}</span><span className="text-xs text-slate-500">{t.category}</span></span><span className="shrink-0 font-black tabular-nums">{money(t.amount_cents)}</span></div>)}</div>
      </section>:null}
      {(members?.length??0)>0?<section className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="font-black">Dachverein</h2><p className="mt-1 text-sm text-slate-600">Die Mannschaften sind organisatorisch verknüpft. Ihre Kassen bleiben separat; hier wird nichts zusammengezählt.</p><Link className="mt-3 inline-block text-sm font-bold text-sky-700" href="/mannschaftskasse/dachverein">Mannschaften ansehen →</Link></section>:null}
      <section>
        <h2 className="mb-3 text-lg font-black text-slate-950">Weitere Funktionen</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {ctx.isClubAdmin?<Link href="/mannschaftskasse/setup?module=full" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">Kasseneinstellungen</span><span className="mt-1 block text-xs leading-5 text-slate-500">Kassenwarte, Bereiche und Zahlungswege verwalten</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>:null}
          <Link href="/mannschaftskasse?guide=1#kassen-einfuehrung" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">Mannschaftskasse kennenlernen</span><span className="mt-1 block text-xs leading-5 text-slate-500">Kurze Einführung für Spieler und Kassenwarte</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>
          {canTakeOpeningBalance?<Link href="/mannschaftskasse/anfangsbestand" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">Anfangsbestand übernehmen</span><span className="mt-1 block text-xs leading-5 text-slate-500">Vorhandenes Guthaben einmalig erfassen</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>:null}
          {ctx.canManageCashbox?<Link href="/admin/penalties?tab=transactions" className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-400">
            <span><span className="block text-base font-black text-slate-950">Erweiterte Kassenverwaltung</span><span className="mt-1 block text-xs leading-5 text-slate-500">Buchungen und zusätzliche Kassenfunktionen</span></span><span aria-hidden className="text-2xl text-slate-400">›</span>
          </Link>:null}
        </div>
      </section>
    </div>
  </main>;
}

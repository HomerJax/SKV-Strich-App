import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { resolveDuesScope, getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";
import { createDuesBatchAction,reportDuesPaymentAction,reviewDuesPaymentAction,saveDuesPaymentSettingsAction, saveParentDuesModeAction } from "./actions";

type Params={scope?:string;notice?:string;batch?:string;filter?:string;view?:string};
function statusLabel(s:string){return s==="paid"?"Bestätigt":s==="reported"?"Wartet auf Bestätigung":s==="exempt"?"Befreit":"Offen";}
export default async function MemberDuesPage({searchParams}:{searchParams?:Promise<Params>}){
 const params=await searchParams;
 const organizationMode=await getDuesOrganizationMode();
 const requested=params?.scope==="parent"||(organizationMode.hasParent&&organizationMode.mode==="central")?"parent":"team";
 const scope=await resolveDuesScope(requested);
 const canConfigureDues=scope.canManage&&(await getClubBillingAccess(createAdminClient(),scope.id)).isPro;
 const ctx=await requireCashboxAccess();
 const db=createAdminClient();
 const [{data:settings},{data:charges,error},{data:batches},{data:owned},{data:linked}]=await Promise.all([
  db.from("membership_dues_settings").select("paypal_url,sumup_url,iban,account_holder").eq("scope_type",scope.type).eq("scope_id",scope.id).maybeSingle(),
  db.from("membership_dues_charges").select("id,batch_id,user_id,player_id,display_name,amount_cents,status,reference,payment_method").eq("scope_type",scope.type).eq("scope_id",scope.id).order("created_at",{ascending:false}).limit(1500),
  db.from("membership_dues_batches").select("id,title,due_date,created_at").eq("scope_type",scope.type).eq("scope_id",scope.id).order("created_at",{ascending:false}).limit(100),
  db.from("pilot_parent_clubs").select("owner_club_id").eq("owner_club_id",ctx.clubId).maybeSingle(),
  db.from("pilot_parent_club_team_links").select("owner_club_id").eq("target_club_id",ctx.clubId).eq("status","linked").maybeSingle()
 ]);
 if(error)throw new Error("Mitgliedsbeiträge konnten nicht geladen werden.");
 const {data:parentTeamRows,error:parentTeamError}=scope.type==="parent"
  ?await db.from("clubs").select("id,display_name,name").in("id",scope.clubIds).is("deleted_at",null)
  :{data:[],error:null};
 if(parentTeamError)throw new Error("Dachvereins-Mannschaften konnten nicht geladen werden.");
 const parentTeamNames=(parentTeamRows??[]).map(t=>t.display_name||t.name||"Mannschaft");
 const isCentralDues=scope.type==="parent"&&organizationMode.mode==="central";
 const entries=scope.canManage?(charges??[]):(charges??[]).filter(c=>c.user_id===scope.userId||(!c.user_id&&scope.type==="team"&&c.player_id===scope.playerId));
 const batchesMap=new Map((batches??[]).map(b=>[b.id,b]));
 const selectedBatch=(batches??[]).find(b=>String(b.id)===params?.batch)??batches?.[0]??null;
 const yearEntries=selectedBatch?entries.filter(c=>c.batch_id===selectedBatch.id):[];
 const allOverviewEntries=selectedBatch?(charges??[]).filter(c=>c.batch_id===selectedBatch.id):[];
 const ownTeamOnly=isCentralDues&&params?.view==="team";
 const teamName=parentTeamRows?.find(t=>t.id===ctx.clubId)?.display_name||parentTeamRows?.find(t=>t.id===ctx.clubId)?.name||"Meine Mannschaft";
 const {data:teamPlayers,error:teamPlayersError}=ownTeamOnly
  ?await db.from("players").select("id,user_id").eq("club_id",ctx.clubId).eq("is_active",true).eq("is_guest",false).limit(3000)
  :{data:[],error:null};
 if(teamPlayersError)throw new Error("Mannschaftsmitglieder konnten nicht geladen werden.");
 const teamUserIds=new Set((teamPlayers??[]).map(p=>p.user_id).filter(Boolean));
 const teamPlayerIds=new Set((teamPlayers??[]).map(p=>p.id));
 const overviewEntries=ownTeamOnly?allOverviewEntries.filter(c=>c.user_id?teamUserIds.has(c.user_id):teamPlayerIds.has(c.player_id)):allOverviewEntries;
 const overviewPaid=overviewEntries.filter(c=>c.status==="paid").length;
 const overviewOpen=overviewEntries.filter(c=>c.status==="open").length;
 const overviewReported=overviewEntries.filter(c=>c.status==="reported").length;
 const overviewExempt=overviewEntries.filter(c=>c.status==="exempt").length;
 const isActiveTeamOrParent=scope.type==="parent"?organizationMode.hasParent:requested==="team";
 const showTeamOverview=!scope.canManage&&isActiveTeamOrParent;

 const open=yearEntries.filter(c=>c.status==="open"),reported=yearEntries.filter(c=>c.status==="reported"),paid=yearEntries.filter(c=>c.status==="paid"),exempt=yearEntries.filter(c=>c.status==="exempt");
 const filter=["all","open","reported","paid","exempt"].includes(params?.filter??"")?params?.filter??"all":"all";
 const visibleEntries=filter==="all"?yearEntries:yearEntries.filter(c=>c.status===filter);
 const listHref=(batchId:number,filterValue:string)=>"/mannschaftskasse/beitraege?"+new URLSearchParams({...(scope.type==="parent"?{scope:"parent"}:{}),batch:String(batchId),...(filterValue!=="all"?{filter:filterValue}:{}),...(ownTeamOnly?{view:"team"}:{})}).toString();
 const batchName=selectedBatch?.title??"Noch kein Jahresbeitrag";
 const viewHref=(view:string)=>"/mannschaftskasse/beitraege?"+new URLSearchParams({scope:"parent",...(selectedBatch?{batch:String(selectedBatch.id)}:{}),view}).toString();
 
 const managementPanel=organizationMode.hasParent&&organizationMode.canConfigure?<section className="rounded-2xl border border-slate-200 bg-white p-4">
  <p className="text-[11px] font-black uppercase tracking-widest text-sky-700">Dachverein · Einstellungen</p>
  <h2 className="mt-1 text-lg font-black">Wer verwaltet die Mitgliedsbeiträge?</h2>
  <p className="mt-1 text-sm text-slate-500">Eine Einstellung für den gesamten Dachverein und seine Mannschaften.</p>
  <form action={saveParentDuesModeAction} className="mt-4 space-y-3">
   <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3"><input type="radio" name="management_mode" value="team" defaultChecked={organizationMode.mode==="team"} className="mt-1"/><span><b className="block text-sm">Jede Mannschaft selbst</b><span className="text-xs text-slate-500">Jedes Team verwaltet seine eigenen Mitgliedsbeiträge.</span></span></label>
   <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3"><input type="radio" name="management_mode" value="central" defaultChecked={organizationMode.mode==="central"} className="mt-1"/><span><b className="block text-sm">Zentral über den Dachverein</b><span className="text-xs text-slate-500">Eine gemeinsame Beitragsliste für alle Teams; die Teamkassen bleiben unabhängig.</span></span></label>
   <button className="w-full rounded-xl bg-slate-950 p-3 text-sm font-black text-white">Verwaltungsart speichern</button>
  </form>
  <p className="mt-3 text-xs text-slate-500">Ein Wechsel ist nur möglich, solange noch keine Beitragsposten in der bisherigen oder neuen Struktur existieren. So werden keine Forderungen verborgen oder doppelt erzeugt.</p>
 </section>:null;
 if(organizationMode.hasParent&&requested==="team"&&organizationMode.mode==="central"){
  return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-2xl space-y-4">
   <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
   <header className="rounded-[26px] bg-slate-950 p-5 text-white"><p className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · {scope.name}</p><h1 className="mt-2 text-2xl font-black">Mitgliedsbeiträge</h1></header>
   <section className="rounded-2xl border border-sky-200 bg-white p-5"><h2 className="text-lg font-black">Mitgliedsbeiträge werden im Dachverein verwaltet</h2><p className="mt-2 text-sm leading-6 text-slate-600">{organizationMode.parentName} organisiert die Vereinsbeiträge zentral. Hier gibt es deshalb keine eigene Beitragsliste und keine Beitragseinstellungen. Bier-, Straf- und Mannschaftskasse bleiben weiterhin bei deinem Team.</p>
    <Link href="/mannschaftskasse/beitraege?scope=parent" className="mt-4 inline-block rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Zu den Mitgliedsbeiträgen im Dachverein</Link>
   </section>
  </div></main>;
 }
 if(organizationMode.hasParent&&requested==="parent"&&organizationMode.mode==="team"){
  return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-2xl space-y-4">
   <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
   <header className="rounded-[26px] bg-slate-950 p-5 text-white"><p className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · Dachverein</p><h1 className="mt-2 text-2xl font-black">Mitgliedsbeiträge</h1></header>
   {params?.notice?<p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold">{params.notice==="mode-existing"?"Verwaltungsart kann nicht gewechselt werden: Es existieren bereits Beitragsforderungen.":params.notice==="mode-saved"?"Verwaltungsart gespeichert.":"Einstellung konnte nicht geändert werden."}</p>:null}
   {managementPanel}
   <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-black">Aktuell: Jede Mannschaft verwaltet ihre Beiträge selbst</h2><p className="mt-2 text-sm text-slate-600">Du kannst die Verwaltung oben auf den Dachverein umstellen. Die separaten Teamkassen für Bier, Strafen und Ausgaben bleiben davon unberührt.</p><Link href="/mannschaftskasse/beitraege" className="mt-4 inline-block text-sm font-black text-sky-700">Zur Team-Beitragsverwaltung →</Link></section>
  </div></main>;
 }
 const notices:Record<string,string>={created:"Beiträge wurden erstellt.",reported:"Zahlung gemeldet. Die Bestätigung durch den Kassenwart steht noch aus.",confirmed:"Zahlung bestätigt.",rejected:"Zahlungsmeldung zurückgewiesen.",exempt:"Mitglied vom Beitrag befreit.","settings-saved":"Zahlungswege gespeichert.",forbidden:"Keine Berechtigung für diese Aktion.",invalid:"Aktion nicht möglich.","invalid-batch":"Bitte Titel, Betrag und Datum prüfen.","invalid-settings":"Bitte Zahlungslinks und IBAN prüfen.","no-players":"Keine aktiven Mitglieder gefunden.",error:"Speichern fehlgeschlagen. Bitte erneut versuchen.","mode-saved":"Verwaltungsart gespeichert.","mode-existing":"Verwaltungsart kann nicht geändert werden: Es existieren bereits Beitragsforderungen.","mode-blocked":"Die Beitragsverwaltung liegt auf der anderen Ebene."};
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-3xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-[11px] font-black uppercase tracking-widest text-sky-300">strikr · {scope.type==="parent"?"Dachverein":"Team"}</span><h1 className="mt-2 text-2xl font-black">{scope.type==="parent"?`Dachverein ${scope.name}`:"Mitgliedsbeiträge"}</h1><p className="mt-2 text-sm text-slate-300">{scope.type==="parent"?"Zentrale Mitgliedsbeiträge · "+batchName:scope.name+" · "+batchName}</p>{scope.type==="parent"?<p className="mt-2 text-xs leading-5 text-white/75">Gemeinsam für {parentTeamNames.join(" · ") || "die verknüpften Mannschaften"} · Ein Beitrag pro Mitglied, auch bei mehreren Teams.</p>:null}
   <div className="mt-4 grid grid-cols-3 gap-2">
    <div className="rounded-2xl bg-white/10 p-3"><p className="text-[11px] text-white/65">Bezahlt</p><p className="mt-1 text-2xl font-black">{scope.canManage?paid.length:overviewPaid}</p></div>
    <div className="rounded-2xl bg-white/10 p-3"><p className="text-[11px] text-white/65">Offen</p><p className="mt-1 text-2xl font-black">{scope.canManage?open.length:overviewOpen}</p></div>
    <div className="rounded-2xl bg-amber-400/15 p-3"><p className="text-[11px] text-amber-200">Prüfen</p><p className="mt-1 text-2xl font-black">{scope.canManage?reported.length:overviewReported}</p></div>
   </div>
   {selectedBatch?<p className="mt-3 text-xs text-white/70">Beitrag pro Mitglied: <b className="text-white">{formatCents(allOverviewEntries[0]?.amount_cents??0)}</b> · {scope.canManage?yearEntries.length:overviewEntries.length} Mitglieder · {scope.canManage?exempt.length:overviewExempt} befreit</p>:null}
  </header>
  {isCentralDues?<section className="rounded-2xl border border-sky-200 bg-white p-4">
    <p className="text-[11px] font-black uppercase tracking-widest text-sky-700">Gemeinsame Beitragsverwaltung</p>
    <h2 className="mt-1 text-lg font-black text-slate-950">Mitgliedsbeiträge im Dachverein</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600">Dein Team bleibt ausgewählt. Die Mitgliedsbeiträge werden zentral durch {scope.name} verwaltet. Die gemeinsame Liste umfasst {parentTeamNames.length} Mannschaften. Ein Mitglied zahlt nur einmal, auch wenn es in mehreren Teams spielt.</p>
    <div className="mt-3 flex flex-wrap gap-2">{parentTeamNames.map((name,i)=><span key={i} className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-900">{name}</span>)}</div>
    <p className="mt-3 text-xs text-slate-500">Alle Mitglieder sehen Namen und Beitragsstatus. Nur Berechtigte dürfen Beiträge bearbeiten oder Zahlungen bestätigen.</p>
  </section>:null}
  {requested==="parent"?managementPanel:null}
  {(owned||linked)&&scope.type==="team"?<Link className="block rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-bold text-sky-900" href="/mannschaftskasse/beitraege?scope=parent">Zum Dachvereinsbeitrag wechseln ›</Link>:null}
  {scope.type==="parent"&&!isCentralDues?<Link className="block rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold" href="/mannschaftskasse/beitraege">Zur Team-Beitragsverwaltung ›</Link>:null}
  {params?.notice?<p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold">{notices[params.notice]||"Aktion abgeschlossen."}</p>:null}
  {showTeamOverview&&selectedBatch?<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
   <div className="p-4">
    <h2 className="text-lg font-black text-slate-950">{scope.type==="parent"?(ownTeamOnly?teamName:"Alle Mitglieder im Dachverein"):"Beitragsübersicht der Mannschaft"}</h2>
    {isCentralDues?<nav aria-label="Beitragsübersicht filtern" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
      <Link href={viewHref("all")} aria-current={!ownTeamOnly?"page":undefined} className={`rounded-lg px-2 py-2 text-center text-xs font-bold ${!ownTeamOnly?"bg-slate-950 text-white":"text-slate-600"}`}>Gesamter Dachverein</Link>
      <Link href={viewHref("team")} aria-current={ownTeamOnly?"page":undefined} className={`rounded-lg px-2 py-2 text-center text-xs font-bold ${ownTeamOnly?"bg-slate-950 text-white":"text-slate-600"}`}>Meine Mannschaft</Link>
    </nav>:null}
    <p className="mt-1 text-sm text-slate-600">{selectedBatch.title} · {scope.type==="parent"?(ownTeamOnly?"Gefiltert auf "+teamName:"Gemeinsame Liste für "+(parentTeamNames.join(" und ")||"die verknüpften Mannschaften")):"Für Mitglieder dieser Mannschaft"}.</p>
    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
     <div className="rounded-xl bg-slate-50 p-3"><strong className="block text-lg text-slate-950">{overviewPaid}</strong><span className="text-xs text-slate-600">Bezahlt</span></div>
     <div className="rounded-xl bg-slate-50 p-3"><strong className="block text-lg text-slate-950">{overviewOpen}</strong><span className="text-xs text-slate-600">Offen</span></div>
     <div className="rounded-xl bg-slate-50 p-3"><strong className="block text-lg text-slate-950">{overviewReported}</strong><span className="text-xs text-slate-600">In Prüfung</span></div>
    </div>
    {overviewExempt>0?<p className="mt-2 text-xs text-slate-500">{overviewExempt} ohne Beitragspflicht</p>:null}
    <p className="mt-3 text-xs text-slate-500">Sichtbar sind nur Name und Beitragsstatus. Zahlungsart, Kontodaten und Verwendungszweck bleiben privat. Eine gemeldete Zahlung gilt erst nach Bestätigung als bezahlt.</p>
   </div>
   <div className="divide-y divide-slate-100">{overviewEntries.map(c=><div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
    <span className="min-w-0 truncate text-sm font-bold text-slate-950">{c.display_name}</span>
    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${c.status==="paid"?"bg-emerald-50 text-emerald-800":c.status==="reported"?"bg-amber-50 text-amber-900":c.status==="exempt"?"bg-slate-100 text-slate-600":"bg-rose-50 text-rose-800"}`}>{c.status==="exempt"?"Nicht beitragspflichtig":statusLabel(c.status)}</span>
   </div>)}</div>
  </section>:null}
  {scope.canManage&&reported.length>0?<section className="rounded-2xl border border-amber-200 bg-white p-4">
   <div className="flex items-center justify-between"><h2 className="text-lg font-black">Zahlungen prüfen</h2><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">{reported.length}</span></div>
   <p className="mt-1 text-sm text-slate-500">Diese Mitglieder haben ihre Zahlung gemeldet. Bitte erst nach tatsächlichem Geldeingang bestätigen.</p>
   <div className="mt-3 space-y-2">{reported.map(c=><div key={c.id} className="rounded-xl bg-slate-50 p-3"><div className="flex justify-between gap-2"><span className="text-sm font-bold">{c.display_name}</span><span className="text-sm font-black">{formatCents(c.amount_cents)}</span></div><p className="mt-1 text-xs text-slate-500">{c.payment_method==="bank"?"Überweisung":c.payment_method==="paypal"?"PayPal":c.payment_method==="sumup"?"SumUp":"Bar"}</p><div className="mt-3 flex flex-wrap gap-2"><form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="paid" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Eingang bestätigen</button></form><form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="open" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Zurückweisen</button></form></div></div>)}</div>
  </section>:null}
  {!scope.canManage&&(batches??[]).length>0?<section className="rounded-2xl border border-slate-200 bg-white p-4">
   <h2 className="text-sm font-black text-slate-950">Beitragsjahr</h2>
   <div className="mt-3 flex flex-wrap gap-2">{(batches??[]).map(b=><Link key={b.id} href={listHref(b.id,"all")} className={`rounded-xl border px-3 py-2 text-sm font-bold ${selectedBatch?.id===b.id?"border-slate-950 bg-slate-950 text-white":"border-slate-200 bg-slate-50 text-slate-700"}`}>{b.title}</Link>)}</div>
  </section>:null}
  {scope.canManage&&(batches??[]).length>0?<section className="rounded-2xl border border-slate-200 bg-white p-4">
   <h2 className="text-sm font-black text-slate-950">Beitragsjahr auswählen</h2>
   <div className="mt-3 flex flex-wrap gap-2">{(batches??[]).map(b=><Link key={b.id} href={listHref(b.id,"all")} className={`rounded-xl border px-3 py-2 text-sm font-bold ${selectedBatch?.id===b.id?"border-slate-950 bg-slate-950 text-white":"border-slate-200 bg-slate-50 text-slate-700"}`}>{b.title}</Link>)}</div>
  </section>:null}
  {canConfigureDues?<details className="rounded-2xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-base font-black">+ Jahresbeitrag festlegen</summary>
   <p className="mt-3 text-sm text-slate-600">Erstellt eine Forderung je aktivem Mitglied. Im Dachverein wird ein angemeldetes Mitglied aus mehreren Teams nur einmal erfasst. Noch nicht registrierte Spielerprofile können nicht automatisch sicher zusammengeführt werden.</p>
   <form action={createDuesBatchAction} className="mt-4 space-y-3"><input type="hidden" name="scope" value={scope.type}/>
    <label className="block text-sm font-bold">Bezeichnung<input name="title" required maxLength={120} placeholder="z. B. Mitgliedsbeitrag 2027" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">Betrag pro Mitglied (€)<input name="amount" required inputMode="decimal" placeholder="z. B. 30,00" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">Fällig bis (optional)<input type="date" name="due_date" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Jahresbeitrag speichern & Mitgliederliste öffnen</button>
   </form>
  </details>:null}
  {scope.canManage?<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="p-4"><h2 className="text-lg font-black">{scope.type==="parent"?"Alle Mitglieder im Dachverein":"Mitgliederliste"}</h2>
      <p className="mt-1 text-sm text-slate-500">{selectedBatch?selectedBatch.title+" · "+yearEntries.length+" Mitglieder":"Lege oben einen Jahresbeitrag fest. Danach erscheint hier die vollständige Mitgliederliste."}</p>
      {selectedBatch?<nav aria-label="Mitgliederstatus" className="mt-4 flex flex-wrap gap-2">
        {([{key:"all",label:"Alle",count:yearEntries.length},{key:"open",label:"Offen",count:open.length},{key:"reported",label:"Prüfen",count:reported.length},{key:"paid",label:"Bezahlt",count:paid.length},{key:"exempt",label:"Befreit",count:exempt.length}] as const).map(x=><Link key={x.key} href={listHref(selectedBatch.id,x.key)} className={`rounded-full border px-3 py-2 text-xs font-bold ${filter===x.key?"border-slate-950 bg-slate-950 text-white":"border-slate-200 bg-white text-slate-600"}`}>{x.label} {x.count}</Link>)}
      </nav>:null}
    </div>
    <div className="divide-y divide-slate-100">{visibleEntries.map(c=><div key={c.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0"><span className="block truncate text-sm font-black text-slate-950">{c.display_name}</span><span className="text-xs text-slate-500">{formatCents(c.amount_cents)}</span></div>
      <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${c.status==="paid"?"bg-emerald-50 text-emerald-800":c.status==="reported"?"bg-amber-50 text-amber-900":c.status==="exempt"?"bg-slate-100 text-slate-600":"bg-rose-50 text-rose-800"}`}>{statusLabel(c.status)}</span>
      {c.status==="reported"?<form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="paid" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">Bestätigen</button></form>:null}
      {c.status==="open"?<form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="paid" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Als bezahlt markieren</button></form>:null}
      {c.status==="open"?<form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="exempt" className="px-2 py-2 text-xs font-bold text-slate-500">Befreien</button></form>:null}
      </div>
    </div>)}</div>
    {selectedBatch&&visibleEntries.length===0?<p className="px-4 pb-4 text-sm text-slate-500">Keine Mitglieder in diesem Status.</p>:null}
    <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">Die Liste zeigt den Status des ausgewählten Beitragsjahrs. Andere Jahre bleiben getrennt.</p>
  </section>:null}
  {!scope.canManage?<section className="rounded-2xl border border-slate-200 bg-white p-4">
   <h2 className="text-lg font-black">{scope.canManage?"Beiträge und Mitglieder":"Meine Beiträge"}</h2>
   <p className="mt-1 text-sm text-slate-500">{scope.canManage?"Alle Forderungen dieser Kasse":"Hier kannst du eine Zahlung melden. Erst nach Freigabe gilt sie als bezahlt."}</p>
   {yearEntries.length===0?<p className="mt-4 text-sm text-slate-500">Noch keine Beiträge vorhanden.</p>:null}
   <div className="mt-3 space-y-2">{yearEntries.slice(0,100).map(c=><details key={c.id} className="rounded-xl border border-slate-200 p-3"><summary className="flex cursor-pointer items-center justify-between gap-3"><span className="min-w-0"><span className="block truncate text-sm font-black">{scope.canManage?c.display_name:batchesMap.get(c.batch_id)?.title||"Mitgliedsbeitrag"}</span><span className="block text-xs text-slate-500">{scope.canManage?batchesMap.get(c.batch_id)?.title:statusLabel(c.status)} · {statusLabel(c.status)}</span></span><span className="shrink-0 text-sm font-black">{formatCents(c.amount_cents)}</span></summary>
    {c.status==="open"&&!scope.canManage?<div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      <p className="text-xs text-slate-500">Verwendungszweck: <b>{c.reference}</b></p>
      {settings?.iban?<div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-bold">Überweisung</p><p className="mt-1 break-all">{settings.iban}</p><p className="text-xs text-slate-500">{settings.account_holder}</p></div>:null}
      <div className="flex flex-wrap gap-2">{settings?.paypal_url?<a href={settings.paypal_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">PayPal öffnen ↗</a>:null}{settings?.sumup_url?<a href={settings.sumup_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">SumUp öffnen ↗</a>:null}</div>
      <form action={reportDuesPaymentAction} className="space-y-2"><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><label className="block text-xs font-bold">Wie hast du bezahlt?<select name="method" required className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"><option value="">Bitte auswählen</option><option value="bank">Überweisung</option><option value="paypal">PayPal</option><option value="sumup">SumUp</option><option value="cash">Bar</option></select></label><button className="w-full rounded-lg bg-slate-950 p-3 text-sm font-black text-white">Zahlung melden</button></form>
     </div>:null}
    {scope.canManage&&["open","reported"].includes(c.status)?<div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">{["paid","exempt"].map(decision=><form key={decision} action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value={decision} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">{decision==="paid"?"Zahlung bestätigen":"Befreien"}</button></form>)}</div>:null}
   </details>)}</div>
   {yearEntries.length>100?<p className="mt-3 text-xs text-slate-500">Es werden zunächst 100 Einträge angezeigt.</p>:null}
  </section>:null}
  {canConfigureDues?<details className="rounded-2xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer font-black">Zahlungswege einrichten</summary><p className="mt-2 text-sm text-slate-500">PayPal und SumUp öffnen die Links; der Kassenwart bestätigt den Zahlungseingang. Automatische SumUp-Verifizierung ist noch nicht aktiv.</p>
   <form action={saveDuesPaymentSettingsAction} className="mt-4 space-y-3"><input type="hidden" name="scope" value={scope.type}/>
    <label className="block text-sm font-bold">PayPal-Link<input type="url" name="paypal_url" defaultValue={settings?.paypal_url||""} placeholder="https://paypal.me/..." className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">SumUp-Zahlungslink<input type="url" name="sumup_url" defaultValue={settings?.sumup_url||""} placeholder="https://pay.sumup.com/..." className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">IBAN für Überweisungen<input name="iban" defaultValue={settings?.iban||""} placeholder="DE..." className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">Kontoinhaber<input name="account_holder" defaultValue={settings?.account_holder||""} className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Zahlungswege speichern</button>
   </form>
  </details>:null}
  <p className="text-xs leading-5 text-slate-500">Sicherheit: Die neuen Forderungen werden separat geführt. Für Einzelteams werden bestätigte Zahlungen im Teamkassenbuch erfasst. Dachvereinsbeiträge bleiben in der zentralen Beitragsübersicht und werden nicht einzelnen Teamkassen gutgeschrieben.</p>
 </div></main>;
}

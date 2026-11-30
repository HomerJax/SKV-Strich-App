import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { resolveDuesScope } from "@/lib/cashbox/membership-dues";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCents } from "@/lib/cashbox/money";
import { createDuesBatchAction,reportDuesPaymentAction,reviewDuesPaymentAction,saveDuesPaymentSettingsAction } from "./actions";

type Params={scope?:string;notice?:string};
function statusLabel(s:string){return s==="paid"?"Bestätigt":s==="reported"?"Wartet auf Bestätigung":s==="exempt"?"Befreit":"Offen";}
export default async function MemberDuesPage({searchParams}:{searchParams?:Promise<Params>}){
 const params=await searchParams,requested=params?.scope==="parent"?"parent":"team";
 const scope=await resolveDuesScope(requested);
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
 const entries=scope.canManage?(charges??[]):(charges??[]).filter(c=>c.user_id===scope.userId||(!c.user_id&&scope.type==="team"&&c.player_id===scope.playerId));
 const batchesMap=new Map((batches??[]).map(b=>[b.id,b]));
 const open=entries.filter(c=>c.status==="open"),reported=entries.filter(c=>c.status==="reported"),paid=entries.filter(c=>c.status==="paid");
 const notices:Record<string,string>={created:"Beiträge wurden erstellt.",reported:"Zahlung gemeldet. Die Bestätigung durch den Kassenwart steht noch aus.",confirmed:"Zahlung bestätigt.",rejected:"Zahlungsmeldung zurückgewiesen.",exempt:"Mitglied vom Beitrag befreit.","settings-saved":"Zahlungswege gespeichert.",forbidden:"Keine Berechtigung für diese Aktion.",invalid:"Aktion nicht möglich.","invalid-batch":"Bitte Titel, Betrag und Datum prüfen.","invalid-settings":"Bitte Zahlungslinks und IBAN prüfen.","no-players":"Keine aktiven Mitglieder gefunden.",error:"Speichern fehlgeschlagen. Bitte erneut versuchen."};
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-3xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-[11px] font-black uppercase tracking-widest text-sky-300">strikr · {scope.type==="parent"?"Dachverein":"Team"}</span><h1 className="mt-2 text-2xl font-black">Mitgliedsbeiträge</h1><p className="mt-2 text-sm text-slate-300">{scope.name} · Beiträge und Zahlungen an einem Ort.</p>
   <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-white/65">Offen</p><p className="mt-1 text-xl font-black">{formatCents(open.reduce((n,c)=>n+c.amount_cents,0))}</p></div><div className="rounded-2xl bg-white/10 p-4"><p className="text-xs text-white/65">Bestätigt</p><p className="mt-1 text-xl font-black">{formatCents(paid.reduce((n,c)=>n+c.amount_cents,0))}</p></div></div>
  </header>
  {(owned||linked)&&scope.type==="team"?<Link className="block rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-bold text-sky-900" href="/mannschaftskasse/beitraege?scope=parent">Zum Dachvereinsbeitrag wechseln ›</Link>:null}
  {scope.type==="parent"?<Link className="block rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold" href="/mannschaftskasse/beitraege">Zur Team-Beitragsverwaltung ›</Link>:null}
  {params?.notice?<p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold">{notices[params.notice]||"Aktion abgeschlossen."}</p>:null}
  {scope.canManage?<section className="rounded-2xl border border-slate-200 bg-white p-4">
   <div className="flex items-center justify-between"><h2 className="text-lg font-black">Kassenwart · Übersicht</h2><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">{reported.length} zu prüfen</span></div>
   <p className="mt-1 text-sm text-slate-500">Forderungen verwalten, eingegangene Zahlungen bestätigen und Mitglieder befreien.</p>
   {reported.length>0?<div className="mt-3 space-y-2">{reported.slice(0,20).map(c=><div key={c.id} className="rounded-xl bg-slate-50 p-3"><div className="flex justify-between gap-2"><span className="text-sm font-bold">{c.display_name}</span><span className="text-sm font-black">{formatCents(c.amount_cents)}</span></div><p className="mt-1 text-xs text-slate-500">{batchesMap.get(c.batch_id)?.title} · {c.payment_method==="bank"?"Überweisung":c.payment_method==="paypal"?"PayPal":c.payment_method==="sumup"?"SumUp":"Bar"}</p><div className="mt-3 flex gap-2"><form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="paid" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Eingang bestätigen</button></form><form action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value="open" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Zurückweisen</button></form></div></div>)}</div>:<p className="mt-3 text-sm text-slate-500">Keine Zahlungen warten auf Bestätigung.</p>}
  </section>:null}
  {scope.canManage?<details className="rounded-2xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-base font-black">+ Neue Beiträge anlegen</summary>
   <p className="mt-3 text-sm text-slate-600">Erstellt eine Forderung je aktivem Mitglied. Im Dachverein wird ein angemeldetes Mitglied aus mehreren Teams nur einmal erfasst. Noch nicht registrierte Spielerprofile können nicht automatisch sicher zusammengeführt werden.</p>
   <form action={createDuesBatchAction} className="mt-4 space-y-3"><input type="hidden" name="scope" value={scope.type}/>
    <label className="block text-sm font-bold">Bezeichnung<input name="title" required maxLength={120} placeholder="z. B. Mitgliedsbeitrag 2027" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">Betrag pro Mitglied (€)<input name="amount" required inputMode="decimal" placeholder="z. B. 30,00" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <label className="block text-sm font-bold">Fällig bis (optional)<input type="date" name="due_date" className="mt-1 block w-full rounded-xl border border-slate-300 p-3"/></label>
    <button className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white">Beiträge für Mitglieder erstellen</button>
   </form>
  </details>:null}
  <section className="rounded-2xl border border-slate-200 bg-white p-4">
   <h2 className="text-lg font-black">{scope.canManage?"Beiträge und Mitglieder":"Meine Beiträge"}</h2>
   <p className="mt-1 text-sm text-slate-500">{scope.canManage?"Alle Forderungen dieser Kasse":"Hier kannst du eine Zahlung melden. Erst nach Freigabe gilt sie als bezahlt."}</p>
   {entries.length===0?<p className="mt-4 text-sm text-slate-500">Noch keine Beiträge vorhanden.</p>:null}
   <div className="mt-3 space-y-2">{entries.slice(0,100).map(c=><details key={c.id} className="rounded-xl border border-slate-200 p-3"><summary className="flex cursor-pointer items-center justify-between gap-3"><span className="min-w-0"><span className="block truncate text-sm font-black">{scope.canManage?c.display_name:batchesMap.get(c.batch_id)?.title||"Mitgliedsbeitrag"}</span><span className="block text-xs text-slate-500">{scope.canManage?batchesMap.get(c.batch_id)?.title:statusLabel(c.status)} · {statusLabel(c.status)}</span></span><span className="shrink-0 text-sm font-black">{formatCents(c.amount_cents)}</span></summary>
    {c.status==="open"&&!scope.canManage?<div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      <p className="text-xs text-slate-500">Verwendungszweck: <b>{c.reference}</b></p>
      {settings?.iban?<div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-bold">Überweisung</p><p className="mt-1 break-all">{settings.iban}</p><p className="text-xs text-slate-500">{settings.account_holder}</p></div>:null}
      <div className="flex flex-wrap gap-2">{settings?.paypal_url?<a href={settings.paypal_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">PayPal öffnen ↗</a>:null}{settings?.sumup_url?<a href={settings.sumup_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">SumUp öffnen ↗</a>:null}</div>
      <form action={reportDuesPaymentAction} className="space-y-2"><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><label className="block text-xs font-bold">Wie hast du bezahlt?<select name="method" required className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"><option value="">Bitte auswählen</option><option value="bank">Überweisung</option><option value="paypal">PayPal</option><option value="sumup">SumUp</option><option value="cash">Bar</option></select></label><button className="w-full rounded-lg bg-slate-950 p-3 text-sm font-black text-white">Zahlung melden</button></form>
     </div>:null}
    {scope.canManage&&["open","reported"].includes(c.status)?<div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">{["paid","exempt"].map(decision=><form key={decision} action={reviewDuesPaymentAction}><input type="hidden" name="scope" value={scope.type}/><input type="hidden" name="charge_id" value={c.id}/><button name="decision" value={decision} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">{decision==="paid"?"Zahlung bestätigen":"Befreien"}</button></form>)}</div>:null}
   </details>)}</div>
   {entries.length>100?<p className="mt-3 text-xs text-slate-500">Es werden zunächst 100 Einträge angezeigt.</p>:null}
  </section>
  {scope.canManage?<details className="rounded-2xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer font-black">Zahlungswege einrichten</summary><p className="mt-2 text-sm text-slate-500">PayPal und SumUp öffnen die Links; der Kassenwart bestätigt den Zahlungseingang. Automatische SumUp-Verifizierung ist noch nicht aktiv.</p>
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

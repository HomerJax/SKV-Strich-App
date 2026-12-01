import Link from "next/link";
import { requirePowerUser } from "@/lib/auth/power-user";
import ShareCardsDevPage from "@/app/dev/share-cards/page";

export const dynamic = "force-dynamic";
export default async function PowerUserShareCardsPage(){
  await requirePowerUser();
  return <main className="min-h-screen bg-slate-50 p-4 sm:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <Link href="/power-user" className="inline-flex rounded-xl border bg-white px-4 py-2 text-sm font-bold">← Power User</Link>
      <header className="rounded-3xl border bg-white p-5"><p className="text-xs font-bold uppercase tracking-widest text-slate-500">Power User · Designkontrolle</p><h1 className="mt-2 text-3xl font-black">Karten-Galerie</h1><p className="mt-2 text-sm text-slate-600">Alle unten dargestellten Designbeispiele verwenden Beispieldaten. Die persönliche Siegercard hat ein eigenes Portrait-Layout. Falls verfügbar wird dein eigenes Profilbild in der persönlichen Vorschau verwendet. Keine Veröffentlichung oder Buchung wird ausgelöst.</p></header>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Siegercard","team","4:5"],["Persönliche Siegercard","personal","4:5"],["Persönliche Siegercard · Story","personal-story","9:16"],["Siegercard · Story","team-story","9:16"],["Turniersieger","tournament","4:5"],["Teamaufstellung","lineup","4:5"]
        ].map(([label,kind,ratio])=><article key={kind} className="min-w-0 rounded-2xl border bg-white p-3"><h2 className="mb-2 text-sm font-black">{label}</h2><a href={`/api/power-user/card-preview?kind=${kind}${kind.startsWith("personal")?"&v=2":""}`} target="_blank" rel="noreferrer"><img loading="lazy" src={`/api/power-user/card-preview?kind=${kind}`} alt={label} className="mx-auto w-full max-w-[360px] rounded-xl object-contain" style={{aspectRatio:ratio.replace(":"," / ")}}/></a><a href={`/api/power-user/card-preview?kind=${kind}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-bold underline">Originalgröße öffnen</a></article>)}
      </section>
      <section className="rounded-2xl border bg-white p-4"><h2 className="font-black">Weitere Karten & Auszeichnungen</h2><p className="mt-1 text-xs text-slate-500">Live-Vorschauen verwenden den aktiven Verein und können bei fehlenden Daten oder Pilotfreigabe nicht verfügbar sein.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{[["Top-10-Tabelle (live)","/api/share/standings/image"],["Wochenreport (Pilot, live)","/api/share/standings/weekly/image"],["Elfmeter · Moments Design","/power-user/moments-preview"],["Alle Badges","/power-user/badges"],["Saisonabschluss-Vorschau","/power-user/season-end-preview"]].map(([label,href])=><Link key={href} href={href} className="rounded-xl border p-3 text-sm font-bold">{label} →</Link>)}</div></section>
      <details className="rounded-2xl border bg-white"><summary className="cursor-pointer p-4 font-black">MVP-Cards und weitere Siegercard-Farbvarianten</summary><ShareCardsDevPage/></details>
    </div>
  </main>
}
import Link from "next/link";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { redirect } from "next/navigation";
import BookingWizard from "./BookingWizard";

export default async function CashboxBookingPage(){
 const ctx=await requireCashboxAccess();
 if(!ctx.canManageCashbox||ctx.isSupportView) redirect("/mannschaftskasse");
 return <main className="min-h-screen bg-[#f5f6f8] px-4 py-6 pb-28"><div className="mx-auto max-w-xl space-y-4">
  <Link href="/mannschaftskasse" className="text-sm font-bold text-slate-500">← Mannschaftskasse</Link>
  <header className="rounded-[26px] bg-slate-950 p-5 text-white"><span className="text-xs font-black uppercase tracking-widest text-sky-300">strikr · Kasse</span><h1 className="mt-2 text-2xl font-black">Buchung hinzufügen</h1><p className="mt-1 text-sm text-slate-300">Ein Vorgang nach dem anderen. Einfach und nachvollziehbar.</p></header>
  <BookingWizard/>
 </div></main>;
}

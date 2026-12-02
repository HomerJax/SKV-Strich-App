"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquarePlus } from "lucide-react";
export default function FeedbackButton(){
 const pathname=usePathname();
 return <Link href={"/feedback?from="+encodeURIComponent(pathname==="/feedback"?"/home":pathname||"/home")} title="Feedback geben" aria-label="Feedback geben" className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border border-cyan-200 bg-cyan-50 px-2 text-xs font-extrabold text-slate-900 transition hover:bg-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 sm:h-11 sm:px-4 sm:text-sm">
 <MessageSquarePlus className="h-4 w-4 shrink-0 text-cyan-700 sm:h-5 sm:w-5"/>Feedback
 </Link>;
}

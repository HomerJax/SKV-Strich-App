import Link from "next/link";
import {getAuthContext} from "@/lib/auth/context";
import {redirect} from "next/navigation";
import {loadSeasonRecap} from "@/lib/seasons/recap-preview";
import SeasonRecapPreview from "@/components/power-user/SeasonRecapPreview";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams?:Promise<{season?:string}>}){const ctx=await getAuthContext();if(!ctx.user)redirect("/login");const params=await searchParams;const raw=params?.season;const id=raw===undefined?undefined:Number(raw);if(id!==undefined&&(!Number.isSafeInteger(id)||id<=0))redirect('/home');const data=await loadSeasonRecap(true,id);if(!data)return <main className="p-6"><Link href="/home">← Home</Link><p>Für dich ist noch kein abgeschlossener Saisonrückblick verfügbar.</p></main>;return <SeasonRecapPreview data={data} live/>;}

import Link from "next/link";
import {getAuthContext} from "@/lib/auth/context";
import {redirect} from "next/navigation";
import {loadSeasonRecap} from "@/lib/seasons/recap-preview";
import SeasonRecapPreview from "@/components/power-user/SeasonRecapPreview";
export const dynamic="force-dynamic";
export default async function Page(){const ctx=await getAuthContext();if(!ctx.user)redirect("/login");const data=await loadSeasonRecap(true);if(!data)return <main className="p-6"><Link href="/home">← Home</Link><p>Für dich ist noch kein abgeschlossener Saisonrückblick verfügbar.</p></main>;return <SeasonRecapPreview data={data} live/>;}

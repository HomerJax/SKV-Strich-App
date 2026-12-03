import { requirePowerUser } from "@/lib/auth/power-user";
import { loadSeasonRecap } from "@/lib/seasons/recap-preview";
import SeasonRecapPreview from "@/components/power-user/SeasonRecapPreview";
import { podiumPlace } from "@/lib/seasons/podium";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Page({searchParams}:{searchParams?:Promise<{view?:string;place?:string}>}) {
  await requirePowerUser();
  try {
    const data = await loadSeasonRecap();
    const params=await searchParams;
    if(data) return <SeasonRecapPreview data={data} startAtChampion={params?.view==="champion"||params?.view==="podium"} initialPlace={podiumPlace(Number(params?.place))??1}/>;
    return <main className="p-6"><Link href="/power-user">← Power User</Link><p className="mt-4">Für dein eigenes Spielerprofil wurde keine Saison gefunden.</p></main>;
  } catch(error) {
    console.error("Season recap preview failed",error);
    return <main className="p-6"><Link href="/power-user">← Power User</Link><p className="mt-4">Deine Saisonstatistiken konnten nicht geladen werden. Bitte versuche es erneut.</p></main>;
  }
}

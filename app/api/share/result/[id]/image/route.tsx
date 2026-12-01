import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { getPersonalHighlight } from "@/lib/share/personal-highlight";
import type { ExtendedResultShareData } from "@/components/share/result-share/result-share.types";
import { getPersonalWin } from "@/lib/share/personal-win";
import { ImageResponse } from "next/og";
import { cachedShareImage, shareImageKey, shareImageSourceKey } from "@/lib/share/image-render-cache";
import ResultShareCard from "@/components/share/result-share/ResultShareCard";
import { ResultStoryShareCard, isStorySharePilotClub } from "@/components/share/result-share/StoryShareCard";
import { getResultShareData } from "@/lib/share/result-share";
import { localeFromAcceptLanguage, normalizeLocale } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/messages";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const locale =
      normalizeLocale(url.searchParams.get("lang")) ??
      localeFromAcceptLanguage(request.headers.get("accept-language"));
    const personal = url.searchParams.get("personal") === "1";
    let personalWinnerName: string | undefined;
    let personalHighlight: ExtendedResultShareData['personalHighlight'];
    let personalScore: {goalsA:string;goalsB:string;photoUrl?:string|null;teamName?:string;gameCount?:number} | undefined;
    if (personal) {
      const ctx = await getAuthContext();
      if (!ctx.user || !ctx.activeClubId || !ctx.player || !ctx.memberships.some(m=>m.club_id===ctx.activeClubId && m.user_id===ctx.user?.id && m.id!=="__power_user__")) return new Response("Forbidden", {status:403,headers:{"Cache-Control":"no-store"}});
      const win = await getPersonalWin(await createClient(),ctx.activeClubId,ctx.player,Number(id));
      if (!win) return new Response("Forbidden", {status:403,headers:{"Cache-Control":"no-store"}});
      personalWinnerName=win.name; personalScore=win;
      if(win.seasonId && win.date && win.completedAt) personalHighlight=await getPersonalHighlight(await createClient(),ctx.activeClubId,ctx.player.id,win.seasonId,win.date,Number(id)).catch(()=>undefined);
    }
    const baseData = await getResultShareData(id, locale);
    if(personalScore && (personalScore.goalsA!==baseData.goalsA || personalScore.goalsB!==baseData.goalsB)) return new Response("Result changed", {status:409,headers:{"Cache-Control":"no-store"}});
    const data = {...baseData,personalWinnerName,personalPhotoUrl:personalScore?.photoUrl,personalTeamName:personalScore?.teamName,personalGameCount:personalScore?.gameCount,personalHighlight};

    const story = url.searchParams.get("format") === "story";
    if (story && !personal && !isStorySharePilotClub(data.clubId)) {
      return new Response("Story-Layout nur für das Pilotteam verfügbar.", { status: 403 });
    }

    // RLS-protected session/result data is loaded afresh before checking the
    // short-lived render cache. Expiring Supabase signed photo tokens do not
    // force re-rendering when the underlying image is unchanged.
    const imageKey = shareImageKey("result-v1", {
      ...data,
      story,
      winnerPhotoUrl: shareImageSourceKey(data.winnerPhotoUrl),
    });

    if(personal) return new ImageResponse(story ? <ResultStoryShareCard data={data} /> : <ResultShareCard data={data} />, {width:1080,height:story?1920:1350,headers:{"Cache-Control":"private, no-store"}});
    return cachedShareImage(imageKey, () => new ImageResponse(story ? <ResultStoryShareCard data={data} /> : <ResultShareCard data={data} />, {
      width: 1080,
      height: story ? 1920 : 1350,
    }));
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : translate(
            localeFromAcceptLanguage(request.headers.get("accept-language")),
            "resultShare.shareImageFailed",
          );

    return new Response(message, {
      status: 500,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  }
}
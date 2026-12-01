import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/context";
import { getBaseShareBranding } from "@/lib/share/brand";
import ResultShareCard from "@/components/share/result-share/ResultShareCard";
import { ResultStoryShareCard } from "@/components/share/result-share/StoryShareCard";
import type { ExtendedResultShareData } from "@/components/share/result-share/result-share.types";
import LineupShareCard from "@/components/share/LineupShareCard";
import ShareCardShell from "@/components/share/ShareCardShell";
import { promises as fs } from "node:fs";
import path from "node:path";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  const ctx=await getAuthContext();
  if(!ctx.user || !ctx.isPowerUser)return new Response("Forbidden",{status:403,headers:{"Cache-Control":"no-store"}});
  const kind=new URL(request.url).searchParams.get("kind")??"personal";
  if(!["personal","team","personal-story","team-story","tournament","lineup"].includes(kind))return new Response("Unknown card",{status:400});
  const branding={...await getBaseShareBranding(),clubName:"1. FC Beispiel"};
  let photo:string|null=null;
  try{photo=(kind.startsWith("personal")?"data:image/jpeg;base64,":"data:image/png;base64,")+(await fs.readFile(path.join(process.cwd(),"public/dev/mock-winner-story.png"))).toString("base64")}catch{}
  const data:ExtendedResultShareData={sessionId:1001,title:"Ergebnis",subtitle:"Trainingsabend",date:"26.11.2026",goalsA:"8",goalsB:"5",teamAName:"Team Blau",teamBName:"Team Weiß",winnerLabel:"Team Blau gewinnt",winnerPhotoUrl:photo,branding,clubName:branding.clubName,strikrLogoUrl:branding.appLogoUrl,clubPrimaryColor:"#2563eb",locale:"de",personalWinnerName:kind.startsWith("personal")?"Max":undefined,personalTeamName:"Team Blau",personalGameCount:1,personalHighlight:kind.startsWith("personal")?{kind:"streak",value:3}:undefined,tournamentWinnerName:kind==="tournament"?"Team Blau":undefined};
  if(kind.startsWith("personal") && ctx.player && ctx.activeClubId && ctx.player.club_id===ctx.activeClubId && ctx.player.user_id===ctx.user.id){
    const db=await createClient();
    const {data:profile}=await db.from("players").select("photo_path,first_name,nickname").eq("id",ctx.player.id).eq("club_id",ctx.activeClubId).maybeSingle();
    if(profile){
      data.personalWinnerName=(profile.nickname?.trim() || profile.first_name?.trim() || "Max").slice(0,24);
      data.personalPhotoUrl=profile.photo_path ? db.storage.from("player-photos").getPublicUrl(profile.photo_path).data.publicUrl : null;
    }
  }
  const headers={"Cache-Control":"private, no-store"};
  if(kind==="lineup"){
    const players=(names:string[])=>names.map((name,i)=>({id:String(i),name}));
    return new ImageResponse(<ShareCardShell branding={branding}><LineupShareCard data={{title:"Teamaufstellung",subtitle:"Donnerstagstraining",date:data.date,branding,teamA:{name:"Team Blau",players:players(["Max","Tom","Lukas","Paul","Emil","Tim"])},teamB:{name:"Team Weiß",players:players(["Ben","Alex","Marco","Jan","David","Leo"])}}}/></ShareCardShell>,{width:1200,height:1500,headers});
  }
  const story=kind.endsWith("-story");
  return new ImageResponse(story?<ResultStoryShareCard data={data}/>:<ResultShareCard data={data}/>,{width:1080,height:story?1920:1350,headers});
}

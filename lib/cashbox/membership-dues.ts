import "server-only";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";

export type DuesScope={type:"team"|"parent";id:string;name:string;canManage:boolean;clubIds:string[];userId:string;playerId:number|null};

export async function resolveDuesScope(requested?:string):Promise<DuesScope>{
 const ctx=await requireCashboxAccess();
 const db=createAdminClient();
 const {data:club}=await db.from("clubs").select("name,display_name").eq("id",ctx.clubId).maybeSingle();
 const team:DuesScope={type:"team",id:ctx.clubId,name:club?.display_name||club?.name||"Team",canManage:ctx.canManageCashbox&&!ctx.isSupportView,clubIds:[ctx.clubId],userId:ctx.user.id,playerId:ctx.player?.id??null};
 if(requested!=="parent")return team;
 const {data:owned}=await db.from("pilot_parent_clubs").select("owner_club_id,name,admin_user_ids").eq("owner_club_id",ctx.clubId).maybeSingle();
 const {data:joined}=owned?{data:null}:await db.from("pilot_parent_club_team_links").select("owner_club_id").eq("target_club_id",ctx.clubId).eq("status","linked").maybeSingle();
 const ownerId=owned?.owner_club_id||joined?.owner_club_id;
 if(!ownerId)return team;
 const {data:parent}=owned?{data:owned}:await db.from("pilot_parent_clubs").select("owner_club_id,name,admin_user_ids").eq("owner_club_id",ownerId).maybeSingle();
 if(!parent)return team;
 const {data:links}=await db.from("pilot_parent_club_team_links").select("target_club_id").eq("owner_club_id",ownerId).eq("status","linked");
 return {type:"parent",id:ownerId,name:parent.name,canManage:!ctx.isSupportView&&(parent.admin_user_ids||[]).includes(ctx.user.id),clubIds:[ownerId,...(links??[]).map(l=>l.target_club_id)],userId:ctx.user.id,playerId:ctx.player?.id??null};
}

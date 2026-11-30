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
 return {type:"parent",id:ownerId,name:parent.name,canManage:!ctx.isSupportView&&(ctx.isPowerUser||(parent.admin_user_ids||[]).includes(ctx.user.id)),clubIds:[ownerId,...(links??[]).map(l=>l.target_club_id)],userId:ctx.user.id,playerId:ctx.player?.id??null};
}

export type DuesOrganizationMode={hasParent:boolean;parentId:string|null;parentName:string|null;mode:"team"|"central";canConfigure:boolean};
export async function getDuesOrganizationMode():Promise<DuesOrganizationMode>{
 const ctx=await requireCashboxAccess();
 const db=createAdminClient();
 const {data:owned,error:ownedError}=await db.from("pilot_parent_clubs").select("owner_club_id,name,admin_user_ids").eq("owner_club_id",ctx.clubId).maybeSingle();
 if(ownedError)throw new Error("Dachverein konnte nicht geladen werden.");
 const {data:link,error:linkError}=owned?{data:null,error:null}:await db.from("pilot_parent_club_team_links").select("owner_club_id").eq("target_club_id",ctx.clubId).eq("status","linked").maybeSingle();
 if(linkError)throw new Error("Dachvereinszuordnung konnte nicht geladen werden.");
 const parentId=owned?.owner_club_id||link?.owner_club_id||null;
 if(!parentId)return {hasParent:false,parentId:null,parentName:null,mode:"team",canConfigure:false};
 const {data:parent,error:parentError}=owned?{data:owned,error:null}:await db.from("pilot_parent_clubs").select("owner_club_id,name,admin_user_ids").eq("owner_club_id",parentId).maybeSingle();
 if(parentError||!parent)throw new Error("Dachvereinseinstellungen konnten nicht geladen werden.");
 const {data:settings,error:settingsError}=await db.from("membership_dues_parent_modes").select("management_mode").eq("parent_club_id",parentId).maybeSingle();
 if(settingsError)throw new Error("Beitragsmodus konnte nicht geladen werden.");
 return {hasParent:true,parentId,parentName:parent.name,mode:settings?.management_mode==="central"?"central":"team",canConfigure:!ctx.isSupportView&&(ctx.isPowerUser||(parent.admin_user_ids||[]).includes(ctx.user.id))};
}

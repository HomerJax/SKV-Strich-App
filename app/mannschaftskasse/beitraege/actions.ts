"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getClubBillingAccess } from "@/lib/billing/club-billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveDuesScope, getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import { parseEuroToCents } from "@/lib/cashbox/money";

function route(scope:string,notice:string){return "/mannschaftskasse/beitraege?"+new URLSearchParams({...(scope==="parent"?{scope:"parent"}:{}),notice}).toString();}
function validUrl(value:string,provider:"paypal"|"sumup"){if(!value)return null;try{const u=new URL(value);if(u.protocol!=="https:")return null;const host=u.hostname.toLowerCase();if(provider==="paypal"?!["paypal.com","www.paypal.com","paypal.me","www.paypal.me"].includes(host):!["sumup.com","www.sumup.com","pay.sumup.com"].includes(host))return null;return u.toString();}catch{return null;}}
function refresh(){revalidatePath("/mannschaftskasse/beitraege");revalidatePath("/mannschaftskasse");revalidatePath("/mannschaftskasse/dachverein");}
async function enforceDuesMode(requested:string){
 const mode=await getDuesOrganizationMode();
 if(mode.hasParent&&((requested==="team"&&mode.mode==="central")||(requested==="parent"&&mode.mode==="team")))redirect(route(requested,"mode-blocked"));
}
export async function saveParentDuesModeAction(data:FormData){
 const mode=await getDuesOrganizationMode(),next=String(data.get("management_mode")||"");
 if(!mode.hasParent||!mode.parentId||!mode.canConfigure||!["team","central"].includes(next))redirect("/admin/organization?dues_notice=forbidden#mitgliedsbeitraege");
 if(mode.mode===next)redirect("/admin/organization?dues_notice=saved#mitgliedsbeitraege");
 const db=createAdminClient();
 const {data:links,error:linkError}=await db.from("pilot_parent_club_team_links").select("target_club_id").eq("owner_club_id",mode.parentId).eq("status","linked");
 if(linkError)redirect("/admin/organization?dues_notice=error#mitgliedsbeitraege");
 const teamIds=[mode.parentId,...(links??[]).map(l=>l.target_club_id)];
 // Switching modes must never hide or silently duplicate outstanding charges.
 const [parentCheck,teamCheck]=await Promise.all([
   db.from("membership_dues_charges").select("id",{count:"exact",head:true}).eq("scope_type","parent").eq("scope_id",mode.parentId),
   db.from("membership_dues_charges").select("id",{count:"exact",head:true}).eq("scope_type","team").in("scope_id",teamIds),
 ]);
 if(parentCheck.error||teamCheck.error)redirect("/admin/organization?dues_notice=error#mitgliedsbeitraege");
 if((parentCheck.count??0)>0||(teamCheck.count??0)>0)redirect("/admin/organization?dues_notice=existing#mitgliedsbeitraege");
 const {error}=await db.from("membership_dues_parent_modes").upsert({parent_club_id:mode.parentId,management_mode:next,updated_by:(await resolveDuesScope()).userId,updated_at:new Date().toISOString()},{onConflict:"parent_club_id"});
 if(error)redirect("/admin/organization?dues_notice=error#mitgliedsbeitraege");
 refresh();
 redirect("/admin/organization?dues_notice=saved#mitgliedsbeitraege");
}
export async function saveDuesPaymentSettingsAction(data:FormData){
 const requested=String(data.get("scope")||"team");
 await enforceDuesMode(requested);
 const scope=await resolveDuesScope(requested);
 if(!scope.canManage||scope.type!==requested)redirect(route(requested,"forbidden"));
 if(!(await getClubBillingAccess(createAdminClient(),scope.id)).isPro)redirect(route(requested,"pro"));
 const paypal=String(data.get("paypal_url")||"").trim(),sumup=String(data.get("sumup_url")||"").trim(),iban=String(data.get("iban")||"").trim().replace(/\s/g,"").toUpperCase(),holder=String(data.get("account_holder")||"").trim();
 const paypalUrl=validUrl(paypal,"paypal"),sumupUrl=validUrl(sumup,"sumup");
 if((paypal&&!paypalUrl)||(sumup&&!sumupUrl)||(iban&&!/^[A-Z]{2}[0-9A-Z]{13,32}$/.test(iban))||holder.length>120)redirect(route(requested,"invalid-settings"));
 const db=createAdminClient();const {error}=await db.from("membership_dues_settings").upsert({scope_type:scope.type,scope_id:scope.id,paypal_url:paypalUrl,sumup_url:sumupUrl,iban:iban||null,account_holder:holder||null,updated_by:scope.userId,updated_at:new Date().toISOString()},{onConflict:"scope_type,scope_id"});
 if(error)redirect(route(requested,"error"));refresh();redirect(route(requested,"settings-saved"));
}
export async function createDuesBatchAction(data:FormData){
 const requested=String(data.get("scope")||"team");
 await enforceDuesMode(requested);
 const scope=await resolveDuesScope(requested);
 if(!scope.canManage||scope.type!==requested)redirect(route(requested,"forbidden"));
 if(!(await getClubBillingAccess(createAdminClient(),scope.id)).isPro)redirect(route(requested,"pro"));
 const title=String(data.get("title")||"").trim(),amount=parseEuroToCents(String(data.get("amount")||"")),due=String(data.get("due_date")||"").trim();
 if(!title||title.length>120||!amount||amount<=0||amount>100000000||(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due)))redirect(route(requested,"invalid-batch"));
 const db=createAdminClient();
 const {data:players,error:playersError}=await db.from("players").select("id,user_id,name,nickname,first_name,last_name,club_id").in("club_id",scope.clubIds).eq("is_active",true).eq("is_guest",false).limit(3000);
 if(playersError||!players?.length)redirect(route(requested,"no-players"));
 const unique=new Map<string,(typeof players)[number]>();
 for(const p of players){const key=p.user_id?"u:"+p.user_id:"p:"+p.id;if(!unique.has(key))unique.set(key,p);}
 const {data:batch,error:batchError}=await db.from("membership_dues_batches").insert({scope_type:scope.type,scope_id:scope.id,title,amount_cents:amount,due_date:due||null,created_by:scope.userId}).select("id").single();
 if(batchError||!batch)redirect(route(requested,"error"));
 const charges=[...unique.entries()].map(([key,p])=>({batch_id:batch.id,scope_type:scope.type,scope_id:scope.id,payer_key:key,user_id:p.user_id,player_id:p.id,display_name:p.nickname||[p.first_name,p.last_name].filter(Boolean).join(" ")||p.name,amount_cents:amount,reference:"STRIKR-"+batch.id+"-"+p.id}));
 const {error}=await db.from("membership_dues_charges").insert(charges);
 if(error){await db.from("membership_dues_batches").delete().eq("id",batch.id).eq("scope_id",scope.id);redirect(route(requested,"error"));}
 refresh();redirect("/mannschaftskasse/beitraege?"+new URLSearchParams({...(requested==="parent"?{scope:"parent"}:{}),batch:String(batch.id),notice:"created"}).toString());
}
export async function reportDuesPaymentAction(data:FormData){
 const requested=String(data.get("scope")||"team");
 await enforceDuesMode(requested);
 const scope=await resolveDuesScope(requested);
 if(scope.type!==requested)redirect(route(requested,"forbidden"));
 const id=Number(data.get("charge_id")),method=String(data.get("method")||"");
 if(!Number.isSafeInteger(id)||!["paypal","bank","sumup","cash"].includes(method))redirect(route(requested,"invalid"));
 const db=createAdminClient();const {data:charge}=await db.from("membership_dues_charges").select("id,user_id,player_id,status").eq("id",id).eq("scope_id",scope.id).eq("scope_type",scope.type).maybeSingle();
 if(!charge||charge.status!=="open")redirect(route(requested,"invalid"));
 const allowed=charge.user_id===scope.userId||(!charge.user_id&&scope.type==="team"&&charge.player_id===scope.playerId);
 if(!allowed)redirect(route(requested,"forbidden"));
 const {data:updated,error}=await db.from("membership_dues_charges").update({status:"reported",payment_method:method,reported_at:new Date().toISOString()}).eq("id",id).eq("status","open").select("id").maybeSingle();
 if(error||!updated)redirect(route(requested,"error"));
 await db.from("membership_dues_events").insert({charge_id:id,actor_user_id:scope.userId,action:"reported",payment_method:method});
 refresh();redirect(route(requested,"reported"));
}
export async function reviewDuesPaymentAction(data:FormData){
 const requested=String(data.get("scope")||"team");
 await enforceDuesMode(requested);
 const scope=await resolveDuesScope(requested);
 if(!scope.canManage||scope.type!==requested)redirect(route(requested,"forbidden"));
 const id=Number(data.get("charge_id")),decision=String(data.get("decision")||"");
 if(!Number.isSafeInteger(id)||!["paid","open","exempt"].includes(decision))redirect(route(requested,"invalid"));
 const db=createAdminClient();
 const {data:charge}=await db.from("membership_dues_charges").select("id,status,amount_cents,batch_id,display_name").eq("id",id).eq("scope_type",scope.type).eq("scope_id",scope.id).maybeSingle();
 if(!charge||!["open","reported"].includes(charge.status)||(decision==="open"&&charge.status!=="reported"))redirect(route(requested,"invalid"));
 if(decision==="paid"&&scope.type==="team"){
  const {data:batch}=await db.from("membership_dues_batches").select("title").eq("id",charge.batch_id).eq("scope_id",scope.id).maybeSingle();
  const {error:txnError}=await db.from("cash_transactions").insert({club_id:scope.id,amount_cents:charge.amount_cents,kind:"income",category:"Mitgliedsbeiträge",title:(batch?.title||"Mitgliedsbeitrag")+" · "+charge.display_name,source_type:"membership_dues",source_id:id,source_key:"membership_dues:"+id,created_by:scope.userId});
  if(txnError&&txnError.code!=="23505")redirect(route(requested,"error"));
 }
 const {data:updated,error}=await db.from("membership_dues_charges").update({status:decision,reviewed_by:scope.userId,reviewed_at:new Date().toISOString(),paid_at:decision==="paid"?new Date().toISOString():null,paid_by:decision==="paid"?scope.userId:null}).eq("id",id).in("status",["open","reported"]).select("id").maybeSingle();
 if(error||!updated)redirect(route(requested,"error"));
 await db.from("membership_dues_events").insert({charge_id:id,actor_user_id:scope.userId,action:decision,payment_method:null});
 refresh();redirect(route(requested,decision==="paid"?"confirmed":decision==="exempt"?"exempt":"rejected"));
}

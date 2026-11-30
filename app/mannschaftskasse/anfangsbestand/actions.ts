"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCashboxAccess } from "@/lib/cashbox/access";
import { parseEuroToCents } from "@/lib/cashbox/money";

export async function saveOpeningBalanceAction(data:FormData){
 const ctx=await requireCashboxAccess({manage:true});
 if(ctx.isSupportView) redirect("/mannschaftskasse");
 const value=String(data.get("amount")??"").trim();
 const amount=parseEuroToCents(value);
 if(!amount||amount<=0||amount>100000000)redirect("/mannschaftskasse/anfangsbestand?error=amount");
 const db=createAdminClient();
 const {count,error:countError}=await db.from("cash_transactions").select("id",{count:"exact",head:true}).eq("club_id",ctx.clubId);
 if(countError)redirect("/mannschaftskasse/anfangsbestand?error=load");
 if((count??0)!==0)redirect("/mannschaftskasse/anfangsbestand?error=existing");
 const {error}=await db.from("cash_transactions").insert({
   club_id:ctx.clubId,amount_cents:amount,kind:"income",
   category:"Anfangsbestand",title:"Übernommener Anfangsbestand",
   notes:"Einmalige Bestandsübernahme bei Einrichtung der Mannschaftskasse; keine neue Einnahme.",
   source_type:"manual",source_key:"cashbox-opening:"+ctx.clubId,
   created_by:ctx.user.id,
 });
 if(error)redirect("/mannschaftskasse/anfangsbestand?error=save");
 revalidatePath("/mannschaftskasse");
 revalidatePath("/mannschaftskasse/verlauf");
 redirect("/mannschaftskasse?guide=1&opening_saved=1#kassen-einfuehrung");
}

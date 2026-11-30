import { requireCashboxAccess } from "@/lib/cashbox/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import CashboxIntroductionWizard from "./CashboxIntroductionWizard";

export default async function CashboxIntroductionPage({searchParams}:{searchParams?:Promise<{setup_saved?:string}>}){
 const ctx=await requireCashboxAccess();
 const db=createAdminClient();
 const [mode,transactions,q]=await Promise.all([
  getDuesOrganizationMode(),
  db.from("cash_transactions").select("id",{count:"exact",head:true}).eq("club_id",ctx.clubId),
  searchParams,
 ]);
 if(transactions.error)throw new Error("Kassenstatus konnte nicht geladen werden.");
 return <CashboxIntroductionWizard canManage={ctx.canManageCashbox&&!ctx.isSupportView} canTakeOpeningBalance={ctx.canManageCashbox&&!ctx.isSupportView&&(transactions.count??0)===0} duesCentral={mode.hasParent&&mode.mode==="central"} parentName={mode.parentName} setupSaved={q?.setup_saved==="1"}/>;
}

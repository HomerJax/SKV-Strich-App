import { requireCashboxAccess } from "@/lib/cashbox/access";
import { getDuesOrganizationMode } from "@/lib/cashbox/membership-dues";
import CashboxIntroductionWizard from "./CashboxIntroductionWizard";
import { redirect } from "next/navigation";

export default async function CashboxIntroductionPage(){
 const [ctx,mode]=await Promise.all([requireCashboxAccess(),getDuesOrganizationMode()]);
 if(ctx.isClubAdmin && !ctx.isSupportView) redirect("/mannschaftskasse/setup?module=full&intro=1");
 return <CashboxIntroductionWizard canManage={ctx.canManageCashbox&&!ctx.isSupportView} hasParent={mode.hasParent} duesCentral={mode.hasParent&&mode.mode==="central"} setupSaved={false}/>;
}

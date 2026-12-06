import { requirePowerUser } from "@/lib/auth/power-user";
import SeasonBadgeLaunch from "@/components/badges/SeasonBadgeLaunch";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requirePowerUser();
  return <SeasonBadgeLaunch clubId="preview" userId="preview" isAdmin initialStart={null} preview />;
}

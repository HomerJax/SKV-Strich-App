import { requirePowerUser } from "@/lib/auth/power-user";
import SeasonRecapPreview from "@/components/power-user/SeasonRecapPreview";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePowerUser();
  return <SeasonRecapPreview />;
}

import { requirePowerUser } from "@/lib/auth/power-user";
import BadgeLaunchPreview from "@/components/badges/BadgeLaunchPreview";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requirePowerUser();
  return <BadgeLaunchPreview />;
}

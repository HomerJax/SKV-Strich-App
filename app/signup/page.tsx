import SignupForm from "./SignupForm";
import { normalizeCampaign } from "@/lib/analytics/campaign";

type SignupPageProps = {
  searchParams?: Promise<{
    email?: string;
    error?: string;
    next?: string;
    utm_source?: string | string[];
    utm_medium?: string | string[];
    utm_campaign?: string | string[];
  }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const resolvedSearchParams = await searchParams;
  const email = resolvedSearchParams?.email ?? "";
  const error = resolvedSearchParams?.error ?? "";
  const next = resolvedSearchParams?.next ?? "";

  return (
    <SignupForm
      initialEmail={email}
      initialError={error}
      initialNext={next}
      initialCampaign={normalizeCampaign(resolvedSearchParams ?? {})}
    />
  );
}
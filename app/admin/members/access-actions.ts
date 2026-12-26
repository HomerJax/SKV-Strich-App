"use server";

import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getAuthContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";

export async function sendMemberPasswordResetAction(formData: FormData) {
  const ctx = await getAuthContext();
  if (!ctx.user) redirect("/login");
  if (!ctx.activeClubId) redirect("/select-club");

  const membership = ctx.memberships.find(m => m.club_id === ctx.activeClubId);
  if (!ctx.isPowerUser && membership?.role !== "admin") redirect("/");

  const fail = () => redirect("/admin/members?access=reset-error");
  const userId = String(formData.get("user_id") ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return fail();

  const db = createAdminClient();
  const { data: target, error: memberError } = await db.from("club_memberships")
    .select("user_id")
    .eq("club_id", ctx.activeClubId)
    .eq("user_id", userId)
    .maybeSingle();
  if (memberError || !target) return fail();

  // Never accept a recipient email from the form or roster. Only the email
  // attached to the authenticated target account can receive its reset link.
  const { data, error: authError } = await db.auth.admin.getUserById(userId);
  const email = data?.user?.email;
  if (authError || !email) return fail();

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: "https://www.strikr.team/auth/recovery",
  });
  if (error) return fail();

  redirect("/admin/members?access=reset-sent");
}

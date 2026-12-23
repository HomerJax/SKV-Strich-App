import { NextRequest, NextResponse } from "next/server";
import { requireClub } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/send-push";

const allowed = new Set(["prost","biermaschine","maschine","laeuft","glueckwunsch","kischde","herz","daumen_hoch","geilo"]);

export async function POST(request: NextRequest) {
  const { user, clubId } = await requireClub();
  const body = await request.json().catch(() => null) as { feedId?: string; reaction?: string } | null;
  const feedId = body?.feedId?.trim();
  const reaction = body?.reaction?.trim();
  if (!feedId || !reaction || !allowed.has(reaction) || (!feedId.startsWith("beer:") && !feedId.startsWith("birthday:") && !feedId.startsWith("badge:"))) {
    return NextResponse.json({ error: "invalid_reaction" }, { status: 400 });
  }

  const supabase = await createClient();
  if (feedId.startsWith("badge:")) {
    if(reaction !== "glueckwunsch") return NextResponse.json({error:"invalid_reaction"},{status:400});
    const {data:achievement,error}=await supabase.from("player_achievements").select("id").eq("club_id",clubId).eq("id",feedId.slice(6)).maybeSingle();
    if(error || !achievement) return NextResponse.json({error:"invalid_feed"},{status:404});
  }
  const { data: existingRows, error: existingError } = await supabase
    .from("team_feed_reactions")
    .select("id,reaction")
    .eq("club_id", clubId)
    .eq("feed_id", feedId)
    .eq("user_id", user.id);

  if (existingError) {
    return NextResponse.json({ error: "lookup_failed" }, { status: 500 });
  }

  const alreadyActive = (existingRows ?? []).some((row) => row.reaction === reaction);

  if ((existingRows ?? []).length > 0) {
    const { error: deleteError } = await supabase
      .from("team_feed_reactions")
      .delete()
      .eq("club_id", clubId)
      .eq("feed_id", feedId)
      .eq("user_id", user.id);

    if (deleteError) {
      return NextResponse.json({ error: "delete_failed" }, { status: 500 });
    }
  }

  if (alreadyActive) {
    return NextResponse.json({ active: false, reaction: null });
  }

  const { error: insertError } = await supabase
    .from("team_feed_reactions")
    .insert({ club_id: clubId, feed_id: feedId, user_id: user.id, reaction });

  if (insertError) {
    return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  }

  try {
    const admin = createAdminClient();
    const kind = feedId.split(":")[0];
    let playerId: number | undefined;
    if (kind === "badge") {
      const { data: achievement } = await admin.from("player_achievements")
        .select("player_id").eq("club_id", clubId).eq("id", feedId.slice(6)).maybeSingle();
      if (achievement) playerId = Number(achievement.player_id);
    } else {
      playerId = Number(feedId.split(":")[kind === "birthday" ? 1 : 2]);
    }
    if (playerId !== undefined && Number.isSafeInteger(playerId) && playerId > 0) {
      const { data: recipient } = await admin.from("players")
        .select("user_id").eq("club_id", clubId).eq("id", playerId).maybeSingle();
      if (recipient?.user_id && recipient.user_id !== user.id) {
        const { data: actor } = await admin.from("players")
          .select("nickname,first_name,last_name").eq("club_id", clubId).eq("user_id", user.id).limit(1).maybeSingle();
        const name = actor?.nickname?.trim() || [actor?.first_name, actor?.last_name].filter(Boolean).join(" ") || "Ein Mitspieler";
        const body = kind === "birthday" ? name + " hat auf deinen Geburtstag reagiert. 🎂"
          : kind === "badge" ? name + " gratuliert dir zu deinem neuen Badge. 🏅"
          : name + " hat auf deinen Bierabend reagiert. 🍺";
        await sendPushToUsers({
          userIds: [recipient.user_id],
          title: "Neue Reaktion im Kabinentalk",
          body,
          url: "/home",
          preference: "announcements",
        });
      }
    }
  } catch (error) {
    console.error("Team feed reaction push failed", error);
  }

  return NextResponse.json({ active: true, reaction });
}

export async function GET(request: NextRequest) {
  const { clubId } = await requireClub();
  const feedId = request.nextUrl.searchParams.get("feedId")?.trim();
  if (!feedId || feedId.length > 150 || !/^(beer|birthday|late_rsvp|badge):/.test(feedId)) {
    return NextResponse.json({error:"invalid_feed"}, {status:400});
  }
  const admin = createAdminClient();
  const {data:reactions,error} = await admin.from("team_feed_reactions")
    .select("user_id,reaction").eq("club_id",clubId).eq("feed_id",feedId);
  if(error) return NextResponse.json({error:"lookup_failed"},{status:500});
  const userIds=[...new Set((reactions??[]).map(r=>r.user_id).filter(Boolean))];
  const {data:players} = userIds.length
    ? await admin.from("players").select("user_id,first_name,last_name,nickname").eq("club_id",clubId).in("user_id",userIds)
    : {data:[]};
  const names=new Map((players??[]).map(p=>[p.user_id,p.nickname?.trim()||[p.first_name,p.last_name].filter(Boolean).join(" ")||"Mitspieler"]));
  return NextResponse.json({reactions:(reactions??[]).map(r=>({reaction:r.reaction,name:names.get(r.user_id)||"Mitspieler"}))});
}

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const sql=read("supabase/migrations/20261210130000_session_cancellation.sql");
test("cancellation is retained, atomic, permission scoped and idempotent",()=>{
  assert.match(sql,/where m\.club_id=p_club_id and m\.user_id=p_actor/);
  assert.match(sql,/p\.can_lead_training is true/);
  assert.match(sql,/where id=p_session_id and club_id=p_club_id for update/);
  assert.match(sql,/already_cancelled',true/);
  assert.match(sql,/update public\.sessions set cancelled_at/);
  assert.doesNotMatch(sql,/delete from public\.sessions/i);
  assert.match(sql,/insert into public\.user_notifications/);
  assert.match(sql,/from unnest\(v_users\)/);
  assert.match(sql,/on conflict\(dedupe_key\) do nothing/);
  assert.match(sql,/revoke all on function public\.cancel_club_session[\s\S]+from public,anon,authenticated/);
});
test("cancelled sessions cannot create attendance, results or review penalties",()=>{
  assert.match(sql,/cancelled_at is null or \(completed_at is null/);
  for(const name of ["session_rsvps","session_players","results","session_attendance_reviews","penalties"])assert.ok(sql.includes("before insert or update on public."+name+" "));
  assert.match(read("lib/session-detail/access.ts"),/sessionData\.cancelled_at.*409/);
  assert.match(read("app/api/cron/training-rsvp-reminders/route.ts"),/\.is\("cancelled_at",null\)/);
  assert.match(read("app/api/standings/route.ts"),/\.is\("cancelled_at", null\)/);
});
test("all member-facing lists and detail render cancelled state",()=>{
  for(const path of ["app/home/page.tsx","app/sessions/page.tsx","app/sessions/[id]/page.tsx","components/sessions/PilotSessionsList.tsx","components/home/UpcomingHomeAccordion.tsx","app/sessions/archive/[SeasonID]/page.tsx"]){
    const src=read(path);
    assert.match(src,/cancelled_at/);
    assert.match(src,/<CancelledSessionCard/);
  }
  assert.match(read("app/api/sessions/[id]/cancel/route.ts"),/sendPushToUsers\(\{userIds:data\.user_ids/);
});

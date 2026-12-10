-- A cancelled appointment is retained, but is never a completed training.
alter table public.sessions add column if not exists cancelled_at timestamptz;
alter table public.sessions add column if not exists cancelled_by uuid;
alter table public.sessions add column if not exists cancellation_reason text;
alter table public.sessions add constraint session_cancelled_not_completed
check (cancelled_at is null or (completed_at is null and tournament_completed_at is null and event_score_for is null and event_score_against is null));
-- Only the server can invoke this operation. The DB checks club membership again.
create or replace function public.cancel_club_session(p_session_id bigint, p_club_id uuid, p_actor uuid, p_reason text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  s public.sessions%rowtype;
  v_reason text := nullif(left(btrim(coalesce(p_reason,'')),300),'');
  v_title text;
  v_body text;
  v_users uuid[];
  v_now timestamptz := now();
begin
  if not exists (select 1 from public.club_memberships m where m.club_id=p_club_id and m.user_id=p_actor and
    (m.role in ('admin','owner') or exists (select 1 from public.players p where p.club_id=p_club_id and p.user_id=p_actor and p.can_lead_training is true))) then
    raise exception 'Keine Berechtigung zur Terminabsage.' using errcode='42501';
  end if;
  select * into s from public.sessions where id=p_session_id and club_id=p_club_id for update;
  if not found then raise exception 'Termin nicht gefunden.' using errcode='P0002'; end if;
  if s.cancelled_at is not null then return jsonb_build_object('already_cancelled',true); end if;
  if s.date < (now() at time zone 'Europe/Berlin')::date or s.completed_at is not null or s.tournament_completed_at is not null or s.event_score_for is not null or s.event_score_against is not null
      or exists(select 1 from public.results where session_id=s.id)
      or exists(select 1 from public.tournament_matches where session_id=s.id)
      or exists(select 1 from public.session_attendance_reviews where session_id=s.id)
      or exists(select 1 from public.penalties where session_id=s.id)
      or exists(select 1 from public.session_mvp_votes where session_id=s.id) then
    raise exception 'Dieser Termin kann nicht mehr abgesagt werden.' using errcode='22023';
  end if;
  update public.sessions set cancelled_at=v_now,cancelled_by=p_actor,cancellation_reason=v_reason where id=s.id;
  v_title := case when s.type='event' then 'Termin abgesagt' else 'Training abgesagt' end;
  v_body := case when s.type='event' then coalesce(nullif(s.event_title,''),'Der Termin') else 'Das Training' end
      || ' am ' || to_char(s.date,'DD.MM.YYYY') || case when s.start_time is not null then ' um '||to_char(s.start_time,'HH24:MI')||' Uhr' else '' end
      || ' findet nicht statt.' || case when v_reason is not null then ' Grund: '||v_reason else '' end;
  select coalesce(array_agg(distinct user_id),array[]::uuid[]) into v_users from public.club_memberships where club_id=p_club_id and user_id is not null;
  insert into public.user_notifications(user_id,club_id,type,title,body,cta_href,cta_label,dedupe_key)
    select u,p_club_id,'club_announcement',v_title,v_body,'/sessions/'||s.id,'Termin ansehen','session_cancelled:'||s.id||':'||u
    from unnest(v_users) as u on conflict(dedupe_key) do nothing;
  return jsonb_build_object('already_cancelled',false,'title',v_title,'body',v_body,'user_ids',to_jsonb(v_users));
end;
$$;
revoke all on function public.cancel_club_session(bigint,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.cancel_club_session(bigint,uuid,uuid,text) to service_role;
-- Protect cancellation state from ordinary API clients; direct server-only RPC controls it.
create or replace function public.guard_session_cancellation_state() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.cancelled_at is not null or new.cancelled_by is not null or new.cancellation_reason is not null then
      raise exception 'Terminabsage nur für bestehende Termine.' using errcode='42501';
    end if;
    return new;
  end if;
  if current_user not in ('service_role','postgres','supabase_admin') and
     (new.cancelled_at is distinct from old.cancelled_at or new.cancelled_by is distinct from old.cancelled_by or new.cancellation_reason is distinct from old.cancellation_reason) then
    raise exception 'Keine Berechtigung zur Terminabsage.' using errcode='42501';
  end if;
  if old.cancelled_at is not null and new is distinct from old then
    raise exception 'Termin wurde abgesagt.' using errcode='55000';
  end if;
  return new;
end; $$;
create trigger guard_session_cancellation_state before insert or update on public.sessions for each row execute function public.guard_session_cancellation_state();
-- Refuse new results, RSVP/attendance changes and attendance penalties from stale tabs.
-- A row lock serializes these writes with cancellation.
create schema if not exists private;
create or replace function private.guard_cancelled_session_child() returns trigger language plpgsql security definer set search_path='' as $$
declare v_cancelled timestamptz;
begin
  if new.session_id is null then return new; end if;
  select cancelled_at into v_cancelled from public.sessions where id=new.session_id for share;
  if v_cancelled is not null then raise exception 'Termin wurde abgesagt.' using errcode='55000'; end if;
  return new;
end; $$;
revoke all on function private.guard_cancelled_session_child() from public,anon,authenticated;
create trigger guard_cancelled_session_child before insert or update on public.session_rsvps for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.session_players for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.results for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.teams for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.session_attendance_reviews for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.session_mvp_votes for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.penalties for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.tournament_matches for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.training_wizard_progress for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.session_event_exclusions for each row execute function private.guard_cancelled_session_child();
create trigger guard_cancelled_session_child before insert or update on public.session_rsvp_first_ins for each row execute function private.guard_cancelled_session_child();

create table if not exists public.feedback_mail_quota (
 quota_day date not null, quota_key text not null,
 attempts integer not null default 0 check (attempts >= 0),
 primary key (quota_day, quota_key)
);
alter table public.feedback_mail_quota enable row level security;
revoke all on public.feedback_mail_quota from public, anon, authenticated;
grant select,insert,update,delete on public.feedback_mail_quota to service_role;
create or replace function public.reserve_feedback_mail(p_user_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
 d date := (now() at time zone 'UTC')::date;
 user_key text := 'user:' || p_user_id::text;
begin
 if p_user_id is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(768124193);
 delete from public.feedback_mail_quota where quota_day < d - 7;
 if coalesce((select attempts from public.feedback_mail_quota where quota_day=d and quota_key='global'),0)>=25
 or coalesce((select attempts from public.feedback_mail_quota where quota_day=d and quota_key=user_key),0)>=5 then
  return false;
 end if;
 insert into public.feedback_mail_quota(quota_day,quota_key,attempts) values(d,'global',1),(d,user_key,1)
 on conflict (quota_day,quota_key) do update set attempts=feedback_mail_quota.attempts+1;
 return true;
end;
$$;
revoke execute on function public.reserve_feedback_mail(uuid) from public, anon, authenticated;
grant execute on function public.reserve_feedback_mail(uuid) to service_role;
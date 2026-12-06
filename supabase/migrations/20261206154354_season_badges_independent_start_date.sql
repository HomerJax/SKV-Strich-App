alter table public.club_settings add column if not exists season_badges_start_date date;
comment on column public.club_settings.season_badges_start_date is 'Optional first eligible training date for season badges; separate from career badge activation.';

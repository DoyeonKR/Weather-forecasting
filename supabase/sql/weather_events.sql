-- 기능 사용 집계 (v1.0.63)
-- 방문 집계(weather_page_views)와 같은 원칙: anon 은 기록(insert)만, 조회는 대시보드에서만.
-- 이름 목록은 src/lib/track.ts 의 EventName 과 맞춘다. 목록 밖 이름·큰 props 는 DB 가 거절한다.

create table if not exists public.weather_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text not null check (length(session_id) between 4 and 64),
  name text not null check (name in (
    'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
    'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set'
  )),
  props jsonb check (props is null or (jsonb_typeof(props) = 'object' and pg_column_size(props) < 512))
);

create index if not exists weather_events_created_idx on public.weather_events (created_at);

alter table public.weather_events enable row level security;
drop policy if exists we_insert on public.weather_events;
create policy we_insert on public.weather_events for insert to anon with check (true);
revoke all on public.weather_events from anon, authenticated;
grant insert on public.weather_events to anon;

-- 조회 예시 (대시보드 SQL 편집기)
-- select date_trunc('day', created_at at time zone 'Asia/Seoul') as day, name, count(*), count(distinct session_id)
--   from public.weather_events group by 1, 2 order by 1 desc, 3 desc;

-- 요약 (v1.0.64) — 날짜·이름별 건수와 사람 수만. 앱의 #stats 화면이 쓴다.
-- 방문(weather_page_views)도 'visit' 로 같이 돌려준다. 개별 행·세션 id 는 내보내지 않는다.
create or replace function public.weather_events_summary(p_days integer default 14)
returns table (day date, name text, events bigint, people bigint)
language sql
security definer
set search_path = public, pg_temp
as $$
  with since as (select (now() at time zone 'Asia/Seoul')::date - greatest(1, least(coalesce(p_days, 14), 60)) + 1 as d)
  select (e.created_at at time zone 'Asia/Seoul')::date as day, e.name, count(*) as events, count(distinct e.session_id) as people
    from public.weather_events e, since
   where (e.created_at at time zone 'Asia/Seoul')::date >= since.d
   group by 1, 2
  union all
  select (v.at at time zone 'Asia/Seoul')::date as day, 'visit' as name, count(*) as events, count(distinct v.session_id) as people
    from public.weather_page_views v, since
   where (v.at at time zone 'Asia/Seoul')::date >= since.d
   group by 1
  order by 1 desc, 4 desc
$$;

revoke all on function public.weather_events_summary(integer) from public;
grant execute on function public.weather_events_summary(integer) to anon;

-- 보관 기간 (v1.0.66): 180일이 지난 기능 사용 기록은 매주 지운다 (일요일 18:15 UTC = 월요일 03:15 KST).
-- select cron.schedule('weather-events-purge', '15 18 * * 0',
--   $$delete from public.weather_events where created_at < now() - interval '180 days'$$);

-- 날씨 받기 실패 이유 (v1.0.95, 2026-11-14 적용) — 앱이 안 켜지는 원인을 가리려고
-- props: { reason: 'timeout' | 'http' | 'network', status }
alter table public.weather_events drop constraint if exists weather_events_name_check;
alter table public.weather_events add constraint weather_events_name_check check (name in (
  'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
  'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set',
  'weather_fail'
));

-- 참여 측정 (v1.0.99, 2026-11-22 적용) — 요약 칸·말투·안내 팝업·설치 버튼이 쓰이는지
alter table public.weather_events drop constraint if exists weather_events_name_check;
alter table public.weather_events add constraint weather_events_name_check check (name in (
  'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
  'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set',
  'weather_fail',
  'summary_tap', 'persona_set', 'nudge_shown', 'nudge_go', 'nudge_never', 'nudge_notify', 'install_prompt'
));

-- 안드로이드 앱 위젯 (v1.0.106, 2026-11-25 적용) — 설정의 "홈 화면에 위젯 추가"가 쓰이는지
alter table public.weather_events drop constraint if exists weather_events_name_check;
alter table public.weather_events add constraint weather_events_name_check check (name in (
  'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
  'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set',
  'weather_fail',
  'summary_tap', 'persona_set', 'nudge_shown', 'nudge_go', 'nudge_never', 'nudge_notify', 'install_prompt',
  'widget_pin'
));

-- 안드로이드 앱 받기 (v1.0.107, 2026-11-25 적용)
alter table public.weather_events drop constraint if exists weather_events_name_check;
alter table public.weather_events add constraint weather_events_name_check check (name in (
  'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
  'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set',
  'weather_fail',
  'summary_tap', 'persona_set', 'nudge_shown', 'nudge_go', 'nudge_never', 'nudge_notify', 'install_prompt',
  'widget_pin', 'apk_download'
));

-- 날씨 받기 실패를 둘로 나눠 세기 (v1.0.120, 적용 필요 — Supabase SQL 편집기에서 아래 함수를 실행)
-- 예전 요약은 weather_fail 하나에 "다른 길로 받아 성공(recovered=true)"과 "끝내 실패"가 섞여 있어
-- 사용자가 실제로 실패 화면을 본 비율을 알 수 없었다. 새 이벤트 이름이 아니라 요약에서만 나눈다
-- (이름 목록 CHECK 는 그대로). 돌려주는 열 모양이 같아 create or replace 로 바로 바뀐다.
-- 원복: 위 v1.0.64 의 weather_events_summary 정의를 다시 실행하면 예전처럼 하나로 센다.
create or replace function public.weather_events_summary(p_days integer default 14)
returns table (day date, name text, events bigint, people bigint)
language sql
security definer
set search_path = public, pg_temp
as $$
  with since as (select (now() at time zone 'Asia/Seoul')::date - greatest(1, least(coalesce(p_days, 14), 60)) + 1 as d)
  select (e.created_at at time zone 'Asia/Seoul')::date as day,
         case when e.name = 'weather_fail' and coalesce(e.props->>'recovered', '') = 'true' then 'weather_fail_recovered' else e.name end as name,
         count(*) as events, count(distinct e.session_id) as people
    from public.weather_events e, since
   where (e.created_at at time zone 'Asia/Seoul')::date >= since.d
   group by 1, 2
  union all
  select (v.at at time zone 'Asia/Seoul')::date as day, 'visit' as name, count(*) as events, count(distinct v.session_id) as people
    from public.weather_page_views v, since
   where (v.at at time zone 'Asia/Seoul')::date >= since.d
   group by 1
  order by 1 desc, 4 desc
$$;

revoke all on function public.weather_events_summary(integer) from public;
grant execute on function public.weather_events_summary(integer) to anon;

-- 검색 후 지역 고름·서울 기본 위치로 보여줌 (v1.0.121, 적용 필요 — Supabase SQL 편집기에서 실행)
-- 검색은 세는데 검색 결과를 골랐는지 몰랐고, 위치를 몰라 서울을 보는 방문이 얼마나 되는지도 몰랐다.
-- 적용 전에는 두 이벤트 기록만 거절된다(앱 동작에는 영향 없음).
-- 원복: 위 v1.0.107 의 CHECK 두 줄을 다시 실행한다 (그 전에 새 이름 행이 있으면 지워야 CHECK 가 걸린다:
--       delete from public.weather_events where name in ('search_pick', 'loc_fallback');).
alter table public.weather_events drop constraint if exists weather_events_name_check;
alter table public.weather_events add constraint weather_events_name_check check (name in (
  'share', 'share_done', 'search', 'place_select', 'notify_on', 'notify_off',
  'rain_alert_on', 'rain_alert_off', 'refresh', 'feel_vote', 'hourly_scroll', 'commute_set',
  'weather_fail',
  'summary_tap', 'persona_set', 'nudge_shown', 'nudge_go', 'nudge_never', 'nudge_notify', 'install_prompt',
  'widget_pin', 'apk_download', 'search_pick', 'loc_fallback'
));

-- 방문자 수 (v1.0.132, 2026-12-28 적용)
-- 기록 테이블은 public.weather_page_views (2026-08-17 부터). anon 은 기록(insert)만, 조회는 아래 집계 함수로만.
-- 개별 행·세션 id 는 내보내지 않는다.

-- 예전 화면이 쓰던 오늘 방문자 수. 열어 둔 옛 화면이 아직 부를 수 있어 그대로 둔다.
-- create or replace function public.weather_today_visitors() returns integer
--   language sql stable security definer set search_path = public
-- as $$ select count(distinct session_id)::int from weather_page_views
--        where at >= (((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul') $$;

-- today: 오늘(KST) 순 방문자. total: 매일의 today 를 처음부터 모두 더한 값(같은 사람이 이틀 오면 2).
-- 원복: 화면을 먼저 이전 버전으로 되돌린 뒤 drop function public.weather_visitor_counts();
create or replace function public.weather_visitor_counts()
returns json
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with days as (
    select (at at time zone 'Asia/Seoul')::date as day, count(distinct session_id) as people
      from public.weather_page_views
     group by 1
  )
  select json_build_object(
    'today', coalesce(sum(people) filter (where day = (now() at time zone 'Asia/Seoul')::date), 0)::int,
    'total', coalesce(sum(people), 0)::int
  ) from days
$$;

revoke all on function public.weather_visitor_counts() from public, authenticated;
grant execute on function public.weather_visitor_counts() to anon;

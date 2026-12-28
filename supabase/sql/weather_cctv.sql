-- 전국 도로 CCTV 목록 (v1.0.133, 2026-12-28 적용)
-- 왜: 국가교통정보센터가 1분 넘게 끊길 때가 있어, 10분 안팎마다 전국 목록을 받아 두고 화면에는 저장된 목록을 준다.
-- 채우는 곳: Edge Function road-cctv?refresh=1 (service_role). 앱은 표를 직접 읽지 못하고 함수로만 받는다.
--
-- 원복 (화면을 먼저 이전 버전으로 되돌린 뒤):
--   select cron.unschedule('weather-cctv-refresh');
--   drop function public.weather_cctv_replace(jsonb);
--   drop table public.weather_cctv;
--   그리고 Edge Functions 에서 road-cctv 삭제

create table if not exists public.weather_cctv (
  name text not null,
  lat double precision not null,
  lon double precision not null,
  url text not null,
  seen_at timestamptz not null default now()
);
create index if not exists weather_cctv_lat_lon on public.weather_cctv (lat, lon);

-- 정책을 두지 않는다 = anon·authenticated 는 읽지도 쓰지도 못한다
alter table public.weather_cctv enable row level security;
revoke all on table public.weather_cctv from anon, authenticated;
grant select, insert, delete on table public.weather_cctv to service_role;

-- 목록을 통째로 바꾼다. 한 번에 바뀌므로 도중에 빈 목록이 보이지 않는다
create or replace function public.weather_cctv_replace(items jsonb)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  -- 잘린 응답으로 멀쩡한 목록을 지우지 않는다
  if jsonb_array_length(items) < 100 then
    raise exception 'too few cameras: %', jsonb_array_length(items);
  end if;
  delete from public.weather_cctv where true;
  insert into public.weather_cctv (name, lat, lon, url)
  select x.name, x.lat, x.lon, x.url
    from jsonb_to_recordset(items) as x(name text, lat double precision, lon double precision, url text);
  get diagnostics n = row_count;
  return n;
end
$$;
revoke all on function public.weather_cctv_replace(jsonb) from public, anon, authenticated;
grant execute on function public.weather_cctv_replace(jsonb) to service_role;

-- 3분마다 부르지만 8분 안에 받은 목록이 있으면 함수가 건너뛴다 = 평소에는 9분마다 갱신, ITS 가 끊겨 실패하면 3분 뒤 다시
-- forceFunctionRegion: DB 는 싱가포르에 있는데 ITS 는 지금까지 서울에서 부를 때만 답했다 (2026-12-28)
-- (함수를 배포한 뒤에 켠다)
select cron.schedule('weather-cctv-refresh', '*/3 * * * *',
  $job$select net.http_get('https://tqegatiuembcvphxmujl.supabase.co/functions/v1/road-cctv?refresh=1&forceFunctionRegion=ap-northeast-2', timeout_milliseconds := 70000)$job$);

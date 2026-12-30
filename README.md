# 무능한 날씨예측기 ⛅

> "오늘 18°래" 그래서 어제보다 추운 거야, 더운 거야?

숫자만 보여주는 날씨 앱은 많습니다. **무능한 날씨예측기**는 질문을 바꿉니다.
사람이 실제로 체감하는 기준은 절대 온도가 아니라 **어제와의 차이**이기 때문에,
모든 정보를 "어제보다 / 오늘보다"라는 비교로 보여줍니다.

🔗 **라이브**: https://doyeonkr.github.io/Weather-forecasting/

## 주요 기능

- **어제 이 시간과 비교**: 접속하면 가장 먼저 보이는 한 줄. _"어제 이 시간보다 3.2° 낮아요"_
- **시간대별 7일 그래프**: 좌우로 밀어서 넘기는 기온·강수(1시간 / 3시간 간격 전환 토글), 칸마다 하루 전 대비 ▲▼.
  "비" 줄에 칸별 예상 강수량. 그래프 아래 안내는 지금 비·눈(기상청 관측) > 비 올 수 있어요(확률↑·양 0) > 다음 비(멀리)
- **미세먼지**: 환경부 등급 + 어제 이맘때 대비 + 나빠지는 시각 (CAMS 모델 값)
- **출퇴근길·평년 비교**: 출근/퇴근 시각을 하루 전과, 오늘 기온을 최근 10년 이맘때와
- **내 체감 보정**: "어제 어땠어요?" 답으로 옷차림 추천을 사람마다 조금씩 옮김 (기기에만 저장)
- **공유 카드**: "지금은 어제 이맘때보다 4° 추워요"를 색 있는 그림(1080×1350)으로 만들어 카톡·인스타에 공유. 따뜻하면 노을색, 추우면 겨울 하늘색
- **지역별 페이지·링크 미리보기**: `/c/seoul/` 같은 도시 22곳의 페이지에 그날 아침·낮 기온과 어제 비교를 글·미리보기 그림으로 담는다 (검색 유입용). 공유한 곳이 그 도시면 공유 링크가 그 페이지라 카톡 미리보기에 오늘 숫자가 뜬다
- **알림**: 아침 브리핑·내일 준비·비 시작 알림(선택), 기상특보 배너. 설정의 기본 지역 기준 (기본 지역을 바꾸면 알림도 따라감).
  안드로이드 앱은 웹 푸시를 못 받아 앱이 직접 아침 브리핑·밤 내일 준비·비 시작·미세먼지·폭염/한파 알림을 띄운다
- **오늘 vs 어제**: 최고·최저 기온, 강수량, 강수확률을 어제 수치와 ▲▼ 배지로 나란히
- **오늘의 실용 멘트**: 우산 챙기기, 옷차림, 자외선 지수(선크림) 등 상황별 조언 최대 3개
- **비구름 레이더 (기상청 원본)**: 지도 위에 "곧 비가 올까?" 문장·색 범례·크게 보기를 얹고, OpenStreetMap 위에 기상청 레이더를 직접 오버레이.
  타임라인 슬라이더로 과거 2시간(실황)부터 미래 3시간(예측)까지 스크럽, 기본값은 현재
- **동네 CCTV**: 보고 있는 동네에서 가장 가까운 도로 영상을 (2km 안에 없으면 30km 안에서) 눌러서 재생 (30초씩, 소리 없음. 데이터를 아끼도록 누르기 전에는 영상을 받지 않는다 — 30초에 보통 5MB). 고속도로·국도는 국가교통정보센터, 시내 도로는 서울·인천·대구·광주·천안·안산·아산·당진·충주·제천·구미·포항·경주·여수·광양·파주의 교통정보 사이트. 30km 안에 카메라가 없거나 모두 점검 중이면 칸을 숨긴다
- **화면 순서 바꾸기**: 메인 화면의 큰 블록 6개와 「날씨의 디테일」 안 항목을 설정 > 화면 순서(메인 맨 아래 버튼으로도 열림)에서 끌거나 화살표로 옮김 (기기에만 저장)
- **기상청 전국 예측 애니메이션**: 기상레이더센터의 실황+예측 영상을 그대로 (10분마다 갱신)
- **내일은 오늘보다**: 내일 기온·날씨를 오늘 기준 차이로 미리보기, 급변·비·눈은 주의 알림
- **위치 즐겨찾기**: 동네 검색으로 등록하면 어디서든 그 지역 날씨·레이더 조회 (localStorage)
- **날씨 배경 테마**: 현재 날씨와 밤낮에 따라 배경이 자동 변경 (맑음/흐림/비/눈/뇌우/안개, 8종)
- **앱 다운로드**: 화면 맨 아래 「안드로이드 앱 다운로드」 버튼 — 웹이면 아이폰·PC 에서도 보이고, 앱 안에서는 숨김
- **방문자 수**: 화면 맨 위와 설정 맨 아래에 Today(오늘) / Total(2026-08-17 집계 시작부터 매일의 방문자 합계)
- **PWA**: 홈 화면에 설치하면 전체화면 앱처럼 실행
- **안드로이드 앱 + 홈 화면 위젯 4종**: 「오늘 날씨」(크기별 판 전환), 4×2 「주간 날씨」(4일치 예보), 2×1 「간편 날씨」(기온·어제 비교 칩·동네), 4×1 「한 줄 날씨」(기온·어제 비교·최고/최저·비 소식). 날씨·낮밤에 따라 배경이 바뀌며 30분마다 갱신
- **앱 안 업데이트**: 새 버전이 나오면 앱 아래에 카드가 뜨고 눌러서 바로 설치
- **뒤로가기**: 안드로이드 앱에서 설정·검색·공유·레이더 크게 보기가 열려 있으면 뒤로가기가 그 창부터 닫는다 (열린 창이 없을 때만 앱 닫기)

## 기술 스택

| 영역 | 선택 |
|---|---|
| 프레임워크 | Vite 6 + React 19 + TypeScript |
| 지도 | [Leaflet](https://leafletjs.com/) + © OpenStreetMap 타일 |
| 레이더 실황 (한국) | 기상청 레이더 GIS 이미지 (투명 오버레이) |
| 레이더 예측 (한국) | 기상청 MAPLE 초단기 예측 GIF를 프레임 분해 후 재투영 |
| 레이더 (해외) | [RainViewer](https://www.rainviewer.com/) 타일 + Open-Meteo 예보 격자 |
| 날씨 데이터 | [Open-Meteo](https://open-meteo.com/) (`past_days=1`로 어제 실측 확보, 키 불필요) |
| 도로 CCTV | 국가교통정보센터(ITS) 오픈데이터 + 서울(TOPIS)·인천·대구 등 15개 시 교통정보 사이트 + 파주시 공공데이터, 재생은 [hls.js](https://github.com/video-dev/hls.js) (못 쓰는 기기는 브라우저 자체 재생) |
| GIF 디코딩 | [gifuct-js](https://github.com/matt-way/gifuct-js) |
| CORS 프록시 | Supabase Edge Function (`kma-proxy`, 비밀값 없음, 5분 캐시) |
| 지오코딩 | Nominatim(장소 검색), BigDataCloud(역지오코딩) |
| 호스팅 | GitHub Pages (정적, 서버리스) + GitHub Actions 자동 배포 |
| 안드로이드 앱 | Capacitor 8 껍데기 (배포된 사이트를 연다) + 네이티브 위젯 (RemoteViews, WorkManager) |
| 앱 배포 | GitHub Releases 에 APK 직접 배포 (스토어 없음) |

모두 무료 API입니다. 인증키가 필요하거나 CORS 를 막아 둔 곳(기상청·에어코리아·국가교통정보센터)만
Supabase Edge Function 이 대신 받아 오고, CCTV 영상은 기기가 영상 서버에서 직접 받습니다.

## 기상청 레이더를 지도에 얹은 방법

이 앱의 핵심 기술은 기상청 레이더(실황+예측)를 슬리피 맵(OSM) 위에 정확히 겹쳐 그리는 것입니다.
기상청은 웹 지도용 타일을 제공하지 않기 때문에 두 가지 경로를 직접 만들었습니다.

### 1. 실황: GIS CGI + LCC 투영 재현

기상청 레이더 사이트의 GIS 뷰어가 내부적으로 쓰는 CGI는 임의의 위경도 bbox를 받아
**투명 배경의 레이더 에코 PNG**를 돌려줍니다 (인증 불필요). 다만 좌표를
람베르트 정각원추(LCC) 도법으로 주고받기 때문에, 해당 투영의 정변환·역변환을
[`src/lib/lcc.ts`](src/lib/lcc.ts)에 구현했습니다.

```
+proj=lcc +lat_1=30 +lat_2=60 +lat_0=0 +lon_0=126 +datum=WGS84
```

위치 중심 700km 정사각형을 LCC 미터로 계산해 요청하고, 반환된 PNG를 Leaflet
`imageOverlay`로 얹습니다. `DATE` 파라미터를 10분 단위로 바꿔 과거 2시간(13프레임)을
확보합니다. 검증: 서울 좌표의 변환 결과가 기상청 뷰어의 지도 중심값과 일치.

### 2. 예측: MAPLE GIF 프레임 분해 + 픽셀 좌표 역산 + 재투영

기상청의 초단기 예측(MAPLE, 레이더 외삽 기반 +10분~+3시간)은 전국 고정 화면의
**애니메이션 GIF로만** 제공됩니다. 이를 지도 오버레이로 바꾸는 파이프라인이
[`src/lib/kmaMaple.ts`](src/lib/kmaMaple.ts)입니다.

1. **수신**: 기상청 서버는 CORS를 허용하지 않으므로 Supabase Edge Function이 GIF를 중계
2. **분해**: gifuct-js로 19프레임(실황 1 + 예측 18)을 디코딩, 프레임 시각은
   생성 시각 + 10분 × n
3. **크로마키**: 흰 배경, 검정 해안선·문자, 회색 격자선을 픽셀 단위로 제거해
   비구름 에코만 남김
4. **좌표 역산**: GIF의 픽셀 좌표와 LCC 좌표의 관계를 실측으로 보정.
   울릉도와 제주도(위치가 명확한 고립 섬)의 픽셀 중심을 찾아 축척 1266.1 m/px과
   원점을 계산하고, 호미곶으로 교차 검증 (오차 약 2px)
5. **재투영**: 지도 오버레이 사각형의 각 픽셀마다 위경도 → LCC → GIF 픽셀 순으로
   역추적해 색을 샘플링, 투명 PNG로 만들어 `imageOverlay`에 공급

실황과 예측이 같은 팔레트·투명도로 한 타임라인에 이어지며, 기상청 커버리지 밖(해외)
위치는 RainViewer 실황과 Open-Meteo 예보 격자로 자동 폴백합니다.

## 프로젝트 구조

```
src/
├── lib/
│   ├── compare.ts     # 어제 비교·실용 멘트 로직 (순수 함수)
│   ├── weather.ts     # Open-Meteo 호출 및 정규화
│   ├── kmaNow.ts      # 기상청 초단기실황 (관측값 우선 반영)
│   ├── lcc.ts         # 람베르트 정각원추 투영 정·역변환
│   ├── kmaMaple.ts    # 예측 GIF → 지도 오버레이 파이프라인
│   ├── places.ts      # 즐겨찾기 저장 + Nominatim 검색
│   ├── blocks.ts      # 메인 화면 큰 블록 순서 저장 (설정 > 화면 순서)
│   ├── sections.ts    # 「날씨의 디테일」 안 순서 저장·이동
│   ├── reorder.ts     # 즐겨찾기 칩 롱탭 드래그 정렬 (FLIP 애니메이션)
│   ├── accent.ts      # 색상 테마 토큰
│   ├── weatherIcon.ts # 날씨 라벨 → 선형 아이콘·색 계열 (iconTone → artwork.css 의 .wic-*)
│   ├── lastWeather.ts # 마지막 날씨 캐시 (재방문 시 바로 표시)
│   ├── air.ts         # 미세먼지 등급·요약 (Open-Meteo 대기질)
│   ├── cctv.ts        # 동네 근처 도로 CCTV 고르기 (2km 안 5개, 없으면 30km 안에서 가장 가까운 3개, 점검 중인 카메라 제외) + 동 이름
│   ├── cityCctv/      # 시내 카메라 목록 (15개 시). 도시별로 끄기: cctv.ts 의 CITIES 에서 on: false
│   ├── pajuCctv.json  # 파주 시내 카메라 41곳 (공공데이터포털 15175754)
│   ├── rainSoon.ts    # "내 위치는 곧 비가 올까?" 문장 (15분 강수 예보 + 기상청 실황)
│   ├── rainLane.ts    # 시간대별 카드 "비" 줄 — 칸별 3시간 강수량 합, 강수 안내(지금 비·비 올 수 있어요·다음 비)
│   ├── backoff.ts     # 승인 전인 선택 기능의 실패를 15분 쉬었다 재시도
│   ├── install.ts     # 홈 화면 설치 버튼·아이폰 안내
│   ├── inapp.ts       # 카카오톡·네이버 등 앱 안 브라우저 감지, 기본 브라우저로 열기
│   ├── uv.ts          # 자외선 지수 등급
│   ├── feel.ts        # 내 체감 보정 (기기 저장)
│   ├── commute.ts     # 출퇴근 시각 비교
│   ├── normals.ts     # 최근 10년 같은 시기 평균 (ERA5)
│   ├── share.ts       # 공유 카드 그리기·공유
│   ├── sharePlace.ts  # 공유 링크 (도시면 /c/<도시>/ 페이지로), 지역 페이지·링크에서 열 지역 읽기
│   ├── cities.json    # 지역별 페이지를 만드는 도시 22곳 (scripts/build-city-pages.mjs 와 같이 쓴다)
│   ├── warn.ts        # 기상특보 구역 ↔ 지역 이름 매칭
│   ├── partners.ts    # 날씨에 맞는 준비물 추천
│   ├── push.ts        # 웹푸시 구독 (RPC 두 개로만 저장·해제) + 켜 둔 알림의 지역을 기본 지역에 맞추기
│   ├── notifyPlace.ts # 날씨 알림 기준 지역 = 기본 지역 (즐겨찾기 / 실제 현재 위치 / 첫 즐겨찾기)
│   ├── track.ts       # 익명 방문 집계 · 방문자 수(Today·Total) 받기
│   ├── nativeWidget.ts # 안드로이드 앱 안에서만: 위젯에 동네 넘기기·위젯 추가 창·APK 주소
│   ├── appUpdate.ts   # 안드로이드 앱 안에서만: 새 버전 확인(GitHub 릴리스)·설치 요청
│   ├── appNotify.ts   # 안드로이드 앱 안에서만: 앱이 직접 띄우는 날씨 알림 켜기·끄기·지역/말투/시간 넘기기·테스트
│   ├── freshWeb.ts    # 새 배포가 있으면 다시 불러오기 (앱은 뒤로 보냈다 열어도 예전 코드를 쓴다)
│   ├── backStack.ts   # 안드로이드 뒤로가기 → 맨 위에 열린 창부터 닫기 (앱 BackToWeb 이 window.eojebodaBack() 을 부른다)
│   ├── useBackClose.ts # 창 컴포넌트가 열려 있는 동안 backStack 에 등록하는 훅
│   ├── nudgeSchedule.ts # 설정 안내 팝업 빈도 (두 번째 방문부터 일주일에 한 번, 세 번까지)
│   ├── favoriteList.ts # 즐겨찾기 목록 더하기·옮기기·순서 바꾸기 (순수 함수)
│   ├── units.ts       # 화면 단위 (바람 km/h → m/s, 받은 시각 "09:05", 지역 현지 날짜)
│   ├── appView.ts     # 메인 화면 값 계산 — 밤엔 내일 기준, 관측 비 우선, 디테일 줄 (순수 함수)
│   ├── autoRetry.ts      # 첫 로딩 실패 화면의 저절로 다시 받기 횟수(10·30·60초)
│   ├── useWeatherLoad.ts # 고른 지역 날씨 받기·캐시 먼저 보여주기·다시 볼 때·재연결 때 새로 받기
│   ├── usePlaces.ts   # 즐겨찾기·보는 지역·기본 지역·임시 지역 (지우기 되돌리기 포함)
│   ├── useNotifySetup.ts # 알림 기준 지역·말투를 웹 푸시·앱 알림에 맞추기
│   ├── usePlaceExtras.ts # 평년·기상특보 받기, 레이더 미리 받기
│   ├── useWeatherMotion.ts · useToast.ts · useShowTop.ts · usePullRefresh.ts · useStatsOpen.ts # 작은 화면 상태
│   ├── jumpTo.ts      # 요약 칸 → 해당 섹션으로 내려가기
│   └── geo.ts         # geolocation + 역지오코딩
├── components/
│   ├── HeroCard.tsx      # 첫 카드: 지금 기온·한 줄 결론·요약 8칸
│   ├── PrepCard.tsx      # 오늘(밤엔 내일)의 준비
│   ├── RoadCctv.tsx      # 동네 CCTV: 누르면 30초 재생, 옆으로 밀어 다음 카메라
│   ├── DetailList.tsx    # 「날씨의 디테일」 접힌 줄들
│   ├── TopBar.tsx · AppFooter.tsx · BootScreens.tsx · Toast.tsx # 맨 위 줄·바닥글·첫 로딩/실패 화면·알림 한 줄
│   ├── RadarMap.tsx      # Leaflet 지도 + 실황/예측 타임라인 (지연 로드)
│   ├── HourlyCard.tsx    # 3시간 간격 약 7일 기온·강수 (가로 스크롤, 하루 전 비교)
│   ├── Extras.tsx        # 미세먼지 줄·체감 질문·출퇴근·평년·특보 배너
│   ├── StatsPanel.tsx    # 운영자용 이용 통계 (주소 끝 #stats)
│   ├── ErrorBoundary.tsx # 카드 단위·앱 전체 오류 복구
│   ├── ShareSheet.tsx    # 기기 공유 창을 못 쓸 때의 공유 시트 (그림·복사)
│   ├── CompareGraphic.tsx# 어제 대비 변화를 막대로
│   ├── ComparePlaces.tsx # 다른 지역과 나란히 비교
│   ├── WeatherFx.tsx     # 현재 날씨에 맞춘 배경 애니메이션
│   ├── Settings.tsx      # 알림·기본지역·화면 순서·색상테마
│   ├── OrderList.tsx     # 끌거나 화살표로 순서 바꾸는 목록
│   ├── PromoLayer.tsx    # 오늘 준비물 추천 레이어
│   ├── CoupangBanner.tsx # 제휴 배너
│   ├── PlaceBar.tsx      # 위치 칩 + 장소 검색
│   ├── UpdateBanner.tsx  # 안드로이드 앱 새 버전 카드 (main.tsx 에서 App 바깥에 붙는다)
│   ├── AppNotifySection.tsx # 설정 > 날씨 알림 — 안드로이드 앱 안에서만 (웹은 Settings 의 웹 푸시 칸)
│   └── WhenVisible.tsx   # 화면에 들어올 때만 무거운 자식 마운트
├── App.tsx            # 화면 구성 — 위 훅과 조각을 이어 붙이고 순서만 정한다
├── App.css → journal.css → atmosphere.css → artwork.css → charts.css # 이 순서로 불러온다(뒤가 이긴다). 덮어쓰지 말고 원래 규칙을 고친다
├── icons.ts           # 자동 생성 — 앱이 쓰는 Phosphor 아이콘·굵기만 (scripts/build-icons.mjs)
public/sw.js           # 서비스워커 (캐시 + 푸시 수신 + 구독 갱신)
supabase/
├── sql/
│   ├── weather_visits.sql     # 방문자 수 Today·Total 함수
│   ├── weather_push_subs.sql  # 구독 테이블 스키마와 접근 함수 (+ 비 알림)
│   ├── weather_cctv.sql       # 전국 도로 CCTV 목록 표 + 자동 갱신 작업 (맨 위에 원복 순서)
│   └── weather_events.sql     # 기능 사용 집계 테이블 + #stats 요약 함수 (v1.0.120: 날씨 받기 실패와 우회 성공을 나눠 센다, v1.0.121: 검색 결과 고름·서울 기본 위치 이벤트 추가 — 맨 아래부터 SQL 편집기에서 실행)
├── functions/
│   ├── kma-ncst/      # 기상청 초단기실황 프록시
│   ├── kma-warn/      # 기상청 특보 발효 현황 프록시 (특보 서비스 사용 승인 필요)
│   ├── air-korea/     # 에어코리아 가까운 측정소 실측 (측정소정보·대기오염정보 사용 승인 필요)
│   ├── road-cctv/     # 동네 근처 고속도로·국도 CCTV 주소 (비밀값 ITS_API_KEY = its.go.kr 인증키). 전국 목록을 10분 안팎마다 weather_cctv 표에 저장
│   ├── weather-push/  # 아침·밤·비 시작 알림 발송 (pg_cron)
│   └── weather-push-test/  # 설정의 "테스트 알림 보내기" (구독 1건에 1분 1회)
└── (별도 배포) kma-proxy  # Edge Function
capacitor.config.ts    # 안드로이드 앱 설정 (server.url = 배포된 사이트)
native-shell/          # 사이트에 못 닿을 때 앱이 보여줄 안내 한 장
android/app/src/
├── main/java/com/doyeonkr/weather/
│   ├── MainActivity.java          # 플러그인 등록
│   ├── BackToWeb.java             # 뒤로가기를 먼저 웹에 묻는다 — 열린 창이 있으면 그 창만 닫고, 없으면 앱 닫기 (BackToWebTest)
│   ├── WidgetBridge.java          # 웹 ↔ 위젯 (동네 넘기기, 위젯 추가 창)
│   ├── AppUpdate.java             # 앱 안 업데이트 (받기 → 확인 → 설치)
│   ├── UpdateResultReceiver.java  # 설치 결과 (확인 창 띄우기, 실패 안내)
│   ├── ExternalWindows.java       # "새 창" 링크(쿠팡 광고 등)를 쿠팡 앱·브라우저로 (웹뷰는 새 창을 못 연다)
│   ├── AppNotify.java             # 앱 날씨 알림 플러그인 (웹 ↔ notify/)
│   ├── notify/
│   │   ├── Brief.java             # 알림 문구 — 서버 weather-push 의 morningMsg·nightMsg 를 옮긴 것 (BriefTest)
│   │   ├── Slot.java              # 알림 시각 계산 (늦으면 건너뛰기·업데이트 뒤 따라잡기, SlotTest)
│   │   ├── Conditions.java        # 조건 알림 기준·문구 — 서버 runRain 과 같게 (ConditionsTest)
│   │   ├── NotifyConditionWorker.java # 한 시간쯤마다 비 시작·미세먼지·폭염/한파 확인 (07~21시)
│   │   ├── Forecast.java          # Open-Meteo 예보·미세먼지 받기 (서버 fetchDaily·fetchAirWorst 와 같은 항목)
│   │   ├── NotifyScheduler.java   # 아침·밤 정확한 알람 + 3시간마다 예보 미리 받기
│   │   ├── NotifyRunner.java      # 알람 → 예보(못 받으면 받아 둔 것) → 알림
│   │   ├── NotifyAlarmReceiver.java · NotifyBootReceiver.java · NotifyRefreshWorker.java
│   │   └── NotifyStore.java · Notifier.java · Lines.java · NotifyApi.java
│   └── widget/
│       ├── WeatherWidget.java     # 오늘 날씨 위젯 생명주기 (놓기·크기 변경·치우기)
│       ├── WeatherWeekWidget.java # 4×2 주간 날씨 위젯 생명주기 (4일치 예보)
│       ├── WeatherMiniWidget.java # 2×1 간편 날씨 위젯 생명주기 (알약형)
│       ├── WeatherStripWidget.java# 4×1 한 줄 날씨 위젯 생명주기 (와이드 바형)
│       ├── WidgetWeekDays.java    # 주간 4일치·짧은 동네·미니 차이 규칙 (WidgetWeekTest)
│       ├── WidgetStore.java       # 저장된 값으로 위젯 그리기, 크기별 판 고르기
│       ├── WidgetRain.java        # 위젯 "다음 비" (24시간 안, WidgetRainTest)
│       └── WidgetWorker.java      # 30분마다 Open-Meteo 에서 날씨 받기
├── main/res/layout/widget_weather_{compact,wide}.xml  # 좁은 판·넓은 판 (id 를 똑같이 맞춘다)
├── main/res/drawable/widget_bg_*.xml, ic_w_*.xml      # 날씨별 배경·아이콘
├── main/res/raw/persona_lines.json  # 알림 말투 문구 — persona.ts 에서 생성 (손으로 고치지 않는다)
├── test/java/.../notify/             # BriefTest·SlotTest (./gradlew testDebugUnitTest)
└── debug/  # 디버그 빌드에만: 위젯 미리보기 화면, 업데이트 시험용 설정
scripts/
├── test.mjs                   # npm test — test/*.test.mjs 를 모두 돌린다 (Windows·Node 20 에서도 같은 목록)
├── export-persona-lines.mjs   # persona.ts → 앱 알림 말투 문구 (test/persona-lines.test.mjs 가 어긋남을 잡는다)
├── build-icons.mjs            # src/icons.ts 만들기 — 새 아이콘을 쓰면 한 번 돌린다 (test/icons.test.mjs 가 어긋남을 잡는다)
├── android-release-notes.sh   # CHANGELOG → 릴리스 노트 (자동·손 릴리스 공통)
├── setup-release-secrets.sh   # 서명 키를 저장소 비밀값으로 한 번 등록 (키 있는 PC 에서)
├── update-city-cctv.mjs       # 시내 카메라 목록 다시 받기 (도시 이름을 붙여 실행) — 그 도시 영상 주소가 바뀌었을 때만
├── release-android.sh         # 손 릴리스 (Actions 를 못 쓸 때)
├── city-pages.mjs             # 지역별 페이지 HTML·미리보기 그림(SVG)·사이트맵 만드는 순수 함수 (test/city-pages.test.mjs)
└── build-city-pages.mjs       # npm run build 끝에 돈다 — 날씨 받아 dist/c/<도시>/, dist/og/<도시>.png, dist/sitemap.xml
.github/workflows/
├── deploy-pages.yml      # main 머지·하루 세 번(00:10·05:00·12:00 KST) → 웹 배포 (지역 페이지 숫자 새로)
└── android-release.yml   # main 머지 → 앱 코드가 바뀌었으면 APK 릴리스, PR 에서는 빌드 확인
```

## 개발

```bash
npm install
npm run dev      # http://localhost:5173/Weather-forecasting/
npm run build    # 프로덕션 빌드 (dist/)
npm run typecheck # 타입 체크 (tsc -b, 루트 tsconfig 는 files:[] 라 --noEmit 만으로는 0개를 본다)
npm test         # 판단 로직 테스트 (scripts/test.mjs)
node scripts/build-icons.mjs # 아이콘을 새로 쓰거나 굵기를 바꿨을 때 src/icons.ts 다시 만들기
node scripts/update-city-cctv.mjs seoul # 한 도시의 CCTV 가 한꺼번에 안 나올 때 카메라 목록 다시 받기 (도시 이름은 스크립트의 CITIES. 구미·포항은 손으로 받는다)
```

아이콘은 `'@phosphor-icons/react'` 가 아니라 `src/icons.ts`(`./icons`, `../icons`)에서 가져온다.
패키지는 아이콘마다 굵기 6종을 통째로 실어 첫 화면 JS 의 절반(162kB)이 아이콘이었다. 생성 파일은 쓰는 아이콘·굵기만 담는다.

줄바꿈은 LF 로 맞춘다(`.gitattributes`) — Windows 에서 CRLF 로 꺼내면 파일 내용을 읽는 테스트가 깨진다.

CSS 는 `App.css → journal.css → atmosphere.css → artwork.css → charts.css` 순서로 불러온다.
처음 어두운 화면용 `App.css` 를 밝은 화면으로 바꿀 때 뒤 파일들이 같은 선택자를 덮어써서, 고쳐도 화면이 안 바뀌는 선언이 600곳 가까이 쌓였다(2026-12 정리).
이미 있는 규칙은 뒤 파일에서 덮어쓰지 말고 원래 자리를 고친다. 덮어써서 안 쓰이게 된 선언은 `npm test`(`test/css-dead.test.mjs`)가 잡는다.

## 배포

`main` 브랜치에 push하면 GitHub Actions(`.github/workflows/deploy-pages.yml`)가
타입 체크, 빌드, GitHub Pages 배포를 자동으로 수행합니다.
하루 세 번(00:10·05:00·12:00 KST)도 다시 배포한다 — 지역별 페이지(`/c/<도시>/`)의 오늘 숫자와 링크 미리보기 그림을 새로 만들려고.
앱 코드가 그대로면 번들 이름이 같아 열려 있는 앱은 새로고침되지 않는다(`lib/freshWeb.ts`).

- 빌드 끝에 `scripts/build-city-pages.mjs` 가 Open-Meteo 에서 22개 도시의 어제·오늘 예보를 한 번에 받아 페이지·그림·사이트맵을 만든다.
  날씨를 못 받으면 숫자 없이, 한글 글꼴(CI 는 `fonts-noto-cjk`)이 없으면 그림 없이 기본 `og-image.png` 로 — 배포는 멈추지 않는다.
- 도시를 더하거나 빼려면 `src/lib/cities.json` 만 고친다 (slug 는 영어 소문자).
- **원복**: 일정만 끄려면 `deploy-pages.yml` 의 `schedule:` 세 줄을 지운다 (페이지는 push 때만 새로). 지역 페이지까지 없애려면 `package.json` 의 build 에서 `&& node scripts/build-city-pages.mjs` 를 빼고, 예전 `public/sitemap.xml`(git 기록)을 되살린다.

### 검색 등록 (네이버·구글, 계정 주인이 직접)

1. 네이버 서치어드바이저(searchadvisor.naver.com) → 웹마스터 도구 → 사이트 등록에 `https://doyeonkr.github.io/Weather-forecasting` 입력.
   소유 확인은 "HTML 파일 업로드"를 고르고 받은 `naverXXXX.html` 을 `public/` 에 넣어 push → 배포 뒤 확인 누름.
2. 구글 서치 콘솔 → 속성 추가 → **URL 접두어** `https://doyeonkr.github.io/Weather-forecasting/` → "HTML 파일" 방식으로 받은 `googleXXXX.html` 을 `public/` 에 넣어 push.
3. 두 곳 모두 사이트맵 제출: `https://doyeonkr.github.io/Weather-forecasting/sitemap.xml`
4. 링크 미리보기 확인: 카카오 개발자 사이트의 "공유 디버거"에 `https://doyeonkr.github.io/Weather-forecasting/c/seoul/` 을 넣어 그림·제목이 오늘 숫자인지 본다 (예전 미리보기가 남아 있으면 거기서 초기화).
- 원복: `public/` 의 확인 파일을 지우고 각 사이트에서 속성 삭제.
안드로이드 앱 코드가 바뀌었으면 `.github/workflows/android-release.yml` 이 APK 릴리스도 만듭니다 (아래 "안드로이드 앱").

## 안드로이드 앱

### 무엇을 바꾸면 무엇을 다시 내야 하나

앱은 화면을 안에 넣지 않고 배포된 사이트(`server.url`)를 연다. 그래서 대부분은 웹 배포만으로 바뀐다.

| 바꾼 것 | 필요한 일 | 사용자 쪽 |
|---|---|---|
| 웹 화면·문구·기능 (`src/`) | `main` 에 push (웹 배포) | 앱을 30초 넘게 뒤에 뒀다 돌아오거나 새로 켜면 반영 (`lib/freshWeb.ts`) |
| 위젯 (`android/.../widget`, `res/layout`, `res/drawable`) | `package.json` 버전 올리고 CHANGELOG 쓰고 main 에 머지 (APK 자동 릴리스) | 앱 안 업데이트 카드 → 설치 |
| 네이티브 플러그인·권한·앱 이름·아이콘 | 위와 같음 | 앱 안 업데이트 카드 → 설치 |
| 알림 문구·기준 (`weather-push` 의 `morningMsg`·`nightMsg`·`runRain`) | 서버(Supabase 배포)와 앱 `notify/Brief.java`·`Conditions.java` 를 **같이** 고친다 → APK 릴리스 | 웹 알림은 바로, 앱 알림은 업데이트 뒤 |
| 말투 문구 (`persona.ts`) | `node scripts/export-persona-lines.mjs` 로 앱 문구도 다시 만든다 (안 하면 테스트 실패) → APK 릴리스 | 위와 같음 |

### 버전 규칙

- 앱 버전은 `package.json` 의 `version` 에서 자동으로 온다 (`android/app/build.gradle`). 손으로 고치지 않는다.
- versionCode 는 `1.0.108` → `1000108`. 숫자가 커야 위에 덮어 설치된다.
- 릴리스 태그는 `android-v{버전}`, 파일 이름은 늘 `eojeboda-weather.apk`. 앱 안 업데이트와 사이트의
  「앱 받기」 버튼(`releases/latest/download/eojeboda-weather.apk`)이 이 둘에 기대고 있다.
- 웹만 바꾼 버전(예: 1.0.107)은 안드로이드 릴리스를 만들지 않는다. 그러면 앱 안 카드도 안 뜬다.

### 서명 키

- `android/keystore.properties` + `weather-release.jks` 는 저장소에 올리지 않는다 (`.gitignore`).
- **잃어버리면 기존 사용자에게 업데이트를 줄 수 없다.** 다른 키로 만든 APK 는 위에 덮어 설치되지 않아서,
  모두 앱을 지우고 새로 깔아야 한다. 따로 백업해 둔다.
- 자동 릴리스용으로 GitHub 저장소 비밀값에도 들어 있다 (등록은 `scripts/setup-release-secrets.sh`). 비밀값은 백업이 아니다 — 꺼내 볼 수 없으니 원본 파일을 따로 보관한다.
- 키를 바꾸지 않는다. 워크플로는 지난 릴리스와 서명이 다르면 릴리스를 멈춘다.

### 릴리스 절차 (자동)

> **현재 상태 (2026-11-26)**: 서명 키 비밀값 4개 등록 완료. v1.0.108 APK 릴리스됨 (Latest = `android-v1.0.108`). 이제 앱 코드를 바꾸고 버전을 올려 main 에 머지하면 자동 릴리스된다.

`.github/workflows/android-release.yml` 이 main 에 머지될 때마다 판단한다.

| main 에 들어온 변경 | 결과 |
|---|---|
| 웹만 (`src/` 등) | APK 릴리스 안 함. 웹 배포만으로 앱에도 반영 |
| 앱 코드(`android/`, `capacitor.config.ts`, `native-shell/`) + `package.json` 버전 올림 + CHANGELOG 항목 | 서명된 APK 빌드 → 지난 릴리스와 **같은 서명 키·더 큰 versionCode** 인지 확인 → 릴리스 `android-v{버전}` 생성 |
| 앱 코드를 바꿨는데 버전을 안 올림 | 릴리스 안 함 + 경고 ("버전을 올리세요") |
| 서명 키 비밀값이 없음 | 릴리스 안 함 + 경고 |

PR 에서 앱 코드를 바꾸면 서명 없이 빌드만 해서 깨지지 않았는지 본다.
앱은 열 때·앱으로 돌아올 때 새 버전을 확인하므로(10분 안에 확인했으면 그 결과), 릴리스 뒤 곧 앱 안 카드가 뜬다.
릴리스 노트는 CHANGELOG 그 버전 항목에서 만든다 (`scripts/android-release-notes.sh`). 첫 줄이 앱 안 카드 설명이 된다.

**처음 한 번 (서명 키 등록)** — 키가 있는 PC 에서:
```bash
bash scripts/setup-release-secrets.sh
```
`android/keystore.properties` 와 키 파일을 읽어 저장소 비밀값 4개(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`)로 등록한다. 값은 화면에 찍지 않는다.
등록 뒤 바로 릴리스하려면 `gh workflow run android-release.yml -R DoyeonKR/Weather-forecasting`
(GitHub → Actions → Android release → Run workflow 와 같다. `force` 를 켜면 앱 코드가 안 바뀌어도 릴리스).

**손으로 릴리스 (Actions 를 못 쓸 때)** — 키가 있는 PC 에서 `bash scripts/release-android.sh`. 같은 이름·같은 노트로 만든다.

### 앱 안 업데이트가 움직이는 방식

1. 웹(`lib/appUpdate.ts`)이 GitHub API 로 Latest 릴리스를 묻는다(앱을 열 때·돌아올 때, 결과는 10분·"없음"은 2분 저장). 태그가 `android-v…` 이고 APK 가 붙어 있어야 새 버전으로 본다.
2. 설치된 앱 버전보다 새로우면 `UpdateBanner` 카드를 띄운다. 닫으면 그 버전은 다시 안 띄운다.
3. 「업데이트」 → 네이티브 `AppUpdate` 가 **앱에 고정된 주소**에서 APK 를 받는다 (웹은 주소를 넘기지 못한다).
4. 받은 파일이 같은 앱이고 더 새 버전일 때만 안드로이드 설치 창을 띄운다. 서명이 다르면 안드로이드가 거절한다.

사용자가 겪는 것:
- 처음 한 번은 「이 출처 허용」 설정 화면으로 간다. 켜고 돌아와서 다시 누르면 된다.
- 스토어 밖 앱이라 **업데이트마다 Play 프로텍트 경고**가 나온다. 「세부정보」 → 「무시하고 설치」. 카드에 안내가 뜬다.
- 설치가 끝나면 앱이 닫힌다(안드로이드 기본 동작). 다시 열면 새 버전.
- 1.0.106 앱에는 이 기능이 없어서, 카드의 「받기」가 브라우저로 APK 를 받게 한다.

이 경고까지 없애려면 Play 스토어에 올려야 한다 (개발자 계정 25달러·심사).

### 앱 날씨 알림

웹뷰(앱 화면)는 웹 푸시를 받지 못한다. 그래서 앱은 서버 푸시 대신 **휴대폰이 직접** 정해 둔 시각에 예보를 받아 알림을 띄운다.

| 항목 | 내용 |
|---|---|
| 종류 | 아침 오늘 브리핑, 밤 내일 출근 준비(오늘과 크게 다를 때만) + 조건 알림: 비 시작(6시간에 한 번)·미세먼지 나쁨·폭염/한파(하루 한 번), 07~21시 |
| 문구 | 서버 `morningMsg`·`nightMsg`·`runRain` 을 `notify/Brief.java`·`Conditions.java` 로 옮김. 말투는 `persona.ts` 에서 만든 `res/raw/persona_lines.json` |
| 비 시작 기준 | 서버는 기상청 초단기예보(키 필요), 앱은 웹 「곧 비가 올까」(`lib/rainSoon.ts`)와 같은 Open-Meteo 15분 예보 — 지금 안 오고 1시간 15분 안에 0.1mm 이상 |
| 조건 알림 주기 | WorkManager 한 시간 주기 (절전 중엔 미뤄질 수 있다 — 브리핑처럼 정확한 알람은 아니다) |
| 기준 지역·말투 | 웹의 `pushPlace`(기본 지역)·말투를 `AppNotify.update` 로 넘긴다 — 위젯 지역(보고 있는 곳)과 다르다 |
| 시각 | `USE_EXACT_ALARM`(13+)·`SCHEDULE_EXACT_ALARM`(12 이하)로 정확한 알람. 없으면 최대 1시간 늦는다 (에뮬레이터 확인) |
| 절전·인터넷 | 3시간마다 예보를 받아 둔다. 알람 때 못 받으면 받아 둔 예보로, 그것도 없으면 15분 뒤 다시 (2시간 넘게 늦으면 그날은 건너뜀) |
| 재부팅·업데이트 | `NotifyBootReceiver` 가 알람을 다시 건다 |
| 권한 | 안드로이드 13+ 는 처음 켤 때 알림 허용을 묻는다. 거절하면 휴대폰 알림 설정으로 가는 버튼 |
| 이전 앱 | 1.0.108 이하에는 플러그인이 없어 스위치가 꺼진 채 "앱을 업데이트하면 켤 수 있어요". 1.0.110~1.0.111 은 조건 알림 스위치가 안 보인다 |
| 절전 | 배터리 최적화 대상이면 「배터리 최적화에서 빼기」(`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`), 삼성은 절전 앱 목록 안내 |

⚠ `USE_EXACT_ALARM`·`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` 은 Play 스토어에서는 제한된다 (알람·캘린더 앱 등만). 스토어에 올리게 되면 이 권한을 빼고
FCM(서버 푸시)으로 옮길지 다시 정한다 (Firebase 프로젝트·Supabase 배포 필요).

### 빌드·확인 (개발 PC)

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME=~/Library/Android/sdk
npx cap sync android
cd android && sh ./gradlew assembleDebug   # app/build/outputs/apk/debug/app-debug.apk
```

- **디버그 APK 는 실제 폰에 깔지 않는다.** 서명이 달라 정식 앱 위에 안 깔리고, 지우고 깔면 다음 정식 업데이트가 막힌다. 에뮬레이터에서만.
- 위젯 미리보기 (디버그 빌드만): 진짜 위젯과 같은 그림을 정해진 크기에 나쁜 값(-12°, 긴 동네 이름, 빈 화면)으로 그린다.
  ```bash
  adb shell am start -n com.doyeonkr.weather/.widget.WidgetPreviewActivity --es page a   # a·b·c
  ```
  `--es seed winter` 로 가짜 날씨를 저장하고 `--ez pin true` 로 위젯 추가 창을 띄워 홈 화면에서도 볼 수 있다.
- 앱 알림 시험 (디버그 빌드만): `adb shell setprop debug.eojeboda.meteo http://localhost:8765/meteo` 로 예보를
  `forecast.json`·`air.json`·`minutely.json` 고정 파일에서 받게 한다 (`adb reverse tcp:8765 tcp:8765`). 알림 시각을 몇 분 뒤로 잡고
  `adb shell dumpsys deviceidle force-idle` 로 절전 중에도 오는지, `dumpsys alarm | grep NOTIFY_ALARM` 으로 알람이 걸렸는지 본다.
  조건 알림을 지금 한 번 돌리려면 `adb shell am start -n com.doyeonkr.weather/.widget.WidgetPreviewActivity --ez conditions true`.
  네이티브 단위 테스트: `cd android && ./gradlew testDebugUnitTest`
- 앱 안 업데이트 시험: 개발 서버를 `VITE_RELEASES_API=<가짜 릴리스 JSON 주소> npm run dev` 로 띄우고,
  디버그 앱에서 `adb shell setprop debug.eojeboda.update_url <APK 주소>` 로 받는 곳을 바꾼다.
  둘 다 배포본(웹 빌드·릴리스 APK)에서는 동작하지 않는다.

### 원복

| 상황 | 방법 |
|---|---|
| 방금 올린 릴리스가 문제 (아직 받은 사람 적음) | `gh release delete android-v{버전} --cleanup-tag` → 앱 안 카드·「앱 받기」가 바로 이전 릴리스를 가리킨다 (다음 머지 때 같은 버전으로 다시 릴리스되지 않게 버전을 올려서 고친다) |
| 자동 릴리스를 잠시 멈추고 싶음 | GitHub → Actions → Android release → ⋯ → Disable workflow (다시 켜면 이어서 동작) |
| 이미 새 버전을 깐 사람이 있음 | 낮은 버전은 위에 못 깐다. 코드를 되돌린 뒤 `package.json` 버전을 **올려서** 다시 릴리스 |
| 웹 화면이 문제 | 웹만 revert 해서 `main` 에 push (APK 필요 없음) |

## 로드맵

- [x] 자기 전 푸시 알림: 내일이 오늘보다 크게 춥거나 덥거나, 비·눈이 올 때
      (`weather-push` Edge Function + pg_cron, 시간대는 사용자가 선택)
- [x] 시간별 기온·강수 그래프 (`HourlyCard`)
- [x] 시간별 그래프에 어제 곡선 겹쳐 보기 (`HourlyCard` 점선)
- [x] `compare.ts` 판단 로직 테스트 (`npm test`)
- [x] 미세먼지 + 어제 대비, 공유 카드, 기능 사용 집계 (v1.0.63)
- [x] 색 있는 공유 카드, 지역별 검색 페이지·링크 미리보기 (v1.0.122)
- [x] 내 체감 보정, 출퇴근 비교, 평년 비교 (v1.0.63)
- [x] 비 시작 알림, 기상특보 배너 (v1.0.63 — 특보는 공공데이터포털 사용 승인 후 동작)
- [x] `lcc.ts` 투영 변환 테스트
- [x] 에어코리아·기상특보 공공데이터포털 사용 승인 (2026-10-26)
- [x] 안드로이드 앱(APK) + 홈 화면 위젯 (v1.0.106)
- [x] 위젯 크기별 판·디자인, 앱 안 업데이트 (v1.0.108)
- [ ] Play 스토어 등록 (업데이트 때 Play 프로텍트 경고 없애기)

## 데이터 출처

기상청 기상레이더센터 · Open-Meteo · RainViewer · © OpenStreetMap contributors

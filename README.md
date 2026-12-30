# 팅커벨 사장님 (tkb-business-app)

기존 사업자 앱 코드·경로·번들을 참조하지 않고 처음부터 새로 만든 Android·iOS 단일 코드베이스(React Native/Expo) 사업자 앱입니다.

- 패키지 식별자: `kr.co.tinkerbell.mpjd` (Android package / iOS bundleIdentifier)
- 호스트 기준: `biz.tkb.ai.kr` (`.env`의 `EXPO_PUBLIC_API_BASE_URL`로 주입)
- 타깃: 스마트폰 앱 (Android·iOS 동시 대응). 웹은 미리보기용입니다.

## 실행 방법

```bash
cp .env.example .env   # EXPO_PUBLIC_API_MODE=mock 으로 두면 목업 데이터로 동작
npm install
npx expo start         # QR코드로 폰에서 확인하거나 웹 미리보기 사용
```

목업 모드에서는 서버 없이 모든 화면·버튼·예외(로딩/빈 목록/오류/권한/중복 차단)를 검증할 수 있습니다.

- 로그인: 아무 이메일 + 비밀번호 4자 이상
- 쿠폰 사용 PIN: `1234`
- 알바 지원자: "지원자 연동 대기"로 표시됩니다 (가짜 데이터 없음)
- 주소 검색: "주소 검색 준비 중..." 문구와 함께 직접 입력 경로 제공

## 화면 구조

상단 고정 헤더(팅커벨 로고 · 현재 매장명·업종 · 알림 종 · 알림 소리 스위치)와 하단 고정 5개 대메뉴(홈/쿠폰/알바&체험단/정산/지갑/설정)를 갖춘 모바일 전용 레이아웃입니다.

| 탭 | 화면 |
|---|---|
| 홈 | 방문 예약 대시보드, 전체·오늘·내일·날짜 필터, 승인/거절·방문완료/노쇼/취소, 전화(동의 시만)·1:1 채팅 |
| 쿠폰 | `+ 쿠폰 만들기`(흰 버튼), 발행/체험단/알바공고/보관함 탭, 작성 6유형, 사진 6장·영상 1개(15초), 지역 선택기, 성별·연령·미성년자 제외, 수량 스테퍼, PIN 사용 처리 |
| 알바&체험단 | 체험단 지원자 심사(선정·반려·선정취소·방문완료·삭제·전화·채팅), 알바는 연동 대기 |
| 정산/지갑 | 잔액 요약, 5만/10만 빠른 충전 + 직접 입력 + 최종 확인창, 광고비 내역, 파트너 수당 |
| 설정 | 매장 전환·검색·추가 등록, 매장 정보 수정, 사업자 인증 상태, 쿠폰 PIN 변경, 영업/발행/노출 스위치, 구성원 권한, FAQ·1:1 문의, 파트너 안내 |

## 폴더 구조

```
App.tsx                  진입점
src/
  config.ts              환경변수 (API_MODE, API_BASE_URL)
  types.ts               DTO 정의
  api/                   HttpClient, BusinessApi(실API), Mock, 에러/파서, 토큰 저장소
  domain/                쿠폰 정책, 예약 상태, 미디어 규칙, 지역, 지갑 로직
  data/mockData.ts       목업 데이터
  store/sessionStore.tsx 로그인 세션·매장 선택 상태
  ui/                    다크 테마 토큰, 버튼/입력/카드, 상단 헤더·하단 메뉴
  features/              home / coupon / people / wallet / settings 화면
tests/                   vitest 단위 테스트 (도메인·API 클라이언트)
docs/API_CONTRACT.md     API 계약서 (401/403/404/409/503 처리 포함)
app.json                 Expo 설정 (패키지 식별자, 아이콘)
eas.json                 EAS 빌드 프로필 (development/preview/production)
```

## 빌드 설정

- Android: `eas build -p android --profile production` → AAB (app-bundle), preview는 APK
- iOS: `eas build -p ios --profile production` → IPA/TestFlight (macOS/EAS에서 수행)
- 개발 빌드: `eas build --profile development`

## 테스트

```bash
npm test
```

## 안전 경계

운영 DB 스키마 변경, Nginx 수정, 실결제(PG) 본연동, 본인인증 운영 전환은 1차 범위에서 제외합니다.
비밀키·서버 경로는 코드에 하드코딩하지 않고 `.env`로만 분리합니다 (`.env`는 git에 올리지 않습니다).

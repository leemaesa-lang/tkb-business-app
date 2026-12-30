# 라이브 API 테스트 안전 실행 가이드

## 적용 범위

이 문서는 사업자 앱의 HTTP DTO 파서와 오류 매핑을 **격리된 QA/staging API**에서 추가 검증할 때의 운영 절차입니다. 저장소의 `tests/extendedHttpApi.test.ts`는 `fetchMock` 기반 단위 테스트이며 네트워크를 호출하지 않습니다. 따라서 `npm test` 성공을 라이브 서버 E2E 성공으로 표현하지 않습니다. 이번 변경 과정에서도 라이브 API 호출은 하지 않았습니다.

운영(Production) API에 대한 쓰기 테스트는 이 가이드의 대상이 아닙니다. 스테이징과 운영을 확실히 구분할 수 없거나 격리 증거가 없으면 테스트를 중단합니다.

## 사전 확인

1. API 담당자로부터 QA 전용 base URL, 환경 이름, 테스트 계정, 허용된 tenant/store 범위를 확인합니다. `tkb.ai.kr`처럼 운영과 구분되지 않는 주소를 staging으로 추정하지 않습니다.
2. 테스트 계정이 전용이고 최소 권한인지, 접근 토큰이 만료·폐기 가능한지 확인합니다. 실사용자의 계정·전화번호·결제수단을 사용하지 않습니다.
3. 쓰기 시나리오는 staging 전용 데이터이며 API를 통해 정리(rollback/cleanup)할 수 있음을 사전에 확인합니다. 삭제·취소 경로가 없거나 결과를 되돌릴 수 없다면 해당 쓰기 테스트를 실행하지 않습니다.
4. `API_BASE_URL`은 검토한 QA host로 고정합니다. 실행 전에 scheme/host/path를 다시 대조합니다. DNS 또는 인증서 문제를 우회하지 않습니다.
5. 비밀번호·Bearer 토큰은 소스, 명령행 인자, 셸 history, 화면 녹화, CI 로그, 테스트 결과에 넣지 않습니다. 승인된 secret store 또는 비노출 입력 경로로 전달하고, 로그에는 응답 본문 전체 대신 상태 코드와 비식별화된 요약만 남깁니다.

## 읽기 전용 확인부터

다음의 첫 단계는 변경을 일으키지 않는 환경 확인과 GET 요청으로 한정합니다.

```sh
# 로컬 단위 검증: 네트워크 호출 없음
npm run typecheck
npm test

# 별도 staging 세션에서만 실행. 실제 host를 staging 담당자가 확인한 뒤 설정한다.
printf 'QA target: %s\n' "$API_BASE_URL"
curl --fail --silent --show-error --max-time 5 "$API_BASE_URL/health" -o /dev/null -w 'health_http=%{http_code}\n'
```

health 응답은 해당 서비스가 staging임을 증명하지 않습니다. 대상 환경이 맞는지 별도로 확인한 다음에만 QA 토큰으로 읽기 전용 endpoint를 호출합니다. 이 저장소의 확장 API는 Bearer 인증을 사용합니다. 클라이언트가 `X-Merchant-Ref`를 임의로 만들거나 보내서는 안 되며, 서버가 토큰에서 확인하는 매장 범위와 일치 여부를 검증해야 합니다.

읽기 응답은 확정 계약에 따라 목록의 `items` wrapper, 단건의 도메인 단수 wrapper, snake_case 필드 및 null 허용값을 확인합니다. 개인정보가 계약에 없으면 응답에 포함되더라도 화면 DTO에 전달하지 않는지 확인합니다.

## 쓰기 시나리오 게이트

생성·수정·게시·중단·메시지 발송·읽음 변경·PIN 변경·예약 상태 변경·쿠폰 청구·redeem은 모두 쓰기입니다. **사전 승인만으로 운영 데이터 쓰기를 허용하지 않습니다.** 다음 항목이 전부 충족되는 staging에서만 실행합니다.

- staging 전용 테스트 store/계정과 초기화 가능한 데이터가 확인됨
- 요청 endpoint와 실제 DTO가 서버 계약에 일치함
- 각 쓰기 요청의 `Idempotency-Key` 필요 여부가 계약으로 확인됨
- 새 임시 레코드를 만들 경우 고유한 테스트 식별자를 사용하고, 기존 데이터는 수정하지 않음
- 실행 전 정리 계획과 실패 시 중단 지점이 있음
- 정리도 DB 직접 수정이 아니라 지원되는 API 경로로 수행함

키가 필요한 작업은 UUID 같은 고유 키를 사용합니다. 동일한 요청을 재시도할 때는 같은 키·같은 payload만 재사용하고, 다른 payload에는 새 키를 씁니다. Idempotency-Key는 rollback을 대신하지 않으며, 삭제/취소가 불가능한 claim/redeem 등은 리셋 가능한 QA 데이터셋이 없는 한 실행하지 않습니다.

운영 DB·스키마·기존 레코드, 서버 프로세스·systemd, Nginx·CORS·방화벽, 운영 결제/PortOne은 이 테스트에서 변경하지 않습니다. 미구현 endpoint나 문서와 실제 응답의 불일치는 추정 필드·목업·fallback으로 메우지 말고, 그 테스트를 실패/미구현으로 기록하고 멈춥니다.

## 응답 및 오류 확인

`{ error: { code, message } }`를 파싱하며 상태 코드와 서버 코드를 별도로 기록합니다. 최소 확인 범위는 401 인증 실패, 403 store 권한 거부, 404 미존재, 409 충돌/중복, 503 서비스 이용 불가입니다. 성공 status에 필수 DTO 필드가 없거나 enum이 계약 밖이면 성공으로 받아들이지 않습니다. 오류 응답에 token, password, 전화번호, 원문 개인정보를 저장하지 않습니다.

## 종료 및 결과 기록

1. 생성한 QA 데이터는 지원되는 API cleanup 경로로 정리하고, 읽기 endpoint로 정리 상태를 재확인합니다.
2. 토큰과 임시 자격증명을 폐기·회전합니다. 셸 환경변수도 제거합니다.
3. 결과에는 commit SHA, staging 환경 식별자(비밀값 제외), 실행 endpoint 목록, HTTP 상태별 pass/fail, cleanup 여부만 남깁니다. 개인정보와 인증값은 기록하지 않습니다.
4. `npm test`는 HTTP 모의 응답을 검증하는 단위 테스트, staging smoke/E2E는 별도 명시 승인과 격리 확인이 필요한 운영 작업으로 구분합니다.

## 이번 검증 상태

이 가이드를 작성한 작업에서는 라이브 API 요청을 보내지 않았고, 서버·DB·Nginx·CORS를 수정하지 않았습니다. 실제 staging 계정·base URL·cleanup contract를 준비하기 전까지 라이브 호출은 보류 상태입니다.

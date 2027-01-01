# 쿠폰 대상 지역 백필 초안

**상태: 검토용 초안. 실행하지 않았으며 운영·스테이징 서버나 데이터베이스에 적용하지 않았습니다.**

## 목적과 금지 사항

기존 쿠폰의 `target_region_codes IS NULL` 값은 생성 당시 대상 지역을 나타내는 신뢰 가능한 기록이 없을 수 있습니다. 매장 주소, 현재 GPS, 쿠폰 제목·본문, 과거 노출 결과만으로 대상 지역을 추정해 채우지 않습니다. 근거가 확인되지 않은 쿠폰은 `NULL` 상태로 유지합니다.

아래 SQL은 실행 가능한 배포 지시가 아니라 검토용 뼈대입니다. 검토용 승인 manifest의 실제 스키마·DB 버전·운영 절차가 확정되기 전에는 실행하지 않습니다. 이 저장소 작업에서는 SQL을 실행하지 않았고 어떤 DB에도 연결하거나 변경하지 않았습니다.

## 사전 정책

- 쿠폰별 대상 지역은 쿠폰 생성 당시의 명시적 설정 또는 사업자·관리자가 제공한 확인 가능한 기록으로만 정합니다. 매장 소재지만으로 쿠폰 대상 범위를 추론하지 않습니다.
- 각 행의 원본 근거, 공개 쿠폰 ID, 10자리 공식 지역 코드 배열, 검토자, 승인 시각, 변경 사유를 manifest에 기록합니다. 운영 DB 스키마에 검토 테이블을 추가하는 것은 별도 승인·변경 절차로 분리합니다.
- 승인 전에는 `NULL` 행 목록·manifest 대조 결과·예상 변경 건수를 읽기 전용으로 검토합니다. 빈 배열, 중복 코드, 숫자 10자리가 아닌 값, 코드 데이터에서 대조되지 않는 값, 4,000개 초과 배열은 거부합니다.
- 승인 후에도 `target_region_codes IS NULL`인 행만 대상으로 하고, 이미 값이 있는 쿠폰은 덮어쓰지 않습니다. 백업·트랜잭션·영향 행 수 확인·롤백 절차가 준비되지 않았다면 실행하지 않습니다.
- 백필 전후의 공개 노출 및 지역 검색 의미는 백엔드·소비자 담당자의 계약 검토를 별도로 거칩니다. 이 초안은 지역 검색 동작을 변경하거나 보장하지 않습니다.

## 읽기 전용 사전 점검 초안

```sql
-- DRAFT ONLY — 실행하지 않음. 승인된 DB 연결·읽기 권한·스키마 확인 후 검토할 쿼리입니다.
SELECT coupon_public_id, status, created_at
FROM coupons
WHERE target_region_codes IS NULL
ORDER BY created_at, coupon_public_id;
```

## 승인 manifest 기반 변경 초안

```sql
-- DRAFT ONLY — 실행 금지.
-- coupon_target_region_backfill_review는 검토·승인 절차가 별도 확정되기 전에는
-- 생성하거나 운영·스테이징 DB에 적용하지 않습니다.
-- manifest의 target_region_codes는 승인 전에 별도 검증 도구로 다음을 확인해야 합니다:
--   1) JSON 배열, 2) 1~4,000개, 3) 중복 없음,
--   4) 각 항목은 공식 데이터와 대조된 ASCII 숫자 10자리 문자열.
UPDATE coupons AS c
JOIN coupon_target_region_backfill_review AS r
  ON r.coupon_public_id = c.coupon_public_id
SET c.target_region_codes = r.target_region_codes
WHERE c.target_region_codes IS NULL
  AND r.review_status = 'approved'
  AND r.reviewer_id IS NOT NULL
  AND r.approved_at IS NOT NULL
  AND JSON_VALID(r.target_region_codes)
  AND JSON_TYPE(r.target_region_codes) = 'ARRAY'
  AND JSON_LENGTH(r.target_region_codes) BETWEEN 1 AND 4000;
```

실행을 검토하게 되는 경우에도 먼저 같은 JOIN 조건으로 영향 행을 `SELECT`해 승인 목록과 수량을 사람이 대조하고, 실제 환경·백업·트랜잭션·롤백 방법 및 MariaDB 버전별 JSON 함수 지원 여부를 확인해야 합니다. 영향 행 수가 승인 manifest와 다르면 실행하지 않습니다.

## 앱·API 계약 경계

현재 기준 백엔드 계약에는 매장 범위 쿠폰 `POST` 생성 경로가 있으나 쿠폰 `PUT`/`PATCH` 수정 경로는 확인되지 않았습니다. 사업자 앱은 존재하지 않는 수정 경로를 만들거나 501 확장 API를 실제 저장 경로인 것처럼 사용하지 않습니다. 쿠폰 대상 지역을 수정할 수 있는 API가 별도 계약으로 추가·검증되기 전까지 이 앱은 쿠폰 수정 요청을 보내지 않습니다.

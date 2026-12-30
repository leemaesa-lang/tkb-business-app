---
name: api-dto-http-contract-testing
description: Use when implementing or validating typed HTTP API clients, server DTO parsing, authentication and error mapping, Idempotency-Key behavior, or isolated live API checks. Guides contract-first DTO tests and safe QA execution without guessing fields or touching production data.
---

# API DTO and HTTP Contract Testing

## Overview

Use this workflow to connect an app's raw HTTP client to verified server DTOs, test response wrappers and error mapping, and prepare safe isolated QA validation. It prevents UI models, mock data, or inferred fields from being treated as server contracts.

## Workflow

### 1. Establish the authoritative contract

- Start from the configured source repository and its current commit. Locate the server route, OpenAPI/schema, QA branch, or explicitly approved contract document; record the source revision.
- Record method, exact path, auth requirements, tenant/store scoping, request body, response wrapper, required/nullable fields, enum values, status codes, idempotency requirements, and explicit exclusions.
- Distinguish confirmed contract facts from unknowns. Never invent routes, aliases, wrappers, fields, or error codes to satisfy a screen.
- If backend source and approved contract disagree, stop at that endpoint and report the exact mismatch.

### 2. Implement a narrow transport and parser

- Keep HTTP transport, status/error parsing, raw DTO validation, and UI/domain conversion separated. Preserve the server's snake_case DTO where that is the contract.
- Send Bearer credentials only from the approved token store. Do not derive or fabricate tenant headers such as `X-Merchant-Ref`; send them only if the contract explicitly requires them.
- Parse list responses from the documented wrapper (for example `items`) and single responses from the documented singular domain key. Accept documented `null` values; reject missing required fields and unsupported enum values rather than silently defaulting.
- Drop response-only/private fields not in the client contract when constructing typed view data.
- Add `Idempotency-Key` only where the server contract requires it. For retry, reuse the same key only with the same request payload.
- Parse `{ error: { code, message } }` without losing HTTP status. Map common status classes 401/403/404/409/503 while retaining server error code and message for diagnostics.

### 3. Add network-isolated contract tests

Use an injected `fetch` function or equivalent so unit tests cannot accidentally call a live host. Build fixtures from confirmed server DTO examples, not UI mock data.

At minimum, test:

1. Bearer token presence and that unauthenticated calls fail before making a network request.
2. Exact request method, URL, query/body, `Authorization` and required `Idempotency-Key`; assert forbidden guessed headers are absent.
3. List wrapper, singular wrapper, nullable fields, snake_case names, allowed enums, and DTO mapping across each supported domain.
4. Extra response fields outside the contract do not leak into mapped output.
5. Structured error responses for 401, 403, 404, 409 and 503 preserve status, app classification, server code and message.
6. Malformed success DTOs and unknown enum values fail closed (for example, mapped protocol error 502) rather than falling back to defaults.
7. Legacy/unsupported API boundaries remain blocked if the app still exposes an older abstraction.

Prefer table-driven tests for status and mutation variants. Keep fixtures deterministic and synthetic only inside these isolated tests; never restore them as app UI data or as a fallback for server outages.

### 4. Run local validation and review diffs

Run the repository's typecheck and full unit tests, then inspect audit, `git diff --check`, and the final changed-file list. Do not generate bundles/build outputs if prohibited by the project. Confirm no token, password, `.env`, or private endpoint value entered tracked files.

For dependency security changes, verify the exact advisory range and patched release before editing. Prefer a narrowly scoped override over a broad dependency downgrade; if it crosses a declared semver range, inspect the resolved package's engine/API constraints and run a package-specific smoke test. Align the root `engines.node` and all relevant EAS build-profile `node` values with the framework's supported range. Re-run `npm ci`, `npm audit`, typecheck, the full unit suite, framework config resolution, and a focused dependency smoke test from a clean install. Do not invoke a build when bundles are out of scope.

### 5. Prepare live QA separately and safely

These unit tests are not live E2E tests. Before any real HTTP call, require an explicitly identified isolated staging environment, a dedicated test account/tenant, a secret-safe credential channel, and documented cleanup/rollback for every write. Begin with health and read-only requests. Do not call production, mutate existing records, write directly to the database, or test irreversible claim/redeem actions without a resettable QA dataset. Stop if environment identity or cleanup cannot be proved. Do not change production services, DB schema, Nginx, CORS, or firewall as part of client testing.

See `references/live-api-test-safety.md` bundled with this skill for the detailed checklist and evidence format.

### 6. Persist and re-verify changes

Commit the app/test/docs/skill source to the user-designated repository. After push, clone the pushed commit from GitHub into a clean directory and repeat typecheck, tests, audit, and diff hygiene checks. Report exact commit, files, test/audit results, and anything not verified live. Do not claim a live test passed unless a real isolated API request was performed and documented.

When updating a reusable skill, keep its readable source in the designated repository and edit a complete draft outside all installed skill roots. Validate with `quick_validate.py --path <absolute-draft-path>`, package with `package_skill.py` into a fresh output directory using the exact `<skill-name>.skill` basename, then inspect package contents and checksum. Never edit `/home/ubuntu/skills` directly. A `.skill` is a library handoff, not an app runtime dependency or app bundle; tell the user to choose **Add to my skills** or **Update** in My Skills and do not claim installation until the user confirms saving it.

## Reporting format

Separate implementation, local tests, live QA, and unsupported endpoints into success/failure/not implemented. Clearly state when validation was local-only and when no live API call was made. Never include secrets in logs or reports.

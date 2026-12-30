# npm audit remediation

## Baseline and scope

Fresh clone at baseline `f2786526c2b59f02597e5d1b099401724cc72e0d` reported 3 moderate findings and no high/critical findings. The path was `expo@58.1.5` → `@expo/fingerprint@0.22.0` → `minimatch@10.2.6`. The fingerprint package declares `minimatch@^10.2.6`. npm's generic `npm audit fix` suggestion was `expo@52.0.49` with a semver-major downgrade; that suggestion was not used.

## Change

`package.json` pins a narrowly scoped npm override for only `@expo/fingerprint`'s nested `minimatch` to `^11.0.8`. The lockfile resolves `minimatch@11.0.31`, which is beyond both advisories' patched versions. Expo SDK 58.1.5, React Native 0.88.2, and the app's API mode/runtime behavior remain unchanged.

This override intentionally crosses the dependency's declared major range. It was therefore tested instead of assumed compatible: dependency resolution, `@expo/fingerprint` invocation, Expo config resolution (not a build), TypeScript check, full test suite, and npm audit were all run. `npm audit` reported 0 vulnerabilities after the change. These checks do not substitute for future Expo maintenance updates; remove the override when upstream publishes a compatible fixed dependency range, after re-running the checks.

## Findings

| Advisory | Affected versions | Patched version | Reported issue |
|---|---:|---:|---|
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `>=7.0.0 <11.0.1` | `11.0.1` | Glob-part amplification can consume excessive CPU/memory. |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | `>=7.4.0 <=11.0.7` | `11.0.8` | `minimatch.escape()` may not preserve literal matching in specified cases. |

Expo's [SDK 58 dependency issue](https://github.com/expo/expo/issues/52735) explains why a default compatible-range update was unavailable and notes that Expo retained minimatch 10 in fingerprint due to breaking changes. The same discussion distinguishes these developer-tooling findings from app runtime exposure. The scoped override here is an audit remediation; the local compatibility checks are recorded above.

## Validation commands

```sh
npm ci
npm audit
npm run typecheck
npm test
```

The project has no bundle/build validation in this remediation; no app bundle, archive, `dist/`, or `build/` output was generated.

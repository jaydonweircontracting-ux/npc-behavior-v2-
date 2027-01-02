# Phase56 — Scanner and Phase55 Verification Receipt Gate

## Purpose
Fail-closed receipt gate for the repaired source scanner and Phase55 verifier. It binds the exact scanner and Phase55 script bytes, requires the complete source-tree scan to be clean, requires the scanner fixture to catch the pre-fix malformed token while ignoring valid escapes, and requires Phase55 syntax/self-test exit receipts to pass.

## Run
```bash
node --check scripts/phase56-scanner-verification-receipt-gate.mjs
node scripts/phase56-scanner-verification-receipt-gate.mjs --self-test
node scripts/phase56-scanner-verification-receipt-gate.mjs --scan-report artifacts/phase52a-scan.json --scan-self-test artifacts/phase52a-self-test.json --phase55-self-test artifacts/phase55-self-test.json --scanner-source scripts/phase52-literal-backslash-n-scan.mjs --phase55-source scripts/phase55-execution-evidence-verifier.mjs
```

The scan report must include a nonzero file count and zero findings. The fixture receipt must explicitly report `preFixPatternCaught: true` and `validEscapesIgnored: true`. Phase55 receipt must include the exact Node syntax-check and self-test exit codes plus `selfTestStatus: PASS`.

This is an evidence-acceptance gate only. It does not modify runtime files, authorize implementation, apply patches, commit or deploy.

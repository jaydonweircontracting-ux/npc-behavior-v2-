# Phase52A — Lexical Backslash-N Source Scan

This read-only scanner checks JavaScript/TypeScript source files for the two literal source characters backslash + n while the lexer is in code state. Such a sequence between statements is not a line break and can conceal malformed separators.

## Run
```bash
node --check scripts/phase52-literal-backslash-n-scan.mjs
node scripts/phase52-literal-backslash-n-scan.mjs --self-test
node scripts/phase52-literal-backslash-n-scan.mjs
```

## Required proof
The self-test reconstructs all three malformed Phase52 pre-fix statement-boundary patterns from the repair diff (the former lines 17, 23 and 48) and requires three findings on lines 1, 2 and 3. It also includes valid escaped sequences inside single-quoted strings, comments and template literals and requires zero findings for those. The repository scan reports the exact file, line, column and source context for every finding.

The scanner walks the working tree recursively, excludes dependency/build output directories, and checks .js, .mjs, .cjs, .jsx, .ts and .tsx files. A clean result is meaningful only when the fixture passes and the reported file count is nonzero. This is a lexical guard for the reported separator defect, not a complete JavaScript parser; template-literal bodies are treated as literal text.

# External tools and references

## REA — reverse-engineering MCP
- Repo: https://github.com/morluto/rea
- Local bridge: ~/workspace/custom-connectors/custom.rea/bin/client.py
- Policy: 132 read-only tools allowed; 75 blocked (writes, Frida,
  debuggers, exec, captures). First target was Endless Online 0.4.5.8.
- Use: legitimate reverse-engineering research for the master
  directive (public/owned binaries only, read-only analysis).

## REA run 2026-12-27 (master directive)
- `rea mcp doctor` + tool catalog listed OK (207 tools, 132 allowed).
- `analyze_javascript_application` on the V2 directory: success,
  evidence recorded, integrity contradictions: none.
- Use going forward: read-only analysis of legally available
  binaries/bundles for reverse-engineering research; findings into
  GAME_STUDY.md, own implementations only.

## REA run 2026-12-27 (second, master directive resumed)
- analyze_javascript_application on V2 directory: success,
  evidence ev_02c97f4b, integrity contradictions: none.
- Research groups launched: RCT/AoE/Cossacks/M&B/Kenshi and
  open-source AI libraries (Behavior3JS/Mistreevous/GOAP/PathFinding.js).

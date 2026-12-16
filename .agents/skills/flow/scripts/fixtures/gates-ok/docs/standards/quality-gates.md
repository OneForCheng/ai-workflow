---
id: STD-quality-gates
title: 质量门契约
doc_type: standard
status: current
scope: [quality]
updated: 2026-01-01
---

# 质量门契约

## gates

```yaml
gates:
  - id: typecheck
    layer: code
    fast: npx tsc --noEmit
    full: npx tsc --noEmit
    on_fail: fix
  - id: test
    layer: code
    fast: none
    full: npx vitest run
    on_fail: fix
```

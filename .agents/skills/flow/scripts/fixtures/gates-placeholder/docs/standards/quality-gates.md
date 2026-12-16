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
    full: <全量类型检查命令>
    on_fail: fix
  - id: lint
    layer: code
    fast: <局部 lint 命令>
    full: npx eslint .
    on_fail: fix
```

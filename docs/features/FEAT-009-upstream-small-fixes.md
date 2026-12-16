---
id: FEAT-009
title: 上游小修：『无新增』摩擦与可复制门禁命令
doc_type: feature
status: done
scope: [workflow, signals, quality-gates]
owner: BA
source: 两宿主仓 retro upstream 建议（2026-12-16 对话）
updated: 2026-12-16
frozen: eac811f1a9a4
---

# FEAT-009 上游小修：『无新增』摩擦与可复制门禁命令

## 目标

消化本轮确认采纳的两条上游小修：把明确的无摩擦表述（`无新增` / `无新增（…）`）从摩擦统计中剔除，避免噪声推高摩擦阈值；让 Go 基线的 `fast` 门禁命令可直接复制执行，特殊参数 / 环境依赖可被发现并记录在 Plan §8。只修信号与基线，不扩展 retro 触发或摩擦分类。

## 范围

- In Scope：
  - `flow-check --signals`：摩擦字段中的 `无新增` / `无新增（…）` 按无摩擦处理，不计入 `friction`、`noLanding` 与主题计数
  - `flow-check --gates`：`fast` / `full` 仍为 `<…>` 整值占位符时报 ERROR；`fast: none` 合法
  - `go.md`：§0 基线要求 `fast` 命令可直接复制；需要额外参数 / 环境变量时，完整命令写入仓库 `AGENTS.md` 显眼入口（或 `quality-gates` 对应字段），并在 Plan §8「基线」记录；已知基线故障仍按既有 waiver / 摩擦归因，不要求为全绿改门禁
  - `init.md`：质量门契约模板明确命令必须替换为可直接复制的实际命令
  - fixtures 与 `DES-arch-flow-contracts` 同步
- Out of Scope：
  - 实验窗口切片、到期实验进 due、摩擦类别 / `env_friction`（本轮 upstream 其余三条，后续再议）
  - 不改变 `friction` 阈值、主题词表、`due` 判定或 `--signals` 输出结构
  - 不新增摩擦 `类别` 字段，不自动修改宿主项目 AGENTS

## 业务规则 / 字段映射

| 输入 | 规则 | 输出 |
|------|------|------|
| 摩擦字段 `无新增` / `无新增（…）` | 等同无摩擦，跳过条目 | 不计 `friction`、`noLanding`、主题 |
| 摩擦字段 `无法…` / `无权限…` | 仍视为摩擦（保持既有「无」判定边界） | 正常计入 |
| 质量门 `fast` 为 `none` | 合法，表示缺局部入口 | 不报占位符错误 |
| 质量门 `fast` / `full` 整值为 `<…>` | 占位符未替换 | `--gates` ERROR（含 gate id 与字段） |
| Go 基线 `fast` 命令 | 可直接复制执行；特殊依赖可发现并记录 | Plan §8「基线」含实际命令 |

## 验收标准

- [x] AC-1：`flow-check --signals` 将摩擦字段的 `无新增` / `无新增（…）` 视为无摩擦，不计入 `friction`、`noLanding` 与主题计数；`无法…` / `无权限…` 不被误判；fixture 锁定行内与列表两种写法。
- [x] AC-2：`go.md` §0 / §8 与 `init.md` 质量门契约模板明确要求 `fast` / `full` 命令可直接复制；特殊参数 / 环境依赖记录到仓库显眼入口与 Plan §8「基线」；已知基线红仍按既有 waiver / 摩擦规则处理，不要求全绿。
- [x] AC-3：`flow-check --gates` 拒绝 `fast` / `full` 仍为 `<…>` 整值占位符的契约，`fast: none` 合法；fixture 覆盖非法与合法；`DES-arch-flow-contracts` 同步。

## 验收结果

- AC-1：`signals-friction-none` 增加行内 `无新增（…）` 与列表 `无新增` 两个 Plan；friction 仍 3、主题不变、无落点仍 4，fixture 用 `!` 断言两个 Plan 不进入明细；`无法…` / `无权限…` 原断言保留
- AC-2：`go.md` §0 补命令可直接复制 / 特殊依赖记录 / 不全绿硬要求，§8 基线行补可复制命令；`init.md` 质量门段与模板补实际命令、占位符与显眼入口
- AC-3：`--gates` 拒绝整值 `<…>` 的 `fast` / `full`（错误含 gate id 与字段）；`fast: none` 合法；新增 `gates-ok` / `gates-placeholder` fixtures；`DES-arch-flow-contracts` 同步

## 关联

- 前置 Feature：FEAT-008（信号卫生）
- Plans：PLAN-20261216-upstream-small-fixes
- Designs：DES-arch-flow-contracts
- 后续 Feature：（待定）

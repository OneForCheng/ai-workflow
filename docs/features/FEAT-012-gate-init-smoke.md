---
id: FEAT-012
title: 质量门初始化：契约必建与 fast 实测
doc_type: feature
status: done
scope: [workflow, quality-gates, init]
owner: BA
source: 2026-12-16 对话确认（门禁 friction P0：fast 实际验证与前置固化）
updated: 2026-12-16
frozen: 341a5e2df925
---

# FEAT-012 质量门初始化：契约必建与 fast 实测

## 目标

让有质量命令的项目在 `/flow init` 就落地真实可用的质量门：生成质量门契约，并在默认本地环境实际跑一次 `fast`；把工具链 / 环境变量 / 实际替代命令 / `fast` 结果 / 已知失败写入契约的「运行前置」。目标是让后续 Go 直接使用可信入口，而不是每轮现场猜参数。

## 范围

- In Scope：
  - `init`：项目有质量命令时必须生成 `docs/standards/quality-gates.md`；无检查命令才跳过
  - `init`：对契约中非 `none` 的 `fast` 门禁逐个实测一次；写入「运行前置」（工具链、环境变量、实际替代命令、`fast` 结果、已知失败）；已有契约缺该节时只补该节
  - `fast` 必须是默认可运行的局部入口；缺局部入口写 `fast: none` 并记摩擦；不得用 `full` 冒充 `fast`；缺工具不自动安装
  - 首次 Go 在契约或「运行前置」缺失时补齐并实测；每轮 Go 仍跑 `fast` 基线
  - `flow-check --gates` 缺失契约提示改为指向 `/flow init`
  - 契约模板、`DES-arch-flow-contracts`、AGENTS 同步
- Out of Scope：
  - `full` 的 init 实测、P1 定向 / 受影响测试、单一入口 wrapper、flaky 隔离
  - 自动安装工具 / 依赖、自动修复项目测试或构建配置
  - 新增脚本；`flow-check` 仍只读
  - 改变 fast/full 的分工或 Go 每轮基线机制

## 业务规则 / 字段映射

| 情形 | 规则 | 输出 / 落点 |
|------|------|-------------|
| 项目有质量命令 | init 必须生成质量门契约；无检查命令才跳过 | `docs/standards/quality-gates.md` |
| fast 实测 | 默认本地环境逐个运行非 `none` 的 `fast` 一次 | 契约「运行前置」 |
| 运行前置 | 写工具链、环境变量、实际替代命令、`fast` 结果、已知失败 | 契约 `## 运行前置` |
| fast 不可用 | 缺局部入口写 `fast: none` 并记摩擦；不得用 full 冒充 fast；缺工具记录待补 | 契约 + 工程摩擦 |
| 已有契约 | 仅补缺失的「运行前置」，不改已有 gates 命令 | 只增量补齐 |
| 首次 Go | 契约 / 运行前置缺失时补建并实测 | Go §0 基线 |
| `--gates` 缺契约 | 提示为「有质量命令的项目应由 /flow init 生成」 | flow-check warning |

## 验收标准

- [x] AC-1：`init` 在有质量命令时必建质量门契约（非可选），并对非 `none` 的 `fast` 实测一次；将工具链 / 环境变量 / 实际替代命令 / `fast` 结果 / 已知失败写入契约「运行前置」；已有契约仅补该节；缺工具不自动安装，不使用 `full` 冒充 `fast`。
- [x] AC-2：`go.md` 在首次 Go 缺契约 / 缺「运行前置」时补齐并实测；每轮仍跑 `fast` 基线；`fast: none` / 缺局部入口按摩擦处理。
- [x] AC-3：契约模板、`DES-arch-flow-contracts`、AGENTS 与 `--gates` 提示同步；新 fixture 锁定缺失契约提示；`flow-check --fixtures` / `--strict` 通过。

## 验收结果

- AC-1：`init.md` 4.5 改为有质量命令必做，逐个实测非 `none` fast；契约模板新增「运行前置」（工具链 / env / 实际替代 / fast 结果 / 已知失败）；已有契约仅补该节；自检加 `--gates`
- AC-2：`go.md` §0 首次 Go 缺契约 / 运行前置时先补并实测；每轮 fast 基线、归因与 `fast: none` 摩擦口径不变
- AC-3：`flow-contracts` 质量门段与 AGENTS 同步；`flow-check --gates` 缺契约 warning 指向 `/flow init`；`gates-missing` fixture 通过；fixtures 40/40、strict / trace PASS

## 关联

- 前置 Feature：FEAT-009（可复制门禁命令）
- Plans：PLAN-20261216-gate-init-smoke
- Designs：DES-arch-flow-contracts

---
id: PLAN-20261216-gate-init-smoke
title: 质量门初始化与 fast 实测实现方案
doc_type: plan
status: done
feature: FEAT-012
tier: standard
approved: 2026-12-16
covers: [AC-1, AC-2, AC-3]
scope: [workflow, quality-gates, init]
created: 2026-12-16
---

# PLAN-20261216-gate-init-smoke 质量门初始化与 fast 实测实现方案

## 1. 需求理解

按 2026-12-16 门禁 friction 讨论的 P0：有质量命令的项目在 `/flow init` 就生成质量门契约，并实际 smoke-run 一次 `fast`，把前置条件、实际替代命令与已知失败写入契约，后续 Go 直接复用。无检查命令才跳过；缺工具不自动安装，`full` 不冒充 `fast`。来源：FEAT-012。

## 2. 现状与 Gap

| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|
| init 契约 | `init.md` 质量门契约仍为可选 | 有质量命令时必建 | 改 init 流程 |
| fast 验证 | init 只写命令；首次真实运行在 Go 基线 | init 实测一次 fast，并记录运行前置 | 改 init 流程 |
| 前置记录 | 特殊参数 / 环境变量散落在 AGENTS、Plan §8 | 契约 `## 运行前置` 固化工具链 / env / fast 结果 / 已知失败 | 改契约模板 |
| Go 兜底 | 每轮跑 fast，但缺失契约 / 前置无统一补齐 | 首次 Go 补齐契约与运行前置 | 改 go.md |
| 缺契约提示 | `flow-check --gates` 提示「可选」 | 指向有质量命令的项目由 `/flow init` 生成 | 改提示 + fixture |

## 3. 方案

### 思路

单方案：把质量门契约从“可选资料”升级为“有质量命令项目的初始化产物”，并在 init 做一次真实 fast smoke；运行前置与已知失败写进 quality-gates 契约，Go 首次缺少时补齐。只改流程文档、契约模板与 warning 文案；不新增脚本、不改变 `flow-check` 只读。

### 改动清单

- 修改：`.agents/skills/flow/reference/init.md` — 4.5 契约必建 + fast smoke；质量门说明；契约模板新增「运行前置」；自检加 `--gates`
- 修改：`.agents/skills/flow/reference/go.md` — 首次 Go 补齐契约 / 运行前置；每轮 fast 基线保持
- 修改：`docs/designs/arch/flow-contracts.md` — 质量门契约与 init / Go 前置口径
- 修改：`AGENTS.md` — 同步质量门初始化口径
- 修改：`.agents/skills/flow/scripts/flow-check.mjs` — `--gates` 缺失契约提示改为指向 `/flow init`
- 新增：`.agents/skills/flow/scripts/fixtures/gates-missing/` — 缺契约 warning 样本
- 新增：`docs/features/FEAT-012-gate-init-smoke.md`、本 Plan 与两处索引

### 关键设计决策

- D1：运行前置放在 `quality-gates.md` 的 `## 运行前置` 段，不新增 YAML 字段 — 理由：命令仍在 gates 的 `fast` / `full`，前置与结果写在同一契约，Go 读取即可复用；不改解析与校验。
- D2：有质量命令才必须建契约；已有契约缺「运行前置」只补该节，不改已有 gates 命令 — 理由：遵守 init 的幂等 / 最小改动，不覆盖项目既有配置。
- D3：init 默认本地环境逐个实测非 `none` 的 `fast`；缺工具 / 前置只记录，不自动安装；`fast` 实际等价 `full` 或长期红时，不冒充 fast，写 `fast: none` / 记摩擦 / 记已知失败 — 理由：用户选定的 P0 核心是“实际验证 + 诚实记录”。
- D4：首次 Go 在契约 / 运行前置缺失时补齐并实测；之后每轮仍跑 fast 基线 — 理由：覆盖存量项目，不把 init 一次性动作变成不可维护的假设。
- D5：只改 `flow-check` 的缺契约 warning 文案并加 fixture；不执行门禁命令、不新增脚本 — 理由：保持 checker 只读与零依赖。
- D6：P1 定向测试、单一入口、flaky 隔离不纳入本轮 — 理由：用户明确按 P0 先做。

## 4. Tasking

### 4.1 覆盖矩阵

| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1 | 文档逐条对照 init 4.5 / 模板 / 自检；`flow-check --fixtures`；`flow-check docs --strict` | 完成 |
| AC-2 | T2 | 文档逐条对照 go.md 首次兜底 + 每轮基线；`flow-check docs --strict` | 完成 |
| AC-3 | T2、T3 | `flow-check --fixtures`（gates-missing）；`flow-check docs --strict`；`flow-check --gates` | 完成 |

### 4.2 Task 卡片

- T1 | 动作：init 契约必建 + fast smoke + 运行前置模板 + 自检 `--gates` | 落点：`reference/init.md` | DoD：有命令必建契约；逐个非 none fast 实测；运行前置字段完整；存量仅补缺；不改 gates 命令 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：无 | 预算：~10k | 风险：中 | AC：AC-1
- T2 | 动作：go 首次兜底 + 契约 / AGENTS 同步 | 落点：`reference/go.md`、`docs/designs/arch/flow-contracts.md`、`AGENTS.md` | DoD：首次 Go 补齐契约 / 运行前置；每轮 fast 基线不变；设计与 AGENTS 一致 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：T1 | 预算：~6k | 风险：低 | AC：AC-2、AC-3
- T3 | 动作：`--gates` 缺契约 warning 文案 + gates-missing fixture | 落点：`.agents/skills/flow/scripts/flow-check.mjs`、`scripts/fixtures/gates-missing/` | DoD：warning 指向 `/flow init`；fixture 锁定；只读不变 | 验证：`flow-check --fixtures` | 依赖：T1、T2 | 预算：~5k | 风险：低 | AC：AC-3

### 4.3 遗漏清单

| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 消费方 / 上下游 | init / Go 读契约；`--gates` 给 warning；无其他脚本消费运行前置 |
| 2 | 配置与环境变量 | 不新增环境变量 / 依赖；只记录项目自身工具链 / env；不自动安装 |
| 3 | 数据迁移与兼容 | 存量契约缺「运行前置」由 init / 首次 Go 补；不改 gates 命令；无命令项目仍可无契约 |
| 4 | 接口契约与版本 | quality-gates 模板新增 `## 运行前置`；`--gates` warning 文案变更；YAML 字段 / CLI 不变 |
| 5 | 权限 / 多租户 / 安全 | 只运行项目已声明 fast 命令；不自动安装 / 不新增权限；`flow-check` 不执行命令 |
| 6 | 错误路径 / 幂等 / 重试 | 缺命令跳过；缺工具记录待补；fast 失败 / 长期红记已知失败；init 重跑只补缺失节 |
| 7 | 可观测性 | `运行前置` 记录 fast 结果 / 已知失败；init 回报实测结果；`--gates` warning 明确 |
| 8 | 测试与事实文档回填 | 新增 gates-missing fixture；`--fixtures` / `--strict` / `--trace`；回填设计、Feature、Plan 索引 |

## 5. 验收对照

| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|
| AC-1 | T1：init 契约必建与 fast 实测 | 完成 |
| AC-2 | T2：首次 Go 兜底与每轮基线 | 完成 |
| AC-3 | T2、T3：模板 / 设计 / 提示与 fixture | 完成 |

## 6. 影响的事实文档（Go 回填清单）

- designs：`docs/designs/arch/flow-contracts.md`
- standards：无
- features：新增 `FEAT-012`；旧 Feature 不改
- others：无

## 7. Review 策略

review: checklist

<!-- 仅记录意图：默认直接执行；命中高风险强制；用户主动明确不需要才可 skip -->

## 8. 执行结果与偏差

- 完成：T1–T3
- 变更总结：require quality-gate contract and smoke fast during init（type: feat）
- 偏差：无
- 遗留：无
- 基线：上一轮提交后 `flow-check --fixtures` 39/39、`flow-doc --self-test` 21、`flow-commit --self-test` 14、`flow-check docs --strict` PASS
- 门禁：`flow-check --fixtures` 40/40 passed；`flow-doc --self-test` 21 passed；`flow-commit --self-test` 14 passed；`flow-check docs --strict` PASS 0 warning；`--trace` PASS；`flow-doc sync-index` 索引最新
- waiver：无
- 工程摩擦（候选 Compound）：无
- 本轮改动文件：
  - `.agents/skills/flow/reference/go.md`
  - `.agents/skills/flow/reference/init.md`
  - `.agents/skills/flow/scripts/flow-check.mjs`
  - `AGENTS.md`
  - `docs/designs/arch/flow-contracts.md`
  - `docs/features/README.md`
  - `docs/plans/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/docs/designs/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/docs/features/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/docs/others/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/docs/plans/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/docs/standards/README.md`
  - `.agents/skills/flow/scripts/fixtures/gates-missing/expect`
  - `docs/features/FEAT-012-gate-init-smoke.md`
  - `docs/plans/PLAN-20261216-gate-init-smoke.md`
- Review 计数：10（已排除 docs/**；口径见 review.md）

## Review 结果

- 策略：checklist（未命中高风险；默认执行）
- P1：无
- P2：无
- 结论：

| ID | 结果 | 说明 |
|----|------|------|
| R1 | 通过 | AC-1…3 均落入 init / go / 契约模板 / 设计 / 提示与 fixture；fast smoke 与运行前置口径一致 |
| R2 | 通过 | 无质量命令跳过；缺工具不自动安装；已有契约只补运行前置；`full` 不冒充 `fast` |
| R3 | 不适用 | 无鉴权 / 密钥面；只执行仓库声明命令，`flow-check` 保持只读 |
| R4 | 通过 | 只改流程文档与一处 warning 文案；新增 fixture 覆盖缺契约提示；未引入新脚本 |

## Compound

- 结论：无系统级沉淀（§8 工程摩擦 / 遗留 / 验证均为无）
- 流程改进：无

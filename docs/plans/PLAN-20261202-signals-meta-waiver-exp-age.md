---
id: PLAN-20261202-signals-meta-waiver-exp-age
title: 信号卫生（meta / waiver 分流 / exp_age）实现方案
doc_type: plan
status: done
feature: FEAT-008
tier: standard
approved: 2026-12-02
covers: [AC-1, AC-2, AC-3, AC-4]
scope: [workflow, retro, signals, quality-gates]
created: 2026-12-02
---

# PLAN-20261202-signals-meta-waiver-exp-age 信号卫生实现方案

## 1. 需求理解

消化 RETRO-003（myschneider `RETRO-20261202.md`）三条 Upstream：本地 flow-check 入口约定 + `meta` 主题并从摩擦计数剔除（仅全 meta Plan）；Go §8 waiver/摩擦分流；`--signals` 输出实验 `exp_age_rounds` / `expired`。`waiver/friction ≤ 0.5` 仅作宿主下一窗实验指标，不写入 skill 硬规则。来源：FEAT-008。

## 2. 现状与 Gap

| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|
| 本地 flow-check 入口 | init/AGENTS 只写 `node .agents/skills/flow/scripts/flow-check.mjs`；宿主无软链时易记路径摩擦 | init 给出可复制 wrapper/软链约定 | 改 init 模板 |
| 摩擦主题 / 计数 | 词表无 `meta`；`friction` = 有非「无」摩擦字段的 Plan 数；路径噪声计入 due | `meta` 主题；仅全 meta 的 Plan 不计入 `friction`/`due` | 改 flow-check + fixtures |
| waiver vs 摩擦 | go.md：「既有→摩擦+waiver」「命令不可用→waiver」；flake/环境易双记或错记 waiver | flake/缺工具→只摩擦；waiver→仅既有基线红 | 改 go.md；回填 flow-contracts |
| 实验年龄 | 只输出 `未结实验：N`；窗口与 retro 触发间距易混淆 | 每条 open 输出 `exp_age_rounds`；超窗 `expired`；brief `open_expired` | 改 flow-check + retro-signals + retro/reference |

## 3. 方案

### 思路

单方案：在 skill 源码仓改 `go.md` / `init.md` 口径 + 增强 `flow-check.mjs` 信号聚合，用 fixtures 锁死；Go 回填两篇 design 与 retro reference 一句结算口径。不引入新脚本依赖。

### 改动清单

- 修改：`.agents/skills/flow/reference/init.md` — 增加「本地 flow-check 入口」步骤/模板（`scripts/flow-check` wrapper 或 `.agents` 软链）；AGENTS 宪法模板「命令」区补一行可复制约定
- 修改：`.agents/skills/flow/reference/go.md` — 重写 §2 归因表与 §8 waiver/摩擦旁注（分流规则；不写 0.5 硬指标）
- 修改：`.agents/skills/flow/scripts/flow-check.mjs` — `FRICTION_TOPIC_RULES` 增 `meta`；全 meta Plan 不计入 `friction`；解析最新 RETRO 本轮实验 open 行的窗口 → `exp_age_rounds` / `expired`；`renderSignals` / `renderBrief` 输出
- 新增：fixtures（至少）`signals-meta-only`、`signals-meta-mixed`、`signals-exp-age`（含未过期/过期）
- 修改：`docs/designs/arch/retro-signals.md`、`docs/designs/arch/flow-contracts.md` — 契约最终态
- 修改：`.agents/skills/retro/reference.md` — 结算时优先读 `--signals` 的 `exp_age_rounds` / `expired`，禁止手工 `plans_total` 差
- 修改：`docs/features/FEAT-008-*.md` + 索引；旧 FEAT-004/007 仅关联行（Go 阶段）

### 关键设计决策

- D1：`meta` 剔除粒度 = **Plan 级**（全 meta 才不计 `friction`）— 理由：与用户确认一致；避免路径噪声冲掉同 Plan 真实摩擦。
- D2：`exp_age_rounds` = 自**开立该实验的最新 RETRO** 的 `plans_total` 快照差（与现有 `rounds` 同源）；同份 RETRO 内各 open 实验年龄相同，窗口按行解析「N 轮」。无法解析窗口时只报 age、不标 expired。
- D3：`waiver/friction ≤ 0.5` **不**写入 go.md — 理由：用户确认仅作下一窗实验指标（宿主 EXP-9）。
- D4：init 只给约定与示例命令，不在本仓为 myschneider 创建实际 wrapper。

## 4. Tasking

### 4.1 覆盖矩阵

| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1 | 读 `init.md`：存在可复制 `scripts/flow-check` / 软链约定；AGENTS 模板命令区有对应一行 | 待 |
| AC-2 | T2、T3 | `node …/flow-check.mjs --fixtures`；meta-only fixture：`工程摩擦` 不含该 Plan；mixed 计入；主题含 `meta` | 待 |
| AC-3 | T4 | 读 `go.md` 归因表：flake/缺工具→只摩擦；waiver→既有基线红；全文无「≤ 0.5」硬规则 | 待 |
| AC-4 | T2、T5 | fixtures：`exp_age_rounds=` 与 `expired`；`--brief` 含 `open_expired=`；`retro/reference.md` 写明优先用脚本字段 | 待 |

### 4.2 Task 卡片

- T1 | 动作：init 脚手架补本地 flow-check 入口约定 | 落点：`.agents/skills/flow/reference/init.md` | DoD：步骤 + 示例 wrapper/软链 + AGENTS 模板一行 | 验证：人工读模板可复制 | 依赖：无 | 预算：~4k | 风险：低 | AC：AC-1
- T2 | 动作：flow-check 增 meta 主题与全 meta 不计 friction；增 exp_age/expired/open_expired | 落点：`.agents/skills/flow/scripts/flow-check.mjs` | DoD：signals/brief 输出符合契约 | 验证：`--fixtures` | 依赖：无 | 预算：~12k | 风险：中 | AC：AC-2、AC-4
- T3 | 动作：新增/更新 signals fixtures（meta-only / meta-mixed / exp-age） | 落点：`scripts/fixtures/signals-*` | DoD：`--fixtures` 全绿 | 验证：`--fixtures` | 依赖：T2 | 预算：~8k | 风险：低 | AC：AC-2、AC-4
- T4 | 动作：改写 go.md 归因与 §8 旁注 | 落点：`.agents/skills/flow/reference/go.md` | DoD：分流清晰且无 0.5 硬规则 | 验证：grep/通读 | 依赖：无 | 预算：~4k | 风险：低 | AC：AC-3
- T5 | 动作：回填 design + retro reference；FEAT 验收勾选与索引 | 落点：`docs/designs/arch/retro-signals.md`、`flow-contracts.md`、`.agents/skills/retro/reference.md`、FEAT-008 | DoD：契约与 AC 对齐；旧 Feature 只加关联 | 验证：`flow-check docs --strict` + `--trace` | 依赖：T1–T4 | 预算：~6k | 风险：低 | AC：AC-1…AC-4

### 4.3 遗漏清单

| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 消费方 | `--signals`/`--brief` 被 G2、`/retro` 消费；输出字段向后兼容（追加行/键，不删旧字段） |
| 2 | 配置与环境变量 | 无；路径约定写进 init 文案即可 |
| 3 | 数据迁移与兼容 | 旧 Plan 无 meta 标签时行为不变；旧 RETRO 无窗口数字时不标 expired |
| 4 | 接口契约与版本 | design 更新 `--signals` 字段说明；`--fixtures` 锁死 |
| 5 | 权限 / 多租户 / 安全 | 不适用 |
| 6 | 错误路径 / 幂等 / 重试 | 窗口列解析失败 → 仍输出 age，不标 expired；无 RETRO → open=0 |
| 7 | 可观测性 | brief 增加 `open_expired`；signals 增加实验年龄行 |
| 8 | 测试与事实文档回填 | fixtures 必跑；回填 retro-signals + flow-contracts；standards 无新通用约定 |

## 5. 验收对照

| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|
| AC-1 本地入口约定 | T1 init/AGENTS 模板 | 待 |
| AC-2 meta 与摩擦计数 | T2+T3 flow-check + fixtures | 待 |
| AC-3 waiver/摩擦分流 | T4 go.md | 待 |
| AC-4 exp_age / expired | T2+T3+T5 | 待 |

## 6. 影响的事实文档（Go 回填清单）

- designs：`arch/retro-signals.md`、`arch/flow-contracts.md`
- standards：无
- features：新增 `FEAT-008`（完成时 status→done + frozen）；旧 `FEAT-004`/`FEAT-007` 仅关联追加「后继 Feature：FEAT-008」
- others：无（来源 RETRO 在宿主仓，本仓不复制）

## 7. Review 策略

review: checklist
<!-- 改动含 flow-check.mjs 与多 fixture，Review 计数预计 >3 → 强制 checklist；§7 仅意图 -->

## 8. 执行结果与偏差

- 完成：T1–T5
- 变更总结：harden flow-check signals with meta path friction, waiver split, and experiment age (type: feat)
- 偏差：实现中发现 `isNoneValue` 将「无 .agents …」误判为「无」而跳过摩擦条目，已收紧正则（去掉 ASCII `.` 作分隔符）；属本轮引入修复，不另开 Task
- 遗留：无；宿主仓落地 `scripts/flow-check` / EXP-7~9 观察不在本仓范围
- 基线：`node .agents/skills/flow/scripts/flow-check.mjs --fixtures` → 34/34 passed
- 门禁：`--fixtures` → 37/37 passed；`docs --strict` / `--trace` / `--map` 见自检
- waiver：无
- 工程摩擦（候选 Compound）：无
- 本轮改动文件：
  - `.agents/skills/flow/reference/init.md`
  - `.agents/skills/flow/reference/go.md`
  - `.agents/skills/flow/scripts/flow-check.mjs`
  - `.agents/skills/flow/scripts/fixtures/signals-meta-only/**`
  - `.agents/skills/flow/scripts/fixtures/signals-meta-mixed/**`
  - `.agents/skills/flow/scripts/fixtures/signals-exp-age/**`
  - `.agents/skills/flow/scripts/fixtures/signals-friction-topics/expect`
  - `.agents/skills/retro/reference.md`
  - `docs/features/FEAT-008-signals-meta-waiver-exp-age.md`
  - `docs/features/FEAT-004-retro-signals.md`
  - `docs/features/FEAT-007-flow-output-gate.md`
  - `docs/features/README.md`
  - `docs/plans/PLAN-20261202-signals-meta-waiver-exp-age.md`
  - `docs/plans/README.md`
  - `docs/designs/arch/retro-signals.md`
  - `docs/designs/arch/flow-contracts.md`
  - `docs/designs/README.md`
- Review 计数：7（已排除 docs/**；口径见 review.md）

## Review 结果

- 策略：checklist（计数 7 > 3，强制）
- P1：无
- P2：无
- 结论：

| ID | 结果 | 说明 |
|----|------|------|
| R1 | 通过 | AC-1…4 均有实现与 fixture/文档证据；`isNoneValue` 误伤已在 §8 偏差声明 |
| R2 | 通过 | 窗口列不可解析时只报 age 不标 expired；全 meta / 混装分支有 fixture |
| R3 | 不适用 | 无鉴权/密钥/注入面 |
| R4 | 通过 | 改动限于 Plan §3；未扩宿主仓落地 |

## Compound

- 结论：无系统级沉淀（§8 摩擦/遗留为无；`isNoneValue` 坑已由代码注释 + fixtures 可恢复）
- 流程改进：无

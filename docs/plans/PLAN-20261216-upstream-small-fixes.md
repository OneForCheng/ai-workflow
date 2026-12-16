---
id: PLAN-20261216-upstream-small-fixes
title: 上游小修：『无新增』摩擦与可复制门禁命令
doc_type: plan
status: done
feature: FEAT-009
tier: standard
approved: 2026-12-16
covers: [AC-1, AC-2, AC-3]
scope: [workflow, signals, quality-gates]
created: 2026-12-16
---

# PLAN-20261216-upstream-small-fixes 上游小修实现方案

## 1. 需求理解

按 2026-12-16 对话，先落地上轮评估确认的两条：B1 修复摩擦解析把 `无新增` 当摩擦的假阳性；B2 让 Go 基线 `fast` 命令可直接复制，并把特殊依赖写入仓库显眼入口与 Plan §8 基线。B2 采用此前建议的契约级落点（`--gates` 拒绝未替换占位符），不只改 `go.md` 提醒。本轮 upstream 其余三条（实验窗口 / 到期进 due / 摩擦类别）与 flow 其他改进后续另议。来源：FEAT-009。

## 2. 现状与 Gap

| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|
| 无摩擦判定 | `NONE_VALUE_RE` 只认独立「无」；`无新增（…）` 被当作摩擦且无落点，会推高 `friction` 与 due | `无新增` / `无新增（…）` 与「无」等效 | 修 flow-check 解析 |
| 基线命令 | `go.md` §0 只要求跑一次 fast 并记录失败清单；需额外参数 / 环境时命令散落在对话里 | 命令可直接复制；特殊依赖写入 AGENTS / quality-gates 显眼入口并记入 Plan §8 | 改 go/init 模板 |
| 质量门占位符 | `--gates` 只检查 `full` 非空；模板 `<…>` 占位符可通过 | `fast` / `full` 的整值 `<…>` 占位符报 ERROR；`fast: none` 仍合法 | 加 flow-check 校验 |
| 契约文档 | flow-contracts 未写命令可直接复制与占位符校验 | 同步最终契约 | 改 design |

## 3. 方案

### 思路

两组互不依赖的小修，单方案直接采用：解析层只扩「无新增」形态，不放宽整个「无」判定；基线命令采用「契约 + 流程文档」双层约束，`--gates` 只做静态占位符检查，不执行命令、不新增依赖。

### 改动清单

- 修改：`.agents/skills/flow/scripts/flow-check.mjs` — 摩擦「无」判定纳入 `无新增` 形态；`checkGates` 增加整值角括号占位符检查
- 修改：`.agents/skills/flow/scripts/fixtures/signals-friction-none/` — 增加 `无新增` / `无新增（…）` 回归，保持 `无法` / `无权限` 断言
- 新增：`.agents/skills/flow/scripts/fixtures/gates-ok/`、`gates-placeholder/` — `--gates` 合法与占位符非法样本
- 修改：`.agents/skills/flow/reference/go.md` — §0 基线命令可直接复制与特殊依赖记录；§8 基线行补充
- 修改：`.agents/skills/flow/reference/init.md` — 质量门契约模板命令要求与占位符说明
- 修改：`.agents/skills/flow/reference/go.md` 摩擦条目写法一句，与 `无新增` 判定对齐
- 修改：`docs/designs/arch/flow-contracts.md` — 质量门命令与摩擦「无」判定最终态
- 新增：`docs/features/FEAT-009-upstream-small-fixes.md`、本 Plan 与两处索引

### 关键设计决策

- D1：`无新增` 只在摩擦「无」判定中生效，不把任意「无*」都当无摩擦 — 理由：保持「无法 / 无权限」等摩擦不被误跳过；该判定当前仅用于摩擦解析。
- D2：不照抄「必须默认全绿」 — 理由：既有基线红是合法状态，仍走 waiver / 摩擦归因；本轮只要求命令可直接复制、依赖可发现、实际命令入 §8。
- D3：`--gates` 只识别整值 `<…>` 占位符，不执行命令 — 理由：保持 checker 只读、零依赖；避免误伤 shell 重定向 / 进程替换；`fast: none` 保持合法。
- D4：`--signals` 输出结构、`due` 判定、摩擦阈值与主题词表不变 — 理由：本轮只修假阳性与契约，控制变更面。
- D5：A1 实验窗口、A2 到期进 due、A3 摩擦类别不纳入本轮 — 理由：用户确认先落这两条，其他改进后续讨论。

## 4. Tasking

### 4.1 覆盖矩阵

| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1 | `node .agents/skills/flow/scripts/flow-check.mjs --fixtures`（signals-friction-none 断言） | 完成 |
| AC-2 | T2 | 对照 `go.md` §0 / §8 与 `init.md` 质量门模板逐条核对；`--fixtures` 回归 | 完成 |
| AC-3 | T3 | `node .agents/skills/flow/scripts/flow-check.mjs --fixtures`（gates-ok / gates-placeholder） | 完成 |

### 4.2 Task 卡片

- T1 | 动作：摩擦「无」判定纳入 `无新增` / `无新增（…）`，补行内与列表回归 | 落点：`.agents/skills/flow/scripts/flow-check.mjs`、`fixtures/signals-friction-none/` | DoD：无新增不再计入 friction/noLanding/主题，无法 / 无权限仍计入 | 验证：`node .agents/skills/flow/scripts/flow-check.mjs --fixtures` | 依赖：无 | 预算：~6k | 风险：低 | AC：AC-1
- T2 | 动作：更新 Go 基线命令与质量门契约模板，回填 flow-contracts | 落点：`reference/go.md`、`reference/init.md`、`docs/designs/arch/flow-contracts.md` | DoD：可直接复制要求、特殊依赖记录口径、占位符校验三处一致；不引入全绿硬要求 | 验证：文档逐条对照 + `--fixtures` 回归 | 依赖：无 | 预算：~5k | 风险：低 | AC：AC-2
- T3 | 动作：`checkGates` 增加整值 `<…>` 占位符检查并新增 gates 合法 / 非法样本 | 落点：`.agents/skills/flow/scripts/flow-check.mjs`、`fixtures/gates-ok/`、`fixtures/gates-placeholder/` | DoD：占位符 exit 1 且错误含 gate id 与字段；合法命令与 `fast: none` exit 0 | 验证：`node .agents/skills/flow/scripts/flow-check.mjs --fixtures` | 依赖：无 | 预算：~8k | 风险：中 | AC：AC-3

### 4.3 遗漏清单

| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 消费方 / 上下游 | `--signals` 消费方是 retro / G2；输出结构不变。`--gates` 消费方是宿主质量门契约；仅新增占位符错误 |
| 2 | 配置与环境变量 | 不新增配置 / 环境变量；`fast: none` 保持合法 |
| 3 | 数据迁移与兼容 | 存量「无新增」条目从统计中消失（预期）；真实 gate 命令不受影响，无需迁移 |
| 4 | 接口契约与版本 | `--signals` 文本契约不变；quality-gates 契约新增「命令必须实例化」约束，flow-contracts 同步 |
| 5 | 权限 / 多租户 / 安全 | checker 只读、不执行 gate 命令；无新增权限或注入面 |
| 6 | 错误路径 / 幂等 / 重试 | 无法解析的摩擦形态仍走旧路径；占位符错误明确到 gate id / 字段；重复运行结果一致 |
| 7 | 可观测性 | `--gates` 错误信息含 gate id 与字段名；`--signals` 输出不变 |
| 8 | 测试与事实文档回填 | 新增 / 扩展 fixtures，回填 DES-arch-flow-contracts，更新 Feature / Plan 索引 |

## 5. 验收对照

| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|
| AC-1 | T1：摩擦「无」判定与 fixture | 完成 |
| AC-2 | T2：go.md / init.md / flow-contracts | 完成 |
| AC-3 | T3：`--gates` 占位符校验与 fixture | 完成 |

## 6. 影响的事实文档（Go 回填清单）

- designs：`docs/designs/arch/flow-contracts.md`
- standards：无
- features：新增 `FEAT-009`；旧 Feature 不改
- others：无

## 7. Review 策略

review: checklist

<!-- 仅记录意图：命中高风险路径时强制 checklist；否则按 Review 计数询问/强制（见 reference/review.md） -->

## 8. 执行结果与偏差

- 完成：T1–T3
- 变更总结：treat no-update friction entries as none and reject placeholder gate commands（type: feat）
- 偏差：无
- 遗留：本轮 upstream 的 A1 实验窗口切片、A2 到期实验进 due、A3 摩擦类别未纳入，与 flow 其他改进后续另议
- 基线：`node .agents/skills/flow/scripts/flow-check.mjs --fixtures` 37/37 passed；`node .agents/skills/flow/scripts/flow-check.mjs docs` PASS 0 warning
- 门禁：`flow-check --fixtures` 39/39 passed；`flow-check docs --strict` PASS 0 warning；`flow-check docs --trace` PASS
- waiver：无
- 工程摩擦（候选 Compound）：无
- 本轮改动文件：
  - `.agents/skills/flow/reference/go.md`
  - `.agents/skills/flow/reference/init.md`
  - `.agents/skills/flow/scripts/flow-check.mjs`
  - `.agents/skills/flow/scripts/fixtures/signals-friction-none/expect`
  - `.agents/skills/flow/scripts/fixtures/signals-friction-none/docs/plans/README.md`
  - `.agents/skills/flow/scripts/fixtures/signals-friction-none/docs/plans/PLAN-20260108-h.md`
  - `.agents/skills/flow/scripts/fixtures/signals-friction-none/docs/plans/PLAN-20260109-i.md`
  - `.agents/skills/flow/scripts/fixtures/gates-ok/**`
  - `.agents/skills/flow/scripts/fixtures/gates-placeholder/**`
  - `docs/designs/arch/flow-contracts.md`
  - `docs/designs/README.md`
  - `docs/features/FEAT-009-upstream-small-fixes.md`
  - `docs/features/README.md`
  - `docs/plans/PLAN-20261216-upstream-small-fixes.md`
  - `docs/plans/README.md`
- Review 计数：21（已排除 docs/**；口径见 review.md）

## Review 结果

- 策略：checklist（计数 21 > 3，强制）
- P1：无
- P2：无
- 结论：

| ID | 结果 | 说明 |
|----|------|------|
| R1 | 通过 | AC-1…3 均有实现与 fixture/文档证据；Plan §8 偏差为无 |
| R2 | 通过 | `无新增` 行内 / 列表均被跳过；`无法` / `无权限` 断言保留；`fast: none` 合法；占位符检查覆盖 fast / full |
| R3 | 不适用 | 无鉴权 / 密钥 / 注入面；checker 只读、不执行命令 |
| R4 | 通过 | 改动限于 Plan §3；未扩宿主仓落地 |

## Compound

- 结论：无系统级沉淀（§8 摩擦 / 遗留为无；本轮是按既有 upstream 采纳的小修）
- 流程改进：无

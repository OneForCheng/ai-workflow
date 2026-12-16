---
id: PLAN-20261216-workspace-commit-grant
title: 提交授权支持 workspace 多仓实现方案
doc_type: plan
status: done
feature: FEAT-011
tier: standard
approved: 2026-12-16
covers: [AC-1, AC-2]
scope: [workflow, autonomy, commit, workspace]
created: 2026-12-16
---

# PLAN-20261216-workspace-commit-grant 提交授权支持 workspace 多仓实现方案

## 1. 需求理解

按 2026-12-16 对话补充，扩展 FEAT-010 的会话提交授权：用户首次明确确认一次 `--all-repos` 后，同会话、同 workspace、成员仓清单不变、同 user/card 的后续多仓提交不再重复询问。仍只放行本地 commit，不持久化、不 push；单仓 / `--repo` 语义不变。来源：FEAT-011。

## 2. 现状与 Gap

| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|
| 提交授权范围 | 会话 × 单仓 × user × card；`--all-repos` 无条件重新确认 | workspace 级授权可复用 `--all-repos` | 改授权规则 |
| 重新确认条件 | 新会话 / 换仓 / `--all-repos` / 身份变化 / 撤销 / 上下文不确定 | 去掉已授权 workspace 的 `--all-repos` 重复确认，保留其余与成员清单变化 | 改授权规则 |
| 单仓 / `--repo` | 单仓授权 | 不变 | 不改 |
| 脚本 | `flow-commit` 已支持 `--all-repos` 与 dry-run 仓库清单 | 不改 CLI / 解析 / 行为 | 不改 |

## 3. 方案

### 思路

只改授权规则，不改脚本：把会话提交授权分成两种作用域——单仓授权与 workspace 授权。首次明确确认 `--all-repos` 才建立 workspace 授权，后续每轮用 dry-run 核对 workspace、成员仓清单与身份后复用。

### 改动清单

- 修改：`.agents/skills/flow/reference/summary.md` — 会话提交授权加入 workspace 范围、复用与重问条件
- 修改：`.agents/skills/flow/SKILL.md` — 收尾多仓说明与硬规则 10 增加 workspace 授权复用
- 修改：`docs/designs/arch/flow-contracts.md` — 提交契约同步 workspace 会话授权
- 修改：`AGENTS.md` — 提交授权口径同步
- 新增：`docs/features/FEAT-011-workspace-commit-grant.md`、本 Plan 与两处索引

### 关键设计决策

- D1：workspace 授权作用域为 `会话 × workspace × 成员仓清单 × user × card`，只覆盖 `--all-repos`；首次明确确认后建立，成员仓清单不变且身份一致时可复用 — 理由：减少 workspace 多仓的重复确认，同时防止扩散到其他 workspace。
- D2：单仓 / `--repo` 原授权语义不变；不用 workspace 授权替 `--repo` 自动放行 — 理由：单仓与全仓是不同范围，避免隐含扩大到未确认仓库。
- D3：每轮仍跑 dry-run，展示 workspace、成员仓、user/card 与文件数；只放行本地 commit，不落盘、不跨会话、不 push — 理由：授权不能变成无条件批量提交。
- D4：`flow-commit` 的 CLI、仓库解析、提交行为不改；`flow-repos` 不改 — 理由：本轮只是授权规则扩展，复用已有 dry-run 信息即可。
- D5：不修改已冻结的 FEAT-010 正文；本轮以 FEAT-011 记录需求变化 — 理由：Feature 冻结规则。

## 4. Tasking

### 4.1 覆盖矩阵

| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1 | 文档逐条对照：首次 / 复用 / 重问 / 成员清单 / 身份；`flow-check docs --strict` | 完成 |
| AC-2 | T2 | `flow-commit --self-test`；`flow-check --fixtures`；`flow-check docs --strict`；`flow-doc sync-index` | 完成 |

### 4.2 Task 卡片

- T1 | 动作：summary / SKILL 加入 workspace 级提交授权与复用条件 | 落点：`reference/summary.md`、`SKILL.md` | DoD：首次 `--all-repos` 建立授权；同 workspace + 成员清单不变 + 同身份复用；其余重问；dry-run 与本地边界明确 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：无 | 预算：~5k | 风险：低 | AC：AC-1
- T2 | 动作：同步契约 / AGENTS，新增 Feature / Plan 并验证 | 落点：`docs/designs/arch/flow-contracts.md`、`AGENTS.md`、`docs/features/FEAT-011-workspace-commit-grant.md`、本 Plan、索引 | DoD：设计契约与仓库说明一致；索引一致；脚本未改且自测/检查通过 | 验证：`flow-commit --self-test`；`flow-check --fixtures`；`flow-check docs --strict`；`flow-doc sync-index` | 依赖：T1 | 预算：~5k | 风险：低 | AC：AC-2

### 4.3 遗漏清单

| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 消费方 / 上下游 | 影响 `summary.md` / `SKILL.md` 的收尾授权说明与 flow-contracts；`flow-commit` 行为不变；FEAT-010 冻结不改 |
| 2 | 配置与环境变量 | 不新增配置 / 环境变量；workspace 由 `.flow/repos.json` 或既有解析提供 |
| 3 | 数据迁移与兼容 | 无迁移；单仓 / `--repo` 行为不变；旧 session 无 workspace 授权时仍首次询问 |
| 4 | 接口契约与版本 | `flow-commit` CLI / 输出契约不变；设计契约的提交授权条目扩展 |
| 5 | 权限 / 多租户 / 安全 | 授权仅当前会话与当前 workspace，不落盘；不 push；成员清单变化重问 |
| 6 | 错误路径 / 幂等 / 重试 | 无 git / 成员清单解析错误仍按脚本错误；workspace 清单变化 / 不可确认时重问 |
| 7 | 可观测性 | dry-run 继续展示 workspace、成员仓、user/card、文件数；授权复用不再产生额外询问 |
| 8 | 测试与事实文档回填 | 无脚本改动；跑既有 `flow-commit --self-test` / fixtures / strict；回填设计契约与 Feature / Plan 索引 |

## 5. 验收对照

| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|
| AC-1 | T1：workspace 级提交授权规则 | 完成 |
| AC-2 | T2：契约同步与既有自测 | 完成 |

## 6. 影响的事实文档（Go 回填清单）

- designs：`docs/designs/arch/flow-contracts.md`
- standards：无
- features：新增 `FEAT-011`；旧 `FEAT-010` 不改
- others：无

## 7. Review 策略

review: checklist

<!-- 仅记录意图：默认直接执行；命中高风险强制；用户主动明确不需要才可 skip -->

## 8. 执行结果与偏差

- 完成：T1–T2
- 变更总结：reuse session commit grant for workspace --all-repos commits（type: feat）
- 偏差：无
- 遗留：无
- 基线：`flow-check --fixtures` 39/39 passed；`flow-doc --self-test` 21 passed；`flow-commit --self-test` 14 passed；`flow-check docs --strict` PASS 0 warning
- 门禁：`flow-doc --self-test` 21 passed；`flow-commit --self-test` 14 passed；`flow-check --fixtures` 39/39 passed；`flow-check docs --strict` PASS 0 warning；`--trace` PASS；`flow-doc sync-index` 索引已是最新
- waiver：无
- 工程摩擦（候选 Compound）：无
- 本轮改动文件：
  - `.agents/skills/flow/SKILL.md`
  - `.agents/skills/flow/reference/summary.md`
  - `AGENTS.md`
  - `docs/designs/arch/flow-contracts.md`
  - `docs/features/FEAT-011-workspace-commit-grant.md`
  - `docs/features/README.md`
  - `docs/plans/PLAN-20261216-workspace-commit-grant.md`
  - `docs/plans/README.md`
- Review 计数：3（已排除 docs/**；口径见 review.md）

## Review 结果

- 策略：checklist（未命中高风险；计数 3，默认执行）
- P1：无
- P2：无
- 结论：

| ID | 结果 | 说明 |
|----|------|------|
| R1 | 通过 | AC-1 / AC-2 均已落入 `summary.md` / `SKILL.md` / 契约 / AGENTS；与 FEAT-010 的单仓授权口径兼容 |
| R2 | 通过 | workspace 授权只覆盖同一 workspace 的 `--all-repos`；成员清单 / 身份变化重问；`--repo` 未被扩大 |
| R3 | 不适用 | 授权仅当前会话，不落盘、不 push；无鉴权 / 密钥 / 注入面 |
| R4 | 通过 | 只改口径文档；未修改 `flow-commit` / `flow-repos`；FEAT-010 冻结正文未动 |

## Compound

- 结论：无系统级沉淀（§8 工程摩擦 / 遗留 / 验证均为无）
- 流程改进：无

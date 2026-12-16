---
id: PLAN-20261216-flow-autonomy-docs
title: flow 减负：授权分级与文档自动化实现方案
doc_type: plan
status: done
feature: FEAT-010
tier: standard
approved: 2026-12-16
covers: [AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7]
scope: [workflow, autonomy, docs]
created: 2026-12-16
---

# PLAN-20261216-flow-autonomy-docs flow 减负实现方案

## 1. 需求理解

按 2026-12-16 对话，落地 flow 主循环的确认减负与文档自动化：会话级提交授权；Compound A/B/C 三档（A 自动采纳、B 合并一次确认、C 记录，AGENTS / standard 增量归 A，不设小上限）；Review 默认直接 checklist、不再询问（计数不再参与决策）；新增 `flow-doc` 维护索引与 Plan 机械信息，仓库解析复用 `flow-commit` 并支持 workspace；`/flow` 对符合条件的小改默认进入 quick。门禁 friction 留待后续。来源：FEAT-010。

## 2. 现状与 Gap

| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|
| 提交确认 | `summary.md` / `SKILL.md` 每轮询问提交 | 会话级授权，同仓同 user/card 复用 | 改授权规则 |
| Review 小改 | 未命中高风险且计数 ≤ 3 时询问是否跳过 | 默认直接 checklist；不再询问，计数不参与决策 | 改触发规则 |
| Compound | 默认只建议，写入须用户同意 | A 自动采纳 / B 一次合并确认 / C 记录 | 改 Compound 契约 |
| 索引 | 每轮手改五目录 README | `flow-doc sync-index` 从 front-matter 生成 | 新脚本 + 文档 |
| Plan 机械信息 | 手抄改动文件与 Review 计数 | `flow-doc plan-facts` 复用 `flow-commit` 仓库解析，支持 repo / workspace | 抽共享解析 + 新脚本 + 文档 |
| quick 入口 | 仅显式 `/flow quick` | 语义符合时 `/flow` 默认进入 | 改状态路由 |
| 契约 | `flow-contracts` 记录旧规则 | 同步新授权 / Review / Compound / 脚本 / tier 口径 | 改 design |

## 3. 方案

### 思路

单方案：把“每轮要人回答”的决策改为“会话级授权 + 风险分级”，只在不可逆或越界处停下；文档侧的索引与机械事实用零依赖脚本生成，判断类内容仍由人/AI 填写。不新增依赖、不扩展 run 授权信封、不改高风险清单。

### 改动清单

- 修改：`.agents/skills/flow/reference/summary.md` — 会话提交授权与重问条件；提交流程改为复用
- 修改：`.agents/skills/flow/reference/review.md` — 去掉小改动“是否跳过”询问，默认 checklist
- 修改：`.agents/skills/flow/reference/compound.md` — A/B/C 三档、A 账目、B 批量确认、C 记录
- 修改：`.agents/skills/flow/reference/quick.md` — 默认进入、提交授权引用、索引脚本
- 修改：`.agents/skills/flow/reference/plan.md` — Review 规则与 quick 判定入口
- 修改：`.agents/skills/flow/reference/init.md` — AGENTS 模板 / 命令入口 / Review / Compound 口径
- 修改：`.agents/skills/flow/reference/go.md` — 索引与 Plan 机械信息改用 `flow-doc`
- 修改：`.agents/skills/flow/SKILL.md` — 硬规则 6/7/10、状态 0、Review / Compound / 提交段落
- 修改：`.agents/skills/flow/route.md` — quick 默认进入说明
- 修改：`AGENTS.md`、`README.md` — 命令、约束、结构树、口径同步
- 新增：`.agents/skills/flow/scripts/flow-repos.mjs` — 从 `flow-commit` 抽出的仓库解析共享模块
- 修改：`.agents/skills/flow/scripts/flow-commit.mjs` — 改为引用共享解析；CLI / 提交行为不变
- 新增：`.agents/skills/flow/scripts/flow-doc.mjs` — `sync-index` / `plan-facts` / 自测；facts 使用共享解析支持 repo / workspace
- 修改：`docs/designs/arch/flow-contracts.md` — 授权、Review、Compound、脚本契约最终态
- 新增/修改：`FEAT-010`、本 Plan、两处索引、design 索引

### 关键设计决策

- D1：提交授权是**会话级**的，作用域为 `会话 × 仓库 × user × card`；只放行本地 commit，不持久化、不 push；新会话、换仓、身份变化、用户撤销、上下文不确定时重新确认 — 理由：减少重复确认，同时避免长期凭证。
- D2：Compound 不设文件数小上限，按档位判断；A 包含 AGENTS / standard 的增量规则与已有工具内测试/lint 修补；B 包含新增依赖 / 安装 skill / CI 或质量门配置 / 跨仓或全局 / 安全权限数据发布 / 改删既有规则 / 改 Feature 需求 / 高风险路径；C 只记录 — 理由：用户确认按档位而非数量；保留可逆性与风险边界。
- D3：A 档自动采纳不静默 — Plan `## Compound` 与 G2 逐条列出；采纳后重跑 `flow-check docs --strict`，改测试 / lint 时再跑相关门禁；失败不提交该自动改动；用户可随时要求在会话内改回 B 档行为。
- D4：Review 去掉询问后，计数不再参与决策：未命中高风险默认 checklist；命中高风险强制 checklist 且不可 skip；未命中高风险时用户主动明确 skip 可跳过；计数仅作报告 / retro 指标 — 理由：减少一个隐藏分支，保留高风险安全线。
- D5：`flow-doc` 为独立 helper，保持 `flow-check` 只读；`sync-index` 预设预览、`--write` 才写，按 front-matter 更新表格行并保留既有顺序；`plan-facts` 复用从 `flow-commit` 抽出的同一仓库解析（`--repo` > cwd 仓 > `.flow/repos.json` > 深度 1，`--all-repos` 同上），支持 repo / workspace，按仓输出改动文件（workspace 用 `<repo>/<path>`）并汇总 Review 计数（排除根 `docs/`）；只读模式多脏仓默认全列，不触发 commit 的 exit 5；`--repo` 可收窄，`--all-repos` 可从成员仓扩到工作区；`unmanaged` 沿用提示；不写文件；`flow-commit` CLI 行为不变 — 理由：保证 facts 与提交范围一致，满足 workspace 减少人工。
- D6：`quick` 默认进入发生在取得需求、完成 P1 最小读取之后；按 `quick.md` 的语义判定，用户一句“走 standard”立即改档；三条护栏不变 — 理由：减少显式命令负担，不放松 quick 边界。
- D7：门禁 friction、跨会话持久授权、Compound 小上限、run 信封、高风险清单不在本轮 — 理由：用户明确留待后续或明确不做。

## 4. Tasking

### 4.1 覆盖矩阵

| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1、T8 | 文档逐条对照：首次 / 复用 / 重问 / 不持久化；`flow-check docs --strict` | 完成 |
| AC-2 | T3、T8 | 文档逐条对照：A/B/C 边界与批量确认；`flow-check docs --strict` | 完成 |
| AC-3 | T2、T8 | 文档逐条对照：无询问、高风险强制、主动 skip；`flow-check docs --strict` | 完成 |
| AC-4 | T6、T7、T8 | `flow-doc --self-test`；索引 dry-run / `--write` 幂等；`flow-check docs --strict` | 完成 |
| AC-5 | T5、T6、T7、T8 | `flow-commit --self-test`；`flow-doc --self-test`；repo / workspace facts 断言 | 完成 |
| AC-6 | T4、T7、T8 | 文档逐条对照入口与改档；`flow-check docs --strict` | 完成 |
| AC-7 | T8 | `flow-doc --self-test`；`flow-commit --self-test`；`flow-check --fixtures`；`flow-check docs --strict`；`--trace` | 完成 |

### 4.2 Task 卡片

- T1 | 动作：写会话提交授权与重问规则 | 落点：`reference/summary.md`、`SKILL.md`、`reference/quick.md` | DoD：首次确认、后续复用、重问条件、只本地 commit 四处一致 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：无 | 预算：~8k | 风险：中 | AC：AC-1
- T2 | 动作：去掉 Review 小改动询问，默认 checklist，计数退出决策 | 落点：`reference/review.md`、`reference/plan.md`、`SKILL.md`、`reference/init.md`、`AGENTS.md` | DoD：不再询问；未命中高风险默认 checklist、用户主动 skip 可跳过；高风险强制；计数仅报告 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：T1（共享 SKILL） | 预算：~8k | 风险：低 | AC：AC-3
- T3 | 动作：写 Compound A/B/C 三档与 B 批量确认 | 落点：`reference/compound.md`、`SKILL.md`、`reference/init.md`、`AGENTS.md` | DoD：A 自动（含 AGENTS/standard 增量）、B 批量、C 记录；无小上限；A 审计与后校验 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：T2（共享 SKILL / init / AGENTS） | 预算：~10k | 风险：中 | AC：AC-2
- T4 | 动作：写 quick 默认进入与改档 | 落点：`SKILL.md`、`reference/quick.md`、`reference/plan.md`、`reference/init.md`、`AGENTS.md`、`route.md` | DoD：语义符合 default quick；一次确认；用户可改 standard；护栏不变 | 验证：文档逐条对照 + `flow-check docs --strict` | 依赖：T3（共享文件） | 预算：~6k | 风险：低 | AC：AC-6
- T5 | 动作：抽出 `flow-commit` 仓库解析为共享模块并接入 | 落点：`.agents/skills/flow/scripts/flow-repos.mjs`、`.agents/skills/flow/scripts/flow-commit.mjs` | DoD：解析优先级 / repo·workspace / `--repo` / `--all-repos` 行为不变；提交脚本自测全过 | 验证：`node .agents/skills/flow/scripts/flow-commit.mjs --self-test` | 依赖：无 | 预算：~10k | 风险：中 | AC：AC-5
- T6 | 动作：新增 `flow-doc.mjs`，实现 `sync-index` / `plan-facts` / `--self-test` | 落点：`.agents/skills/flow/scripts/flow-doc.mjs` | DoD：零依赖；索引预览/写入/幂等/保留顺序；facts 复用共享解析，支持 repo / workspace、按仓输出与 Review 计数汇总；自测全过 | 验证：`node .agents/skills/flow/scripts/flow-doc.mjs --self-test` | 依赖：T5 | 预算：~18k | 风险：中 | AC：AC-4、AC-5
- T7 | 动作：把 `flow-doc` 接入 Go / quick / init / README / AGENTS | 落点：`reference/go.md`、`reference/quick.md`、`reference/init.md`、`README.md`、`AGENTS.md` | DoD：Go §4 用 sync-index、§5 用 plan-facts；命令入口与结构树同步；保留手工兜底；workspace 用法写明 | 验证：`flow-doc --self-test` + `flow-check docs --strict` | 依赖：T4、T6 | 预算：~8k | 风险：低 | AC：AC-4、AC-5、AC-6
- T8 | 动作：契约收口与全量回归 | 落点：`docs/designs/arch/flow-contracts.md`、design / Feature / Plan 索引 | DoD：授权、Review、Compound、quick、共享解析、脚本契约写入最终态；索引一致；各组校验通过 | 验证：`flow-doc --self-test`；`flow-commit --self-test`；`flow-check --fixtures`；`flow-check docs --strict`；`flow-check docs --trace` | 依赖：T1–T7 | 预算：~8k | 风险：低 | AC：AC-1…AC-7

### 4.3 遗漏清单

| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 消费方 / 上下游 | 影响 `/flow` 标准 / quick 的收尾、Review、Compound、Go 文档步骤；run 授权信封不动；旧 Feature 正文不动 |
| 2 | 配置与环境变量 | 不新增环境变量 / 依赖；`flow-doc` 只依赖 Node / git；提交授权不落配置 |
| 3 | 数据迁移与兼容 | 既有会话无历史授权则首次仍询问；索引脚本兼容现有 README 格式；不迁移旧 Plan / Feature |
| 4 | 接口契约与版本 | `flow-check` / `flow-commit` CLI 不破坏；新增 `flow-doc` 命令写入 README / AGENTS / init；`flow-contracts` 同步 |
| 5 | 权限 / 多租户 / 安全 | 提交授权仅会话、按仓 / 身份限定且可撤销；不 push；Compound A 排除高风险、依赖、skill 安装 |
| 6 | 错误路径 / 幂等 / 重试 | 索引脚本幂等、预设预览；无 git / 缺索引 / 解析失败明确报错；A 验证失败不提交并转 B；`plan-facts` 无载体明确退出，workspace 按仓汇总 |
| 7 | 可观测性 | A 档逐条写入 Plan Compound 与 G2；索引脚本报告变更；Review 计数保留；不新增脚本信号字段 |
| 8 | 测试与事实文档回填 | 新增脚本自测；`flow-check --fixtures` / `--strict` / `--trace`；回填 `DES-arch-flow-contracts`、索引与新 Feature / Plan |

## 5. 验收对照

| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|
| AC-1 | T1：会话提交授权 | 完成 |
| AC-2 | T3：Compound 三档 | 完成 |
| AC-3 | T2：Review 默认 checklist | 完成 |
| AC-4 | T5、T6：索引自动维护 | 完成 |
| AC-5 | T5、T6、T7：共享解析与 Plan 机械信息 | 完成 |
| AC-6 | T4、T6：quick 默认进入 | 完成 |
| AC-7 | T7：契约与回归 | 完成 |

## 6. 影响的事实文档（Go 回填清单）

- designs：`docs/designs/arch/flow-contracts.md`、`docs/designs/README.md`
- standards：无
- features：新增 `FEAT-010`；旧 Feature 不改
- others：无

## 7. Review 策略

review: checklist

<!-- 仅记录意图：命中高风险路径时强制 checklist；默认直接执行；未命中高风险时用户主动明确不需要才可 skip（见 reference/review.md） -->

## 8. 执行结果与偏差

- 完成：T1–T8
- 变更总结：add session commit grants, tiered Compound adoption, default checklist review, and doc automation（type: feat）
- 偏差：实现未偏离方案；索引同步顺带对齐 `docs/others/README.md` 中既有 PROPOSAL 标题与 front-matter 的漂移；§5 验收对照表 AC-4 / AC-6 行的 Task 引用仍为 P2 早期编号，实际映射以 §4.1 为准
- 遗留：门禁 friction（init 实跑 fast / full、单一入口、affected tests、flaky 隔离）留待后续；上一批 upstream 的实验窗口 / 到期进 due / 摩擦类别也留待后续
- 基线：`node .agents/skills/flow/scripts/flow-check.mjs --fixtures` 39/39 passed；`flow-commit --self-test` 14 passed；`flow-check docs --strict` PASS 0 warning
- 门禁：`flow-doc --self-test` 21 passed；`flow-commit --self-test` 14 passed；`flow-check --fixtures` 39/39 passed；`flow-check docs --strict` PASS 0 warning；`--trace` PASS；`--map` 1/1；`flow-doc sync-index` 索引已是最新
- waiver：无
- 工程摩擦（候选 Compound）：无
- 本轮改动文件：
  - `.agents/skills/flow/SKILL.md`
  - `.agents/skills/flow/reference/compound.md`
  - `.agents/skills/flow/reference/go.md`
  - `.agents/skills/flow/reference/init.md`
  - `.agents/skills/flow/reference/plan.md`
  - `.agents/skills/flow/reference/quick.md`
  - `.agents/skills/flow/reference/review.md`
  - `.agents/skills/flow/reference/summary.md`
  - `.agents/skills/flow/route.md`
  - `.agents/skills/flow/scripts/flow-commit.mjs`
  - `.agents/skills/flow/scripts/flow-doc.mjs`
  - `.agents/skills/flow/scripts/flow-repos.mjs`
  - `AGENTS.md`
  - `README.md`
  - `docs/designs/arch/flow-contracts.md`
  - `docs/features/FEAT-010-flow-autonomy-docs.md`
  - `docs/features/README.md`
  - `docs/others/README.md`
  - `docs/plans/PLAN-20261216-flow-autonomy-docs.md`
  - `docs/plans/README.md`
- Review 计数：14（已排除 docs/**；口径见 review.md）

## Review 结果

- 策略：checklist（计数 14 > 3，强制）
- P1：无
- P2：无
- 结论：

| ID | 结果 | 说明 |
|----|------|------|
| R1 | 通过 | AC-1…7 均有实现与文档 / 自测证据；§8 偏差已声明 |
| R2 | 通过 | 共享解析覆盖 repo / workspace / 无载体；`plan-facts` 与 `sync-index` 边界有自测；unmanaged 仅提示符合设计 |
| R3 | 不适用 | 无鉴权 / 密钥 / 注入面；会话提交授权不落盘，不 push |
| R4 | 通过 | 改动限于 Plan 范围；共享解析抽出后 `flow-commit` 行为不变 |

## Compound

- 洞察：有（流程/工程）—— §8 遗留中的门禁 friction 与上一批 upstream 后续项
- A 自动采纳：无
- B 待确认：无
- C 记录：门禁 friction（init 实跑 fast/full、单一入口、affected tests、flaky 隔离）；上一批 upstream 的 A1 实验窗口 / A2 到期进 due / A3 摩擦类别
- 落点：
  - 机检建议：无
  - standards：无
  - adr：无
  - AGENTS：无
  - skill 草稿：无
  - 流程改进：下一轮优先讨论门禁 friction；A1 / A2 / A3 仍待议

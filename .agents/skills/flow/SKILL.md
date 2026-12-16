---
name: flow
description: >-
  Document-driven closed-loop workflow (Plan / Go / Review / Compound):
  feature specs → append-only plans → code → mutate designs/standards to final
  state while confirmed features stay frozen; default lightweight checklist
  review (no skip prompt), tiered Compound adoption, and session-scoped commit
  authorization. Use when the user invokes /flow or wants
  document-centric delivery with docs/ as the AI context and constraint system.
disable-model-invocation: true
---

# 文档驱动闭环工作流（Plan / Go / Review / Compound）

用 `docs/` 五目录充当 AI 的上下文与约束系统：**过程方案追加（只增不改），事实方案变更（只留最终态）**；Go 之后默认轻量 Review（checklist），再按需 Compound（系统进化），一轮结束后回到起点。

## 使用边界

| 命令 | 职责 |
|------|------|
| `/hld` | 上游：高阶方案评审，不改代码 |
| **`/flow`** | **文档驱动闭环**：Plan → Go → Review → Compound → 需求回溯 → 变更总结 / 按会话授权提交 |
| **`/flow run`** | **无人值守执行**：已批准的 Plan 在授权信封内跑完（见 `reference/run.md`） |
| **`/flow quick`** | **小改动最小闭环**：复用 Feature、一次确认、3 轮内完成；小改满足条件时 `/flow` 可默认进入（见 `reference/quick.md`） |
| `/rdd` `/do` | 轻量实现流：不维护 `docs/` 体系 |
| `/init` | 生成项目 AI 上下文（`AGENTS.md` 等）；可配合 `/flow` 的 docs/standards |

需要长期维护的文档体系时用本工作流；只想快速改一处代码用 `/do`；需要方案对比与可选独立审查但不维护 docs 用 `/rdd`。

## 文档体系（宪法）

| 目录 | 性质 | 写规则 | 命名 |
|------|------|--------|------|
| `docs/features` | 事实·需求 | 新需求**追加**（新 ID）；已确认的正文**冻结**，仅 `status`/关联可变更 | `FEAT-001-order-refund.md` |
| `docs/plans` | 过程 | **追加**（一轮一文件，冻结不回改；执行期仅 §4.1/§5 状态列例外，见 [plan.md](reference/plan.md) 骨架注释） | `PLAN-20260114-order-refund.md` |
| `docs/designs` | 事实·镜像 | **变更**（只留最终态） | `db/order.md`、`api/order-api.md` |
| `docs/standards` | 事实·约束 | **变更**（只留最终态） | `api.md`、`database.md` |
| `docs/others` | 记录 | 默认**追加** | `adr/ADR-001-*.md`、`releases/v1.2.0.md` |

每个目录含一个 `README.md` 索引。**定位文档 = 读索引 → 按 `scope` 打开命中的 1–2 篇**。

## 闭环与门禁

```
起点 Features(读) → [追加]Plans → 代码 + 必要测试 → [变更]Designs/Standards/Features
                         → Review（默认 checklist；高风险路径强制） → Compound(有洞察才写) → G2 需求回溯
                         → 变更总结（commit 候选 + 会话授权提交）
                                                                                                                  │
                                                              ┌──────── 下一轮从更新后的事实出发 ─────────────┘
```

> Feature 默认**只增不改**：已确认的 Feature 正文是冻结事实，本轮需求变化一律落到新 Feature；只有在能指出旧需求本身有问题时，才允许改旧 Feature 正文（见全局硬规则 2.1）。

> Plan 段内部再分两阶段：**P1 需求确认**（止于 G0）→ **P2 方案设计**（止于 G1）。

| 门禁 | 时机 | 通过条件 |
|------|------|----------|
| **G0** | Plan·P1 结束 | 需求理解已确认（若主张旧 Feature 有问题，须在此点明具体问题）；零待确认项且来源结构完整时可直接进 P2。此前禁止写 `docs/` 与改代码 |
| **G1** | Plan·P2 结束 | 用户回复「确认方案，开始实现」；此前禁止任何代码改动 |
| **G1.5** | Review | 默认 checklist 已输出；P1 须先修复或征得用户接受后再进 Compound；未命中高风险路径且用户主动明确不需要 Review 时 `skip` 直接通过 |
| **G2** | Compound 结束 | 质量检查已通过 + **`flow-check docs --strict` 0 ERROR（或用户 waiver）** + 索引同步 + Compound 已处理（或声明无洞察）+ **需求回溯表已输出**（无论改动简繁，一律对照验收/需求确认符合性）+ **变更总结已输出并按会话授权提交 / 询问**（run 在晨报输出候选） |

## Review 默认 checklist（不再询问）

Go 结束后看高风险路径（清单见 `reference/review.md`）：

- **命中高风险** → 直接 checklist，不可 skip
- **未命中高风险** → 默认直接 checklist，不再询问；用户主动明确表示不需要 Review 时可 `skip`
- **Review 计数**：本轮改动文件中排除 `docs/` 下全部文件（含各目录索引）后的数量，仅作报告 / retro 指标，**不再参与询问或 skip 判定**
- Plan §7 仍只记录期望意图，不改变上述判定

## front-matter（必填字段）

```yaml
---
id: FEAT-001                 # 全局唯一
title: 订单退款
doc_type: feature            # standard | feature | plan | design | other
status: active
scope: [order, payment]      # 模块标签，用于按需检索
updated: 2026-01-14
---
```

- 公共必填：`id` `title` `doc_type` `status`
- 类型专属：`feature`/`design`/`standard`/`other` 另需 `updated`；`plan` 用 `created` 取代 `updated`，另需 `feature`；`design` 另需 `domain`
- `status` 取值：feature `draft|active|done|deprecated`；plan `draft|active|done|abandoned`；design/standard `draft|current|deprecated`；other（ADR）`proposed|accepted|superseded|rejected`
- ID 规则：`FEAT-<3位序号>`、`PLAN-<YYYYMMDD>-<slug>`（ID 即文件名）、`DES-<domain>-<subject>`、`STD-<topic>`、`ADR-<3位序号>`
- 可选字段：`anchors`（design/standard，项目根相对路径或 glob，至少命中 1 个文件）、`frozen`（feature 完成时的需求块哈希，由 `--freeze` 打印）

## 读集契约（省 token 的硬约束）

| 模式 | 允许读 | 禁止 |
|------|--------|------|
| Plan·P1 需求确认 | `AGENTS.md`、当前 Feature（或 `features/README.md`）、`designs/README.md` 索引、必要代码入口 | 读 `designs`/`standards` 正文；读历史 Plan 正文；读无关 Feature/Design |
| Plan·P2 方案设计 | P1 已读内容 + `designs/README.md`/`standards/README.md` 命中的 0–3 篇正文、`plans/README.md` | 读历史 Plan 正文；读无关 Feature/Design |
| Go | 当前 Plan、Plan 声明的改动文件、待回填的 Design/Standard/Feature | 重新通读全量 `docs/` |
| run | 当前 Plan、账本（`.flow/runs/`）、信封、门禁基线 | 读历史 Plan；改需求；执行 Review / Compound |
| quick | 目标 Feature（≤2 篇）、相关文件、现有 Plan | grep / 全量扫描 features；读历史 Plan；改 Feature 正文 |
| Review | 当前 Plan、本轮改动文件清单（或 git diff 范围）、已回填的 §6 文件（仅当 checklist 需要核对契约时） | 重扫 `docs/`；读历史 Plan；启动多 agent |
| Compound | 当前 Plan（含偏差段）、Review 结论（若有）、本轮已改动的事实文档路径列表 | 为「找灵感」全量扫描 `docs/` 或代码库 |

**反模式（任何模式都禁止）**：全量扫描或 grep `docs/`；把变更历史、日期注释写进 designs/standards；为一次性决定新增 standard；在已确认的 Feature 上就地追加/改写需求（应新建 Feature）；回改已冻结的 Plan 正文（偏差 / Review / Compound 只追加到文末）。

## 阶段 0：状态判定（`/flow` 无参数）

0. 用户显式 `/flow quick`（或明确要求「小改快速走流程」）→ 加载 `reference/quick.md`，按其判定与一次确认执行
0b. 用户显式 `/flow run`（或明确要求「无人值守 / 后台跑完这个 Plan」）→ 加载 `reference/run.md`：
    - `state.status=running|paused` → 先按续跑处理
    - `state.status=done` 且 `next=review` → 先 `/flow` 进入 Review，不开新 run
    - 否则选 `approved` 的 Plan（多个则问；没有则提示先完成 G1），按 pre-flight 启动，不跳过信封与预算
1. 无 `docs/` 或五目录/索引不全 → 进入 **init**，加载 `reference/init.md`
2. 存在 `.flow/state.json` → 按 `status` 分支：
   - `running` → 问续跑 / 放弃（放弃置 `paused`）；续跑加载 `reference/run.md`
   - `paused` → 问恢复 / 放弃；恢复加载 `reference/run.md`
   - `done` 且 `next: review` → 直接进入 **Review**（G1.5 → Compound → G2）
3. `docs/plans/README.md` 中存在 `status: draft|active` 的 Plan → 询问是否续做 → 进入 **Go**（续做后仍走 Review → Compound → G2）；若已有 `approved`，任务 ≥5 或预计 >1 小时时建议 `/flow run`（只建议，不自动进入）
4. 其余 → 索取需求（描述 / Feature ID / 文件 / 工单） → 在 Plan·P1 最小读取后先按 `reference/quick.md` 判档：符合 quick 条件且用户未显式要求 standard → 加载 `reference/quick.md` 按其一次确认执行；否则进入标准 **Plan·P1**

## Plan 模式（两阶段：需求确认 → 方案设计，零代码改动）

**加载 `reference/plan.md`。** 要点：

- **P1 需求确认（零写入，止于 G0）**：只读需求侧最小集 → 输出「需求理解 / 影响范围 / 待确认项」→ 有疑点则**停止**等待确认；零待确认项且来源结构完整时直接进入 P2
- **P2 方案设计（止于 G1）**：补读 designs/standards 命中文件（含 `anchors`）+ `plans/README.md` 查重 → 现状与 Gap → 多方案时先给对比、选定后再落档 → **默认新建 Feature** → Tasking 三件套（矩阵 / 卡片 / 遗漏清单）→ 新建 Plan（含 **Review 策略**，默认 `checklist`）并追加索引 → 输出摘要后**停止**

## Go 模式（实现 + 回填事实）

**加载 `reference/go.md`。** 顺序固定：

1. 按 Plan 实现代码；**测试按项目规范与必要性决定，不强制 TDD**
2. 执行项目质量命令，失败即修复重跑
3. 回填 designs → standards（仅通用约定）→ features → others（按需）
4. 同步索引；Plan 文末追加 `## 执行结果与偏差`（含 `工程摩擦（候选 Compound）` 与本轮改动文件列表）
5. 自检；`node "$FLOW_ROOT/scripts/flow-check.mjs" docs --trace`（矩阵）、`--map`（anchors 覆盖）、`--fixtures`（脚本自测）
6. **不输出 G2** → 进入 Review

## Review 模式（默认 checklist·轻量）

**加载 `reference/review.md`。**

1. **命中高风险路径**（清单见 `reference/review.md`）→ 直接 checklist，不询问、不可 skip
2. 未命中高风险 → 默认直接 checklist，不询问；用户主动明确不需要 Review 时可 `skip`
3. **Review 计数**（排除 `docs/` 与索引）仅作报告 / retro 指标，不再决定询问或 skip（口径见 `reference/review.md`）
4. 执行 checklist 时：固定 ≤4 条视角单轮输出；P1 须处理后再进 Compound
5. Plan §7 可写 `checklist`/`skip`，但**仅表达意图**，最终以本条 1–2 为准（详见 `reference/review.md`）

## Compound 模式（系统进化）

**加载 `reference/compound.md`。**

- **先扫** Go §8 `工程摩擦（候选 Compound）` / `验证` / `遗留`：有记账则不得判「无洞察」
- **先资格门**（counterfactual / 可恢复 / 负例），再五问；按 `compound.md` 三档：A 自动采纳（含 AGENTS / standard 增量、已有工具内测试/lint 修补）、B 合并一次确认、C 只记录；skill 安装 / 新依赖等仍须确认；standard 与 Go §3.2 三条件对齐且机检优先于 prose
- G2 前**必跑** `flow-check --signals --brief`（脚本可用时）：`due: yes` 时在收尾输出一行「已积累 N 轮 / 信号触发，可运行 `/retro`」；**只提示，不自动加载、不阻塞收尾**；脚本不可用则跳过并说明
- 无洞察 → 一行声明后输出 **G2** 需求回溯
- 有洞察 → 按落点优先级归入 A / B / C：A 直接落并在 G2 / Plan 可见，B 合并一次确认，C 写 Plan 遗留；skill 草稿仍只对话 → **G2**

> **G2 需求回溯一律执行**：无论改动多简单，都必须对照 Plan/Feature 验收标准输出回溯表，确认改动符合已确认需求。

## 收尾：变更总结与提交

**加载 `reference/summary.md`。** G2 各段输出后执行：

1. **优先复用** Plan §8 `变更总结`（Go 已写）；仅在缺失、Review 有 P1 修复或文件集不一致时，按实际改动重新生成英文单行；不照抄 P2 方案
2. 用 `node "$FLOW_ROOT/scripts/flow-commit.mjs" --dry-run` 得到 `[用户名] #卡号 type: 摘要` 候选，按模板输出「变更总结」；首次或授权失效时**询问是否 commit**，有效会话授权内直接提交；用户名 / 卡号只能来自脚本输出，禁止旁证推断
3. **多仓先解析成员仓**（`--repo` > cwd 仓 > `.flow/repos.json` > 深度 1）；首次 / 未授权时 >1 脏仓须由用户选 `--all-repos` 或 `--repo`，否则脚本 exit 5；已建立 workspace 会话授权且成员仓清单 / 身份不变时可复用 `--all-repos`（见 `reference/summary.md`）
4. 首次 / 授权失效时用户明确确认后去掉 `--dry-run` 执行提交；有效会话授权内直接执行；未授权不提交，工作区保持原样
5. run 模式只在晨报给整轮候选，不追问、不追加提交；其逐任务 commit 由授权信封放行

## 脚本路径（相对本 skill）

执行本 skill 时，**`FLOW_ROOT` = 本 `SKILL.md` 所在目录**（项目内、全局安装或源码仓均可）。校验、文档辅助与提交一律由此推断，不必依赖宿主仓是否有 `.agents` 软链：

```bash
node "$FLOW_ROOT/scripts/flow-check.mjs" …
node "$FLOW_ROOT/scripts/flow-commit.mjs" …
node "$FLOW_ROOT/scripts/flow-doc.mjs" …
```

下文与 `reference/` 若仍写 `node .agents/skills/flow/scripts/…`，仅作本仓布局示例；执行时替换为 `$FLOW_ROOT/scripts/…`。

## 全局硬规则

1. **G0 之前不写 `docs/`、G1 之前不改代码**；不确定处主动提问
2. **追加 / 变更不可混用**：Plans 只增不改，Designs/Standards 只留最终态
   1. **Feature 冻结**：用户已确认无问题的 Feature，**不得在原有基础上更新**，一律新建 `FEAT-<新序号>`；旧 Feature 仅可改 `status`（→ `done`）与关联字段。例外：能指出旧需求本身有问题时，可在本轮 Plan 显式声明该问题点，经 G0 确认后修改其正文
3. **事实归属唯一**：表结构→`designs/db`，接口→`designs/api`，通用约定→`standards`，决策理由→`others/adr`
4. **代码与测试是最终事实**：与 Designs 不一致时，以代码为准并立即回填 Designs
5. **最小变更**：只改 Plan 声明的范围；扩大范围先征得同意并追加到偏差段
6. **Review 默认 checklist、Compound 禁止空转**：高风险路径命中即强制 checklist；未命中高风险且用户主动明确不需要时才可 skip；无洞察时不得为凑流程改 `docs/` 或 `AGENTS.md`；**但** Go 已记账的工程摩擦 / 验证绕过 **必须**进入 Compound（至少 Plan「流程改进」，常建议 AGENTS 补丁）——只写流程改进不算空转，也不得写成「无系统级沉淀」
7. **Compound 分级落库**：按 `compound.md` A / B / C 三档；A 档（含 AGENTS / standard 增量、已有工具内测试/lint 修补）自动采纳；B 档合并一次确认；skill 草稿 / 安装、新依赖等仍须用户明确同意；A 的采纳与后续校验须在 G2 / Plan 可见
8. **需求回溯不可跳过**：G2 必须输出对照验收/需求的回溯表
9. 语言与用户一致；本工作流产出的 docs 是正式产物，但不额外生成总结/报告类文件（回溯表与变更总结在对话输出即可）
10. **变更总结基于事实，提交按会话授权**：优先复用 Plan §8，缺失或失效时才按实际 diff 生成；禁止照抄 P2 方案；首次提交或授权失效须用户确认；同会话、同授权范围（单仓或已授权 workspace 的成员仓清单）、同 user/card 的授权内直接提交，不落盘、不跨会话，撤销或身份 / 范围变化时重新询问；首次多仓须显式确认；禁止未授权执行 `flow-commit`（run 的逐任务提交由授权信封放行）；禁止 push / merge / 改历史

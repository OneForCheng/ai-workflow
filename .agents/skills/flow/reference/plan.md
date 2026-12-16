# Plan 模式（两阶段：需求确认 → 方案设计）

目标：先与用户对齐**需求**，再把需求固化为可执行的**过程方案**，并声明 Go 阶段要回填的事实文档，以及本轮 **Review 策略**（供 Go 之后的轻量审查使用）。

- **P1 需求确认**：只读 + 对话，**零写入**（不写 `docs/`、不改代码），止于 **G0**
- **P2 方案设计**：需求确认后落档 Plan，**默认新建 Feature**，止于 **G1**
- **档位判定**：未显式指定档位时，取得需求并完成 P1 最小读取后先按 `reference/quick.md` 判档；符合 quick 条件且用户未显式要求 standard → 转入 quick 一次确认，不再继续标准 P1/P2

> **Feature 冻结原则**：用户已确认无问题的 Feature，**不在原有基础上更新**（不改正文、不勾验收、不追加范围）。本轮需求变化一律**新建** `FEAT-<新序号>`；旧 Feature 仅可改 `status`（→ `done`）与关联字段。唯一例外：能指出旧需求本身有问题——须在 P1 输出中显式列出，经 G0 确认后才允许修改其正文。

## 前置

- 已读 `AGENTS.md`（宪法）
- 需求来源已获得：对话描述 / Feature ID / 需求文件 / 工单

---

## 阶段 P1：需求确认（只读 + 对话，零写入）

### P1.1 最小读取

1. 读 `docs/features/README.md` 定位目标 Feature；命中则读该 Feature 文件
2. 判定目标 Feature 是否**已确认冻结**：`status: done`，或用户此前明确确认过其需求 → **本轮不得就地更新**，按「新建 Feature」处理；仅当为 `draft|active` **且从未被确认过** → 才可在 P2 更新其正文（用户确认优先于 `status`）
3. 无对应 Feature 文件时记「待创建」，**本阶段不创建**
4. 读 `docs/designs/README.md` **索引**（仅索引，用于预估影响范围）
5. 读必要代码（入口模块、相关文件）；不做全库扫描

**P1 禁止读**：`designs` / `standards` 正文、历史 Plan 正文、无关 Feature / Design。

### P1.2 需求分析

1. 结合项目上下文（技术栈、项目结构、现有代码）理解原始需求
2. 识别四要素：功能范围（做什么）、影响范围（改哪些模块/文件）、约束条件、依赖关系
3. 区分**已知事实**与**推断/假设**，假设显式标注

### P1.3 产出（对话输出，不落档）

```
## 需求理解

[一段话概括需求核心目标；注明来源：Feature / 工单 / 链接 / 对话]

## 影响范围

- 涉及模块：
- 涉及文件（预估）：

## 需求落点

- 新建 Feature：FEAT-<新序号>（默认）
- 或：修改已有 FEAT-xxx 正文 —— 仅当能指出其需求有问题：<具体问题点>

## 待确认项

1. [不明确的点]
```

无待确认项时写「无」。**「需求落点」为默认新建**；只有确实发现旧 Feature 的需求本身有误时才写第二行，且必须写明问题点供用户在 G0 判定。

### P1.4 交互规则（G0）

- 存在待确认项 → 输出后**停止**等待回复；可多轮往复，直到双方对需求理解一致
- 用户可修正理解偏差、补充上下文、调整需求范围
- **零待确认项**且需求来源结构完整（Feature / 工单已含目标·范围·AC）→ 直接进入 P2，并在 P2 摘要中标注「需求已明确」
- 若主张**旧 Feature 需求有问题**，必须在本次输出中点明问题与影响，由用户确认后才可修改其正文
- **G0 通过前禁止**：写任何 `docs/` 文件、修改任何代码、创建业务文件、安装依赖、执行迁移等改变项目状态的命令

---

## 阶段 P2：方案设计（写 `docs/plans/`）

前置：G0 已通过（需求已确认，或满足「直接进入」条件）。

### P2.1 补全读取（按读集契约）

1. 读 `docs/designs/README.md` 与 `docs/standards/README.md`，按 `scope` 与相关性各选 0–3 篇精读
2. 读 `docs/plans/README.md` 查重：该需求是否已有 `draft|active` 的 Plan；有则先问用户是**续做**还是**新建**

### P2.2 现状与 Gap 分析

| 能力项 | 现状（Designs / 代码） | 目标 | 改动类型 |
|--------|------------------------|------|----------|

区分**已知事实**与**推断/假设**；假设显式标注。

### P2.3 方案设计

1. 评估可行方案数量：
   - 只有一种明显最优 → 直接采用，并在 P2.5 摘要中说明理由
   - 存在多种各有特点 → 最多列举 3 个，用对比表（思路 / 优点 / 局限 / 复杂度）呈现并给出推荐
2. 多方案时**输出对比后停止等待用户选定**；选定后只把选中方案写入 Plan，**未选方案不落档**

### P2.4 Tasking 三件套（缺漏控制）

**三件套**：覆盖矩阵（证明没漏）+ Task 卡片（证明可执行）+ 遗漏清单（证明想过边界）。

**粒度「一坐原则」**：一个 Task 应能在一个上下文窗口内完成、只用一个验证命令、改动 ≤3–5 个文件；做不到就继续拆；拆不动说明方案没想清，先补 spike。

1. **覆盖矩阵**（机检：`--trace`）

   | AC | Task | 验证 | 状态 |
   |----|------|------|------|
   | AC-1 | T1、T3 | `pnpm test refund -- -t partial` / 可观察现象 | 待 |

   - 每条 Feature AC 必须出现；每个 Task 至少关联 1 条 AC（纯准备工作标 `enabler`）
   - 状态列取值 `待 / 进行中 / 完成 / 后续`（停放项写 §8，不入矩阵）；它是执行期**唯一**可回写的单元格（口径见文末骨架注释）
   - 本轮不实现的 AC 在状态列写「后续」，`--trace` 豁免该行
   - 「验证」必须可执行或可观察；写不出验证方式 = 验收还没想清，回 P1 确认

2. **Task 卡片**

   ```text
   T3 | 动作：退款状态机加 partial 分支 | 落点：src/order/refund.ts:88
      | DoD：部分退款后订单状态为 partial_refunded | 验证：pnpm test refund
      | 依赖：T1 | 预算：~8k | 风险：中 | AC：AC-2
   ```

3. **遗漏清单**（逐项写结论，不适用也要写）

   | # | 检查项 | 结论 |
   |---|--------|------|
   | 1 | 调用方 / 消费方 / 上下游 | |
   | 2 | 配置与环境变量 | |
   | 3 | 数据迁移与兼容 | |
   | 4 | 接口契约与版本 | |
   | 5 | 权限 / 多租户 / 安全 | |
   | 6 | 错误路径 / 幂等 / 重试 | |
   | 7 | 可观测性（日志 / 指标 / 告警） | |
   | 8 | 测试与事实文档回填 | |

### P2.5 落档（Feature 新增为主）

1. **Feature 落点（默认新增）**：
   - 无对应 Feature → 按骨架新建 `FEAT-<下一个序号>-<slug>.md`（追加）
   - 有对应 Feature 且**已确认冻结** → 同样新建 `FEAT-<下一个序号>`；**不改旧 Feature 正文**，只在 Go 阶段迁移其 `status` 与关联
   - 有对应 Feature 且**尚未确认**（`draft|active` 且从未被用户确认过）→ 可同步更新其正文（变更）
   - 例外：能指出旧 Feature 需求有问题 → 在 Plan「关键设计决策」中记录问题点与判断依据，然后修改旧正文（变更）
   - 序号取现有 FEAT 最大值 +1，**不复用、不跳号**
2. 新建 `docs/plans/PLAN-<YYYYMMDD>-<slug>.md`（追加，不动旧文件；同名已存在则加 `-2`、`-3`），front-matter 的 `feature` 指向**本轮新增/变更的那个 Feature ID**
3. 在 Plan 中写明 **§7 Review 策略**（见骨架）；默认 `checklist`
4. front-matter 用 `covers` 声明本轮负责的 AC（多轮 Feature 必需；缺省=覆盖 Feature 全部）
5. 在 `docs/plans/README.md` 追加索引行；新建 Feature 时同步 `docs/features/README.md`

### P2.6 选择 Review 策略（省 token）

| 策略 | 适用 |
|------|------|
| `checklist`（默认） | 常规实现；未声明时视同 checklist；**仅表达意图** |
| `skip` | 仅记录「希望跳过」的意图；**不改变** Go 后判定（默认 checklist；用户主动明确不需要时才可 skip） |

不确定时选 `checklist`。勿为省一轮对话默认写 `skip`。

> Go 结束后先看**高风险路径**（清单见 `reference/review.md`）：命中即强制 checklist、不询问、不可 skip；未命中默认直接 checklist，不再询问；用户主动明确不需要时才可 skip。Review 计数（排除 `docs/` 与索引）仅作报告 / retro 指标（见 `reference/review.md`）。§7 不单独决定 skip。无论 Review 是否执行，收尾 **G2 需求回溯一律必做**。

### P2.7 输出摘要并停止（G1）

复杂 Plan 可在请求 G1 前先跑一次 `/flow run --dry-run`（只读，允许 draft）：核对每条 Task 的落点、依赖、验证与预算，把缺口回填到 P2。dry-run 报告可作为 G1 摘要的一部分。

输出：需求理解 / **需求落点** / 改动清单 / Tasking / **Review 策略** / 待确认项，然后：

> 请确认方案。如无误，请回复：**确认方案，开始实现**

用户确认后：在 Plan front-matter 写 `approved: <YYYY-MM-DD>`（只动 front-matter，不改正文），再进入 Go。`approved` 是 `/flow run` 的放行条件。

**G1 通过前禁止**：修改任何代码、创建业务文件、安装依赖、执行迁移等改变项目状态的命令。

---

## quick 变体（`tier: quick`）

- 入口 `/flow quick`；需求符合判定时 `/flow` 也可默认进入。判定与护栏见 `reference/quick.md`
- 复用现有 Feature，不新建（无归属才建最小 Feature）；不改其正文
- **不要求覆盖矩阵**；`covers` 可省略或为空
- G0 + G1 合并为一次确认；确认后写 Plan（必要章节：§1–§5 + §8，不硬压页数）并实现
- Review 与 standard 一致：默认 checklist

```markdown
---
id: PLAN-20260114-fix-copy
title: 退款列表空状态文案
doc_type: plan
status: draft
feature: FEAT-003
tier: quick
scope: [refund]
created: 2026-01-14
approved: 2026-01-14
---

# PLAN-20260114-fix-copy

## 1. 需求
一句话。

## 2. 改动
- 修改：`src/refund/List.tsx:88` — 空状态文案

## 3. 验证
- `pnpm test refund`

## 4. 回填
- designs：无 ｜ features：无（复用 FEAT-003，不改正文）

## 5. 风险
- 无
```

## Plan 文件骨架

```markdown
---
id: PLAN-20260114-order-refund
title: 订单退款实现方案
doc_type: plan
status: draft
feature: FEAT-001
tier: standard            # standard | quick（quick 变体见 reference/quick.md）
approved: 2026-01-14      # G1 通过后写入；run 模式的放行条件
covers: [AC-1, AC-2]      # 本轮负责的 AC；缺省=Feature 全部
scope: [order, payment]
created: 2026-01-14
---

# PLAN-20260114-order-refund 订单退款实现方案

## 1. 需求理解
[一段话；来源：FEAT-001 / 工单 / 链接]

## 2. 现状与 Gap
| 能力项 | 现状 | 目标 | 改动类型 |
|--------|------|------|----------|

## 3. 方案
### 思路
### 改动清单
- 修改：`path/to/file` — 说明
- 新增：`path/to/file` — 用途
### 关键设计决策
- D1：<决策> — 理由：<...>

## 4. Tasking
### 4.1 覆盖矩阵
| AC | Task | 验证 | 状态 |
|----|------|------|------|
| AC-1 | T1 | `pnpm test …` | 待 |
| AC-8 | — | 后续轮次 | 后续 |
### 4.2 Task 卡片
- T1 | 动作：… | 落点：`path:line` | DoD：… | 验证：… | 依赖：… | 预算：… | 风险：… | AC：AC-1
### 4.3 遗漏清单
| # | 检查项 | 结论 |
|---|--------|------|
| 1 | 调用方 / 配置 / 迁移 / 契约 / 权限 / 错误路径 / 可观测性 / 测试与回填 | 逐项写结论 |

## 5. 验收对照
| 验收标准 | 对应实现 | 状态 |
|----------|----------|------|

## 6. 影响的事实文档（Go 回填清单）
- designs：`db/order.md`、`api/order-api.md`
- standards：无 / `api.md`
- features：新增 `FEAT-002`（旧 `FEAT-001` 仅 status→done + 关联）
- others：无 / `adr/ADR-001-*.md`

## 7. Review 策略
review: checklist
<!-- 仅记录意图：命中高风险路径时强制 checklist；否则按 Review 计数询问/强制（见 reference/review.md） -->

## 8. 执行结果与偏差（Go 结束时追加，不回改上文）
<!-- 字段见 go.md：完成 / 变更总结（en + type） / 偏差 / 遗留 / 基线 / 门禁 / waiver / 工程摩擦（候选 Compound） / 本轮改动文件 / Review 计数 -->

## Review 结果（Review 结束时追加）

## Compound（Compound 结束时追加）
```

> `covers` / `approved`：多轮 Feature 每个 Plan 只声明自己负责的 AC；`--trace` 据此校验，缺省退回「覆盖全部 AC」。`approved` 由 G1 写入，run 前置检查必读。
> §6 是省 token 的关键：Go 阶段据此**精确定位**要回填的文件，无需扫描 `docs/`。  
> §7 仅记录期望意图（默认 checklist），**不改变** Go 后判定；高风险路径命中即强制 checklist，否则按 Review 计数（排除 docs/）询问/强制。  
> §8 / Review 结果 / Compound 由后续阶段**追加**，禁止回改 §1–§7 已确认正文。  
> **唯一例外是进度单元格**：Go 执行期可原地更新 §4.1 与 §5 的「状态」列；Task / AC / 验证 / 方案正文仍禁止回改，范围或验证方式有变一律进 §8。中断续跑以 §4.1 状态列为进度事实源。  
> §8 的 **工程摩擦** 是 Compound 的强制输入：有记账则不得在 Compound 写「无洞察」。  
> **anchors / frozen**：design/standard 用 `anchors` 声明代码落点（供 `--map` 覆盖视图）；Feature 完成时由 Go 写入 `frozen` 哈希，校验正文未被就地改写。

## Feature 文件骨架（新增 Feature 时使用）

> 默认场景：**每轮新需求 = 一个新 Feature 文件**，旧 Feature 冻结。骨架中的「关联」在 Go 阶段回填。

```markdown
---
id: FEAT-002
title: 订单退款（支持部分退款）
doc_type: feature
status: draft
scope: [order, payment]
owner: BA
source: <Jira / 链接 / 对话，可选>
updated: 2026-01-14
---

# FEAT-002 订单退款（支持部分退款）

## 目标

## 范围
- In Scope：
- Out of Scope：

## 业务规则 / 字段映射
| 输入 | 规则 | 输出 |
|------|------|------|

## 验收标准
- [ ] AC-1 ...

## 关联
- 前置 Feature：FEAT-001（如需，说明本轮是在其基础上新增）
- Plans：PLAN-20260114-order-refund-partial
- Designs：DES-db-order、DES-api-order
```

**旧 Feature 冻结写法**（仅这两处可改，正文一律不动）：

```markdown
status: done                 # 由 active 迁移
## 关联
- 后继 Feature：FEAT-002     # 追加一行指向新 Feature
```

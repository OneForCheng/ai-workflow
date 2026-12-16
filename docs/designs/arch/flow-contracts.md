---
id: DES-arch-flow-contracts
title: 流程契约（证据与判定）
doc_type: design
status: current
domain: arch
scope: [workflow, docs, quality-gates, review]
anchors: [.agents/skills/flow/**]
updated: 2026-12-16
---

# 流程契约（证据与判定）

## 定位

`/flow` 的证据层：把「结论必须可被验证」落成可机检的契约。事实文档（Features / Designs / Standards）描述**是什么**；本契约描述**如何证明**。

| 契约 | 载体 | 机检入口 |
|------|------|----------|
| 文档锚点 | design/standard 的 `anchors` | `--map` |
| 任务拆分 | Plan §4 三件套 | `--trace` |
| 质量门 | `docs/standards/quality-gates.md` | `--gates` |
| Feature 冻结 | feature 的 `frozen` | 结构校验 |
| Review 触发 | 高风险路径表 | 高风险强制 + 默认 checklist |

## 文档锚点（anchors）

- 只对 `design` / `standard` 生效；值为**项目根相对**路径或 glob
- `*` 段内、`**` 跨目录、`?` 单字符；指向目录时等价于 `目录/**`
- 每个锚点必须至少命中 1 个真实文件，否则报 ERROR；绝对路径与 `..` 越界同样报错
- `--map` 按目录汇总「代码文件数 / 覆盖文档 / 未覆盖」，用于发现没有任何 design 覆盖的模块

## Tasking 三件套

| 件 | 作用 | 规则 |
|----|------|------|
| 覆盖矩阵 | 证明没漏 | 每条 AC 一行；每行有 Task 与验证方式；支持 `AC-1…AC-3` 区间写法，由 checker 展开；未实现的 AC 状态写「后续」并豁免 |
| Task 卡片 | 证明可执行 | 动作 / 落点 / DoD / 验证 / 依赖 / 预算 / 风险 / AC |
| 遗漏清单 | 证明想过边界 | 8 项固定：调用方、配置、迁移、契约、权限、错误路径、可观测性、测试与回填 |

粒度「一坐原则」：一个 Task 在一个上下文窗口内完成、只用一个验证命令、改动 ≤3–5 个文件。

## 重量分档（tier）

| tier | 适用 | Plan 要求 | Review |
|------|------|-----------|--------|
| `standard`（默认） | 常规需求 | 覆盖矩阵 + `covers` 声明本轮 AC | 默认 checklist；高风险强制 |
| `quick` | 修补、文案、样式、小优化（语义优先，≤5 文件辅助） | 必要章节的 Plan（§1–§5 + §8）；矩阵可省、`covers` 可空 | 与 standard 相同 |

- quick 复用现有 Feature：不改正文；Go 仅允许 `## 关联` 追加一行；改 AC/范围/业务规则则升 standard
- 复用定位只走「用户点名 / `features/README` 按 scope / 上个 Plan 关联」，最多 2 篇
- `tier` 只影响 Plan 形状，**不影响 Review 判定**；`frozen` 哈希不含关联，追加安全
- 未显式指定档位时：取得需求并完成 P1 最小读取后先按 `quick.md` 判档；符合 quick 条件且用户未显式要求 standard → 默认进入 quick 一次确认（用户可改 standard）

## 质量门契约与失败归因

契约文件 `docs/standards/quality-gates.md`，`gates` 列表字段：`id` / `layer`（term·req·code·arch·func·doc）/ `fast` / `full` / `on_fail`（fix·park）。

- Go 迭代跑 `fast`，收尾与 CI 跑 `full`；`fast: none` 表示缺局部入口
- 有质量命令的项目由 `/flow init` 生成契约（非可选）；无检查命令才跳过。契约的 `## 运行前置` 记录工具链 / 环境变量 / 实际替代命令 / `fast` 结果 / 已知失败
- init 在默认本地环境逐个实测非 `none` 的 `fast`；缺工具不自动安装；`fast` 实际等价 `full` 或长期红时写 `fast: none` / 记缺局部入口摩擦，不冒充 fast；已有契约只补「运行前置」节
- 首次 Go 若契约 / 运行前置缺失先补齐并实测；之后每轮仍跑 `fast` 基线；命令或环境前置变化后重跑更新「运行前置」
- `fast` / `full` 必须是可直接复制的实际命令；整值 `<…>` 占位符由 `--gates` 报 ERROR，`fast: none` 合法
- 需额外参数 / 环境变量 / 工具链时，完整命令写进契约对应字段或 `AGENTS.md` 显眼入口，并在 Plan §8「基线」记录实际命令；已知基线红仍按 waiver / 摩擦归因，不要求全绿
- 归因四分：**本轮引入**（修，最多 3 次）/ **既有基线红**（只写 waiver；系统性可改进时另记摩擦）/ **环境·flake**（只记摩擦，不写 waiver）/ **门禁本身错**（摩擦 + 机检建议）
- waiver **仅**用于既有基线红（或用户确认的历史遗留豁免），必须写「门禁 | 原因 | 复检时点」；禁止把 flake / 缺工具 / 路径入口写成 waiver；无 waiver 的跳过视为未验证

## Feature 冻结

- 全部 AC 完成时，由 Go 执行 `--freeze FEAT-00x`，把返回的 `frozen: <hash>` 写入 front-matter
- 哈希覆盖 `目标 / 范围 / 业务规则 / 验收标准` 四节；`status`、`关联`、`验收结果` 不计入，允许后续变更
- 部分完成（`active`）不冻结；哈希不匹配即报错，确需变更须重跑 `--freeze` 并在 Plan 声明

## Review 触发

| 情形 | 行为 |
|------|------|
| 命中高风险路径（清单见 `.agents/skills/flow/reference/review.md`） | 强制 checklist，不询问，不可 skip |
| 未命中高风险 | 默认 checklist，不再询问；用户主动明确不需要 Review 时才可 skip |

- Review 计数（排除 `docs/`）仅作报告 / retro 指标，不再参与询问或 skip 判定
- Plan §7 仅记录期望意图；skip 只能由用户主动明确发起

## Compound 落点分级

| 档 | 默认 | 判定 |
|----|------|------|
| A 自动采纳 | 直接写入 + Plan / G2 逐条可见 | 仓库内、可逆、增量为主；不改 CI / 质量门 / 依赖 / skill；不跨仓 / 全局；不碰高风险；含 AGENTS / standard 增量与已有工具内测试 / lint 修补 |
| B 人工确认 | 所有 B 项合并为一次问题 | A 之外；含依赖 / skill 安装 / CI 或质量门配置 / 跨仓或全局 / 安全权限数据发布 / 改删既有规则 / 改 Feature 需求 / A 验证失败 |
| C 只记录 | 写 Plan 遗留，不阻塞 | 证据不足 / 规模过大 / 超出本轮 |

- A 不设文件数小上限；采纳后重跑 `flow-check docs --strict`（改测试 / lint 时再跑相关门禁），失败不提交并转 B
- skill 草稿仍只出在对话；skill 安装、新依赖归 B；用户可随时撤销 A 自动采纳

## 收尾总结与提交契约

| 项 | 契约 |
|----|------|
| 时机 | G2 最后一段（standard / quick）；run 在晨报 |
| 摘要来源 | 优先 Plan §8 `变更总结`（Go 事后事实）；缺失 / Review 有 P1 修复 / 文件集不一致时按实际 diff 生成；禁止照抄 P2 方案 |
| message | `[用户名] #卡号 type: 摘要`；type 白名单与卡号推断见 flow skill 的 `reference/summary.md` / `scripts/flow-commit.mjs` |
| 署名 | 用户名 / 卡号 MUST 来自 `flow-commit --dry-run` / `--check-message`；脚本不可用写 `<由脚本推断>`；禁止 `owner` / 邮箱前缀旁证 |
| 会话提交授权 | 单仓：首次明确确认后 `会话 × 仓库 × user × card`；workspace：首次明确确认 `--all-repos` 后 `会话 × workspace × 成员仓清单 × user × card`；同范围 / 身份 dry-run 后复用；新会话 / 换范围 / 成员清单变化 / 身份变化 / 撤销 / 上下文不确定时重新询问；不落盘、不跨会话 |
| 仓解析 | 由 `scripts/flow-repos.mjs` 共享：`--repo` > cwd 所在仓 > `.flow/repos.json` > 深度 1 探测 > exit 4（无载体） |
| 多仓提交 | 非 dry-run 且 >1 脏仓必须 `--all-repos` / `--repo`，否则 exit 5；已建立 workspace 会话授权时可按授权复用 `--all-repos`；逐仓 add + commit；失败即停，exit 3 |
| 脚本 | `scripts/flow-commit.mjs`：`--dry-run` / `--repo` / `--all-repos` / `--check-message`；`--self-test` 自测；exit 0/1/2/3/4/5 |
| run 差异 | 逐任务 commit 由授权信封放行，使用同一脚本与 message 格式；晨报只给整轮候选，不追加提交 |
| 禁止 | 首次 / 授权失效时未确认提交（run 信封除外）；多仓静默批量提交；push / merge / 改历史；提交失败后重置改动 |

## 文档辅助脚本

`scripts/flow-doc.mjs` 为独立 helper；`flow-check` 保持只读。

| 命令 | 作用 | 写文件 |
|------|------|--------|
| `sync-index [docsDir] [--write]` | 从 front-matter 生成五目录 README 索引；默认预览，`--write` 才写；保留既有行顺序 | 仅 `--write` |
| `plan-facts [--repo] [--all-repos] [--cwd]` | 复用 `flow-repos.mjs` 的仓库解析，输出本轮改动文件与 Review 计数（排除根 `docs/`）；支持 repo / workspace | 否 |
| `--self-test` | 临时仓库 / 索引样本自测 | 否 |

- `flow-repos.mjs` 与 `flow-commit` 共用解析优先级（`--repo` > cwd 仓 > `.flow/repos.json` > 深度 1）；workspace 按仓输出 `<repo>/<path>`，Review 计数跨仓汇总
- `plan-facts` 只读：多脏仓默认全部列出，不触发提交的 exit 5；`unmanaged` 仅提示；无载体 exit 4
- 索引行：`类型`（others）= ID 前缀小写；`feature`（plans）= front-matter `feature`；`domain` / `owner` / `scope` / `status` / 日期取自 front-matter

## checker 子命令

| 子命令 | 作用 | 是否影响退出码 |
|--------|------|----------------|
| 无参数 | 结构校验（五目录、front-matter、ID、索引双向、冻结哈希、Plan §8/status 与 Feature AC/status/frozen 漂移 WARN） | 是 |
| `--map` | 目录覆盖视图 | 否（仅展示） |
| `--strict` | 把可判定的 WARN 升级为 error（Plan §8/status 漂移、Feature AC/status/frozen 漂移） | 是 |
| `--trace` | Plan 覆盖矩阵校验 + 手填用户名 WARN | 是 |
| `--gates` | 质量门契约结构校验 | 是 |
| `--state` | `.flow/` 状态、账本、成员仓清单校验 | 是 |
| `--signals` | 跨轮信号摘要（轮次 / tier / Review / 摩擦明细 + 主题含 `meta` 与 `friction_repeat` + 无落点条数 + 未结实验 `exp_age_rounds`/`expired`；`--detail` 时输出全部摩擦明细） | 否（仅展示） |
| `--detail` | 配合 `--signals` 输出全部摩擦明细（隐含 `--signals`；**不截断**） | 否（仅展示） |
| `--brief` | 一行 due 判定（含 `friction_repeat`、`open_expired`） | 否（仅展示） |
| `--freeze <ID>` | 打印 Feature 需求块哈希（只读） | 否 |
| `--fixtures` | 运行全部自测样本（`expect` 可声明 `flags: trace/gates/map/state/signals/detail/brief/strict`；消息片段支持 `{docsDir}` 占位） | 是（全过才 0） |

- **组合输出**：`--signals --brief` 同时输出信号摘要与 brief 行（顺序 signals → brief）；`--signals --detail` 输出全部摩擦明细（**不截断**），默认最多 5 条（实际条数见标题；每条 80 字）；`--detail` 隐含 `--signals`；单用 `--brief` 仅一行
- **Plan 漂移**：Plan 的 `## 8. 执行结果与偏差`（兼容无编号写法）去 HTML 注释、标题与表格分隔行后仍有正文，而 `status` 仍为 `draft`/`active` → WARN；`--strict` 升级为 error。确需保持 `active`（未完成 / 多轮）时应在 §8 注明遗留
- **Feature 漂移**：全部 AC 已勾但 `status` 仍为 `draft`/`active`、`status=done` 但有未勾 AC、或 `status=done` 缺 `frozen` → WARN；`--strict` 升级为 error
- **落点**：摩擦条目必填 `落点`（`<文件 / 脚本>` 或 `流程改进`）；`--signals` 输出窗口内无落点条数，不阻断 G2
- **摩擦主题**：先剥离反引号代码段，再按固定词表（`meta` 优先，然后 `env` / `ui` / `gate` / `build` / `test` / `lint` / `db` / `ci` / `tooling` / `docs`，`other` 兜底）归类「现象」部分（首个 `｜`/`|` 之前）；`flyway` 归 `db`、`nvm` 与权限类（含 CI 权限）归 `env`；仅路径/入口约定归 `meta`。`friction_repeat` = 窗口内出现在 ≥2 个 Plan 的**非 meta** topic 数（同 Plan 去重）。`friction` 计数：字段非无摩擦表述且存在至少一条**非 meta** 条目的 Plan 数（全 meta Plan 不计入、不推高 due）；明细与主题仍包含 meta。waiver 与 Review 判定不变
- **无摩擦表述**：`无` / `无新增` / `无新增（…）` 等明确无摩擦表述与「无」等同，跳过条目，不计 `friction`、无落点、主题；`无法…` / `无权限…` 仍计入
- **实验年龄**：最新 RETRO 中状态为 open 的行输出 `exp_age_rounds`（= 自该 RETRO `plans_total` 起的 Plan 数）；能解析窗口且超窗标 `expired`；`--brief` 含 `open_expired`
- 所有子命令只读，不修改文件。

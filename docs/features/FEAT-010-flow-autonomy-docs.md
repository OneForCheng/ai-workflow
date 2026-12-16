---
id: FEAT-010
title: flow 减负：授权分级与文档自动化
doc_type: feature
status: done
scope: [workflow, autonomy, docs]
owner: BA
source: 2026-12-16 对话确认（会话授权 / Compound 分级 / Review 默认 / 文档自动化 / quick 默认进入）
updated: 2026-12-16
frozen: df7520f3917d
---

# FEAT-010 flow 减负：授权分级与文档自动化

## 目标

在不放松高风险门禁和可逆性约束的前提下，减少 standard / quick 主循环的人机确认与机械文档成本：同一会话内复用提交授权；Compound 按 A/B/C 三档处理，A 默认采纳、B 合并一次确认；Review 默认直接 checklist、不再询问；索引与 Plan 机械信息自动生成（含 workspace 多仓）；`/flow` 对符合条件的小改默认进入 quick。门禁 friction 本轮不做。

## 范围

- In Scope：
  - 会话级提交授权（standard / quick）：首次确认后，同会话、同仓库、同 user/card 复用；仓库/身份变化、撤销或上下文不确定时重新确认；只放行本地 commit，不持久化
  - Compound 三档：A 自动采纳、B 人工确认（一次合并提问）、C 只记录；AGENTS / standard 的增量规则归 A；不设小上限
  - Review：未命中高风险时默认直接 checklist、不再询问；计数不再参与决策；用户主动明确不需要时可 skip
  - 新增 `flow-doc` 脚本：自动维护五目录 README 索引；生成 Plan §8 所需的本轮改动文件与 Review 计数；仓库解析复用 `flow-commit` 的 repo / workspace 解析（抽取共享模块，提交行为不变）
  - `/flow` 未显式指定档位时，需求符合 `quick.md` 判定即默认进入 quick
  - Go / quick / init / README / AGENTS / `DES-arch-flow-contracts` 同步
- Out of Scope：
  - 门禁 friction（init 实跑 fast/full、单一入口、affected tests、flaky 隔离）
  - 跨会话持久化提交授权、push / merge / 改历史
  - Compound A 档的文件数小上限（本轮明确不做）
  - 改变高风险路径清单、Review checklist 内容、run 授权信封
  - 自动安装 skill、新增依赖
  - 修改 G0 / G1 / G2 的基本流程

## 业务规则 / 字段映射

| 情形 | 规则 | 输出 / 落点 |
|------|------|-------------|
| 会话内首次提交 | 用户明确确认后记录 `会话 × 仓库 × user × card` | 本地 commit；后续复用 |
| 后续提交 | dry-run 核对仓库 / user / card 一致后直接提交，不再询问 | 报告 commit sha 与 message |
| 需重新确认 | 新会话、换仓库、`--all-repos`、user/card 变化、用户撤销、上下文丢失 | 回到询问 |
| Compound 洞察 | 先走既有资格门 → 五问 → 落点判定 | A / B / C |
| A 档 | 仓库内、可逆、增量为主；含 AGENTS / standard 增量规则、已有工具内测试/lint 修补 | 自动采纳；Plan 与 G2 逐条列出 |
| B 档 | 依赖、安装 skill、CI/质量门配置、跨仓/全局、安全/权限/数据/发布、改删既有规则、改需求、高风险路径、A 验证失败 | 合并为一次确认 |
| C 档 | 证据不足、规模过大、超出本轮 | 写 Plan 遗留，不阻塞 |
| Review 默认 | 未命中高风险 | 直接 checklist，不询问；计数不参与决策 |
| Review 其他 | 命中高风险 | 强制 checklist，不可 skip |
| 用户主动 skip | 未命中高风险时用户明确表示不需要 Review | 允许 skip；不看计数；计数仅作报告 / retro 指标 |
| 索引维护 | 从 front-matter 生成五目录 README 的表格行 | `flow-doc sync-index [--write]` |
| Plan 机械信息 | 复用 `flow-commit` 仓库解析（cwd 仓 / `.flow/repos.json` / 深度 1）；列出 repo / workspace 改动文件并汇总 Review 计数（排除根 `docs/`） | `flow-doc plan-facts`（不写文件） |
| 档位判定 | `/flow` 需求符合 `quick.md` 语义且未指定 standard | 默认 quick 一次确认；用户可说「走 standard」 |

## 验收标准

- [x] AC-1：会话级提交授权规则落入 `summary.md` / `SKILL.md` / `quick.md`：首次确认后同会话同仓同 user/card 复用，变化或撤销时重问；不跨会话持久化，不 push；`summary.md` 与 `SKILL.md` 口径一致。
- [x] AC-2：Compound 三档落入 `compound.md` / `SKILL.md` / `init.md` / `AGENTS.md`：A 自动采纳（含 AGENTS / standard 增量、已有工具内测试/lint 修补），B 一次合并确认，C 只记录；A 不设文件数小上限；G2 / Plan 可审计、A 后重新校验、用户可撤销。
- [x] AC-3：Review 规则更新：未命中高风险时默认直接 checklist、不再询问；命中高风险强制 checklist 且不可 skip；未命中高风险时用户主动明确 skip 可跳过、不再看计数；Review 计数只作文档 / retro 指标；相关文档同步。
- [x] AC-4：新增 `flow-doc sync-index`（默认预览、`--write` 写入），从 front-matter 生成五目录 README 索引，保留既有行顺序，幂等；Go / quick / init 文档接入；不改 `flow-check` 只读契约。
- [x] AC-5：抽出与 `flow-commit` 相同的仓库解析为共享模块（提交行为不变）；新增 `flow-doc plan-facts` 复用该解析，支持 repo 与 workspace（`--repo` / `--all-repos` / cwd 仓 / `.flow/repos.json` / 深度 1），按仓列出本轮改动文件并汇总 Review 计数（排除根 `docs/`）；不写文件；自测覆盖单仓 / 多仓 / 无载体。
- [x] AC-6：`/flow` 在未显式指定档位时，对符合 `quick.md` 判定的需求默认进入 quick 一次确认；用户可改 standard；quick 三条护栏不变。
- [x] AC-7：`DES-arch-flow-contracts` 与 README / AGENTS / init 命令入口同步；`flow-doc --self-test`、`flow-commit --self-test`、`flow-check --fixtures`、`flow-check docs --strict` 通过；索引与文件一致。

## 验收结果

- AC-1：`summary.md` 新增会话提交授权与重问边界；`SKILL.md` 硬规则 10 / 收尾步骤改为授权内直接提交；`quick.md` 收尾指向会话授权
- AC-2：`compound.md` 定义 A/B/C、A 审计与后校验、B 批量确认、不设小上限；`SKILL.md` 硬规则 7 / Compound 段、`init.md`、`AGENTS.md` 同步
- AC-3：`review.md` 改为默认 checklist、不再询问；高风险强制不可 skip；用户主动 skip 不看计数；`SKILL.md` / `plan.md` / `init.md` / `AGENTS.md` / `flow-contracts` 同步
- AC-4：`flow-doc sync-index` 支持预览 / `--write` / 保留顺序 / 幂等；`flow-doc --self-test` 覆盖五目录并从 front-matter 更新；`go.md`、`quick.md`、`init.md`、`README.md`、`AGENTS.md` 接入
- AC-5：`flow-repos.mjs` 抽出共享解析，`flow-commit` 引用后 `--self-test` 14 通过；`flow-doc plan-facts` 自测覆盖单仓 / workspace / `--repo` / `--all-repos` / 无载体，按仓列出、Review 计数跨仓汇总
- AC-6：`SKILL.md` 状态 0、`quick.md`、`plan.md`、`init.md`、`AGENTS.md`、`route.md` 写入默认进入与改档；quick 三条护栏未改
- AC-7：`DES-arch-flow-contracts` 同步；`flow-doc --self-test` 21、`flow-commit --self-test` 14、`flow-check --fixtures` 39/39、`flow-check docs --strict` PASS 0 warning、`--trace` PASS；`flow-doc sync-index` 已是最新

## 关联

- 前置 Feature：FEAT-003（quick）、FEAT-005（收尾提交）、FEAT-007（Review / G2）
- Plans：PLAN-20261216-flow-autonomy-docs
- Designs：DES-arch-flow-contracts

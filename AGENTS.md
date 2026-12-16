# AGENTS.md — ai-workflow

跨工具可安装的 **Agent Skills** 工作流库（符合 [Agent Skills](https://agentskills.io) 开放标准），适用于 Cursor、OpenCode、Codex、Claude Code 等支持 Skills 的工具。

本仓库是 skill 的**源码库**，不含业务代码；`/flow` 工作流面向**目标项目**的 `docs/` 体系（含 Review / Compound）。

## 目录结构

```
.agents/skills/
  auto/SKILL.md + route.md   # 统一入口：意图路由 → 完全移交目标 skill
  rdd/SKILL.md + route.md    # 需求驱动：分析 → 方案 → 实现 → 验证（复杂改动可选独立 Review）
  do/SKILL.md + route.md     # 轻量实现：分析 → 确认 → 实现 → 回溯
  hld/SKILL.md + route.md + reference.md  # 高阶方案评审文档
  init/SKILL.md + route.md   # 生成项目上下文规则（AGENTS.md 等）
  retro/SKILL.md + route.md + reference.md  # 跨轮复盘：信号聚合 / 实验结算 / upstream 建议
  flow/
    SKILL.md + route.md      # 文档驱动闭环（Plan / Go / Review / Compound；quick / run 子模式）
    reference/
      init.md                # 接入文档体系（脚手架 + 宪法模板）
      plan.md                # Plan 模式（需求确认 → 方案设计）
      go.md                  # Go 模式（实现 + 回填事实文档）
      review.md              # 轻量 checklist（高风险强制；未命中默认 checklist，不再询问跳过）
      run.md                 # 无人值守执行（信封 / 决策窗口 / 账本 / park / 晨报 / dry-run）
      quick.md               # 小改动最小闭环（复用 Feature / 一次确认 / 3 轮）
      compound.md            # 系统进化（含对话内 skill 草稿）
      summary.md             # 收尾：变更总结 + 会话授权提交（standard / quick / run）
    scripts/flow-check.mjs   # 可选的文档一致性校验（结构 / --strict / --map / --trace / --gates / --fixtures）
    scripts/flow-commit.mjs  # 收尾提交助手（--dry-run / --repo / --all-repos / --check-message / --self-test）
    scripts/flow-repos.mjs   # 仓库 / 工作区解析共享模块（flow-commit / flow-doc 复用）
    scripts/flow-doc.mjs     # 文档辅助（sync-index / plan-facts / --self-test）
    scripts/fixtures/        # checker 自测样本（改脚本必跑）
```

## Skill 编写约定

- **一个目录一个 skill**：`SKILL.md` 必需，其余资源同目录存放
- **front-matter 必填** `name`（与目录同名）、`description`（英文，说明「做什么 + 何时用」）、`disable-model-invocation: true`
- **正文用中文**，技术名词保留英文；与仓库现有 skill 风格保持一致
- **渐进加载**：`SKILL.md` 只放路由、硬规则与门禁；长模板/流程细节放 `reference/*.md`，在需要时显式加载
- **路由卡片**：可被 `/auto` 发现的 skill 应提供同目录 `route.md`（触发意图 / 不适用 / 与相近 skill 分界）；`auto` 只读 `route.md`，移交后再读目标 `SKILL.md`
- **不写重复内容**：同一规则只在一处定义，其他位置引用
- **幂等与最小改动**：新增 skill 不修改其他 skill 的行为；改动前确认用户意图
- 新增/重命名 skill 后，同步更新 `README.md` 的 skill 一览表与结构树

## 常用命令

执行 `/flow` 时脚本相对**已加载的 flow skill 目录**（`$FLOW_ROOT`，即该 `SKILL.md` 所在目录）；下方 `.agents/skills/flow/…` 仅本仓源码布局示例。

```bash
npx skills add . -l            # 列出可发现的 skill（不安装）
# 若 npm 缓存属主异常报 EPERM：加 --cache /tmp/npm-cache
npx skills add . -g -y         # 本地安装到全局（开发自测）
npx skills update -g           # 更新已安装的全局 skill
# 本仓开发自测（源码布局）；AI 跑 /flow 时用 $FLOW_ROOT/scripts/…
node .agents/skills/flow/scripts/flow-check.mjs docs            # 结构校验
node .agents/skills/flow/scripts/flow-check.mjs docs --strict   # 可判定 WARN 升级为 error（Plan / Feature 状态漂移）
node .agents/skills/flow/scripts/flow-check.mjs docs --trace    # AC↔Task 矩阵校验
node .agents/skills/flow/scripts/flow-check.mjs docs --map      # 目录覆盖视图（anchors）
node .agents/skills/flow/scripts/flow-check.mjs docs --gates    # 质量门契约校验
node .agents/skills/flow/scripts/flow-check.mjs docs --state    # .flow/ 运行状态校验
node .agents/skills/flow/scripts/flow-check.mjs docs --signals  # 跨轮信号摘要
node .agents/skills/flow/scripts/flow-check.mjs docs --signals --detail  # 信号摘要 + 全部摩擦明细
node .agents/skills/flow/scripts/flow-check.mjs docs --brief    # 是否该 retro（due: yes|no）
node .agents/skills/flow/scripts/flow-check.mjs --fixtures      # checker 自测（全部通过）
node .agents/skills/flow/scripts/flow-commit.mjs --self-test    # 提交脚本自测（临时仓库）
node .agents/skills/flow/scripts/flow-commit.mjs --dry-run --type feat --summary "add x"  # 预览 message
node .agents/skills/flow/scripts/flow-commit.mjs --repo backend --type feat --summary "add x"  # 指定仓
node .agents/skills/flow/scripts/flow-commit.mjs --all-repos --type feat --summary "add x"  # 全部仓
node .agents/skills/flow/scripts/flow-commit.mjs --check-message "[HuangCheng] #N/A feat: add x"  # 校验署名
node .agents/skills/flow/scripts/flow-doc.mjs sync-index --write  # 从 front-matter 同步五目录索引
node .agents/skills/flow/scripts/flow-doc.mjs plan-facts          # 输出 Plan §8 改动文件 + Review 计数
node .agents/skills/flow/scripts/flow-doc.mjs --self-test         # 文档辅助自测（临时仓库 / 索引样本）
```

## 约束

- 本仓库无构建步骤、无脚本依赖：skill 内容以纯 Markdown 提示词为主；脚本均为零依赖 Node ESM
- `flow-check` 各子命令**只读**，修改后必须跑 `--fixtures`；`flow-commit` 在会话提交授权内写仓库（首次 / 授权失效须用户确认），run 的逐任务提交由授权信封放行；`flow-doc` 仅 `sync-index --write` 写索引（默认预览），`plan-facts` 只读；多仓解析由 `flow-repos.mjs` 与 `flow-commit` 共享（`.flow/repos.json` / 深度 1）；修改 `flow-commit` / `flow-doc` 后必须跑 `--self-test`
- 不提交 `node_modules`、`.DS_Store`、编辑器私有配置（见 `.gitignore`）
- 修改 skill 后需确认 `npx skills add . -l` 仍能正确发现，且 `reference/`、`scripts/` 随目录一并安装到目标项目

## 文档即上下文（docs/）

本仓库可用 `docs/` 自测 `/flow`；对业务目标项目，`/flow init` 建立同构体系。

| 目录 | 性质 | 写规则 |
|------|------|--------|
| `docs/features` | 事实·需求 | 新需求**追加**（新 ID）；已确认正文**冻结**，仅 status/关联可变更 |
| `docs/plans` | 过程 | **追加**，一轮一文件，冻结不回改 |
| `docs/designs` | 事实·镜像 | **变更**，只留最终态 |
| `docs/standards` | 事实·约束 | **变更**，只留最终态 |
| `docs/others` | 记录 | 默认**追加** |

- 闭环：`Features → Plans → 代码/skill → Designs/Standards/Features → Review → Compound → 需求回溯 → 变更总结/按会话授权提交`
- 定位文档：先读该目录 `README.md` 索引，按 `scope` / `anchors` 只打开命中的 1–2 篇；禁止全量扫描 `docs/`
- `anchors`：design/standard 声明代码落点（项目根相对路径或 glob），`--map` 输出覆盖视图
- `frozen`：Feature 全部 AC 完成时写需求块哈希，防止正文被就地改写
- 每 5 轮或信号触发时 `/retro`：读 `--signals`，记录写 `docs/others/retro/`，只出建议
- Review 默认 `checklist`；高风险路径命中即强制且不可 skip（清单见 flow/reference/review.md）；未命中默认直接 checklist、不再询问（用户主动明确不需要才可 skip）；Review 计数仅作报告 / retro 指标；结束前必须做需求回溯；Compound 有洞察才写，按 A/B/C 三档（A 自动采纳、B 合并一次确认、C 只记录）
- 小改符合 quick 判定时 `/flow` 默认进入 quick 一次确认（用户可改 standard）；提交按会话授权：同会话、同授权范围（单仓或已授权 workspace 的成员仓清单）、同 user/card 可复用首次确认
- 质量门：有检查命令的项目在 `/flow init` 生成 quality-gates 契约并实测 `fast`；运行前置 / 已知失败写入契约，首次 Go 缺项时补齐
- 校验：`node "$FLOW_ROOT/scripts/flow-check.mjs"`（本仓示例：`node .agents/skills/flow/scripts/flow-check.mjs`）

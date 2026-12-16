# 收尾：变更总结与提交

前置：G2 各段已输出（standard / quick 收尾）；run 在晨报阶段。

目标：把本轮**实际改动**压缩成一句英文 commit 候选，并按会话提交授权以 `flow-commit.mjs` 的 `[用户名] #卡号 type: 摘要` 格式提交。

## 0. G2 前校验（必跑）

G2 各段输出后、生成变更总结前运行：

```bash
node "$FLOW_ROOT/scripts/flow-check.mjs" docs --strict
```

（`$FLOW_ROOT` = 本 flow skill 的 `SKILL.md` 所在目录，见 `SKILL.md`「脚本路径」。）

- exit 0 → 继续；非 0 → **G2 未通过**。
- 按 ERROR 修复（Plan §8/status、Feature AC/status/frozen 漂移等）。
- 历史遗留且不在本轮范围：经用户确认后写入 Plan §8 `waiver`（`flow-check --strict | 原因=历史遗留 | 复检时点=…`），否则不得继续。
- 脚本不可用（未能从已加载 skill 解析出 `scripts/flow-check.mjs`）：跳过并说明，不阻塞收尾。

## 1. 适用范围

| 模式 | 时机 | 是否询问提交 | 是否执行非 dry-run 脚本 |
|------|------|--------------|--------------------------|
| standard | G2 各段之后 | 首次是；会话授权内同授权范围 / 身份否 | 首次确认后；授权内直接执行 |
| quick | 一行 G2 回溯之后 | 同上 | 同上 |
| run | 晨报「变更总结」 | 否（无人值守） | 否；任务提交已在 run §5 完成 |

### 会话提交授权

用户在本会话首次明确确认 `commit`（或等价明确指令）后，按确认的范围建立授权：

- **单仓**：`会话 × 仓库 × user × card`
- **workspace 多仓**：首次明确确认一次 `--all-repos` 后，`会话 × workspace × 成员仓清单 × user × card`

后续轮次仍先跑 `flow-commit --dry-run` 核对 workspace / 成员仓清单 / 仓库 / user / card；落在已有授权范围内且一致则直接提交，不再询问。

重新询问：

- 新会话；
- 换仓库 / workspace；
- `--all-repos` 尚未建立 workspace 授权，或 workspace 成员仓清单变化（`.flow/repos.json` 增删或解析结果变化）；
- user/card 变化；
- 用户撤销（「以后每次问我」「先别自动提交」等）；
- 上下文无法确认已授权。

- workspace 授权只覆盖同一 workspace 的 `--all-repos`；单仓 / `--repo` 按原单仓授权，不用 workspace 授权自动放行。
- 授权只放行本地 commit，不落盘、不跨会话；脚本的多仓选择规则不变（未显式 `--repo` / `--all-repos` 的 exit 5 不因授权放行）。
- push / merge / 改历史仍禁止。

## 2. 生成摘要（优先复用 Plan §8）

**先尝试复用**：Plan §8 的 `变更总结`（英文 one-liner）与 `type` 是 Go 结束时写好的事后事实。**同时满足**下列条件才直接采用，不再生成：

1. §8 有 `变更总结` 且带 `type`
2. 本轮 Review 无 P1 修复（Review 改过文件则候选可能过期）
3. `git status --short` 的每个文件都在 §8「本轮改动文件」中；§8 的非 `docs/` 文件也都出现在 status（被 gitignore 的 docs 不参与比对）

满足 → 跳到 §3 预览 message；否则按下面重新生成。

**署名来源（MUST）**：用户名 / 卡号 MUST 取自 `flow-commit --dry-run` 或 `--check-message` 的输出；脚本不可用（非 git 仓 / 无载体）时写 `<由脚本推断>` 并说明原因。禁止用 `user.email`、`docs` 的 `owner`、目录名等旁证推断。

1. 读**实际改动**：`git status --short`；需要时 `git diff --stat`
   - run 用 `git log <base>..HEAD --oneline` + `git diff <base>...HEAD --stat`
2. 写一句英文、动词开头、概括行为变化，不逐列文件名
3. 按主导变化选 `type`：

| type | 何时 |
|------|------|
| `feat` | 新增或改变可感知能力（skill 行为、脚本、命令） |
| `fix` | 修复错误行为 |
| `refactor` | 不改变外部行为的重构 |
| `test` | 只改测试 |
| `chore` | 依赖、配置、工程维护 |
| `style` | 纯格式 |
| `docs` | 只改文档 / 注释 |
| `mock` | 临时 mock 数据 |

> 混合改动取**主导变化**；文档与脚本同时存在时通常取 `feat`。

4. **不得编造**：只写 diff 能支撑的内容；无实际改动时写「本轮无实际改动」，不生成候选。

### message 格式与推断

`[用户名] #卡号 type: 摘要`

| 字段 | 规则 |
|------|------|
| 用户名 | `git config user.name`；`--user` 覆盖 |
| 卡号 | `--card` 覆盖；否则当前用户最近 10 条提交中第一个 `#PP-123` / `#1234`；仍无则 `N/A` |
| type | 见上表 |
| 摘要 | 英文、动词开头、单行 |

实际组装与校验由 `scripts/flow-commit.mjs` 负责。目标项目若有不同的 commit 规范，需先调整脚本或改用手工提交，不要假设本格式自动兼容。

## 3. 预览 message

优先用 dry-run 让脚本推断用户名与卡号，避免手工算错：

```bash
node "$FLOW_ROOT/scripts/flow-commit.mjs" \
  --dry-run --type <type> --summary "<en one-liner>"

# 工作区多仓
node "$FLOW_ROOT/scripts/flow-commit.mjs" \
  --dry-run --repo backend --type <type> --summary "<en one-liner>"
node "$FLOW_ROOT/scripts/flow-commit.mjs" \
  --dry-run --all-repos --type <type> --summary "<en one-liner>"
```

用户已指定时追加 `--card PP-123` / `--user "xxx"`。脚本输出中的 `message:` 行即候选。

已有候选 message 时，先校验而不是自己拼：

```bash
node "$FLOW_ROOT/scripts/flow-commit.mjs" \
  --check-message "[用户名] #卡号 type: <en one-liner>"
```

失败会 exit 1 并给出 `hint: 正确候选 …`；按 hint 修正后再走 §5。

## 4. 输出模板（G2 最后一段）

```markdown
## 变更总结（commit 候选）
- 摘要：<en one-liner>
- message：`[用户名] #卡号 type: <en one-liner>`
- 范围：<n> 个文件（其中 docs <m> 个）
- 提交：<未授权：需要我执行 commit 吗？回复「commit」即可；可带「卡号：PP-123」「用户名：xxx」｜本会话已授权且身份 / 授权范围一致：将直接提交；回复「先别提交」可取消>
```

无实际改动时写「本轮无实际改动，无需提交」，并跳过询问。

已获会话提交授权且本轮仓库 / workspace 在授权范围内、user / card 与已确认一致时，不等待回复，直接按 §5 执行，同时仍输出候选 message。

## 5. 提交执行

1. 有有效会话授权且本轮仓库 / workspace 在授权范围内、user / card 一致：直接进入第 2 步；否则解析用户回复：
   - 只说 `commit` → 全部自动推断
   - `commit 卡号：PP-123` → `--card PP-123`
   - `commit 用户名：xxx 卡号：PP-123` → `--user xxx --card PP-123`
   - `commit backend` → `--repo backend`
   - `commit 全部` / `commit --all-repos` → `--all-repos`
2. 执行（去掉 `--dry-run`）：

   ```bash
   node "$FLOW_ROOT/scripts/flow-commit.mjs" \
     --type <type> --summary "<en one-liner>" [--user …] [--card …]
   ```

3. 成功：回报 commit sha 与最终 message。失败：原样回报退出码与 stderr，**不盲目重试**。
4. 未授权且用户拒绝或未回复：回报「未提交，工作区保持原样」，流程结束；授权内用户说「先别提交」或撤销授权：取消并保持工作区。

## 6. run 的差异

- run 的逐任务 commit 在任务循环中已执行（见 `run.md` §5），使用同一脚本与 message 格式。
- 晨报「变更总结」给整轮候选：从**账本任务表 + Plan §4 任务卡**汇总，不重新读整轮 diff。
- 工作区多仓按 `repo` 分行列 message；`unmanaged` 路径单列一句。
- 晨报只出候选，**不再调用非 dry-run 脚本**。
- 若 run 结束仍有未提交改动（park / 中断），候选只覆盖这些改动，并注明「部分改动未提交」。

## 7. 多仓与无载体工作区

解析优先级（由 `flow-commit.mjs` 执行）：

| # | 条件 | 行为 |
|---|------|------|
| 1 | `--repo <name>` | 只处理 `.flow/repos.json` 中的成员仓 |
| 2 | cwd 在 git 仓内 | 单仓旧路径，不读 repos.json |
| 3 | 找到 `.flow/repos.json` | 全部成员仓；`unmanaged` 只提示 |
| 4 | 无清单 | 在工作区根深度 1 探测含 `.git` 的子目录 |
| 5 | 无任何载体 | exit 4，提示「本轮无需提交」 |

- 非 dry-run 且 **>1 个脏仓**：必须 `--all-repos` 或 `--repo <name>`，否则 exit 5、零提交
- 逐仓 `add -A` + commit；任一仓失败立即停止，输出「已提交 / 未处理」，exit 3
- 各仓用户名各自读 `git config user.name`；`--user` 全局覆盖
- 卡号各仓推断不一致且无 `--card` → WARN + exit 1
- 询问话术：`2 个仓有改动：backend / frontend。全部提交、只提交某个，还是暂不提交？`
- `--check-message` 默认校验首个成员仓；指定仓用 `--repo`

## 8. 硬规则

- 总结必须来自事实：Plan §8 `变更总结`（满足信任条件）或实际 diff；禁止照抄 P2 方案描述
- 首次提交前必须用户确认；建立会话提交授权后，同会话、同授权范围（单仓或已授权 workspace 的成员仓清单）、同 user/card 可直接提交；授权不落盘、不跨会话，撤销或身份 / 范围变化时重新询问（run 的任务提交仅由授权信封放行，不属此列）
- 首次多仓须显式确认；已建立 workspace 授权后，同 workspace 且成员清单 / 身份不变时可复用 `--all-repos`；未显式 `--all-repos` / `--repo` 仍宁停（exit 5）
- 不 push / merge / 改历史
- 提交失败不得删除、重置或 stash 本轮改动
- 执行前用 dry-run 展示文件数；发现无关改动混入时先停下确认

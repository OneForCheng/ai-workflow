---
id: FEAT-008
title: 信号卫生：meta 路径摩擦、waiver 分流、实验年龄
doc_type: feature
status: done
scope: [workflow, retro, signals, quality-gates]
owner: BA
source: RETRO-003 upstream（myschneider docs/others/retro/RETRO-20261202.md）
updated: 2026-12-02
frozen: 5728e1b65dbc
---

# FEAT-008 信号卫生：meta 路径摩擦、waiver 分流、实验年龄

## 目标

消化 RETRO-003 三条 upstream：消除「仅 flow-check 路径」对工程摩擦计数的污染；澄清 Go §8 中 waiver 与摩擦的分流；让 `--signals` 直接给出未结实验的年龄与过期标记，结算时不再手工用 `plans_total` 差估算。

## 范围

- In Scope：
  - `/flow init`（及 AGENTS 宪法模板）给出可复制的本地入口约定：`scripts/flow-check` → 用户全局 skill 路径（或 `.agents` 软链）
  - `flow-check --signals`：新增 `meta` 主题；「仅路径」摩擦标 `meta`；**仅当某 Plan 摩擦条目全部为 meta 时**，该 Plan 不计入工程摩擦计数 / `due` 的摩擦阈值
  - `go.md`：归因表明确——可复现 flake、缺本机工具 → 只记摩擦；waiver 仅用于「既有基线红且与本轮无关」；**不**把 `waiver/friction ≤ 0.5` 写成 skill 硬规则（该比值仅作宿主下一窗实验指标）
  - `--signals` / `--brief`：对最新 RETRO 未结实验输出 `exp_age_rounds=`；`age > 窗口` 标 `expired`；brief 含 `open_expired=`
  - fixtures + `DES-arch-retro-signals` / `DES-arch-flow-contracts` + `retro/reference.md` 结算口径同步
- Out of Scope：
  - 不在本仓库代宿主落地 `scripts/flow-check` 或 `.agents` 软链（只给脚手架约定）
  - 不自动改写 RETRO 正文状态
  - 不改变 Review 判定、不把无落点升为硬门禁
  - 不把 waiver/friction 比值写入 skill 硬门禁

## 业务规则 / 字段映射

| 输入 | 规则 | 输出 |
|------|------|------|
| 摩擦现象含「全局 skill / 软链 / 无 `.agents` / 须用全局路径」等（仅路径） | 主题 = `meta` | 主题计数含 meta；若该 Plan **仅**有 meta 条目 → 不计入 `friction` |
| Plan 同时有 meta 与非 meta 摩擦 | 非 meta 仍计入 `friction`；meta 仍进主题/明细 | `friction` +1 |
| flake / 缺本机工具 / 沙箱权限 | Go：只记「工程摩擦」，不因环境缺口写 waiver | §8 摩擦条目 |
| 基线已红且与本轮无关 | Go：写 waiver（门禁 \| 原因 \| 复检时点）；系统性可改进时另记摩擦 | §8 waiver（± 摩擦） |
| 最新 RETRO「本轮实验」中状态 open | `exp_age_rounds` = 自该 RETRO `plans_total`（或日期兜底）起的 Plan 数 | `--signals` 列出每条；超「窗口」→ `expired` |
| `--brief` | 附加 `open_expired=N` | 一行机器可读 |

## 验收标准

- [x] AC-1：`init.md`（及 AGENTS 宪法模板命令区）给出可复制的本地 `scripts/flow-check` → 全局 skill 路径（或 `.agents` 软链）约定；执行者可按文复制，无需猜路径。
- [x] AC-2：`--signals` 将「仅路径」摩擦归为 `meta`；**仅全 meta 的 Plan** 不计入工程摩擦数；混有非 meta 时仍计入；fixture 锁定；`due` 的「摩擦≥3」使用剔除后的计数。
- [x] AC-3：`go.md` 归因表与 §8 说明符合「flake/缺工具→只摩擦；waiver→仅既有基线红」；文中**不出现**把 `waiver/friction ≤ 0.5` 当作硬规则的表述。
- [x] AC-4：`--signals` 对未结实验输出 `exp_age_rounds=`；超窗口标 `expired`；`--brief` 含 `open_expired=`；fixture 覆盖未过期 / 过期；结算无需手工 `plans_total` 差。

## 验收结果

- AC-1：`init.md` 步骤 4.6 +「本地入口约定」A/B 方案；AGENTS 模板命令区优先 `scripts/flow-check`
- AC-2：`signals-meta-only` / `signals-meta-mixed` fixtures；全 meta 不计 friction；顺带修复 `isNoneValue` 误伤「无 .agents」
- AC-3：`go.md` 四分归因；无 0.5 硬规则
- AC-4：`signals-exp-age` fixture；`retro/reference.md` 禁止手工 plans_total 差

## 关联

- 来源：myschneider `RETRO-20261202.md`（RETRO-003）Upstream
- 前置 Feature：FEAT-004、FEAT-007
- Plans：PLAN-20261202-signals-meta-waiver-exp-age
- Designs：DES-arch-retro-signals、DES-arch-flow-contracts

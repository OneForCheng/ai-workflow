---
id: FEAT-011
title: 提交会话授权支持 workspace 多仓
doc_type: feature
status: done
scope: [workflow, autonomy, commit, workspace]
owner: BA
source: 2026-12-16 对话补充（workspace `--all-repos` 复用）
updated: 2026-12-16
frozen: ee546b11e559
---

# FEAT-011 提交会话授权支持 workspace 多仓

## 目标

把会话提交授权从单仓扩展到 workspace：用户首次明确确认一次 `--all-repos` 提交后，在**同会话、同 workspace、成员仓清单不变、同 user/card** 的条件下，后续 `--all-repos` 提交可直接复用，不再重复询问；仍然只放行本地 commit，不持久化、不 push。

## 范围

- In Scope：
  - 首次明确确认 `--all-repos` 后建立 `会话 × workspace × 成员仓清单 × user × card` 授权
  - 已授权 workspace 的后续 `--all-repos` 提交直接复用；每轮仍用 `flow-commit --dry-run` 核对 workspace、成员仓清单、user/card
  - 重新确认：新会话、换 workspace、成员仓清单变化、user/card 变化、用户撤销、上下文无法确认已授权
  - 单仓 / `--repo` 的原提交授权语义不变
  - `summary.md` / `SKILL.md` / `DES-arch-flow-contracts` / `AGENTS.md` 同步
- Out of Scope：
  - 自动 push / merge / 改历史
  - 跨会话持久化授权、跨 workspace 授权
  - 修改 `flow-commit` 的 CLI、仓库解析或提交行为
  - 自动扩大授权范围到新成员仓 / 新 workspace
  - 门禁 friction 与其他流程改进

## 业务规则 / 字段映射

| 情形 | 规则 | 输出 / 落点 |
|------|------|-------------|
| 首次 `--all-repos` | 用户明确确认后建立 workspace 级授权 | `会话 × workspace × 成员仓清单 × user × card` |
| 后续 `--all-repos` | dry-run 核对 workspace、成员仓清单、user/card 一致后直接提交 | 不再询问；展示仓库与 message |
| 需重新确认 | 新会话、换 workspace、成员仓清单变化、user/card 变化、用户撤销、上下文不确定 | 回到询问 |
| `--repo` / 单仓 | 原单仓授权规则不变，不被 workspace 授权自动扩大解释 | 按原规则 |
| 授权边界 | 只放行本地 commit；不落盘、不跨会话；push / merge / 改历史禁止 | 本地 commit |

## 验收标准

- [x] AC-1：首次明确确认 `--all-repos` 建立 workspace 级提交授权；同会话、同 workspace、成员仓清单不变、同 user/card 的后续 `--all-repos` 直接复用；新会话 / workspace 变化 / 成员清单变化 / user-card 变化 / 撤销 / 上下文不确定时重新确认；每轮 dry-run 核对；只本地 commit，不 push。
- [x] AC-2：`summary.md` / `SKILL.md` / `DES-arch-flow-contracts` / `AGENTS.md` 口径同步；单仓与 `--repo` 语义不变；`flow-commit` CLI 与仓库解析不改，现有自测通过。

## 验收结果

- AC-1：`summary.md` 会话授权扩展为单仓 / workspace 两种范围；`SKILL.md` 多仓步骤与硬规则 10 同步；重问条件与 dry-run 核对已写明
- AC-2：`flow-contracts` 会话提交授权与多仓提交条目更新；`AGENTS.md` 提交口径同步；`flow-commit` 未改，`--self-test` 14、`flow-check --fixtures` 39/39、`docs --strict` PASS、索引最新

## 关联

- 前置 Feature：FEAT-010（会话提交授权）
- Plans：PLAN-20261216-workspace-commit-grant
- Designs：DES-arch-flow-contracts

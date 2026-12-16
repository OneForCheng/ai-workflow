/**
 * flow-repos.mjs — /flow 仓库与工作区解析契约（零依赖）
 *
 * 从 flow-commit.mjs 抽出，供 flow-commit 与 flow-doc 共用：
 * 解析优先级：--repo > cwd 所在仓 > .flow/repos.json > 深度 1 探测 > 无载体。
 * 只做解析与 git 基础读取，不写任何文件。
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

export const IGNORED_DIRS = new Set([
  'node_modules', 'target', '.m2repo', '.git', '.flow', '.idea', '.vscode',
]);

export const EXIT = { ok: 0, usage: 1, nothing: 2, git: 3, noRepo: 4, ambiguous: 5 };

export class CliError extends Error {
  constructor(message, code = EXIT.usage) {
    super(message);
    this.name = 'CliError';
    this.code = code;
  }
}

export function stderrOf(err) {
  const raw = err?.stderr ?? err?.stdout ?? err?.message ?? '';
  return Buffer.isBuffer(raw) ? raw.toString('utf8').trim() : String(raw).trim();
}

export function git(args, cwd, env = process.env) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env,
  }).trim();
}

export function gitOk(args, cwd, env) {
  try {
    return { ok: true, out: git(args, cwd, env) };
  } catch (err) {
    return { ok: false, err: stderrOf(err) };
  }
}

export function isDir(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

export function realPath(path) {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

function tryRepoRoot(dir, env) {
  if (!isDir(dir)) return null;
  const res = gitOk(['rev-parse', '--show-toplevel'], dir, env);
  return res.ok ? realPath(res.out) : null;
}

function findFlowWorkspace(start) {
  let dir = realPath(start);
  while (true) {
    const flowDir = join(dir, '.flow');
    if (existsSync(flowDir)) {
      const reposPath = join(flowDir, 'repos.json');
      return { root: dir, reposPath: existsSync(reposPath) ? reposPath : null };
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function parseReposFile(root, reposPath, env) {
  let data;
  try {
    data = JSON.parse(readFileSync(reposPath, 'utf8'));
  } catch (err) {
    throw new CliError(`.flow/repos.json 不是合法 JSON：${err.message}`, EXIT.usage);
  }
  if (data.schema !== 1) {
    throw new CliError('.flow/repos.json 的 schema 必须为 1', EXIT.usage);
  }
  if (!Array.isArray(data.repos) || data.repos.length === 0) {
    throw new CliError('.flow/repos.json 的 repos 必须是非空数组', EXIT.usage);
  }
  const names = new Set();
  const repos = data.repos.map((item) => {
    if (!item || typeof item.name !== 'string' || !item.name.trim()) {
      throw new CliError('repos[].name 必须是非空字符串', EXIT.usage);
    }
    const name = item.name.trim();
    if (names.has(name)) throw new CliError(`repos.json 中 name 重复：${name}`, EXIT.usage);
    names.add(name);
    if (typeof item.path !== 'string' || !item.path.trim()) {
      throw new CliError(`repos.json 中 ${name} 缺少 path`, EXIT.usage);
    }
    const abs = resolve(root, item.path);
    const actual = tryRepoRoot(abs, env);
    if (!actual || actual !== realPath(abs)) {
      throw new CliError(`成员仓路径不是 git 仓根：${item.path}`, EXIT.usage);
    }
    const rel = relative(realPath(root), actual);
    if (rel.startsWith('..')) {
      throw new CliError(`成员仓必须位于工作区内：${item.path}`, EXIT.usage);
    }
    return { name, root: actual, path: rel || '.' };
  });
  const unmanaged = Array.isArray(data.unmanaged) ? data.unmanaged.map(String) : [];
  return { repos, unmanaged };
}

function detectRepos(root, env) {
  let names = [];
  try {
    names = readdirSync(root).sort();
  } catch {
    return [];
  }
  const repos = [];
  for (const name of names) {
    if (IGNORED_DIRS.has(name)) continue;
    const dir = join(root, name);
    if (!isDir(dir)) continue;
    const actual = tryRepoRoot(dir, env);
    if (actual && actual === realPath(dir)) {
      repos.push({ name, root: actual, path: name });
    }
  }
  return repos;
}

export function resolveContext(opts, env) {
  const start = resolve(opts.cwd || process.cwd());
  if (!existsSync(start)) throw new CliError(`目录不存在：${start}`, EXIT.usage);

  if (opts.repo) {
    const ws = findFlowWorkspace(start);
    if (!ws || !ws.reposPath) {
      throw new CliError('--repo 需要可用的 .flow/repos.json', EXIT.usage);
    }
    const { repos, unmanaged } = parseReposFile(ws.root, ws.reposPath, env);
    const chosen = repos.find((r) => r.name === opts.repo);
    if (!chosen) throw new CliError(`repos.json 中找不到仓：${opts.repo}`, EXIT.usage);
    return { mode: 'workspace', workspaceRoot: ws.root, repos: [chosen], unmanaged };
  }

  // 工作区根显式清单优先于「根本身也是仓」的嵌套场景
  const localRepos = join(start, '.flow', 'repos.json');
  if (existsSync(localRepos)) {
    const { repos, unmanaged } = parseReposFile(start, localRepos, env);
    return { mode: 'workspace', workspaceRoot: start, repos, unmanaged };
  }

  // --all-repos 即使在成员仓内运行，也优先解析上层工作区清单
  if (opts.allRepos) {
    const ws = findFlowWorkspace(start);
    if (ws?.reposPath) {
      const { repos, unmanaged } = parseReposFile(ws.root, ws.reposPath, env);
      return { mode: 'workspace', workspaceRoot: ws.root, repos, unmanaged };
    }
    const detectRoot = ws?.root || start;
    const detected = detectRepos(detectRoot, env);
    if (detected.length > 0) {
      return { mode: 'workspace', workspaceRoot: detectRoot, repos: detected, unmanaged: [] };
    }
  }

  const cwdRepo = tryRepoRoot(start, env);
  if (cwdRepo) {
    return {
      mode: 'repo',
      workspaceRoot: cwdRepo,
      repos: [{ name: basename(cwdRepo), root: cwdRepo, path: '.' }],
      unmanaged: [],
    };
  }

  const ws = findFlowWorkspace(start);
  if (ws?.reposPath) {
    const { repos, unmanaged } = parseReposFile(ws.root, ws.reposPath, env);
    return { mode: 'workspace', workspaceRoot: ws.root, repos, unmanaged };
  }

  const detectRoot = ws?.root || start;
  const detected = detectRepos(detectRoot, env);
  if (detected.length > 0) {
    return { mode: 'workspace', workspaceRoot: detectRoot, repos: detected, unmanaged: [] };
  }

  return { mode: 'none', workspaceRoot: detectRoot, repos: [], unmanaged: [] };
}

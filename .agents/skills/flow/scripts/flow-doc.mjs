#!/usr/bin/env node
/**
 * flow-doc.mjs — /flow 文档自动化辅助（零依赖，Node >= 18）
 *
 * 用法:
 *   node flow-doc.mjs sync-index [docsDir] [--write]
 *   node flow-doc.mjs plan-facts [--repo <name>] [--all-repos] [--cwd <dir>]
 *   node flow-doc.mjs --self-test
 *   node flow-doc.mjs --help
 *
 * 退出码: 0 成功 / 1 参数或读写失败 / 3 git 读取失败 / 4 无 git 载体
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { CliError, EXIT, git, resolveContext, stderrOf } from './flow-repos.mjs';

const DIRS = ['features', 'plans', 'designs', 'standards', 'others'];
const toPosix = (p) => p.split(sep).join('/');

/** 解析 YAML 子集 front-matter：标量、内联数组、短横线数组 */
function parseFrontMatter(text) {
  if (!text.startsWith('---')) return { data: null, body: text };
  const end = text.indexOf('\n---', 3);
  if (end < 0) return { data: null, body: text };
  const body = text.slice(end + 4);
  const data = {};
  let key = null;
  for (const raw of text.slice(3, end).split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      key = kv[1];
      const v = kv[2].trim();
      if (v === '') data[key] = [];
      else if (v.startsWith('[') && v.endsWith(']')) {
        data[key] = v
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
      } else data[key] = v.replace(/^['"]|['"]$/g, '');
    } else {
      const li = line.match(/^\s*-\s+(.*)$/);
      if (li && key && Array.isArray(data[key])) {
        data[key].push(li[1].trim().replace(/^['"]|['"]$/g, ''));
      }
    }
  }
  return { data, body };
}

const scopeOf = (v) => (Array.isArray(v) ? v.join(', ') : String(v ?? ''));

/** 目录 → 索引行字段；link 为 markdown 链接单元格 */
const INDEX_SPECS = {
  features: (d, link) => [d.id, d.title, scopeOf(d.scope), d.status, d.owner, d.updated, link],
  plans: (d, link) => [d.id, d.title, d.feature, scopeOf(d.scope), d.status, d.created, link],
  designs: (d, link) => [d.id, d.title, d.domain, scopeOf(d.scope), d.status, d.updated, link],
  standards: (d, link) => [d.id, d.title, scopeOf(d.scope), d.status, d.updated, link],
  others: (d, link) => [
    d.id,
    d.title,
    String(d.id).split('-')[0].toLowerCase(),
    scopeOf(d.scope),
    d.status,
    d.updated,
    link,
  ],
};

const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();

function walkMd(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isSymbolicLink()) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) walkMd(abs, out);
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(abs);
  }
  return out;
}

const rowId = (line) =>
  String(line)
    .trim()
    .split('|')
    .slice(1, -1)[0]
    ?.replace(/[`*]/g, '')
    .trim() || '';

/** 从 front-matter 同步五目录 README 索引；只改第一张表的 body，保留表头与表格外内容 */
function syncIndexes({ docsDir = 'docs', write = false } = {}) {
  const root = resolve(docsDir);
  if (!existsSync(root)) throw new CliError(`未找到文档目录：${docsDir}`, EXIT.usage);
  const changed = [];
  for (const dir of DIRS) {
    const dirAbs = join(root, dir);
    if (!existsSync(dirAbs)) throw new CliError(`缺少目录：${docsDir}/${dir}`, EXIT.usage);
    const readmeAbs = join(dirAbs, 'README.md');
    if (!existsSync(readmeAbs)) throw new CliError(`缺少索引：${docsDir}/${dir}/README.md`, EXIT.usage);
    const byId = new Map();
    for (const abs of walkMd(dirAbs).filter((f) => basename(f) !== 'README.md')) {
      const { data } = parseFrontMatter(readFileSync(abs, 'utf8'));
      if (!data || !data.id) {
        throw new CliError(`文档缺少 front-matter/id：${toPosix(relative(process.cwd(), abs))}`, EXIT.usage);
      }
      const id = String(data.id);
      if (byId.has(id)) throw new CliError(`同目录 ID 重复：${id}`, EXIT.usage);
      byId.set(id, { abs, data });
    }
    const oldText = readFileSync(readmeAbs, 'utf8');
    const lines = oldText.split('\n');
    const start = lines.findIndex((l) => l.trimStart().startsWith('|'));
    if (start < 0) throw new CliError(`索引缺少表格：${docsDir}/${dir}/README.md`, EXIT.usage);
    let end = start;
    while (end < lines.length && lines[end].trimStart().startsWith('|')) end++;
    if (end - start < 2) throw new CliError(`索引表格不完整：${docsDir}/${dir}/README.md`, EXIT.usage);
    const oldRows = lines.slice(start + 2, end);
    const seen = new Set();
    const newRows = [];
    const rowFor = (id) => {
      const { abs, data } = byId.get(id);
      const rel = toPosix(relative(root, abs));
      const within = rel.startsWith(`${dir}/`) ? rel.slice(dir.length + 1) : rel;
      const link = `[${rel}](${within})`;
      return `| ${INDEX_SPECS[dir](data, link).map(cell).join(' | ')} |`;
    };
    for (const row of oldRows) {
      const id = rowId(row);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (byId.has(id)) newRows.push(rowFor(id));
    }
    const added = [...byId.keys()].filter((id) => !seen.has(id)).sort((a, b) => a.localeCompare(b));
    for (const id of added) newRows.push(rowFor(id));
    const newText = [...lines.slice(0, start + 2), ...newRows, ...lines.slice(end)].join('\n');
    if (newText !== oldText) {
      changed.push({ dir, readme: readmeAbs });
      if (write) writeFileSync(readmeAbs, newText, 'utf8');
    }
  }
  return { code: EXIT.ok, changed, dryRun: !write };
}

function parseStatusPath(line) {
  let p = line.slice(3);
  const arrow = p.lastIndexOf(' -> ');
  if (arrow >= 0) p = p.slice(arrow + 4);
  if (p.startsWith('"') && p.endsWith('"')) {
    try {
      p = JSON.parse(p);
    } catch {
      /* 保留原样 */
    }
  }
  return toPosix(p);
}

function statusPaths(root, env) {
  let out;
  try {
    out = execFileSync('git', ['status', '--porcelain', '-uall'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
    });
  } catch (err) {
    throw new CliError(`git status 失败（${root}）：${stderrOf(err)}`, EXIT.git);
  }
  return out.split('\n').filter(Boolean).map(parseStatusPath);
}

const isRootDocs = (p) => p === 'docs' || p.startsWith('docs/');

/** 生成 Plan §8 机械信息：改动文件（含 docs）+ Review 计数（排除根 docs/） */
function planFacts(opts = {}) {
  const env = opts.env || process.env;
  const ctx = resolveContext(opts, env);
  if (ctx.mode === 'none') {
    return { code: EXIT.noRepo, text: '', error: '没有找到任何 git 载体（repo / .flow/repos.json / 深度 1）' };
  }
  const files = [];
  const seen = new Set();
  let reviewCount = 0;
  for (const repo of ctx.repos) {
    const prefix = repo.path && repo.path !== '.' ? `${toPosix(repo.path)}/` : '';
    for (const file of statusPaths(repo.root, env)) {
      const rel = `${prefix}${file}`;
      if (seen.has(rel)) continue;
      seen.add(rel);
      files.push(rel);
      if (!isRootDocs(rel)) reviewCount++;
    }
  }
  const lines = ['- 本轮改动文件：'];
  if (files.length) lines.push(...files.map((f) => `  - \`${f}\``));
  else lines.push('  - 无');
  lines.push(`- Review 计数：${reviewCount}（已排除根 docs/**；口径见 review.md）`);
  if (ctx.unmanaged.length) lines.push(`- unmanaged（未计入）：${ctx.unmanaged.join('、')}`);
  return { code: EXIT.ok, text: lines.join('\n'), files, reviewCount, mode: ctx.mode };
}

function parseArgs(argv) {
  const opts = {
    command: null,
    docsDir: 'docs',
    write: false,
    selfTest: false,
    help: false,
    cwd: null,
    repo: null,
    allRepos: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') { opts.write = true; continue; }
    if (arg === '--all-repos') { opts.allRepos = true; continue; }
    if (arg === '--self-test') { opts.selfTest = true; continue; }
    if (arg === '--help' || arg === '-h') { opts.help = true; continue; }
    if (arg === '--repo' || arg === '--cwd') {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new CliError(`缺少参数值：${arg}`, EXIT.usage);
      opts[arg.slice(2)] = value;
      i += 1;
      continue;
    }
    if (arg.startsWith('--repo=')) { opts.repo = arg.slice(7); continue; }
    if (arg.startsWith('--cwd=')) { opts.cwd = arg.slice(6); continue; }
    if (arg.startsWith('--')) throw new CliError(`未知参数：${arg}`, EXIT.usage);
    positional.push(arg);
  }
  opts.command = positional[0] || null;
  if (opts.command === 'sync-index') {
    if (positional.length > 2) throw new CliError('sync-index 最多接受一个 docsDir', EXIT.usage);
    if (positional[1]) opts.docsDir = positional[1];
    if (opts.repo || opts.cwd || opts.allRepos) {
      throw new CliError('sync-index 不接受 --repo / --cwd / --all-repos', EXIT.usage);
    }
  } else if (opts.command === 'plan-facts') {
    if (positional.length > 1) throw new CliError('plan-facts 不接受位置参数', EXIT.usage);
    if (opts.write) throw new CliError('plan-facts 不接受 --write', EXIT.usage);
  } else if (!opts.selfTest && !opts.help) {
    throw new CliError('需要命令：sync-index 或 plan-facts（或 --self-test / --help）', EXIT.usage);
  }
  return opts;
}

const HELP = `flow-doc.mjs — /flow 文档自动化辅助（零依赖）

用法:
  node flow-doc.mjs sync-index [docsDir] [--write]
  node flow-doc.mjs plan-facts [--repo <name>] [--all-repos] [--cwd <dir>]
  node flow-doc.mjs --self-test
  node flow-doc.mjs --help

- sync-index: 从 front-matter 生成五目录 README 索引；默认预览，--write 才写入
- plan-facts: 复用 flow-commit 的仓库解析，输出 Plan §8 可贴片段（改动文件 + Review 计数）
- plan-facts 只读；只读模式下多脏仓默认全部列出，不触发提交的 exit 5
- 仓库解析优先级与 flow-commit 一致：--repo > cwd 所在仓 > .flow/repos.json > 深度 1`;

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const README_HEADS = {
  features: '# docs/features 索引\n\n说明保留\n\n| ID | 标题 | scope | status | owner | updated | 文件 |\n|----|------|-------|--------|-------|---------|------|\n',
  plans: '# docs/plans 索引\n\n| ID | 标题 | feature | scope | status | created | 文件 |\n|----|------|---------|-------|--------|---------|------|\n',
  designs: '# docs/designs 索引\n\n| ID | 主题 | domain | scope | status | updated | 文件 |\n|----|------|--------|-------|--------|---------|------|\n',
  standards: '# docs/standards 索引\n\n| ID | 主题 | scope | status | updated | 文件 |\n|----|------|-------|--------|---------|------|\n',
  others: '# docs/others 索引\n\n| ID | 标题 | 类型 | scope | status | updated | 文件 |\n|----|------|------|-------|--------|---------|------|\n',
};

function writeDoc(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  const lines = ['---'];
  for (const [k, v] of Object.entries(data)) {
    lines.push(`${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v}`);
  }
  lines.push('---', '', `# ${data.title || data.id}`, '');
  writeFileSync(file, lines.join('\n'), 'utf8');
}

function seedRepo(dir, env) {
  mkdirSync(join(dir, 'src'), { recursive: true });
  mkdirSync(join(dir, 'docs'), { recursive: true });
  git(['init', '-q'], dir, env);
  git(['config', 'user.name', 'Test User'], dir, env);
  git(['config', 'user.email', 'test@example.com'], dir, env);
  git(['config', 'commit.gpgsign', 'false'], dir, env);
  writeFileSync(join(dir, 'src', 'a.txt'), 'one', 'utf8');
  writeFileSync(join(dir, 'docs', 'd.md'), 'doc', 'utf8');
  git(['add', '-A'], dir, env);
  git(['commit', '-q', '-m', 'seed'], dir, env);
}

function selfTest() {
  const env = process.env;
  const dirs = [];
  let passed = 0;
  const check = (cond, message) => {
    assert(cond, message);
    passed += 1;
  };
  try {
    // 1. sync-index: 更新存量行、追加新行、保留表外文本、幂等
    const synced = mkdtempSync(join(tmpdir(), 'flow-doc-sync-'));
    dirs.push(synced);
    for (const dir of DIRS) {
      mkdirSync(join(synced, 'docs', dir), { recursive: true });
      writeFileSync(join(synced, 'docs', dir, 'README.md'), README_HEADS[dir], 'utf8');
    }
    writeFileSync(
      join(synced, 'docs', 'features', 'README.md'),
      README_HEADS.features
        + '| FEAT-001 | Old | x | active | BA | 2026-01-01 | [features/FEAT-001-old.md](FEAT-001-old.md) |\n\n表外说明保留\n',
      'utf8',
    );
    writeDoc(join(synced, 'docs', 'features', 'FEAT-001-old.md'), {
      id: 'FEAT-001', title: 'New title', doc_type: 'feature', status: 'active',
      scope: ['a', 'b'], owner: 'BA', updated: '2026-01-02',
    });
    writeDoc(join(synced, 'docs', 'features', 'FEAT-002-new.md'), {
      id: 'FEAT-002', title: 'Second', doc_type: 'feature', status: 'draft',
      scope: ['b'], owner: 'BA', updated: '2026-01-03',
    });
    writeDoc(join(synced, 'docs', 'plans', 'PLAN-20260101-a.md'), {
      id: 'PLAN-20260101-a', title: 'Plan title', doc_type: 'plan', status: 'draft',
      feature: 'FEAT-001', scope: ['x'], created: '2026-01-01',
    });
    writeDoc(join(synced, 'docs', 'designs', 'arch', 'foo.md'), {
      id: 'DES-arch-foo', title: 'Design', doc_type: 'design', status: 'current',
      domain: 'arch', scope: ['x'], updated: '2026-01-04',
    });
    writeDoc(join(synced, 'docs', 'standards', 'foo.md'), {
      id: 'STD-foo', title: 'Std', doc_type: 'standard', status: 'current',
      scope: ['x'], updated: '2026-01-05',
    });
    writeDoc(join(synced, 'docs', 'others', 'retro', 'RETRO-20260101.md'), {
      id: 'RETRO-001', title: 'Retro', doc_type: 'other', status: 'accepted',
      scope: ['x'], updated: '2026-01-06',
    });
    const dry = syncIndexes({ docsDir: join(synced, 'docs'), write: false });
    check(dry.changed.length === 5, 'sync-index 预览应提示 5 个索引待更新');
    check(!readFileSync(join(synced, 'docs', 'features', 'README.md'), 'utf8').includes('FEAT-002'), '预览不应写入');
    const written = syncIndexes({ docsDir: join(synced, 'docs'), write: true });
    check(written.changed.length === 5, 'sync-index 应写入 5 个索引');
    const feat = readFileSync(join(synced, 'docs', 'features', 'README.md'), 'utf8');
    check(feat.includes('| FEAT-001 | New title | a, b | active | BA | 2026-01-02 | [features/FEAT-001-old.md](FEAT-001-old.md) |'), '存量行应按 front-matter 更新');
    check(feat.indexOf('FEAT-001') < feat.indexOf('FEAT-002'), '新增行应追加在存量行之后');
    check(feat.includes('表外说明保留'), '表外内容应保留');
    const plans = readFileSync(join(synced, 'docs', 'plans', 'README.md'), 'utf8');
    check(plans.includes('| PLAN-20260101-a | Plan title | FEAT-001 | x | draft | 2026-01-01 | [plans/PLAN-20260101-a.md](PLAN-20260101-a.md) |'), 'plans 索引行应正确');
    const designs = readFileSync(join(synced, 'docs', 'designs', 'README.md'), 'utf8');
    check(designs.includes('[designs/arch/foo.md](arch/foo.md)'), 'designs 索引链接应正确');
    const standards = readFileSync(join(synced, 'docs', 'standards', 'README.md'), 'utf8');
    check(standards.includes('[standards/foo.md](foo.md)'), 'standards 索引链接应正确');
    const others = readFileSync(join(synced, 'docs', 'others', 'README.md'), 'utf8');
    check(others.includes('| RETRO-001 | Retro | retro | x | accepted | 2026-01-06 | [others/retro/RETRO-20260101.md](retro/RETRO-20260101.md) |'), 'others 索引类型与链接应正确');
    const again = syncIndexes({ docsDir: join(synced, 'docs'), write: true });
    check(again.changed.length === 0, 'sync-index 应幂等');

    // 2. plan-facts: 单仓（排除根 docs/）
    const repo = mkdtempSync(join(tmpdir(), 'flow-doc-repo-'));
    dirs.push(repo);
    seedRepo(repo, env);
    writeFileSync(join(repo, 'src', 'a.txt'), 'two', 'utf8');
    writeFileSync(join(repo, 'docs', 'd.md'), 'doc2', 'utf8');
    writeFileSync(join(repo, 'src', 'new.txt'), 'new', 'utf8');
    const single = planFacts({ cwd: repo, env });
    check(single.code === EXIT.ok, '单仓 plan-facts 应成功');
    check(single.reviewCount === 2, `单仓 Review 计数应为 2，实际 ${single.reviewCount}`);
    check(['src/a.txt', 'docs/d.md', 'src/new.txt'].every((f) => single.files.includes(f)), '单仓应列出全部改动文件');
    check(single.text.includes('Review 计数：2'), '单仓输出应含 Review 计数');

    // 3. plan-facts: workspace（按仓列出、--repo 收窄、--all-repos 展开）
    const ws = mkdtempSync(join(tmpdir(), 'flow-doc-ws-'));
    dirs.push(ws);
    const backend = join(ws, 'backend');
    const frontend = join(ws, 'frontend');
    seedRepo(backend, env);
    seedRepo(frontend, env);
    mkdirSync(join(ws, '.flow'), { recursive: true });
    writeFileSync(
      join(ws, '.flow', 'repos.json'),
      JSON.stringify({ schema: 1, repos: [{ name: 'backend', path: 'backend' }, { name: 'frontend', path: 'frontend' }], unmanaged: ['docs'] }),
      'utf8',
    );
    writeFileSync(join(backend, 'src', 'a.txt'), 'backend2', 'utf8');
    writeFileSync(join(frontend, 'src', 'a.txt'), 'frontend2', 'utf8');
    const workspace = planFacts({ cwd: ws, env });
    check(workspace.code === EXIT.ok && workspace.reviewCount === 2, 'workspace plan-facts 应汇总两仓');
    check(workspace.files.includes('backend/src/a.txt') && workspace.files.includes('frontend/src/a.txt'), 'workspace 文件应带仓前缀');
    check(workspace.text.includes('unmanaged（未计入）：docs'), 'unmanaged 应提示');
    const onlyBackend = planFacts({ cwd: ws, repo: 'backend', env });
    check(onlyBackend.reviewCount === 1 && onlyBackend.files.every((f) => f.startsWith('backend/')), '--repo 应只返回指定仓');
    const fromMember = planFacts({ cwd: frontend, allRepos: true, env });
    check(fromMember.reviewCount === 2 && fromMember.files.includes('backend/src/a.txt'), '--all-repos 应从成员仓展开工作区');

    // 4. plan-facts: 无 git 载体
    const empty = mkdtempSync(join(tmpdir(), 'flow-doc-empty-'));
    dirs.push(empty);
    const none = planFacts({ cwd: empty, env });
    check(none.code === EXIT.noRepo, '无载体应返回 exit 4');
  } finally {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  }
  return passed;
}

function main() {
  const argv = process.argv.slice(2);
  try {
    const opts = parseArgs(argv);
    if (opts.help) {
      console.log(HELP);
      return;
    }
    if (opts.selfTest) {
      console.log(`flow-doc: self-test ${selfTest()} passed`);
      return;
    }
    if (opts.command === 'sync-index') {
      const res = syncIndexes({ docsDir: opts.docsDir, write: opts.write });
      const files = res.changed.map((c) => toPosix(relative(process.cwd(), c.readme)));
      if (!res.changed.length) {
        console.log('flow-doc: sync-index — 索引已是最新');
      } else if (opts.write) {
        console.log(`flow-doc: sync-index — 更新 ${res.changed.length} 个索引：${files.join(', ')}`);
      } else {
        console.log(`flow-doc: sync-index — ${res.changed.length} 个索引待更新：${files.join(', ')}；加 --write 写入`);
      }
      return;
    }
    if (opts.command === 'plan-facts') {
      const res = planFacts(opts);
      if (res.code !== EXIT.ok) {
        console.error(`flow-doc: ${res.error || '没有找到任何 git 载体'}`);
        process.exitCode = res.code;
        return;
      }
      console.log(res.text);
      return;
    }
    throw new CliError('需要命令：sync-index 或 plan-facts', EXIT.usage);
  } catch (err) {
    console.error(`flow-doc: ${err.message}`);
    process.exitCode = err.code || EXIT.usage;
  }
}

main();

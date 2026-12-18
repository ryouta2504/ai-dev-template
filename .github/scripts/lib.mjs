// RED・TRACE の共通の処理。依存するパッケージはない（Node.js だけで動く）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// ---------------------------------------------------------------- git・引数

export function git(args, opts = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  }).trim();
}

/** --key value の形の引数を読む */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const next = argv[i + 1];
    out[a.slice(2)] = next !== undefined && !next.startsWith('--') ? argv[++i] : 'true';
  }
  return out;
}

// ---------------------------------------------------------------- ブランチ

/** ブランチの名前から、PR の種類を決める（.claude/skills/git-workflow/SKILL.md） */
export function classifyBranch(branch) {
  let m;
  if ((m = /^plan\/v(\d+\.\d+)$/.exec(branch))) return { kind: 'plan', version: m[1] };
  if ((m = /^function\/(.+)$/.exec(branch))) {
    return {
      kind: 'function',
      name: m[1],
      feature: m[1].toUpperCase(),
      validName: /^[a-z][a-z0-9]*$/.test(m[1]),
    };
  }
  if ((m = /^(fix|hotfix)\/(BUG-\d+)$/.exec(branch))) return { kind: m[1], bug: m[2] };
  return { kind: 'other' };
}

/** release/vX.Y → X.Y */
export function versionFromBase(base) {
  const m = /^(?:origin\/)?release\/v(\d+\.\d+)$/.exec(base || '');
  return m ? m[1] : null;
}

// ---------------------------------------------------------------- ID

const STRICT_ID = /^[A-Z][A-Z0-9]*-(?:REQ-\d{2,}|AC-\d{2,}-\d+|DES-\d{2,}|TC-\d{2,})$/;
const LOOSE_ID = /\b[A-Z][A-Z0-9]*-(?:REQ|AC|DES|TC)-[A-Za-z0-9-]*/g;

/** ID らしいが形の違うもの（LOGIN-REQ-1、LOGIN-AC-01 など） */
export function malformedIds(text) {
  const bad = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const tok of line.match(LOOSE_ID) || []) {
      const t = tok.replace(/-+$/, '');
      if (!STRICT_ID.test(t)) bad.push({ id: t, line: i + 1 });
    }
  });
  return bad;
}

/** plan.md を読み、要求・受入基準の定義と、形・重複・対応の誤りを返す */
export function analyzePlan(text) {
  const errors = [];
  const reqs = [];
  const acs = [];
  text.split(/\r?\n/).forEach((line, i) => {
    let m;
    if ((m = /^#{2,4}\s+([A-Z][A-Z0-9]*-REQ-\d{2,})(?=\s|$)/.exec(line))) {
      reqs.push({ id: m[1], line: i + 1 });
    }
    if ((m = /^\s*[-*]\s+([A-Z][A-Z0-9]*-AC-\d{2,}-\d+)\s*[:：]/.exec(line))) {
      acs.push({ id: m[1], line: i + 1 });
    }
  });

  for (const b of malformedIds(text)) errors.push(`plan ${b.line} 行: ID の形が違います: ${b.id}`);
  for (const list of [reqs, acs]) {
    const seen = new Map();
    for (const d of list) {
      if (seen.has(d.id)) {
        errors.push(`plan ${d.line} 行: ${d.id} が重複しています（最初は ${seen.get(d.id)} 行）`);
      } else seen.set(d.id, d.line);
    }
  }
  const reqOfAc = (ac) => ac.replace(/-AC-(\d+)-\d+$/, '-REQ-$1');
  const reqIds = new Set(reqs.map((r) => r.id));
  for (const r of reqs) {
    if (!acs.some((a) => reqOfAc(a.id) === r.id))
      errors.push(`plan: ${r.id} に受入基準がありません`);
  }
  for (const a of acs) {
    if (!reqIds.has(reqOfAc(a.id))) {
      errors.push(`plan ${a.line} 行: ${a.id} の要求（${reqOfAc(a.id)}）がありません`);
    }
  }
  return { errors, reqs: [...reqIds], acs: [...new Set(acs.map((a) => a.id))] };
}

export const featureOf = (id) => id.split('-')[0];

/** テストの名前に入っている [ID] を取り出す */
export function bracketIds(name) {
  return [...name.matchAll(/\[([A-Z][A-Z0-9]*-[A-Z0-9-]+)\]/g)].map((m) => m[1]);
}

export const isTcId = (id) => /^[A-Z][A-Z0-9]*-TC-\d{2,}$/.test(id);

// ---------------------------------------------------------------- テストのファイル

/** テストのファイルか（テストだけのコミットに入れてよいもの） */
export function isTestFile(file) {
  return /^app\/(?:src\/.+\.(?:test|spec)\.[cm]?[jt]sx?|tests\/.+|e2e\/.+)$/.test(file);
}

/** Vitest で実行するテストのファイルか */
export function isUnitTestFile(file) {
  return /^app\/(?:src|tests)\/.+\.test\.[cm]?[jt]sx?$/.test(file);
}

/** diff の追加された行から、テストの名前の ID を取り出す */
export function addedIds(diff) {
  const tcs = new Set();
  const bugs = new Set();
  for (const line of diff.split(/\r?\n/)) {
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    for (const id of bracketIds(line)) {
      if (isTcId(id)) tcs.add(id);
      if (/^BUG-\d+$/.test(id)) bugs.add(id);
    }
  }
  return { tcs: [...tcs], bugs: [...bugs] };
}

// ---------------------------------------------------------------- JUnit XML

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

/** Vitest の JUnit XML から、テストごとの名前と結果（passed・failed・skipped）を取り出す */
export function parseJunit(xml) {
  const cases = [];
  const re = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(xml))) {
    const attr = (k) => decode((new RegExp(`\\b${k}="([^"]*)"`).exec(m[1]) || [])[1] || '');
    const body = m[2] || '';
    const status = /<(?:failure|error)\b/.test(body)
      ? 'failed'
      : /<skipped\b/.test(body)
        ? 'skipped'
        : 'passed';
    cases.push({ name: attr('name'), file: attr('classname'), status });
  }
  return cases;
}

export function readJunit(file) {
  return fs.existsSync(file) ? parseJunit(fs.readFileSync(file, 'utf8')) : null;
}

/** 名前に [id] を含むテスト */
export const casesWith = (cases, id) => cases.filter((c) => bracketIds(c.name).includes(id));

// ---------------------------------------------------------------- 結果の表示

/** 指摘を集め、最後に表示して終了コードを決める。GitHub Actions では注釈と Summary にも出す */
export function createReport(title) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const gha = process.env.GITHUB_ACTIONS === 'true';
  return {
    error: (m) => errors.push(m),
    warn: (m) => warnings.push(m),
    note: (m) => notes.push(m),
    get errorCount() {
      return errors.length;
    },
    finish() {
      const lines = [`## ${title}`, ''];
      for (const n of notes) lines.push(`- ${n}`);
      for (const w of warnings) lines.push(`- ⚠️ ${w}`);
      for (const e of errors) lines.push(`- ❌ ${e}`);
      lines.push('', errors.length ? `**不合格**（${errors.length} 件）` : '**合格**');
      if (gha) {
        for (const w of warnings) console.log(`::warning title=${title}::${w}`);
        for (const e of errors) console.log(`::error title=${title}::${e}`);
        if (process.env.GITHUB_STEP_SUMMARY) {
          fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n\n`);
        }
      }
      console.log(lines.join('\n'));
      process.exitCode = errors.length ? 1 : 0;
    },
  };
}

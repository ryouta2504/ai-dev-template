// RED: テストだけのコミット（件名 test(...)）で、その PR の TC がすべて「アサーションで」失敗するかを確かめる
//
//   1. PR の中に、テストだけのコミットがある（function・fix・hotfix）
//   2. そのコミットの時点でテストを実行すると、そこで追加した TC がすべて失敗する
//      （テストが 1 件も実行されないもの＝読み込みのエラーなどは、アサーションまで届いていないので不合格）
//      実装が先に入っていれば、ここでテストが通ってしまうので見つかる
//   3. 警告を出す（不合格にはしない。人が確かめる）
//      - テストだけのコミットに、テスト以外のファイルがある（アサーションまで届かせるための雛形など）
//      - テストより前のコミットが製品コードを変えている
//      - テストだけのコミットより後で、テストのファイルが変わっている
//
// 使い方（ローカル）: node .github/scripts/red.mjs [--branch <名前>] [--base <ブランチかコミット>] [--head <コミット>]
// CI では HEAD_REF・BASE_SHA・HEAD_SHA・IS_DRAFT の環境変数を使う。app/node_modules を先に入れておく
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  addedIds,
  casesWith,
  classifyBranch,
  createReport,
  git,
  isTestFile,
  isUnitTestFile,
  parseArgs,
  readJunit,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const root = git(['rev-parse', '--show-toplevel']);
const branch = args.branch || process.env.HEAD_REF || git(['rev-parse', '--abbrev-ref', 'HEAD']);
const draft = (args.draft || process.env.IS_DRAFT) === 'true';
const info = classifyBranch(branch);
const report = createReport(`RED（${branch}）`);

const TEST_SUBJECT = /^test(?:\([^)]*\))?!?:/;

function defaultBase() {
  if (args.base || process.env.BASE_SHA) return args.base || process.env.BASE_SHA;
  if (info.kind === 'hotfix') return 'origin/main';
  const releases = git(['branch', '-r', '--list', 'origin/release/*'])
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return releases.length === 1 ? releases[0] : '';
}

const filesOf = (sha) =>
  git(['diff-tree', '--no-commit-id', '--name-only', '-r', sha]).split('\n').filter(Boolean);

/** テストだけのコミットの時点で、そのテストのファイルを実行し、テストの結果を返す */
function runTestsAt(sha, testFiles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'red-'));
  try {
    git(['worktree', 'add', '--detach', dir, sha], { cwd: root });
    // 道具はテストだけのコミットでは変わらないので、今の app/node_modules を使う
    const modules = path.join(dir, 'app/node_modules');
    let exists = false;
    try {
      fs.lstatSync(modules);
      exists = true;
    } catch {
      /* ない */
    }
    if (!exists) fs.symlinkSync(path.join(root, 'app/node_modules'), modules, 'dir');
    const xml = path.join(dir, 'red-junit.xml');
    const files = testFiles.map((f) => f.replace(/^app\//, ''));
    const r = spawnSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['vitest', 'run', '--reporter=junit', `--outputFile=${xml}`, ...files],
      { cwd: path.join(dir, 'app'), encoding: 'utf8', timeout: 10 * 60 * 1000 },
    );
    const cases = readJunit(xml);
    if (!cases)
      report.error(`テストを実行できませんでした:\n${(r.stderr || r.stdout).slice(-2000)}`);
    return cases || [];
  } finally {
    try {
      git(['worktree', 'remove', '--force', dir], { cwd: root });
    } catch {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

function main() {
  if (!['function', 'fix', 'hotfix'].includes(info.kind)) {
    report.note('function・fix・hotfix のブランチではないので、確かめません');
    return;
  }
  const base = defaultBase();
  const head = args.head || process.env.HEAD_SHA || 'HEAD';
  if (!base) {
    report.error('比べる元が分かりません（ローカルでは --base <ブランチ> を付ける）');
    return;
  }
  const mergeBase = git(['merge-base', base, head]);
  const commits = git([
    'log',
    '--reverse',
    '--no-merges',
    '--format=%H%x09%s',
    `${mergeBase}..${head}`,
  ])
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [sha, ...s] = l.split('\t');
      return { sha, subject: s.join('\t') };
    });

  const idx = commits.findIndex((c) => TEST_SUBJECT.test(c.subject));
  if (idx < 0) {
    if (draft)
      report.note('Draft で、まだテストだけのコミットがないので、確かめません（設計の段階）');
    else report.error('テストだけのコミット（件名 test(...): …）がありません');
    return;
  }
  const testCommit = commits[idx];
  const short = testCommit.sha.slice(0, 7);
  report.note(`テストだけのコミット: ${short} ${testCommit.subject}`);

  // 3. の警告（雛形・前のコミットの製品コード）
  const changed = filesOf(testCommit.sha);
  const notTest = changed.filter((f) => !isTestFile(f));
  if (notTest.length) {
    report.warn(
      `テストだけのコミットに、テスト以外のファイルがあります。中身のない雛形か、人が確かめてください: ${notTest.join(', ')}`,
    );
  }
  for (const c of commits.slice(0, idx)) {
    const product = filesOf(c.sha).filter((f) => f.startsWith('app/') && !isTestFile(f));
    if (product.length) {
      report.warn(
        `テストより前のコミット ${c.sha.slice(0, 7)} が製品コードを変えています: ${product.join(', ')}`,
      );
    }
  }

  // 2. 追加した TC がすべて失敗するか
  const { tcs, bugs } = addedIds(git(['show', '--format=', '-U0', testCommit.sha]));
  if (!tcs.length) report.error('テストだけのコミットに、TC の ID を名前に持つテストがありません');
  if (info.bug && !bugs.includes(info.bug)) {
    report.error(`回帰テストの名前に [${info.bug}] がありません`);
  }
  const unitFiles = changed.filter(isUnitTestFile);
  if (tcs.length && unitFiles.length) {
    const cases = runTestsAt(testCommit.sha, unitFiles);
    for (const id of tcs) {
      const hits = casesWith(cases, id);
      if (!hits.length) {
        report.error(
          `${id} が実行されませんでした（読み込みのエラーなどで、アサーションまで届いていない）`,
        );
      } else if (hits.some((c) => c.status === 'passed')) {
        report.error(`${id} が、実装の前に通っています`);
      } else if (hits.some((c) => c.status === 'skipped')) {
        report.error(`${id} が skip されています`);
      } else {
        report.note(`${id}: 失敗する（RED）`);
      }
    }
  } else if (tcs.length) {
    report.note('Vitest のテストのファイルがないので、実行はしません（E2E だけ）');
  }

  // 3. の警告（テストだけのコミットより後で、テストを変えていないか）
  const later = new Set();
  for (const c of commits.slice(idx + 1))
    for (const f of filesOf(c.sha)) if (isTestFile(f)) later.add(f);
  if (later.size) {
    report.warn(
      `テストだけのコミット（${short}）より後で、テストのファイルが変わっています。人が確かめてください: ${[...later].join(', ')}`,
    );
  }
}

main();
report.finish();

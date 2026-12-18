// TRACE: 要求 → 受入基準 → テストがそろい、テストが通っているかを確かめる
//
//   plan/vX.Y          plan の ID の形・重複、要求ごとの受入基準
//   function/<機能名>   上に加えて、設計書がすべての要求を参照し、すべての受入基準にテストがあって通っている
//   fix・hotfix/BUG-n   [BUG-n] を名前に含む回帰テストがあり、通っている
//   それ以外            確かめない
//
// 使い方（ローカル）: node .github/scripts/trace.mjs [--branch <名前>] [--base release/vX.Y] [--junit <パス>] [--draft]
// CI では HEAD_REF・BASE_REF・IS_DRAFT の環境変数を使う。先に app/ で npm run test を実行しておく
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzePlan,
  casesWith,
  classifyBranch,
  createReport,
  featureOf,
  git,
  bracketIds,
  isTcId,
  malformedIds,
  parseArgs,
  readJunit,
  versionFromBase,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const root = git(['rev-parse', '--show-toplevel']);
const branch = args.branch || process.env.HEAD_REF || git(['rev-parse', '--abbrev-ref', 'HEAD']);
const draft = (args.draft || process.env.IS_DRAFT) === 'true';
const junitPath = path.resolve(root, args.junit || 'app/reports/junit.xml');
const info = classifyBranch(branch);
const report = createReport(`TRACE（${branch}）`);
const rel = (p) => path.relative(root, p);

/** ローカルで --base がないときは、リモートの release/* が 1 つだけならそれを使う */
function defaultBase() {
  if (args.base || process.env.BASE_REF) return args.base || process.env.BASE_REF;
  if (info.kind === 'hotfix') return 'main';
  const releases = git(['branch', '-r', '--list', 'origin/release/*'])
    .split('\n')
    .map((s) => s.trim().replace(/^origin\//, ''))
    .filter(Boolean);
  return releases.length === 1 ? releases[0] : '';
}

function readPlan(version) {
  const file = path.join(root, 'docs/releases', `v${version}`, 'plan.md');
  if (!fs.existsSync(file)) {
    report.error(`plan がありません: ${rel(file)}`);
    return null;
  }
  report.note(`plan: ${rel(file)}`);
  return analyzePlan(fs.readFileSync(file, 'utf8'));
}

function loadCases() {
  const cases = readJunit(junitPath);
  if (!cases)
    report.error(
      `テストの結果がありません: ${rel(junitPath)}（先に app/ で npm run test を実行する）`,
    );
  return cases;
}

/** ID のあるテストが、TC の ID も持ち、通っているか */
function checkCases(cases, id, what) {
  const hits = casesWith(cases, id);
  if (!hits.length) {
    report.error(`${id} のテストがありません（テスト名に [${id}] を入れる）${what}`);
    return;
  }
  for (const c of hits) {
    if (!bracketIds(c.name).some(isTcId))
      report.error(`TC の ID がないテスト: "${c.name}"（${c.file}）`);
    if (c.status !== 'passed')
      report.error(`${id} のテストが通っていません（${c.status}）: "${c.name}"`);
  }
  report.note(`${id}: テスト ${hits.length} 件`);
}

if (info.kind === 'other') {
  report.note('plan・function・fix・hotfix のブランチではないので、確かめません');
} else if (info.kind === 'plan') {
  const plan = readPlan(info.version);
  if (plan) {
    plan.errors.forEach(report.error);
    report.note(`要求 ${plan.reqs.length} 件・受入基準 ${plan.acs.length} 件`);
  }
} else if (info.kind === 'function') {
  const { name, feature } = info;
  if (!info.validName) report.error(`機能の名前は小文字の英字と数字だけにします: function/${name}`);
  const base = defaultBase();
  const version = versionFromBase(base);
  if (!version)
    report.error(
      `宛先が release/vX.Y ではありません: "${base}"（ローカルでは --base release/vX.Y を付ける）`,
    );

  const plan = version ? readPlan(version) : null;
  const reqs = plan ? plan.reqs.filter((id) => featureOf(id) === feature) : [];
  const acs = plan ? plan.acs.filter((id) => featureOf(id) === feature) : [];
  if (plan) {
    plan.errors.filter((e) => e.includes(`${feature}-`)).forEach(report.error);
    if (!reqs.length) report.error(`plan に ${feature} の要求がありません`);
  }

  const designFile = path.join(root, 'docs/functions', name, 'design.md');
  if (!fs.existsSync(designFile)) {
    report.error(`設計書がありません: ${rel(designFile)}`);
  } else {
    const design = fs.readFileSync(designFile, 'utf8');
    for (const b of malformedIds(design))
      report.error(`設計書 ${b.line} 行: ID の形が違います: ${b.id}`);
    for (const id of reqs) {
      if (!new RegExp(`\\b${id}\\b`).test(design))
        report.error(`設計書が ${id} を参照していません`);
    }
    if (!/\b[A-Z][A-Z0-9]*-DES-\d{2,}\b/.test(design)) report.error('設計書に DES がありません');
  }

  const cases = fs.existsSync(junitPath) ? readJunit(junitPath) : null;
  const hasFeatureTests = cases?.some((c) =>
    bracketIds(c.name).some((id) => featureOf(id) === feature),
  );
  if (draft && !hasFeatureTests) {
    report.note('Draft で、まだテストがないので、テストの確かめはしません（設計の段階）');
  } else {
    const all = cases || loadCases();
    if (all) for (const id of acs) checkCases(all, id, '');
  }
} else {
  // fix・hotfix
  const cases = loadCases();
  if (cases) checkCases(cases, info.bug, '（回帰テスト）');
}

report.finish();

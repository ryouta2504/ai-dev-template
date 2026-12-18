import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBranch,
  versionFromBase,
  parseArgs,
  analyzePlan,
  malformedIds,
  isTestFile,
  isUnitTestFile,
  addedIds,
  parseJunit,
  casesWith,
} from './lib.mjs';

test('classifyBranch: plan/v1.2 は plan と version', () => {
  assert.deepEqual(classifyBranch('plan/v1.2'), { kind: 'plan', version: '1.2' });
});

test('classifyBranch: function/login は function・LOGIN・validName true', () => {
  const r = classifyBranch('function/login');
  assert.equal(r.kind, 'function');
  assert.equal(r.feature, 'LOGIN');
  assert.equal(r.validName, true);
});

test('classifyBranch: function/user-profile は validName false', () => {
  const r = classifyBranch('function/user-profile');
  assert.equal(r.kind, 'function');
  assert.equal(r.validName, false);
});

test('classifyBranch: fix と hotfix は bug の ID を取る', () => {
  assert.deepEqual(classifyBranch('fix/BUG-12'), { kind: 'fix', bug: 'BUG-12' });
  assert.deepEqual(classifyBranch('hotfix/BUG-3'), { kind: 'hotfix', bug: 'BUG-3' });
});

test('classifyBranch: 他は other', () => {
  for (const b of ['fix/bug-3', 'chore/x', 'release/v1.2']) {
    assert.deepEqual(classifyBranch(b), { kind: 'other' }, b);
  }
});

test('versionFromBase: release のブランチから版を取る', () => {
  assert.equal(versionFromBase('release/v1.2'), '1.2');
  assert.equal(versionFromBase('origin/release/v10.0'), '10.0');
});

test('versionFromBase: main と undefined は null', () => {
  assert.equal(versionFromBase('main'), null);
  assert.equal(versionFromBase(undefined), null);
});

test('parseArgs: --branch の値を読む', () => {
  assert.equal(parseArgs(['--branch', 'function/login']).branch, 'function/login');
});

test('parseArgs: 値のない --draft は true の文字列', () => {
  const r = parseArgs(['--draft', '--branch', 'x']);
  assert.equal(r.draft, 'true');
  assert.equal(r.branch, 'x');
  assert.equal(parseArgs(['--draft']).draft, 'true');
});

const goodPlan = [
  '# plan',
  '## LOGIN-REQ-01 ログインできる',
  '- LOGIN-AC-01-1: 正しい情報で入れる',
  '- LOGIN-AC-01-2: 誤りなら拒否する',
  '## LOGIN-REQ-02 ログアウトできる',
  '- LOGIN-AC-02-1: 出られる',
].join('\n');

test('analyzePlan: 正しい plan は errors が空で reqs と acs が取れる', () => {
  const r = analyzePlan(goodPlan);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.reqs, ['LOGIN-REQ-01', 'LOGIN-REQ-02']);
  assert.deepEqual(r.acs, ['LOGIN-AC-01-1', 'LOGIN-AC-01-2', 'LOGIN-AC-02-1']);
});

test('analyzePlan: 受入基準のない要求は誤り', () => {
  const r = analyzePlan('## LOGIN-REQ-01 a\n');
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /LOGIN-REQ-01/);
});

test('analyzePlan: 要求のない受入基準は誤り', () => {
  const r = analyzePlan('- LOGIN-AC-05-1: a\n');
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /LOGIN-AC-05-1/);
});

test('analyzePlan: REQ と AC の重複は 2 件の誤り', () => {
  const text = [
    '## LOGIN-REQ-01 a',
    '- LOGIN-AC-01-1: x',
    '- LOGIN-AC-01-1: y',
    '## LOGIN-REQ-01 b',
  ].join('\n');
  const r = analyzePlan(text);
  assert.equal(r.errors.length, 2);
  assert.ok(r.errors.every((e) => e.includes('重複')));
});

test('analyzePlan: 形の違う ID は 3 件の誤り', () => {
  const text = [goodPlan, 'LOGIN-REQ-1 と LOGIN-AC-01 と LOGIN-TC-3'].join('\n');
  const r = analyzePlan(text);
  assert.equal(r.errors.length, 3);
  assert.match(r.errors.join('\n'), /LOGIN-REQ-1/);
  assert.match(r.errors.join('\n'), /LOGIN-AC-01(?!-)/);
  assert.match(r.errors.join('\n'), /LOGIN-TC-3/);
});

test('malformedIds: 正しい形の ID は誤りにならない', () => {
  const text = 'LOGIN-REQ-01 LOGIN-DES-01 LOGIN-TC-01 LOGIN-TC-02 LOGIN-TC-03';
  assert.deepEqual(malformedIds(text), []);
});

test('isTestFile: テストのファイルの区別', () => {
  assert.equal(isTestFile('app/src/login/login.test.ts'), true);
  assert.equal(isTestFile('app/tests/setup.ts'), true);
  assert.equal(isTestFile('app/e2e/login/login.spec.ts'), true);
  assert.equal(isTestFile('app/src/login/login.ts'), false);
  assert.equal(isTestFile('docs/03_test/login.md'), false);
});

test('isUnitTestFile: Vitest で実行するものだけ true', () => {
  assert.equal(isUnitTestFile('app/src/login/login.test.ts'), true);
  assert.equal(isUnitTestFile('app/tests/foo.test.ts'), true);
  assert.equal(isUnitTestFile('app/tests/setup.ts'), false);
  assert.equal(isUnitTestFile('app/e2e/login/login.spec.ts'), false);
  assert.equal(isUnitTestFile('app/src/login/login.ts'), false);
});

test('addedIds: 「+」の行だけから TC と BUG を取る', () => {
  const diff = [
    '+++ b/app/src/a.test.ts',
    '--- a/app/src/a.test.ts',
    "+it('[LOGIN-TC-01] a', () => {})",
    "-it('[LOGIN-TC-02] b', () => {})",
    " it('[LOGIN-TC-03] c', () => {})",
    "+it('[BUG-7] d', () => {})",
    '++[LOGIN-TC-04]',
    '+++ [LOGIN-TC-05]',
  ].join('\n');
  const r = addedIds(diff);
  assert.deepEqual(r.tcs, ['LOGIN-TC-01', 'LOGIN-TC-04']);
  assert.deepEqual(r.bugs, ['BUG-7']);
});

test('parseJunit: passed・failed・skipped・自己終了と文字の復元', () => {
  const xml = `<testsuites><testsuite>
<testcase classname="app/src/a.test.ts" name="[LOGIN-TC-01] ok &quot;q&quot; &amp; r" time="0.1"></testcase>
<testcase classname="app/src/a.test.ts" name="[LOGIN-TC-02] ng"><failure message="x">boom</failure></testcase>
<testcase classname="app/src/a.test.ts" name="[LOGIN-TC-03] sk"><skipped/></testcase>
<testcase classname="app/src/a.test.ts" name="[LOGIN-TC-04] self" time="0"/>
</testsuite></testsuites>`;
  const cases = parseJunit(xml);
  assert.equal(cases.length, 4);
  assert.deepEqual(
    cases.map((c) => c.status),
    ['passed', 'failed', 'skipped', 'passed'],
  );
  assert.equal(cases[0].name, '[LOGIN-TC-01] ok "q" & r');
  assert.equal(cases[0].file, 'app/src/a.test.ts');
});

test('casesWith: ID の一部では一致しない', () => {
  const cases = [
    { name: '[LOGIN-AC-01-1] a', file: 'f', status: 'passed' },
    { name: '[LOGIN-TC-01] b', file: 'f', status: 'passed' },
  ];
  assert.equal(casesWith(cases, 'LOGIN-AC-01-1').length, 1);
  assert.equal(casesWith(cases, 'LOGIN-AC-01').length, 0);
  assert.equal(casesWith(cases, 'LOGIN-TC-01').length, 1);
});

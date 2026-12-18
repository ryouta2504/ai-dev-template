// PreToolUse（Bash）
// 取り返しがつかないか、明らかに手順の外の git 操作だけを止める。コマンドの名前で判定し、細かい解析はしない
//   - main・release/* への直接のコミットと push
//   - force push
//   - PR のマージ
import { execFileSync } from 'node:child_process';
import { readInput, block } from './lib.mjs';

const input = await readInput();
const command = String(input.tool_input?.command || '');
const PROTECTED = /^(main|release\/.+)$/;

function currentBranch() {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: input.cwd || process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

const NEXT_BRANCH =
  '作業用のブランチ（function/・fix/・hotfix/・plan/）を切って、PR を出してください（.claude/skills/git-workflow/SKILL.md）';

if (/\bgh\s+pr\s+merge\b/.test(command)) {
  block('PR のマージは人が行います', 'PR の URL と、人に見てほしい点を報告して止まってください');
}

for (const m of command.matchAll(/\bgit\s+push\b([^;&|\n]*)/g)) {
  const args = m[1];
  if (/(^|\s)(--force\S*|-f)(\s|$)/.test(args) || /(^|\s)\+\S/.test(args)) {
    block('force push は禁止です', '履歴を書き換えずに、新しいコミットを積んでください');
  }
  const targets = args
    .split(/\s+/)
    .filter((a) => a && !a.startsWith('-'))
    .slice(1) // 先頭はリモート名
    .map((ref) =>
      ref
        .split(':')
        .pop()
        .replace(/^refs\/heads\//, ''),
    );
  const pushesProtected = targets.length
    ? targets.some((t) => PROTECTED.test(t))
    : PROTECTED.test(currentBranch());
  if (pushesProtected) {
    block('main・release/* へ直接 push することはできません', NEXT_BRANCH);
  }
}

if (/\bgit\s+commit\b/.test(command)) {
  const branch = currentBranch();
  if (PROTECTED.test(branch)) {
    block(`保護されたブランチ（${branch}）に直接コミットすることはできません`, NEXT_BRANCH);
  }
}

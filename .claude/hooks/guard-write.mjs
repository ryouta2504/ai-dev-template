// PreToolUse（Write / Edit / MultiEdit / NotebookEdit）
// PM（メインのセッション）は製品コードとテストのファイルを書けない。パスだけで判定する
import { readInput, block, isMainSession, toRel, projectRoot } from './lib.mjs';

const input = await readInput();
if (!isMainSession(input)) process.exit(0);

const file = input.tool_input?.file_path || input.tool_input?.notebook_path;
if (!file) process.exit(0);
const rel = toRel(projectRoot(), file);
if (!rel) process.exit(0);

const isProductOrTest = /^app\/(src|tests|e2e)\//.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel);

if (isProductOrTest) {
  block(
    `PM は製品コードとテストを書けません: ${rel}`,
    'タスク票を作り、テストは test-designer、実装は implementer に任せてください（.claude/skills/pm/SKILL.md）',
  );
}

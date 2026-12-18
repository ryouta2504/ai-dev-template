// フックの共通処理
import path from 'node:path';

/** 標準入力の JSON を読む */
export async function readInput() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  try {
    return JSON.parse(data || '{}');
  } catch {
    return {};
  }
}

/** 止める（exit 2。stderr の内容が Claude に伝わる） */
export function block(reason, next) {
  process.stderr.write(`[BLOCKED] ${reason}\n${next ? `次の手順: ${next}\n` : ''}`);
  process.exit(2);
}

/** メインのセッション（PM）からの呼び出しか。部下（サブエージェント）の中では agent_id が付く */
export function isMainSession(input) {
  return !input.agent_id && !input.agent_type;
}

/** プロジェクトのルートからの相対パス（ルートの外なら null） */
export function toRel(root, file) {
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : rel;
}

export const projectRoot = () => process.env.CLAUDE_PROJECT_DIR || process.cwd();

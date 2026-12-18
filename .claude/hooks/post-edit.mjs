// PostToolUse（Write / Edit / MultiEdit）
// app/ の中で編集したファイルに Prettier と ESLint（HTML は html-validate）をかけ、指摘を AI に返す。止めない
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readInput, toRel, projectRoot } from './lib.mjs';

const input = await readInput();
const root = path.join(projectRoot(), 'app'); // 道具と設定は app/ にある
const file = input.tool_input?.file_path;
const rel = file ? toRel(root, file) : null;
if (!rel || rel.startsWith('node_modules/') || !fs.existsSync(path.join(root, rel)))
  process.exit(0);

const bin = (name) => {
  const p = path.join(root, 'node_modules', '.bin', name);
  return fs.existsSync(p) ? p : null;
};
const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 45000 });

const messages = [];

const prettier = bin('prettier');
if (prettier && /\.(ts|tsx|js|jsx|mjs|cjs|css|html|json)$/.test(rel)) {
  const r = run(prettier, ['--write', '--log-level', 'warn', rel]);
  if (r.status) messages.push(`Prettier:\n${(r.stderr || r.stdout).trim()}`);
}

const eslint = bin('eslint');
if (eslint && /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(rel)) {
  const r = run(eslint, ['--format', 'stylish', rel]);
  if (r.status) messages.push(`ESLint:\n${r.stdout.trim().split('\n').slice(0, 20).join('\n')}`);
}

const htmlValidate = bin('html-validate');
if (htmlValidate && /\.html$/.test(rel)) {
  const r = run(htmlValidate, [rel]);
  if (r.status)
    messages.push(`html-validate:\n${r.stdout.trim().split('\n').slice(0, 20).join('\n')}`);
}

if (messages.length) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: `${rel} に lint の指摘があります。直してください。\n${messages.join('\n\n')}`,
      },
    }),
  );
}

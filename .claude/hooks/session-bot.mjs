// SessionStart: bot の設定（docs/github-app-bot.md）があれば、このセッションの git と gh を bot の名前で動かす
// 環境変数を CLAUDE_ENV_FILE に書くので、効くのはこのセッションの Bash だけ。人のターミナルは変えない
// 設定がなければ何もしない（人のアカウントのまま）
import fs from 'node:fs';
import path from 'node:path';
import { readBotConfig } from '../bot/token.mjs';

const envFile = process.env.CLAUDE_ENV_FILE;
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const cfg = readBotConfig();
if (!envFile || !cfg) process.exit(0);

const q = (s) => `'${String(s).replaceAll("'", `'\\''`)}'`;
const name = `${cfg.slug}[bot]`;
const email = `${cfg.bot_user_id}+${name}@users.noreply.github.com`;
const bot = path.join(root, '.claude/bot');

const lines = [
  `export PATH=${q(path.join(bot, 'bin'))}:"$PATH"`,
  // 人の credential helper を外し、bot のものだけにする（git の設定ファイルは変えない）
  'export GIT_CONFIG_COUNT=2',
  'export GIT_CONFIG_KEY_0=credential.https://github.com.helper',
  "export GIT_CONFIG_VALUE_0=''",
  'export GIT_CONFIG_KEY_1=credential.https://github.com.helper',
  `export GIT_CONFIG_VALUE_1=${q(`!node "${path.join(bot, 'git-credential.mjs')}"`)}`,
  `export GIT_AUTHOR_NAME=${q(name)} GIT_COMMITTER_NAME=${q(name)}`,
  `export GIT_AUTHOR_EMAIL=${q(email)} GIT_COMMITTER_EMAIL=${q(email)}`,
];
fs.appendFileSync(envFile, lines.join('\n') + '\n');
console.log(`git と gh を bot（${name}）の名前で動かします`);

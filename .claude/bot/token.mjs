// AI 用の bot（GitHub App）の、このリポジトリだけに使えるトークンを作って出力する
// 設定: ~/.config/ai-dev-bot/（AI_DEV_BOT_DIR で変えられる）の app.json（app_id）と key.pem
// トークンは 1 時間で切れる。残りが 5 分を切るまでは、同じ場所の token.json の控えを使う
// 手順は docs/github-app-bot.md
import { createSign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const botDir = process.env.AI_DEV_BOT_DIR || path.join(os.homedir(), '.config/ai-dev-bot');

export function readBotConfig() {
  const file = path.join(botDir, 'app.json');
  if (!fs.existsSync(file) || !fs.existsSync(path.join(botDir, 'key.pem'))) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function repoOf(cwd) {
  const url = execFileSync('git', ['remote', 'get-url', 'origin'], {
    cwd,
    encoding: 'utf8',
  }).trim();
  const m = url.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  if (!m) throw new Error(`origin が GitHub のリポジトリではありません: ${url}`);
  return { owner: m[1], name: m[2] };
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function appJwt(appId) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(appId) }));
  const key = fs.readFileSync(path.join(botDir, 'key.pem'), 'utf8');
  const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(key);
  return `${head}.${body}.${b64url(sig)}`;
}

async function api(method, url, jwt, body) {
  const res = await fetch(`https://api.github.com${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${jwt}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function getToken(cwd = process.cwd()) {
  const cfg = readBotConfig();
  if (!cfg) throw new Error(`bot の設定がありません: ${botDir}/app.json, key.pem`);
  const repo = repoOf(cwd);
  const full = `${repo.owner}/${repo.name}`;

  const cacheFile = path.join(botDir, 'token.json');
  if (fs.existsSync(cacheFile)) {
    const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    if (c.repo === full && Date.parse(c.expires_at) - Date.now() > 5 * 60 * 1000) return c.token;
  }

  const jwt = appJwt(cfg.app_id);
  const inst = await api('GET', `/repos/${full}/installation`, jwt);
  const tok = await api('POST', `/app/installations/${inst.id}/access_tokens`, jwt, {
    repositories: [repo.name],
  });
  fs.writeFileSync(
    cacheFile,
    JSON.stringify({
      repo: full,
      token: tok.token,
      expires_at: tok.expires_at,
    }),
    {
      mode: 0o600,
    },
  );
  return tok.token;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    process.stdout.write(await getToken());
  } catch (e) {
    console.error(`bot のトークンを作れません: ${e.message}`);
    process.exit(1);
  }
}

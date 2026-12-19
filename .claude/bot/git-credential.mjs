// git の credential helper。github.com への push に、bot のトークンを渡す
// session-bot.mjs が、Claude Code のセッションの中でだけ登録する（人のターミナルの git は変えない）
import { getToken } from './token.mjs';

if (process.argv[2] !== 'get') process.exit(0);

let input = '';
for await (const chunk of process.stdin) input += chunk;
if (!/^host=github\.com$/m.test(input)) process.exit(0);

try {
  const token = await getToken();
  process.stdout.write(`username=x-access-token\npassword=${token}\n`);
} catch (e) {
  console.error(`bot のトークンを作れません: ${e.message}`);
  process.exit(1);
}

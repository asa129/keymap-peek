// 画面の確認用: .vil を開いてキーを押したあとの画面を、文字で標準出力に出す。
// 使い方: npm run frame -- <file.vil | file.keymap> [--columns 86] [--keys 1,right,left]
//   --columns  App に渡すターミナルの幅（既定 100）
//   --keys     順に押すキー。数字や文字はそのまま、right / left は矢印キー
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { render } from 'ink-testing-library';
import { App } from '../src/app.js';
import { parseKeymap } from '../src/parse.js';

const KEYS: Record<string, string> = { right: '\u001B[C', left: '\u001B[D' };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    columns: { type: 'string', default: '100' },
    keys: { type: 'string', default: '' },
  },
});

const [file] = positionals;
if (!file) {
  console.error('Usage: npm run frame -- <file.vil> [--columns 86] [--keys 1,right,left]');
  process.exit(1);
}

const keymap = parseKeymap(file, readFileSync(file, 'utf8'));
const { stdin, lastFrame, unmount } = render(<App keymap={keymap} columns={Number(values.columns)} />);

for (const key of values.keys.split(',').filter(Boolean)) {
  await delay(20);
  stdin.write(KEYS[key] ?? key);
}
await delay(20);

console.log(lastFrame());
unmount();

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const cli = new URL('../src/cli.tsx', import.meta.url).pathname;

function run(...args: string[]) {
  return spawnSync(process.execPath, ['--import', 'tsx', cli, ...args], { encoding: 'utf8' });
}

describe('CLI', () => {
  test('引数なしで起動すると、使い方を表示して 0 以外で終わる', () => {
    const result = run();
    expect(result.stderr).toContain('Usage: keymap-peek <file.vil>');
    expect(result.status).not.toBe(0);
  });

  test('対応していない uid の .vil を渡すと、uid を表示して 0 以外で終わる', () => {
    const sample = readFileSync(new URL('../samples/cornix-default-keymap.vil', import.meta.url), 'utf8');
    const dir = mkdtempSync(join(tmpdir(), 'keymap-peek-'));
    const file = join(dir, 'other.vil');
    writeFileSync(file, sample.replace('16882930253541522617', '123'));

    const result = run(file);
    expect(result.stdout).toContain('uid: 123');
    expect(result.status).not.toBe(0);
  });
});

/** 一時ディレクトリに `content` を書いたファイルを作り、そのパスを返す */
function fileWith(name: string, content: string): string {
  const file = join(mkdtempSync(join(tmpdir(), 'keymap-peek-')), name);
  writeFileSync(file, content);
  return file;
}

/** TUI を開かずに、標準エラー出力にメッセージを出して 0 以外で終わったことを確かめる */
function expectFailedBeforeTui(result: ReturnType<typeof run>, ...messages: string[]) {
  for (const message of messages) expect(result.stderr).toContain(message);
  expect(result.stdout).toBe('');
  expect(result.status).not.toBe(0);
}

describe('読み込めないファイルのエラー', () => {
  test('存在しないパスを渡すと、ファイルが見つからないことを表示する', () => {
    const missing = join(mkdtempSync(join(tmpdir(), 'keymap-peek-')), 'nothing.vil');
    expectFailedBeforeTui(run(missing), 'ファイルが見つかりません', missing);
  });

  test('JSON として読めないファイルを渡すと、.vil として読めないことを表示する', () => {
    const file = fileWith('broken.vil', '{"uid": 1, "layout": [');
    expectFailedBeforeTui(run(file), '.vil として読めません', 'JSON として読めません');
  });

  test('uid だけない JSON を渡すと、.vil として読めないことを表示する', () => {
    const file = fileWith('no-uid.vil', JSON.stringify({ version: 1, layout: [] }));
    expectFailedBeforeTui(run(file), '.vil として読めません', 'uid');
  });

  test('layout だけない JSON を渡すと、.vil として読めないことを表示する', () => {
    const file = fileWith('no-layout.vil', '{"version": 1, "uid": 16882930253541522617}');
    expectFailedBeforeTui(run(file), '.vil として読めません', 'layout');
  });

  test('layout が配列でない JSON を渡すと、.vil として読めないことを表示する', () => {
    const file = fileWith('bad-layout.vil', '{"uid": 16882930253541522617, "layout": "x"}');
    expectFailedBeforeTui(run(file), '.vil として読めません', 'layout');
  });
});

describe('読み込めない .keymap のエラー', () => {
  const sample = readFileSync(new URL('../samples/torabo-tsuki-lp.keymap', import.meta.url), 'utf8');

  test('keymap { ... } がないファイルを渡すと、.keymap として読めないことを表示する', () => {
    const file = fileWith('no-keymap.keymap', '/ {\n  combos { };\n};\n');
    expectFailedBeforeTui(run(file), '.keymap として読めません', 'keymap が見つかりません');
  });

  test('bindings の先頭に & で始まらない割り当てがあると、その書き方を含めて対応していないと表示する', () => {
    const file = fileWith('define-first.keymap', sample.replace('&kp ESC', 'MY_ESC'));
    expectFailedBeforeTui(run(file), '対応していない', 'MY_ESC');
  });

  test('bindings の途中に & で始まらない割り当てがあると、その書き方を含めて対応していないと表示する', () => {
    const file = fileWith('define-middle.keymap', sample.replace('&kp N1', 'HOME_N1'));
    expectFailedBeforeTui(run(file), '対応していない', 'HOME_N1');
  });

  test('1 レイヤーの割り当ての数が 66 でないと、対応していないキーボードと割り当ての数を表示する', () => {
    const file = fileWith('65-keys.keymap', sample.replace('&kp ESC', ''));
    expectFailedBeforeTui(run(file), '対応していないキーボード', '割り当ての数: 65');
  });
});

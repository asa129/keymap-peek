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

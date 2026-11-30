import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { render } from 'ink-testing-library';
import { afterEach, describe, expect, test } from 'vitest';
import { cleanup } from 'ink-testing-library';
import { App } from '../src/app.js';

const sample = readFileSync(new URL('../samples/cornix-default-keymap.vil', import.meta.url), 'utf8');
const CORNIX_UID = '16882930253541522617';

afterEach(() => cleanup());

/** `needle` を含む行を返す */
function lineWith(frame: string, needle: string): string {
  const line = frame.split('\n').find((l) => l.includes(needle));
  if (line === undefined) throw new Error(`"${needle}" を含む行がない:\n${frame}`);
  return line;
}

/** 行の中で、ラベルが左から `labels` の順に並んでいることを確かめる */
function expectInOrder(line: string, labels: string[]) {
  const positions = labels.map((l) => {
    const i = line.search(new RegExp(`(?<![A-Z0-9])${l}(?![A-Z0-9])`));
    expect(i, `"${l}" が行にない: ${line}`).toBeGreaterThanOrEqual(0);
    return i;
  });
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
}

describe('Cornix のレイヤー 0 を物理配置どおりに表示する', () => {
  test('1 段目は、左手が外側から、右手は内側から外側の順に並ぶ', () => {
    const { lastFrame } = render(<App source={sample} />);
    const row = lineWith(lastFrame()!, 'TAB');
    expectInOrder(row, ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'BSPA']);
  });

  test('3 段目の内側に、左右のエンコーダーの押し込みが並ぶ', () => {
    const { lastFrame } = render(<App source={sample} />);
    const row = lineWith(lastFrame()!, 'MUTE');
    expectInOrder(row, ['LSHI', 'Z', 'X', 'C', 'V', 'B', 'MUTE', 'BTN3', 'N', 'M', 'COMM', 'DOT', 'UP', 'SLAS']);
  });

  test('2 段目にはエンコーダーの押し込みが出ない', () => {
    const { lastFrame } = render(<App source={sample} />);
    const row = lineWith(lastFrame()!, 'CAPS');
    expect(row).not.toContain('BTN3');
    expectInOrder(row, ['CAPS', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'BSLA', 'ENTE']);
  });
});

describe('対応していないキーボード', () => {
  test('登録されていない uid なら、キーマップを描かずに uid を表示する', () => {
    const other = sample.replace(CORNIX_UID, '123');
    const { frames } = render(<App source={other} />);
    const output = frames.join('\n');
    expect(output).toContain('対応していないキーボード');
    expect(output).toContain('uid: 123');
    expect(output).not.toContain('TAB');
  });

  test('uid は桁が丸められずに比べられる（Cornix の uid と 1 違いは別物）', () => {
    const offByOne = sample.replace(CORNIX_UID, '16882930253541522618');
    const { frames } = render(<App source={offByOne} />);
    const output = frames.join('\n');
    expect(output).toContain('uid: 16882930253541522618');
    expect(output).toContain('対応していないキーボード');
  });
});

describe('終了', () => {
  test('q を押すと終了し、キー入力を待たなくなる', async () => {
    const { stdin } = render(<App source={sample} />);
    await delay(10);
    expect(stdin.listenerCount('readable')).toBeGreaterThan(0);
    stdin.write('q');
    await delay(10);
    expect(stdin.listenerCount('readable')).toBe(0);
  });

  test('q 以外のキーでは終了しない', async () => {
    const { stdin } = render(<App source={sample} />);
    await delay(10);
    stdin.write('x');
    await delay(10);
    expect(stdin.listenerCount('readable')).toBeGreaterThan(0);
  });
});

import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { cleanup, render as renderInk } from 'ink-testing-library';
import { afterEach, describe, expect, test } from 'vitest';
import { App } from '../src/app.js';
import { parseVil } from '../src/keymap.js';

const sample = readFileSync(new URL('../samples/cornix-default-keymap.vil', import.meta.url), 'utf8');
const CORNIX_UID = '16882930253541522617';

afterEach(() => cleanup());

/** `.vil` の中身を読み込み、指定した幅のターミナルとして画面コンポーネントを描画する */
function renderVil(source: string, columns = 100) {
  return renderInk(<App keymap={parseVil(source)} columns={columns} />);
}

/** `needle` を含む行を返す */
function lineWith(frame: string, needle: string): string {
  const line = frame.split('\n').find((l) => l.includes(needle));
  if (line === undefined) throw new Error(`"${needle}" を含む行がない:\n${frame}`);
  return line;
}

/** 行の中で、ラベルが左から `labels` の順に並んでいることを確かめる */
function expectInOrder(line: string, labels: string[]) {
  const cells = [...line.matchAll(/│([^│]+)│/g)].map((m) => ({ text: m[1]!.trim(), at: m.index }));
  const positions = labels.map((l) => {
    const cell = cells.find((c) => c.text === l);
    expect(cell, `"${l}" のキーが行にない: ${line}`).toBeDefined();
    return cell!.at;
  });
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
}

/** 下段が `lower` のキーを探し、上段と下段の文字を返す */
function keyWithLower(frame: string, lower: string): { upper: string; lower: string } {
  const lines = frame.split('\n');
  for (let i = 1; i < lines.length; i++) {
    for (const m of lines[i]!.matchAll(/│([^│]+)│/g)) {
      if (m[1]!.trim() !== lower) continue;
      const upper = lines[i - 1]!.slice(m.index + 1, m.index + 1 + m[1]!.length);
      return { upper: upper.trim(), lower };
    }
  }
  throw new Error(`下段が "${lower}" のキーがない:\n${frame}`);
}

/** サンプルのレイヤー 0 で、キーコードを書き換えた `.vil` を作る */
function withKeys(replacements: Record<string, string>): string {
  let source = sample;
  for (const [from, to] of Object.entries(replacements)) {
    source = source.replace(`"${from}"`, `"${to}"`);
  }
  return source;
}

describe('Cornix のレイヤー 0 を物理配置どおりに表示する', () => {
  test('1 段目は、左手が外側から、右手は内側から外側の順に並ぶ', () => {
    const { lastFrame } = renderVil(sample);
    const row = lineWith(lastFrame()!, 'Tab');
    expectInOrder(row, ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Bspc']);
  });

  test('3 段目の内側に、左右のエンコーダーの押し込みが並ぶ', () => {
    const { lastFrame } = renderVil(sample);
    const row = lineWith(lastFrame()!, 'Mute');
    expectInOrder(row, ['Sft', 'Z', 'X', 'C', 'V', 'B', 'Mute', 'Btn3', 'N', 'M', ',', '.', '↑', '/']);
  });

  test('2 段目にはエンコーダーの押し込みが出ない', () => {
    const { lastFrame } = renderVil(sample);
    const row = lineWith(lastFrame()!, 'Caps');
    expect(row).not.toContain('Btn3');
    expectInOrder(row, ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '\\', 'Ent']);
  });
});

describe('通常文字と Shift 記号を 2 段で表示する', () => {
  test('数字キーは、上段に Shift 記号、下段に通常文字が出る（US 配列）', () => {
    const { lastFrame } = renderVil(withKeys({ KC_Q: 'KC_2', KC_W: 'KC_1', KC_E: 'KC_0' }));
    expect(keyWithLower(lastFrame()!, '2').upper).toBe('@');
    expect(keyWithLower(lastFrame()!, '1').upper).toBe('!');
    expect(keyWithLower(lastFrame()!, '0').upper).toBe(')');
  });

  test('記号キーも、上段に US 配列の Shift 記号が出る', () => {
    const source = withKeys({ KC_Q: 'KC_QUOTE', KC_W: 'KC_EQUAL', KC_E: 'KC_MINUS', KC_R: 'KC_SCOLON' });
    const frame = renderVil(source).lastFrame()!;
    expect(keyWithLower(frame, "'").upper).toBe('"');
    expect(keyWithLower(frame, '=').upper).toBe('+');
    expect(keyWithLower(frame, '-').upper).toBe('_');
    expect(keyWithLower(frame, ';').upper).toBe(':');
    expect(keyWithLower(frame, '/').upper).toBe('?');
    expect(keyWithLower(frame, '\\').upper).toBe('|');
    expect(keyWithLower(frame, ',').upper).toBe('<');
    expect(keyWithLower(frame, '.').upper).toBe('>');
  });

  test('英字キーは大文字 1 文字の 1 段で出る', () => {
    const frame = renderVil(sample).lastFrame()!;
    expect(keyWithLower(frame, 'Q')).toEqual({ upper: '', lower: 'Q' });
    expect(keyWithLower(frame, 'A')).toEqual({ upper: '', lower: 'A' });
  });

  test('Shift で変わらないキーは 1 段で出る', () => {
    const frame = renderVil(sample).lastFrame()!;
    expect(keyWithLower(frame, 'Tab').upper).toBe('');
    expect(keyWithLower(frame, 'Ent').upper).toBe('');
  });

  test('機能キーは英字の略称で出る', () => {
    const source = withKeys({ KC_Y: 'KC_ESCAPE', KC_U: 'KC_DELETE', KC_I: 'KC_VOLU', KC_O: 'KC_VOLD' });
    const frame = renderVil(source).lastFrame()!;
    for (const label of ['Tab', 'Bspc', 'Caps', 'Ent', 'Sft', 'Ctl', 'Gui', 'Alt', 'Spc', 'Mute', 'Esc', 'Del', 'Vol+', 'Vol-']) {
      expect(keyWithLower(frame, label).upper, label).toBe('');
    }
  });

  test('矢印キーは記号で出る', () => {
    const frame = renderVil(sample).lastFrame()!;
    for (const arrow of ['↑', '↓', '←', '→']) keyWithLower(frame, arrow);
  });

  test('すべてのキーの高さが 2 段分にそろう', () => {
    const lines = renderVil(sample).lastFrame()!.split('\n');
    const tops = lines.flatMap((l, i) => (/^[┌╭]/.test(l) ? [i] : []));
    expect(tops).toHaveLength(4);
    for (const t of tops) {
      expect(lines[t]!.replace(/[╭╮]/g, (c) => (c === '╭' ? '┌' : '┐'))).toMatch(/^[┌─┐ ]+$/);
      expect(lines[t + 3]).toMatch(/^[└╰]/);
      expect(lines[t + 3]!.length).toBe(lines[t]!.length);
    }
  });
});

describe('対応していないキーボード', () => {
  test('登録されていない uid なら、キーマップを描かずに uid を表示する', () => {
    const other = sample.replace(CORNIX_UID, '123');
    const { frames } = renderVil(other);
    const output = frames.join('\n');
    expect(output).toContain('対応していないキーボード');
    expect(output).toContain('uid: 123');
    expect(output).not.toContain('TAB');
  });

  test('uid は桁が丸められずに比べられる（Cornix の uid と 1 違いは別物）', () => {
    const offByOne = sample.replace(CORNIX_UID, '16882930253541522618');
    const { frames } = renderVil(offByOne);
    const output = frames.join('\n');
    expect(output).toContain('uid: 16882930253541522618');
    expect(output).toContain('対応していないキーボード');
  });
});

describe('終了', () => {
  test('q を押すと終了し、キー入力を待たなくなる', async () => {
    const { stdin } = renderVil(sample);
    await delay(10);
    expect(stdin.listenerCount('readable')).toBeGreaterThan(0);
    stdin.write('q');
    await delay(10);
    expect(stdin.listenerCount('readable')).toBe(0);
  });

  test('q 以外のキーでは終了しない', async () => {
    const { stdin } = renderVil(sample);
    await delay(10);
    stdin.write('x');
    await delay(10);
    expect(stdin.listenerCount('readable')).toBeGreaterThan(0);
  });
});

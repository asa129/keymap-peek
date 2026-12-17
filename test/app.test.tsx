import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { cleanup, render as renderInk } from 'ink-testing-library';
import { afterEach, describe, expect, test } from 'vitest';
import { App } from '../src/app.js';
import { findKeyboard } from '../src/keyboards.js';
import type { Keymap } from '../src/keymap.js';
import { parseVil } from '../src/vil.js';
import { parseZmk } from '../src/zmk.js';

const sample = readFileSync(new URL('../samples/cornix-default-keymap.vil', import.meta.url), 'utf8');
const CORNIX_UID = '16882930253541522617';
const toraboTsuki = readFileSync(new URL('../samples/torabo-tsuki-lp.keymap', import.meta.url), 'utf8');
const toraboTsukiS = readFileSync(new URL('../samples/torabo-tsuki-lp-s.keymap', import.meta.url), 'utf8');

afterEach(() => cleanup());

/** `.vil` の中身を読み込み、指定した幅のターミナルとして画面コンポーネントを描画する */
function renderVil(source: string, columns = 100) {
  return renderKeymap(parseVil(source), columns);
}

function renderKeymap(keymap: Keymap, columns = 100) {
  return renderInk(<App keymap={keymap} columns={columns} />);
}

const RIGHT = '\u001B[C';
const LEFT = '\u001B[D';

/** キーを押して、画面が描き直されるのを待つ */
async function press(stdin: { write: (data: string) => void }, ...keys: string[]) {
  for (const key of keys) {
    await delay(20);
    stdin.write(key);
  }
  await delay(20);
}

/** レイヤー一覧の行 */
function layerList(frame: string): string {
  return lineWith(frame, ']');
}

type RawVil = { layout: (string | number)[][][]; encoder_layout: [string, string][][] };

/** `.vil` の中身を JSON として書き換える。uid は桁が丸められないよう、文字列のまま運ぶ */
function editVil(source: string, edit: (vil: RawVil) => void): string {
  const vil = JSON.parse(source.replace(/"uid":\s*(\d+)/, '"uid": "$1"'));
  edit(vil);
  return JSON.stringify(vil).replace(/"uid":"(\d+)"/, '"uid":$1');
}

/** レイヤー `layer` のエンコーダー以外の全キーを、`keycodes(i)` が返すキーコードに書き換える */
function fillLayer(source: string, layer: number, keycodes: (i: number) => string): string {
  const encoders = findKeyboard(parseVil(source).identity)!
    .keys.filter((k) => k.kind === 'encoder')
    .map((k) => k.position);
  return editVil(source, (vil) => {
    let position = 0;
    let i = 0;
    vil.layout[layer] = vil.layout[layer]!.map((cols) =>
      cols.map((kc) => (kc === -1 || encoders.includes(position++) ? kc : keycodes(i++))),
    );
  });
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
      // すぐ上が枠線なら、見つけたのは上段なので飛ばす
      if (/^─+$/.test(upper)) continue;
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

describe('レイヤーを切り替える', () => {
  test('画面上部にすべてのレイヤーが並び、今のレイヤーが角括弧で囲まれる', () => {
    const frame = renderVil(sample).lastFrame()!;
    const list = layerList(frame);
    expect(list).toContain('[0]');
    for (const n of [1, 2, 3]) expect(list).toMatch(new RegExp(`(?<![\\[·\\d])${n}(?![\\]\\d])`));
  });

  test('数字キーで、その番号のレイヤーに切り替わる', async () => {
    const { stdin, lastFrame } = renderVil(sample);
    await press(stdin, '1');
    expect(layerList(lastFrame()!)).toContain('[1]');
    expect(layerList(lastFrame()!)).not.toContain('[0]');
    // レイヤー 1 の 1 段目は Esc 1 2 3 4 5
    expect(keyWithLower(lastFrame()!, '1').upper).toBe('!');
    expect(keyWithLower(lastFrame()!, 'Esc').upper).toBe('');
  });

  test('存在しない番号のキーを押しても何も起きない', async () => {
    const keymap = parseVil(sample);
    const { stdin, lastFrame } = renderKeymap({ ...keymap, layers: keymap.layers.slice(0, 4) });
    await press(stdin, '2', '7');
    expect(layerList(lastFrame()!)).toContain('[2]');
    expect(layerList(lastFrame()!)).not.toMatch(/7/);
  });

  test('→ で次、← で前のレイヤーに切り替わる', async () => {
    const { stdin, lastFrame } = renderVil(sample);
    await press(stdin, RIGHT, RIGHT);
    expect(layerList(lastFrame()!)).toContain('[2]');
    await press(stdin, LEFT);
    expect(layerList(lastFrame()!)).toContain('[1]');
  });

  test('← と → は端で止まる', async () => {
    const { stdin, lastFrame } = renderVil(sample);
    await press(stdin, LEFT);
    expect(layerList(lastFrame()!)).toContain('[0]');
    await press(stdin, '9', RIGHT);
    expect(layerList(lastFrame()!)).toContain('[·9]');
  });
});

describe('空レイヤー', () => {
  test('サンプルのレイヤー 4〜9 は、番号の前に · が付く', () => {
    const list = layerList(renderVil(sample).lastFrame()!);
    for (const n of [4, 5, 6, 7, 8, 9]) expect(list).toContain(`·${n}`);
    for (const n of [1, 2, 3]) expect(list).not.toContain(`·${n}`);
  });

  test('レイヤー 2（USER00〜USER02 とエンコーダーの押し込みだけ）は空レイヤーではない', () => {
    expect(layerList(renderVil(sample).lastFrame()!)).not.toContain('·2');
  });

  test('すべてのキーを KC_TRNS にしたレイヤーは空レイヤー', () => {
    const source = fillLayer(sample, 1, () => 'KC_TRNS');
    expect(layerList(renderVil(source).lastFrame()!)).toContain('·1');
  });

  test('KC_NO と KC_TRNS が混ざったレイヤーは空レイヤー', () => {
    const source = fillLayer(sample, 1, (i) => (i % 2 === 0 ? 'KC_NO' : 'KC_TRNS'));
    expect(layerList(renderVil(source).lastFrame()!)).toContain('·1');
  });

  test('空レイヤーを選んでも、中身が表示される', async () => {
    const { stdin, lastFrame } = renderVil(sample);
    await press(stdin, '4');
    expect(layerList(lastFrame()!)).toContain('[·4]');
    expect(lineWith(lastFrame()!, 'Mute')).toContain('Btn3');
  });
});

/** 行の中のキーの文字を、左から順に返す */
function cellsOf(line: string): string[] {
  return [...line.matchAll(/│([^│]+)│/g)].map((m) => m[1]!.trim());
}

describe('文字以外のキーを表示する', () => {
  test('KC_NO は空欄で表示される', () => {
    const frame = renderVil(withKeys({ KC_W: 'KC_NO' })).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Tab')).slice(0, 4)).toEqual(['Tab', 'Q', '', 'E']);
  });

  test('KC_TRNS（透過）は ▽ で表示される', () => {
    const frame = renderVil(withKeys({ KC_E: 'KC_TRNS' })).lastFrame()!;
    expect(keyWithLower(frame, '▽')).toEqual({ upper: '', lower: '▽' });
  });

  test('MO(n) は 1 段で、下段に Ln と表示される', () => {
    const frame = renderVil(withKeys({ KC_Q: 'MO(0)', KC_W: 'MO(9)' })).lastFrame()!;
    for (const label of ['L0', 'L1', 'L9']) expect(keyWithLower(frame, label).upper, label).toBe('');
  });

  test('LT(1,KC_SPC) は、上段 L1、下段 Spc で表示される', () => {
    const frame = renderVil(withKeys({ KC_TAB: 'LT(1,KC_SPC)' })).lastFrame()!;
    const row = lineWith(frame, 'Spc');
    expect(cellsOf(row)[0]).toBe('Spc');
    expect(keyWithLower(frame, 'Spc').upper).toBe('L1');
  });

  test('mod-tap は、上段に修飾キーの略称、下段にタップのキーが表示される', () => {
    const source = withKeys({
      KC_A: 'LCTL_T(KC_A)',
      KC_S: 'RCTL_T(KC_S)',
      KC_D: 'LSFT_T(KC_D)',
      KC_F: 'RSFT_T(KC_F)',
      KC_G: 'LALT_T(KC_G)',
      KC_H: 'RALT_T(KC_H)',
      KC_J: 'LGUI_T(KC_J)',
      KC_K: 'RGUI_T(KC_K)',
    });
    const frame = renderVil(source).lastFrame()!;
    const expected = { A: 'Ctl', S: 'Ctl', D: 'Sft', F: 'Sft', G: 'Alt', H: 'Alt', J: 'Gui', K: 'Gui' };
    for (const [tap, hold] of Object.entries(expected)) {
      expect(keyWithLower(frame, tap).upper, tap).toBe(hold);
    }
  });

  test('ホールドがあるキーでは Shift 記号を出さない', () => {
    const frame = renderVil(withKeys({ KC_Q: 'LT(1,KC_1)' })).lastFrame()!;
    expect(keyWithLower(frame, '1').upper).toBe('L1');
  });

  test('USER00〜USER02 は U00〜U02 と縮めて表示される', async () => {
    const { stdin, lastFrame } = renderVil(sample);
    await press(stdin, '2');
    for (const label of ['U00', 'U01', 'U02']) keyWithLower(lastFrame()!, label);
  });

  test('知らないキーコードは名前を切り詰めて表示され、枠が崩れない', () => {
    const before = lineWith(renderVil(sample).lastFrame()!, 'Tab');
    const frame = renderVil(withKeys({ KC_T: 'QK_BOOT' })).lastFrame()!;
    const row = lineWith(frame, 'Tab');
    expect(cellsOf(row)[5]).toBe('QK_B');
    expect(row.length).toBe(before.length);
  });
});

describe('押しただけで記号が出るキー', () => {
  test('LSFT(KC_SCLN) は 1 段の : で表示される（US 配列）', () => {
    const frame = renderVil(withKeys({ KC_Q: 'LSFT(KC_SCLN)' })).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Tab'))[1]).toBe(':');
    expect(keyWithLower(frame, ':')).toEqual({ upper: '', lower: ':' });
  });

  test('Shift 記号のある数字と記号のキーは、すべて Shift 記号の 1 段で出る', () => {
    const expected: Record<string, string> = {
      KC_1: '!',
      KC_2: '@',
      KC_3: '#',
      KC_4: '$',
      KC_5: '%',
      KC_6: '^',
      KC_7: '&',
      KC_8: '*',
      KC_9: '(',
      KC_0: ')',
      KC_MINUS: '_',
      KC_EQUAL: '+',
      KC_LBRACKET: '{',
      KC_RBRACKET: '}',
      KC_BSLASH: '|',
      KC_SCOLON: ':',
      KC_QUOTE: '"',
      KC_GRAVE: '~',
      KC_COMMA: '<',
      KC_DOT: '>',
      KC_SLASH: '?',
    };
    const letters = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
    const replacements = Object.fromEntries(Object.keys(expected).map((kc, i) => [`KC_${letters[i]}`, `LSFT(${kc})`]));
    const frame = renderVil(withKeys(replacements)).lastFrame()!;
    for (const [kc, symbol] of Object.entries(expected)) {
      expect(keyWithLower(frame, symbol), kc).toEqual({ upper: '', lower: symbol });
    }
  });

  test('LSFT(KC_A) は 1 段の A で出る', () => {
    const frame = renderVil(withKeys({ KC_Q: 'LSFT(KC_A)' })).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Tab')).slice(0, 2)).toEqual(['Tab', 'A']);
    expect(keyWithLower(frame, 'A')).toEqual({ upper: '', lower: 'A' });
  });

  test('RSFT(...) も LSFT(...) と同じように出る', () => {
    const frame = renderVil(withKeys({ KC_Q: 'RSFT(KC_SCLN)', KC_W: 'RSFT(KC_1)', KC_E: 'RSFT(KC_A)' })).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Tab')).slice(0, 4)).toEqual(['Tab', ':', '!', 'A']);
    expect(keyWithLower(frame, ':').upper).toBe('');
    expect(keyWithLower(frame, '!').upper).toBe('');
  });
});

describe('エンコーダーの回転を表示する', () => {
  test('parseVil は、レイヤーごとのエンコーダーの割り当てを読み込む', () => {
    const keymap = parseVil(sample);
    expect(keymap.encoders[0]).toEqual([
      [
        { kind: 'key', key: 'VOLUME_DOWN' },
        { kind: 'key', key: 'VOLUME_UP' },
      ],
      [
        { kind: 'key', key: 'WHEEL_UP' },
        { kind: 'key', key: 'WHEEL_DOWN' },
      ],
    ]);
    expect(keymap.encoders).toHaveLength(keymap.layers.length);
  });

  test('左右のエンコーダーの押し込みの真下に、左回転と右回転の割り当てが出る', () => {
    const lines = renderVil(sample).lastFrame()!.split('\n');
    const press = lines.findIndex((l) => l.includes('│Mute│'));
    const ccw = lines.findIndex((l) => l.includes('↺ Vol-'));
    const cw = lines.findIndex((l) => l.includes('↻ Vol+'));
    expect(ccw).toBeGreaterThan(press);
    expect(cw).toBe(ccw + 1);
    // 左は Mute の真下、右は Btn3 の真下
    expect(lines[ccw]!.indexOf('↺ Vol-')).toBe(lines[press]!.indexOf('│Mute│'));
    expect(lines[ccw]!.indexOf('↺ WhU')).toBe(lines[press]!.indexOf('│Btn3│'));
    expect(lines[cw]!.indexOf('↻ WhD')).toBe(lines[press]!.indexOf('│Btn3│'));
  });

  test('回転を足しても、画面の幅は変わらない', () => {
    const lines = renderVil(sample).lastFrame()!.split('\n');
    const widest = Math.max(...lines.map((l) => l.length));
    expect(lines.find((l) => l.includes('↺'))!.length).toBeLessThanOrEqual(widest);
    expect(widest).toBe(lineWith(lines.join('\n'), 'Tab').length);
  });

  test('レイヤーを切り替えると、そのレイヤーの回転の割り当てに切り替わる', async () => {
    const source = editVil(sample, (vil) => {
      vil.encoder_layout[1] = [
        ['KC_LEFT', 'KC_RIGHT'],
        ['KC_MPRV', 'KC_MNXT'],
      ];
    });
    const { stdin, lastFrame } = renderVil(source);
    await press(stdin, '1');
    expect(lastFrame()).toContain('↺ ←');
    expect(lastFrame()).toContain('↻ →');
    expect(lastFrame()).toContain('↺ Prev');
    expect(lastFrame()).toContain('↻ Next');
    expect(lastFrame()).not.toContain('Vol-');
  });
});

describe('ターミナルの幅が足りないとき', () => {
  /** 幅に余裕があるときに描かれたキーマップの、いちばん長い行の幅 */
  function keymapWidth(): number {
    const lines = renderVil(sample, 200).lastFrame()!.split('\n');
    return Math.max(...lines.filter((l) => /[│┌└╭╰]/.test(l)).map((l) => l.length));
  }

  test('必要な幅ちょうどなら、キーマップが出る', () => {
    const frame = renderVil(sample, keymapWidth()).lastFrame()!;
    expect(frame).toContain('Tab');
    expect(frame).not.toContain('幅を広げてください');
  });

  test('1 文字足りないと、キーマップの代わりに「幅を広げてください」と必要な幅が出る', () => {
    const width = keymapWidth();
    const frame = renderVil(sample, width - 1).lastFrame()!;
    expect(frame).toContain('幅を広げてください');
    expect(frame).toContain(String(width));
    expect(frame).not.toContain('Tab');
  });

  test('実行中に広げるとキーマップに戻り、狭めると「幅を広げてください」に切り替わる', async () => {
    const width = keymapWidth();
    const keymap = parseVil(sample);
    const { rerender, lastFrame, stdin } = renderKeymap(keymap, width - 1);
    expect(lastFrame()).toContain('幅を広げてください');

    rerender(<App keymap={keymap} columns={width} />);
    await delay(20);
    expect(lastFrame()).toContain('Tab');

    // 選んでいたレイヤーは、幅が変わっても保たれる
    await press(stdin, '1');
    rerender(<App keymap={keymap} columns={width - 1} />);
    await delay(20);
    expect(lastFrame()).toContain('幅を広げてください');
    rerender(<App keymap={keymap} columns={width} />);
    await delay(20);
    expect(layerList(lastFrame()!)).toContain('[1]');
  });
});

/** `.keymap` の中身を読み込み、指定した幅のターミナルとして画面コンポーネントを描画する */
function renderZmk(source: string, columns = 100) {
  return renderKeymap(parseZmk(source), columns);
}

/** 下段の行に `needle` があるキーの段について、各キーの上段と下段を左から返す */
function keysInRow(frame: string, needle: string): { upper: string; lower: string }[] {
  const lines = frame.split('\n');
  // すぐ上が枠線の行は上段なので、下段の行だけを探す
  const i = lines.findIndex((l, n) => n > 0 && cellsOf(l).includes(needle) && !/[┌╭]/.test(lines[n - 1]!));
  if (i < 1) throw new Error(`下段に "${needle}" がある行がない:\n${frame}`);
  // 全角の文字（かな、英数）は 1 文字で 2 列使うので、位置ではなくマスの順番で上段と下段を組にする
  const uppers = cellsOf(lines[i - 1]!);
  return cellsOf(lines[i]!).map((lower, n) => ({ upper: uppers[n]!, lower }));
}

describe('torabo-tsuki の .keymap を表示する', () => {
  test('キーボード名と 4 つのレイヤーが出る', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    expect(frame).toContain('torabo-tsuki');
    expect(layerList(frame)).toMatch(/\[0\]\s+1\s+2\s+3\s*$/);
  });

  test('S で使う 44 キーだけを描く', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    expect(frame.match(/┌/g)).toHaveLength(44);
  });

  test('数字の段、両端の列、2 段目の内側のマウスのクリックは描かない', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    for (const label of ['Esc', 'Tab', 'Caps', 'LClk', 'RClk']) expect(frame, label).not.toContain(label);
    expect(() => keyWithLower(frame, '1')).toThrow();
  });

  test('1 段目は Q から P まで並び、左上が Q', () => {
    const line = lineWith(renderZmk(toraboTsuki).lastFrame()!, 'Q');
    expect(cellsOf(line)).toEqual(['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P']);
  });

  test('2 段目は A から ; まで並ぶ', () => {
    const line = lineWith(renderZmk(toraboTsuki).lastFrame()!, 'A');
    expect(cellsOf(line)).toEqual(['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';']);
  });

  test('3 段目は、内側の Spc と Ent を挟んで Z から / まで並ぶ', () => {
    const line = lineWith(renderZmk(toraboTsuki).lastFrame()!, 'Z');
    expect(cellsOf(line)).toEqual(['Z', 'X', 'C', 'V', 'B', 'Spc', 'Ent', 'N', 'M', ',', '.', '/']);
  });

  test('1〜2 段目は、3〜4 段目より片手 1 列ずつ内側が空く', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    const qRow = lineWith(frame, 'Q');
    const zRow = lineWith(frame, 'Z');
    expect(qRow.indexOf('│ T ')).toBe(zRow.indexOf('│ B '));
    expect(qRow.indexOf('│ Y ')).toBe(zRow.indexOf('│ N '));
  });

  test('&kp は .vil と同じルールで、通常文字と Shift 記号を出す', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    expect(keyWithLower(frame, ';').upper).toBe(':');
    expect(keyWithLower(frame, ',').upper).toBe('<');
    expect(keyWithLower(frame, 'Q').upper).toBe('');
  });

  test('親指の段は、ホールドとタップのキーが実物どおりに並ぶ', () => {
    const keys = keysInRow(renderZmk(toraboTsuki).lastFrame()!, 'かな');
    expect(keys).toEqual([
      { upper: '', lower: 'Ctl' },
      { upper: '', lower: 'Gui' },
      { upper: '', lower: 'Alt' },
      { upper: '', lower: 'Bspc' },
      { upper: 'L2', lower: 'Spc' },
      { upper: 'Sft', lower: 'かな' },
      { upper: 'Sft', lower: '英数' },
      { upper: 'L3', lower: 'Ent' },
      { upper: '', lower: 'Bspc' },
      { upper: '', lower: 'Alt' },
      { upper: '', lower: 'Gui' },
      { upper: '', lower: 'Ctl' },
    ]);
  });

  test('&mt RIGHT_SHIFT FSLH は、上段 Sft、下段 / で出る', () => {
    const frame = renderZmk(toraboTsuki).lastFrame()!;
    expect(keyWithLower(frame, '/')).toEqual({ upper: 'Sft', lower: '/' });
  });

  test('&trans は ▽ で出る', async () => {
    const { stdin, lastFrame } = renderZmk(toraboTsuki);
    await press(stdin, '1');
    expect(keyWithLower(lastFrame()!, '▽').upper).toBe('');
  });

  test('レイヤー 2 では、COLON や LS(N1) が 1 段の記号で出る', async () => {
    const { stdin, lastFrame } = renderZmk(toraboTsuki);
    await press(stdin, '2');
    const frame = lastFrame()!;
    for (const symbol of [':', '!', '@', '{', '}', '_', '+']) {
      expect(keyWithLower(frame, symbol), symbol).toEqual({ upper: '', lower: symbol });
    }
    expect(keyWithLower(frame, '-').upper).toBe('_');
    expect(keyWithLower(frame, '[').upper).toBe('{');
  });

  test('レイヤー 3 では、DQT・PIPE・TILDE が 1 段の記号で出て、出力先や Bluetooth の切り替えは略称で出る', async () => {
    const { stdin, lastFrame } = renderZmk(toraboTsuki);
    await press(stdin, '3');
    const frame = lastFrame()!;
    for (const symbol of ['"', '|', '~']) {
      expect(keyWithLower(frame, symbol), symbol).toEqual({ upper: '', lower: symbol });
    }
    expect(keyWithLower(frame, "'").upper).toBe('"');
    expect(keyWithLower(frame, '`').upper).toBe('~');
    expectInOrder(lineWith(frame, 'USB'), ['F11', 'F12', 'USB', 'BLE', 'BT>']);
  });

  test('&none は空欄で出る', () => {
    const frame = renderZmk(toraboTsuki.replace('&kp W ', '&none ')).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Q')).slice(0, 4)).toEqual(['Q', '', 'E', 'R']);
  });

  test('知らない機能は、名前を切り詰めて出る', () => {
    const frame = renderZmk(toraboTsuki.replace('&kp T ', '&caps_word ')).lastFrame()!;
    expect(cellsOf(lineWith(frame, 'Q'))[4]).toBe('caps');
  });

  test('空レイヤーはない（レイヤー 1 にはマウスのクリックがある）', () => {
    expect(layerList(renderZmk(toraboTsuki).lastFrame()!)).not.toContain('·');
  });

  test('必要な幅は 12 列分の 74 で、1 文字足りないと「幅を広げてください」が出る', () => {
    const width = 74;
    expect(renderZmk(toraboTsuki, width).lastFrame()).toContain('かな');
    expect(renderZmk(toraboTsuki, width - 1).lastFrame()).toContain('ターミナルの幅を広げてください');
  });
});

describe('本体から読み出した、割り当てが 44 個の torabo-tsuki の .keymap を表示する', () => {
  test('torabo-tsuki の S として、44 キーを描く', () => {
    const frame = renderZmk(toraboTsukiS).lastFrame()!;
    expect(frame).toContain('torabo-tsuki');
    expect(frame.match(/┌/g)).toHaveLength(44);
  });

  test('レイヤー 0 の左上は Q で、1 段目は Q から P まで並ぶ', () => {
    const line = lineWith(renderZmk(toraboTsukiS).lastFrame()!, 'Q');
    expect(cellsOf(line)).toEqual(['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P']);
  });

  test('3 段目は、書かれた順に Z から / まで 12 キー並ぶ', () => {
    const line = lineWith(renderZmk(toraboTsukiS).lastFrame()!, 'Z');
    expect(cellsOf(line)).toEqual(['Z', 'X', 'C', 'V', 'B', 'L1', 'LClk', 'N', 'M', ',', '.', '/']);
  });

  test('知らない割り当て（&sl、&to）は名前のまま出る', () => {
    const keys = keysInRow(renderZmk(toraboTsukiS).lastFrame()!, 'Bspc');
    expect(keys[4]).toEqual({ upper: '', lower: 'sl' });
    expect(keys[11]).toEqual({ upper: '', lower: 'to' });
  });
});

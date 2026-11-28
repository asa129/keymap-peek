/// <reference types="node" />
// PROTOTYPE — 捨てる前提。レイヤー表示の見た目を比べるためだけの、雑なデータ層。
// 本実装では書き直すこと（テストもエラー処理もない）。
import { readFileSync } from 'node:fs';

type Vil = {
  uid: number;
  layout: (string | number)[][][];
  encoder_layout: string[][][];
};

export type Key = {
  /** ホスト配列（US）で単独で押したときの文字。なければ機能名 */
  normal: string;
  /** Shift と一緒に押したときの文字。記号がないキーは undefined */
  shift?: string;
  /** タップ/ホールドの「ホールド」側（MO(n) など） */
  hold?: string;
  kind: 'char' | 'func' | 'layer' | 'none' | 'trans';
};

export type Encoder = { press: Key; ccw: Key; cw: Key };

export type Layer = {
  index: number;
  /** [行][外側→内側] 左手 4×6 */
  left: Key[][];
  /** [行][内側→外側] 右手 4×6（実物の並び） */
  right: Key[][];
  encoders: [Encoder, Encoder];
  empty: boolean;
};

const CHARS: Record<string, [string, string]> = {
  GRAVE: ['`', '~'], MINUS: ['-', '_'], EQUAL: ['=', '+'],
  LBRACKET: ['[', '{'], RBRACKET: [']', '}'], BSLASH: ['\\', '|'],
  SCOLON: [';', ':'], QUOTE: ["'", '"'], COMMA: [',', '<'], DOT: ['.', '>'], SLASH: ['/', '?'],
  '1': ['1', '!'], '2': ['2', '@'], '3': ['3', '#'], '4': ['4', '$'], '5': ['5', '%'],
  '6': ['6', '^'], '7': ['7', '&'], '8': ['8', '*'], '9': ['9', '('], '0': ['0', ')'],
};

const FUNCS: Record<string, string> = {
  TAB: 'Tab', CAPSLOCK: 'Caps', LSHIFT: 'Shift', RSHIFT: 'Shift', LCTRL: 'Ctrl', RCTRL: 'Ctrl',
  LGUI: 'Cmd', RGUI: 'Cmd', LALT: 'Alt', RALT: 'Alt', SPACE: 'Space', BSPACE: 'BS',
  ENTER: 'Enter', ESCAPE: 'Esc', DELETE: 'Del',
  UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→',
  MUTE: 'Mute', VOLU: 'Vol+', VOLD: 'Vol-', BTN3: 'Mid', WH_U: 'Whl↑', WH_D: 'Whl↓',
};

export function toKey(code: string | number): Key {
  if (typeof code !== 'string' || code === 'KC_NO') return { normal: '', kind: 'none' };
  if (code === 'KC_TRNS' || code === 'KC_TRANSPARENT') return { normal: '▽', kind: 'trans' };
  const mo = code.match(/^MO\((\d+)\)$/);
  if (mo) return { normal: `L${mo[1]}`, hold: `MO(${mo[1]})`, kind: 'layer' };
  const user = code.match(/^USER(\d+)$/);
  if (user) return { normal: `U${Number(user[1])}`, kind: 'func' };
  const name = code.replace(/^KC_/, '');
  if (/^[A-Z]$/.test(name)) return { normal: name.toLowerCase(), shift: name, kind: 'char' };
  const ch = CHARS[name];
  if (ch) return { normal: ch[0], shift: ch[1], kind: 'char' };
  return { normal: FUNCS[name] ?? name, kind: 'func' };
}

export function loadLayers(path: string): { uid: string; layers: Layer[] } {
  const text = readFileSync(path, "utf8");
  const vil = JSON.parse(text) as Vil;
  // uid は 2^53 を超えるので JSON.parse で数値にすると桁が丸まる。文字列のまま抜き出す
  const uid = text.match(/"uid"\s*:\s*(\d+)/)?.[1] ?? "?";
  const layers = vil.layout.map((m, index) => {
    const row = (r: number) => (m[r] ?? []).slice(0, 6).map(toKey);
    // Cornix: 右手はファイル上で外側→内側の逆順なので reverse して内側→外側に
    const left = [0, 1, 2, 3].map(row);
    const right = [4, 5, 6, 7].map((r) => row(r).reverse());
    const enc = vil.encoder_layout[index] ?? [];
    const encoders: [Encoder, Encoder] = [
      { press: toKey(m[2]?.[6] ?? -1), ccw: toKey(enc[0]?.[0] ?? -1), cw: toKey(enc[0]?.[1] ?? -1) },
      // 右エンコーダーの押し込みはファイル上 2 段目(5行目)だが、実物は左と同じ 3 段目の内側
      { press: toKey(m[5]?.[6] ?? -1), ccw: toKey(enc[1]?.[0] ?? -1), cw: toKey(enc[1]?.[1] ?? -1) },
    ];
    const empty = [...left, ...right].flat().every((k) => k.kind === 'none' || k.kind === 'trans');
    return { index, left, right, encoders, empty };
  });
  return { uid, layers };
}

import type { Binding, KeyboardIdentity } from './keymap.js';

/** 物理配置上の 1 キー。キー番号と、画面上の格子の位置を対応させる。 */
export type PhysicalKey = {
  /** キーマップ中のキー番号 */
  position: number;
  /** 画面上の列（左端が 0） */
  x: number;
  /** 画面上の段（上が 0） */
  y: number;
  kind: 'key' | 'encoder';
};

/** エンコーダーの回転の割り当てを描く位置 */
export type EncoderRotationSlot = {
  /** キーマップの `encoder_layout` での番号 */
  encoder: number;
  /** 画面上の列 */
  x: number;
  /** 画面上の段 */
  y: number;
};

export type Keyboard = {
  name: string;
  /** キーマップがこのキーボードのものかを見分ける手がかり */
  identity: KeyboardIdentity;
  /** 画面上の列数 */
  width: number;
  /** 画面上の段数 */
  height: number;
  /** この列から右が右手側。左右の間に隙間を空けて描く。 */
  splitAt: number;
  keys: PhysicalKey[];
  rotations: EncoderRotationSlot[];
};

/** Cornix の `.vil` の 1 行の列数 */
const CORNIX_COLUMNS = 7;

/** Cornix のマトリクス位置 [行, 列] を、`.vil` のキー番号（行ごとにつないだ順）に変える */
function cornixPosition(row: number, col: number): number {
  return row * CORNIX_COLUMNS + col;
}

/**
 * Cornix の物理配置。
 * - 左手は行 0〜3、右手は行 4〜7。右手の列は外側から内側の逆順に並んでいる
 * - エンコーダーの押し込みは列 6。左は行 2（3 段目）、右は行 5（2 段目）にあるが、
 *   実物では左右とも 3 段目の内側にある（ADR 0002）
 */
const cornix: Keyboard = (() => {
  const keys: PhysicalKey[] = [];
  for (let y = 0; y < 4; y++) {
    for (let c = 0; c < 6; c++) {
      keys.push({ position: cornixPosition(y, c), x: c, y, kind: 'key' });
      keys.push({ position: cornixPosition(y + 4, c), x: 13 - c, y, kind: 'key' });
    }
  }
  keys.push({ position: cornixPosition(2, 6), x: 6, y: 2, kind: 'encoder' });
  keys.push({ position: cornixPosition(5, 6), x: 7, y: 2, kind: 'encoder' });
  return {
    name: 'Cornix',
    identity: { format: 'vil', uid: 16882930253541522617n },
    width: 14,
    height: 4,
    splitAt: 7,
    keys,
    // 回転は押し込みの真下（親指の段の空いた位置）に描く。0 番が左、1 番が右
    rotations: [
      { encoder: 0, x: 6, y: 3 },
      { encoder: 1, x: 7, y: 3 },
    ],
  };
})();

/** torabo-tsuki の 1 レイヤーのキー数 */
const TORABO_TSUKI_KEY_COUNT = 66;

/**
 * torabo-tsuki の物理配置。zmk-keyboard-torabo-tsuki-lp の `config/info.json` の x / y を写したもの。
 * - キー番号は `bindings` の並び順。1〜2 段目は 12 キー、3〜5 段目は 14 キー
 * - info.json では x = 7 の列がどの段も空いている（左右の間）。ここは詰めて、左右の隙間として描く
 */
const toraboTsuki: Keyboard = (() => {
  const rows = [
    [0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14],
    [0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14],
    [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14],
    [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14],
    [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14],
  ];
  const keys: PhysicalKey[] = [];
  rows.forEach((xs, y) => {
    for (const x of xs) keys.push({ position: keys.length, x: x < 7 ? x : x - 1, y, kind: 'key' });
  });
  return {
    name: 'torabo-tsuki',
    identity: { format: 'zmk', keyCount: TORABO_TSUKI_KEY_COUNT },
    width: 14,
    height: 5,
    splitAt: 7,
    keys,
    rotations: [],
  };
})();

const keyboards: Keyboard[] = [cornix, toraboTsuki];

/** キーマップの見分ける手がかりから、登録されているキーボードを探す */
export function findKeyboard(identity: KeyboardIdentity): Keyboard | undefined {
  return keyboards.find((kb) => sameIdentity(kb.identity, identity));
}

function sameIdentity(a: KeyboardIdentity, b: KeyboardIdentity): boolean {
  if (a.format === 'vil' && b.format === 'vil') return a.uid === b.uid;
  if (a.format === 'zmk' && b.format === 'zmk') return a.keyCount === b.keyCount;
  return false;
}

/**
 * 空レイヤーかどうか。エンコーダーを除くすべてのキーが、
 * 何も割り当てられていないか透過なら空レイヤー。
 */
export function isEmptyLayer(keyboard: Keyboard, layer: Binding[]): boolean {
  return keyboard.keys
    .filter((key) => key.kind !== 'encoder')
    .every((key) => {
      const kind = layer[key.position]?.kind ?? 'none';
      return kind === 'none' || kind === 'transparent';
    });
}

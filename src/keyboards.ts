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

/** 配布時の torabo-tsuki の `.keymap` の、1 レイヤーの割り当ての数。大きさ（S / M / L）によらず L の分まで書かれている */
const TORABO_TSUKI_BINDING_COUNT = 66;

/** ZMK Studio で本体から読み出した、S の torabo-tsuki の `.keymap` の、1 レイヤーの割り当ての数（ADR 0006） */
const TORABO_TSUKI_S_BINDING_COUNT = 44;

/**
 * torabo-tsuki（S）の物理配置（ADR 0005）。S で使う 44 キーだけを、方眼に並べる。
 * どのキー番号を使うかは、zmk-keyboard-torabo-tsuki-lp の
 * `boards/shields/torabo_tsuki_lp/torabo_tsuki_lp_layouts.dtsi` にある `position_map_s_1` から写したもの。
 * - 1〜2 段目は片手 5 キー、3〜4 段目は片手 6 キー。1〜2 段目は、片手 1 列ずつ内側が空く
 * - 数字の段（0〜11）、両端の列、2 段目の内側（30、31）は S にないので描かない
 * - 列ごとの上下のずれと、親指のキーの回転は描かない
 */
const toraboTsukiKeys: PhysicalKey[] = (() => {
  /** 段ごとの [左端の列, 左端のキー番号, キーの数] */
  const runs: [x: number, position: number, count: number][][] = [
    [
      [0, 13, 5],
      [7, 18, 5],
    ],
    [
      [0, 25, 5],
      [7, 32, 5],
    ],
    [[0, 39, 12]],
    [[0, 53, 12]],
  ];
  return runs.flatMap((row, y) =>
    row.flatMap(([x, position, count]) =>
      Array.from({ length: count }, (_, i): PhysicalKey => ({ position: position + i, x: x + i, y, kind: 'key' })),
    ),
  );
})();

function toraboTsuki(bindingCount: number, keys: PhysicalKey[]): Keyboard {
  return {
    name: 'torabo-tsuki',
    identity: { format: 'zmk', bindingCount },
    width: 12,
    height: 4,
    splitAt: 6,
    keys,
    rotations: [],
  };
}

/**
 * 割り当てが 44 個の `.keymap` は、S の 44 キーに、上の段から左から順に書かれている（ADR 0006）。
 * なので、S の物理配置のキー番号を 0 から振り直す。
 */
const toraboTsukiS = toraboTsuki(
  TORABO_TSUKI_S_BINDING_COUNT,
  toraboTsukiKeys.map((key, position) => ({ ...key, position })),
);

const keyboards: Keyboard[] = [
  cornix,
  toraboTsuki(TORABO_TSUKI_BINDING_COUNT, toraboTsukiKeys),
  toraboTsukiS,
];

/** キーマップの見分ける手がかりから、登録されているキーボードを探す */
export function findKeyboard(identity: KeyboardIdentity): Keyboard | undefined {
  return keyboards.find((kb) => sameIdentity(kb.identity, identity));
}

function sameIdentity(a: KeyboardIdentity, b: KeyboardIdentity): boolean {
  if (a.format === 'vil' && b.format === 'vil') return a.uid === b.uid;
  if (a.format === 'zmk' && b.format === 'zmk') return a.bindingCount === b.bindingCount;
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

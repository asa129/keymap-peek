/** 物理配置上の 1 キー。マトリクス位置と、画面上の格子の位置を対応させる。 */
export type PhysicalKey = {
  /** キーマップ中の [行, 列] */
  matrix: readonly [number, number];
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
  uid: bigint;
  /** 画面上の列数 */
  width: number;
  /** 画面上の段数 */
  height: number;
  /** この列から右が右手側。左右の間に隙間を空けて描く。 */
  splitAt: number;
  keys: PhysicalKey[];
  rotations: EncoderRotationSlot[];
};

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
      keys.push({ matrix: [y, c], x: c, y, kind: 'key' });
      keys.push({ matrix: [y + 4, c], x: 13 - c, y, kind: 'key' });
    }
  }
  keys.push({ matrix: [2, 6], x: 6, y: 2, kind: 'encoder' });
  keys.push({ matrix: [5, 6], x: 7, y: 2, kind: 'encoder' });
  return {
    name: 'Cornix',
    uid: 16882930253541522617n,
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

const keyboards: Keyboard[] = [cornix];

export function findKeyboard(uid: bigint): Keyboard | undefined {
  return keyboards.find((kb) => kb.uid === uid);
}

/** 何も割り当てられていない、または透過のキーコード */
const BLANK_KEYCODES = new Set(['KC_NO', 'KC_TRNS']);

/**
 * 空レイヤーかどうか。エンコーダーを除くすべてのキーが、
 * 何も割り当てられていないか透過なら空レイヤー。
 */
export function isEmptyLayer(keyboard: Keyboard, layer: (string | null)[][]): boolean {
  return keyboard.keys
    .filter((key) => key.kind !== 'encoder')
    .every((key) => {
      const keycode = layer[key.matrix[0]]?.[key.matrix[1]] ?? null;
      return keycode === null || BLANK_KEYCODES.has(keycode);
    });
}

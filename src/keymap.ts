/** キーマップ中の 1 キーの割り当て。キーがないマトリクス位置は null。 */
export type Keycode = string;

export type Keymap = {
  /** Vial がキーボードの種類ごとに振る番号。Number の安全な範囲を超えるので bigint で持つ。 */
  uid: bigint;
  /** layers[レイヤー][行][列]。マトリクス位置の順に並ぶ。 */
  layers: (Keycode | null)[][][];
  /** encoders[レイヤー][エンコーダー番号] = [左回転, 右回転] */
  encoders: EncoderRotation[][];
};

/** エンコーダーを回したときの割り当て。[左回転（↺）, 右回転（↻）] */
export type EncoderRotation = readonly [ccw: Keycode, cw: Keycode];

type ReviverContext = { source?: string };

/** Vial が書き出した `.vil`（JSON）を読み込む。 */
export function parseVil(source: string): Keymap {
  const raw = JSON.parse(source, (key, value, context?: ReviverContext) => {
    // uid は 2^53 を超えるので、数値になる前の文字列から読む
    if (key === 'uid' && typeof value === 'number' && context?.source) {
      return BigInt(context.source);
    }
    return value;
  }) as { uid: bigint; layout: (string | number)[][][]; encoder_layout?: [string, string][][] };

  return {
    uid: raw.uid,
    layers: raw.layout.map((rows) =>
      rows.map((cols) => cols.map((kc) => (typeof kc === 'string' ? kc : null))),
    ),
    encoders: raw.layout.map((_, layer) =>
      (raw.encoder_layout?.[layer] ?? []).map(([ccw, cw]) => [ccw, cw] as const),
    ),
  };
}

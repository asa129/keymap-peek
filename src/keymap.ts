// キーマップの中立の形（ADR 0003）。
// 形式（.vil / ZMK .keymap）ごとの読み込みがこの形に変換し、表示側はこの形だけを見る。

/** Shift と一緒に押すと別の文字が入力されるキー。数字と記号 */
export const SHIFTABLE_KEYS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  'MINUS',
  'EQUAL',
  'LEFT_BRACKET',
  'RIGHT_BRACKET',
  'BACKSLASH',
  'SEMICOLON',
  'QUOTE',
  'GRAVE',
  'COMMA',
  'DOT',
  'SLASH',
] as const;

export type ShiftableKey = (typeof SHIFTABLE_KEYS)[number];

/** Shift で変わらない、名前で表すキー */
export type NamedKey =
  | 'ENTER' | 'BACKSPACE' | 'TAB' | 'ESCAPE' | 'DELETE' | 'INSERT' | 'CAPS_LOCK' | 'SPACE'
  | 'HOME' | 'END' | 'PAGE_UP' | 'PAGE_DOWN' | 'PRINT_SCREEN'
  | 'LEFT_SHIFT' | 'RIGHT_SHIFT' | 'LEFT_CTRL' | 'RIGHT_CTRL'
  | 'LEFT_ALT' | 'RIGHT_ALT' | 'LEFT_GUI' | 'RIGHT_GUI'
  | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'
  | 'MUTE' | 'VOLUME_UP' | 'VOLUME_DOWN' | 'PLAY_PAUSE' | 'NEXT_TRACK' | 'PREVIOUS_TRACK'
  | 'MOUSE_BUTTON_1' | 'MOUSE_BUTTON_2' | 'MOUSE_BUTTON_3' | 'MOUSE_BUTTON_4' | 'MOUSE_BUTTON_5'
  | 'WHEEL_UP' | 'WHEEL_DOWN' | 'WHEEL_LEFT' | 'WHEEL_RIGHT'
  /** Mac の JIS 配列の「かな」キー */
  | 'LANG1'
  /** Mac の JIS 配列の「英数」キー */
  | 'LANG2';

/** 英字キー。名前は大文字 1 文字 */
export type LetterKey = `${'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z'}`;

export function isShiftableKey(key: KeyName): key is ShiftableKey {
  return (SHIFTABLE_KEYS as readonly string[]).includes(key);
}

export function isLetterKey(key: KeyName): key is LetterKey {
  return /^[A-Z]$/.test(key);
}

/** ファンクションキー（F1、F12 など） */
export type FunctionKey = `F${number}`;

/** 形式によらないキーの名前 */
export type KeyName = LetterKey | FunctionKey | ShiftableKey | NamedKey;

/** 修飾キーの種類。左右は区別しない */
export type Modifier = 'ctrl' | 'shift' | 'alt' | 'gui';

/** ホールドしたときの機能 */
export type Hold =
  /** その番号のレイヤーに切り替える */
  | { kind: 'layer'; layer: number }
  /** 修飾キーとして働く */
  | { kind: 'modifier'; modifier: Modifier };

/** 1 つのキーへの割り当て */
export type Binding =
  /** 何も割り当てられていない。キーがない位置もこれ */
  | { kind: 'none' }
  /** 透過 */
  | { kind: 'transparent' }
  /** キーを押す */
  | { kind: 'key'; key: KeyName }
  /** Shift 付きキー。Shift と一緒にキーを押したことになる。Shift で変わるキー（数字・記号・英字）だけ */
  | { kind: 'key-with-shift'; key: ShiftableKey | LetterKey }
  /** 押している間、その番号のレイヤーに切り替える */
  | { kind: 'layer'; layer: number }
  /** ホールドとタップで別の機能 */
  | { kind: 'hold-tap'; hold: Hold; tap: Binding }
  /** マウスのボタンのクリック（ZMK の `&mkp LCLK` など） */
  | { kind: 'mouse-click'; button: 'left' | 'right' }
  /** 出力先の切り替え（ZMK の `&out OUT_USB` など） */
  | { kind: 'output'; output: 'usb' | 'ble' }
  /** 次の Bluetooth の接続先に切り替える（ZMK の `&bt BT_NXT`） */
  | { kind: 'bluetooth-next' }
  /** キーボード独自のキー（Vial の USER00 など）。id は番号の文字列 */
  | { kind: 'user'; id: string }
  /** keymap-peek が知らない割り当て。name は形式ごとの元の名前 */
  | { kind: 'unknown'; name: string };

/** エンコーダーを回したときの割り当て。[左回転（↺）, 右回転（↻）] */
export type EncoderRotation = readonly [ccw: Binding, cw: Binding];

/**
 * キーマップがどのキーボードのものかを見分ける手がかり。形式ごとに違う。
 * - `.vil`: Vial がキーボードの種類ごとに振る uid（ADR 0002）
 * - ZMK `.keymap`: 1 レイヤーの割り当ての数（ADR 0005、0006）
 */
export type KeyboardIdentity = { format: 'vil'; uid: bigint } | { format: 'zmk'; bindingCount: number };

export type Keymap = {
  identity: KeyboardIdentity;
  /** layers[レイヤー][キー番号] */
  layers: Binding[][];
  /** encoders[レイヤー][エンコーダー番号] */
  encoders: EncoderRotation[][];
};

export const NONE: Binding = { kind: 'none' };

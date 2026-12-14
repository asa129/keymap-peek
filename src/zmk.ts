// ZMK の `.keymap` を、キーマップの中立の形に変換する。
// 読むのは `keymap { <レイヤー> { bindings = <...>; }; }` だけ。#define や #include は展開しない。
// combo、`sensor-bindings` などは読まない。
import { isLetterKey, isShiftableKey, NONE, type Binding, type KeyName, type Keymap, type Modifier, type ShiftableKey } from './keymap.js';

/** `.keymap` として読めないときに投げる */
export class ZmkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZmkError';
  }
}

/**
 * `.keymap` を読み込む。読めないときは `ZmkError` を投げる。
 * キー番号は `bindings` に書かれた順。レイヤーは `keymap` の中に書かれた順に並べる。
 */
export function parseZmk(source: string): Keymap {
  const keymap = nodeBody(withoutComments(source), 'keymap');
  if (keymap === null) throw new ZmkError('keymap が見つかりません');

  const layers = [...keymap.matchAll(/[\w-]+\s*\{([^{}]*)\}/g)].flatMap((layer) => {
    const bindings = layer[1]!.match(/(?<![\w-])bindings\s*=\s*<([^>]*)>/);
    return bindings ? [splitBindings(bindings[1]!).map(bindingOf)] : [];
  });

  return {
    identity: { format: 'zmk', bindingCount: layers[0]?.length ?? 0 },
    layers,
    encoders: layers.map(() => []),
  };
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/** `name {` で始まるノードの中身を、対応する `}` まで返す */
function nodeBody(source: string, name: string): string | null {
  const start = source.match(new RegExp(`(?<![\\w-])${name}\\s*\\{`));
  if (!start) return null;
  const from = start.index! + start[0].length;
  let depth = 1;
  for (let i = from; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(from, i);
  }
  return null;
}

/**
 * `&kp A &lt 2 SPACE` を、`&` ごとの割り当て（[名前, 引数...]）に分ける。
 * `&` で始まらない割り当て（`#define` で付けた名前など）があれば `ZmkError` を投げる
 */
function splitBindings(text: string): string[][] {
  const [before, ...parts] = text.split('&');
  const leading = before!.trim();
  if (leading) throw unsupportedWriting(leading.split(/\s+/)[0]!);

  return parts.map((part) => {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    const count = paramCount(tokens);
    // 引数の数を知っている割り当てで、引数より後ろに残った言葉は、& で始まらない割り当て
    if (count !== undefined && tokens.length > 1 + count) throw unsupportedWriting(tokens[1 + count]!);
    return tokens;
  }).filter((tokens) => tokens.length > 0);
}

function unsupportedWriting(writing: string): ZmkError {
  return new ZmkError(`対応していない書き方です: ${writing}`);
}

/** 割り当ての引数の数。keymap-peek が知らない割り当てなら undefined */
function paramCount([behavior, first]: string[]): number | undefined {
  switch (behavior) {
    case 'none':
    case 'trans':
      return 0;
    case 'kp':
    case 'mo':
    case 'mkp':
    case 'out':
      return 1;
    case 'lt':
    case 'mt':
      return 2;
    case 'bt':
      return first === 'BT_SEL' || first === 'BT_DISC' ? 2 : 1;
    default:
      return undefined;
  }
}

/** ZMK のキーの名前と、中立のキーの名前の対応 */
const KEY_NAMES: Record<string, KeyName> = {
  MINUS: 'MINUS',
  EQUAL: 'EQUAL',
  LEFT_BRACKET: 'LEFT_BRACKET',
  LBKT: 'LEFT_BRACKET',
  RIGHT_BRACKET: 'RIGHT_BRACKET',
  RBKT: 'RIGHT_BRACKET',
  BACKSLASH: 'BACKSLASH',
  BSLH: 'BACKSLASH',
  SEMICOLON: 'SEMICOLON',
  SEMI: 'SEMICOLON',
  SINGLE_QUOTE: 'QUOTE',
  SQT: 'QUOTE',
  APOSTROPHE: 'QUOTE',
  APOS: 'QUOTE',
  GRAVE: 'GRAVE',
  COMMA: 'COMMA',
  PERIOD: 'DOT',
  DOT: 'DOT',
  SLASH: 'SLASH',
  FSLH: 'SLASH',
  RETURN: 'ENTER',
  RET: 'ENTER',
  ENTER: 'ENTER',
  BACKSPACE: 'BACKSPACE',
  BSPC: 'BACKSPACE',
  TAB: 'TAB',
  ESCAPE: 'ESCAPE',
  ESC: 'ESCAPE',
  DELETE: 'DELETE',
  DEL: 'DELETE',
  INSERT: 'INSERT',
  INS: 'INSERT',
  CAPSLOCK: 'CAPS_LOCK',
  CAPS: 'CAPS_LOCK',
  CLCK: 'CAPS_LOCK',
  SPACE: 'SPACE',
  HOME: 'HOME',
  END: 'END',
  PAGE_UP: 'PAGE_UP',
  PG_UP: 'PAGE_UP',
  PAGE_DOWN: 'PAGE_DOWN',
  PG_DN: 'PAGE_DOWN',
  PRINTSCREEN: 'PRINT_SCREEN',
  PSCRN: 'PRINT_SCREEN',
  LEFT_SHIFT: 'LEFT_SHIFT',
  LSHIFT: 'LEFT_SHIFT',
  LSHFT: 'LEFT_SHIFT',
  RIGHT_SHIFT: 'RIGHT_SHIFT',
  RSHIFT: 'RIGHT_SHIFT',
  RSHFT: 'RIGHT_SHIFT',
  LEFT_CONTROL: 'LEFT_CTRL',
  LCTRL: 'LEFT_CTRL',
  RIGHT_CONTROL: 'RIGHT_CTRL',
  RCTRL: 'RIGHT_CTRL',
  LEFT_ALT: 'LEFT_ALT',
  LALT: 'LEFT_ALT',
  RIGHT_ALT: 'RIGHT_ALT',
  RALT: 'RIGHT_ALT',
  LEFT_GUI: 'LEFT_GUI',
  LGUI: 'LEFT_GUI',
  LCMD: 'LEFT_GUI',
  LWIN: 'LEFT_GUI',
  RIGHT_GUI: 'RIGHT_GUI',
  RGUI: 'RIGHT_GUI',
  RCMD: 'RIGHT_GUI',
  RWIN: 'RIGHT_GUI',
  UP_ARROW: 'UP',
  UP: 'UP',
  DOWN_ARROW: 'DOWN',
  DOWN: 'DOWN',
  LEFT_ARROW: 'LEFT',
  LEFT: 'LEFT',
  RIGHT_ARROW: 'RIGHT',
  RIGHT: 'RIGHT',
  C_MUTE: 'MUTE',
  C_VOLUME_UP: 'VOLUME_UP',
  C_VOL_UP: 'VOLUME_UP',
  C_VOLUME_DOWN: 'VOLUME_DOWN',
  C_VOL_DN: 'VOLUME_DOWN',
  C_PLAY_PAUSE: 'PLAY_PAUSE',
  C_PP: 'PLAY_PAUSE',
  C_NEXT: 'NEXT_TRACK',
  C_PREVIOUS: 'PREVIOUS_TRACK',
  C_PREV: 'PREVIOUS_TRACK',
  LANGUAGE_1: 'LANG1',
  LANG1: 'LANG1',
  LANGUAGE_2: 'LANG2',
  LANG2: 'LANG2',
};

/** ZMK で、押すだけで Shift 記号が入力されるキーの名前と、Shift と一緒に押すキーの対応（US 配列） */
const WITH_SHIFT: Record<string, ShiftableKey> = {
  EXCLAMATION: '1',
  EXCL: '1',
  AT_SIGN: '2',
  AT: '2',
  HASH: '3',
  POUND: '3',
  DOLLAR: '4',
  DLLR: '4',
  PERCENT: '5',
  PRCNT: '5',
  CARET: '6',
  AMPERSAND: '7',
  AMPS: '7',
  ASTERISK: '8',
  ASTRK: '8',
  STAR: '8',
  LEFT_PARENTHESIS: '9',
  LPAR: '9',
  RIGHT_PARENTHESIS: '0',
  RPAR: '0',
  UNDERSCORE: 'MINUS',
  UNDER: 'MINUS',
  PLUS: 'EQUAL',
  LEFT_BRACE: 'LEFT_BRACKET',
  LBRC: 'LEFT_BRACKET',
  RIGHT_BRACE: 'RIGHT_BRACKET',
  RBRC: 'RIGHT_BRACKET',
  PIPE: 'BACKSLASH',
  COLON: 'SEMICOLON',
  DOUBLE_QUOTES: 'QUOTE',
  DQT: 'QUOTE',
  TILDE: 'GRAVE',
  LESS_THAN: 'COMMA',
  LT: 'COMMA',
  GREATER_THAN: 'DOT',
  GT: 'DOT',
  QUESTION: 'SLASH',
  QMARK: 'SLASH',
};

/** mod-tap の修飾キーとして使われるキーと、修飾キーの種類 */
const MODIFIERS: Partial<Record<KeyName, Modifier>> = {
  LEFT_SHIFT: 'shift',
  RIGHT_SHIFT: 'shift',
  LEFT_CTRL: 'ctrl',
  RIGHT_CTRL: 'ctrl',
  LEFT_ALT: 'alt',
  RIGHT_ALT: 'alt',
  LEFT_GUI: 'gui',
  RIGHT_GUI: 'gui',
};

/** `&` 1 つ分の割り当て（[名前, 引数...]）を、中立の形に変える */
function bindingOf([behavior, ...params]: string[]): Binding {
  const unknown: Binding = { kind: 'unknown', name: behavior! };
  switch (behavior) {
    case 'none':
      return NONE;
    case 'trans':
      return { kind: 'transparent' };
    case 'kp':
      return params[0] ? keyOf(params[0]) : unknown;
    case 'mo':
      return params[0] ? { kind: 'layer', layer: Number(params[0]) } : unknown;
    case 'lt':
      if (!params[0] || !params[1]) return unknown;
      return { kind: 'hold-tap', hold: { kind: 'layer', layer: Number(params[0]) }, tap: keyOf(params[1]) };
    case 'mt': {
      const mod = params[0] && keyOf(params[0]);
      const modifier = mod && mod.kind === 'key' ? MODIFIERS[mod.key] : undefined;
      if (!modifier || !params[1]) return unknown;
      return { kind: 'hold-tap', hold: { kind: 'modifier', modifier }, tap: keyOf(params[1]) };
    }
    case 'mkp':
      if (params[0] === 'LCLK') return { kind: 'mouse-click', button: 'left' };
      if (params[0] === 'RCLK') return { kind: 'mouse-click', button: 'right' };
      return unknown;
    case 'out':
      if (params[0] === 'OUT_USB') return { kind: 'output', output: 'usb' };
      if (params[0] === 'OUT_BLE') return { kind: 'output', output: 'ble' };
      return unknown;
    case 'bt':
      return params[0] === 'BT_NXT' ? { kind: 'bluetooth-next' } : unknown;
    default:
      return unknown;
  }
}

/** `&kp` などに渡すキー 1 つ（`A`、`N1`、`LS(N1)`、`COLON` など）を、割り当てに変える */
function keyOf(param: string): Binding {
  // Shift で変わるキーだけを Shift 付きキーにする。それ以外（LS(TAB) など）は知らない割り当てのまま
  const withShift = param.match(/^[LR]S\((\w+)\)$/);
  if (withShift) {
    const inner = keyOf(withShift[1]!);
    if (inner.kind === 'key' && (isShiftableKey(inner.key) || isLetterKey(inner.key))) {
      return { kind: 'key-with-shift', key: inner.key };
    }
    return { kind: 'unknown', name: param };
  }

  const shifted = WITH_SHIFT[param];
  if (shifted) return { kind: 'key-with-shift', key: shifted };

  if (/^[A-Z]$/.test(param)) return { kind: 'key', key: param as KeyName };
  const number = param.match(/^(?:N|NUMBER_)([0-9])$/);
  if (number) return { kind: 'key', key: number[1] as KeyName };
  if (/^F\d{1,2}$/.test(param)) return { kind: 'key', key: param as KeyName };

  const key = KEY_NAMES[param];
  if (key) return { kind: 'key', key };

  return { kind: 'unknown', name: param };
}

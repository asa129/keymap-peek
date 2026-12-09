// Vial が書き出した `.vil`（JSON）を、キーマップの中立の形に変換する。
import { isLetterKey, isShiftableKey, NONE, type Binding, type KeyName, type Keymap, type Modifier } from './keymap.js';

/** `.vil` として読めないときのエラー。理由で「JSON として読めない」と「必要な項目がない」を区別する */
export class VilError extends Error {
  constructor(
    readonly reason: 'invalid-json' | 'missing-field',
    message: string,
  ) {
    super(message);
    this.name = 'VilError';
  }
}

type ReviverContext = { source?: string };

type RawVil = {
  uid?: unknown;
  layout?: unknown;
  encoder_layout?: [string, string][][];
};

/**
 * `.vil` を読み込む。読めないときは `VilError` を投げる。
 * キー番号は、マトリクス位置を行ごとにつないだ順（行 0 の列 0, 1, …, 行 1 の列 0, …）。
 */
export function parseVil(source: string): Keymap {
  let raw: RawVil;
  try {
    raw = JSON.parse(source, (key, value, context?: ReviverContext) => {
      // uid は 2^53 を超えるので、数値になる前の文字列から読む
      if (key === 'uid' && typeof value === 'number' && context?.source) {
        return BigInt(context.source);
      }
      return value;
    }) as RawVil;
  } catch {
    throw new VilError('invalid-json', 'JSON として読めません');
  }

  if (typeof raw?.uid !== 'bigint') throw new VilError('missing-field', 'uid がありません');
  if (!Array.isArray(raw.layout)) throw new VilError('missing-field', 'layout がないか、配列ではありません');

  const layout = raw.layout as (string | number)[][][];
  return {
    identity: { format: 'vil', uid: raw.uid },
    layers: layout.map((rows) => rows.flat().map((kc) => (typeof kc === 'string' ? bindingOf(kc) : NONE))),
    encoders: layout.map((_, layer) =>
      (raw.encoder_layout?.[layer] ?? []).map(([ccw, cw]) => [bindingOf(ccw), bindingOf(cw)] as const),
    ),
  };
}

/** mod-tap の修飾キー */
const MOD_TAP: Record<string, Modifier> = {
  CTL: 'ctrl',
  SFT: 'shift',
  ALT: 'alt',
  GUI: 'gui',
};

/** QMK / Vial のキーコード名（`KC_` を除いたもの）と、中立のキーの名前の対応。Vial の旧名と今の QMK の名前の両方を持つ */
const KEY_NAMES: Record<string, KeyName> = {
  MINUS: 'MINUS',
  MINS: 'MINUS',
  EQUAL: 'EQUAL',
  EQL: 'EQUAL',
  LBRACKET: 'LEFT_BRACKET',
  LEFT_BRACKET: 'LEFT_BRACKET',
  LBRC: 'LEFT_BRACKET',
  RBRACKET: 'RIGHT_BRACKET',
  RIGHT_BRACKET: 'RIGHT_BRACKET',
  RBRC: 'RIGHT_BRACKET',
  BSLASH: 'BACKSLASH',
  BACKSLASH: 'BACKSLASH',
  BSLS: 'BACKSLASH',
  SCOLON: 'SEMICOLON',
  SEMICOLON: 'SEMICOLON',
  SCLN: 'SEMICOLON',
  QUOTE: 'QUOTE',
  QUOT: 'QUOTE',
  GRAVE: 'GRAVE',
  GRV: 'GRAVE',
  COMMA: 'COMMA',
  COMM: 'COMMA',
  DOT: 'DOT',
  SLASH: 'SLASH',
  SLSH: 'SLASH',
  ENTER: 'ENTER',
  ENT: 'ENTER',
  BSPACE: 'BACKSPACE',
  BSPC: 'BACKSPACE',
  BACKSPACE: 'BACKSPACE',
  TAB: 'TAB',
  ESCAPE: 'ESCAPE',
  ESC: 'ESCAPE',
  DELETE: 'DELETE',
  DEL: 'DELETE',
  INSERT: 'INSERT',
  INS: 'INSERT',
  CAPSLOCK: 'CAPS_LOCK',
  CAPS_LOCK: 'CAPS_LOCK',
  CAPS: 'CAPS_LOCK',
  SPACE: 'SPACE',
  SPC: 'SPACE',
  HOME: 'HOME',
  END: 'END',
  PGUP: 'PAGE_UP',
  PAGE_UP: 'PAGE_UP',
  PGDOWN: 'PAGE_DOWN',
  PGDN: 'PAGE_DOWN',
  PAGE_DOWN: 'PAGE_DOWN',
  PSCREEN: 'PRINT_SCREEN',
  PSCR: 'PRINT_SCREEN',
  PRINT_SCREEN: 'PRINT_SCREEN',
  LSHIFT: 'LEFT_SHIFT',
  LSFT: 'LEFT_SHIFT',
  LEFT_SHIFT: 'LEFT_SHIFT',
  RSHIFT: 'RIGHT_SHIFT',
  RSFT: 'RIGHT_SHIFT',
  RIGHT_SHIFT: 'RIGHT_SHIFT',
  LCTRL: 'LEFT_CTRL',
  LCTL: 'LEFT_CTRL',
  LEFT_CTRL: 'LEFT_CTRL',
  RCTRL: 'RIGHT_CTRL',
  RCTL: 'RIGHT_CTRL',
  RIGHT_CTRL: 'RIGHT_CTRL',
  LALT: 'LEFT_ALT',
  LOPT: 'LEFT_ALT',
  LEFT_ALT: 'LEFT_ALT',
  RALT: 'RIGHT_ALT',
  ROPT: 'RIGHT_ALT',
  RIGHT_ALT: 'RIGHT_ALT',
  LGUI: 'LEFT_GUI',
  LCMD: 'LEFT_GUI',
  LWIN: 'LEFT_GUI',
  LEFT_GUI: 'LEFT_GUI',
  RGUI: 'RIGHT_GUI',
  RCMD: 'RIGHT_GUI',
  RWIN: 'RIGHT_GUI',
  RIGHT_GUI: 'RIGHT_GUI',
  UP: 'UP',
  DOWN: 'DOWN',
  LEFT: 'LEFT',
  RIGHT: 'RIGHT',
  MUTE: 'MUTE',
  AUDIO_MUTE: 'MUTE',
  VOLU: 'VOLUME_UP',
  AUDIO_VOL_UP: 'VOLUME_UP',
  VOLD: 'VOLUME_DOWN',
  AUDIO_VOL_DOWN: 'VOLUME_DOWN',
  MPLY: 'PLAY_PAUSE',
  MEDIA_PLAY_PAUSE: 'PLAY_PAUSE',
  MNXT: 'NEXT_TRACK',
  MPRV: 'PREVIOUS_TRACK',
  BTN1: 'MOUSE_BUTTON_1',
  BTN2: 'MOUSE_BUTTON_2',
  BTN3: 'MOUSE_BUTTON_3',
  BTN4: 'MOUSE_BUTTON_4',
  BTN5: 'MOUSE_BUTTON_5',
  WH_U: 'WHEEL_UP',
  WH_D: 'WHEEL_DOWN',
  WH_L: 'WHEEL_LEFT',
  WH_R: 'WHEEL_RIGHT',
};

/** QMK / Vial のキーコード 1 つを、割り当てに変える */
function bindingOf(keycode: string): Binding {
  if (keycode === 'KC_NO') return NONE;
  if (keycode === 'KC_TRNS') return { kind: 'transparent' };

  const mo = keycode.match(/^MO\((\d+)\)$/);
  if (mo) return { kind: 'layer', layer: Number(mo[1]) };

  const lt = keycode.match(/^LT\((\d+),\s*(\w+)\)$/);
  if (lt) return { kind: 'hold-tap', hold: { kind: 'layer', layer: Number(lt[1]) }, tap: bindingOf(lt[2]!) };

  const modTap = keycode.match(/^[LR](CTL|SFT|ALT|GUI)_T\((\w+)\)$/);
  if (modTap) {
    return { kind: 'hold-tap', hold: { kind: 'modifier', modifier: MOD_TAP[modTap[1]!]! }, tap: bindingOf(modTap[2]!) };
  }

  // Shift で変わるキーだけを Shift 付きキーにする。それ以外（LSFT(KC_TAB) など）は知らない割り当てのまま
  const withShift = keycode.match(/^[LR]SFT\((\w+)\)$/);
  if (withShift) {
    const inner = bindingOf(withShift[1]!);
    if (inner.kind === 'key' && (isShiftableKey(inner.key) || isLetterKey(inner.key))) {
      return { kind: 'key-with-shift', key: inner.key };
    }
  }

  const user = keycode.match(/^USER(\d+)$/);
  if (user) return { kind: 'user', id: user[1]! };

  const name = keycode.replace(/^KC_/, '');
  if (/^[A-Z0-9]$/.test(name)) return { kind: 'key', key: name as KeyName };
  if (/^F\d{1,2}$/.test(name)) return { kind: 'key', key: name as KeyName };

  const key = KEY_NAMES[name];
  if (key) return { kind: 'key', key };

  return { kind: 'unknown', name };
}

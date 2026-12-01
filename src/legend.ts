import type { Keycode } from './keymap.js';

/** キートップに書く文字。上段がないキーは 1 段で表示する。 */
export type Legend = {
  /** 上段。Shift 記号かホールド。どちらもないキーは null */
  upper: string | null;
  /** 上段の種類。上段がないキーは null */
  upperKind: 'shifted' | 'hold' | null;
  /** 下段。通常文字、タップ、または機能キーの略称 */
  lower: string;
};

/** mod-tap の修飾キーの略称 */
const MOD_TAP: Record<string, string> = {
  CTL: 'Ctl',
  SFT: 'Sft',
  ALT: 'Alt',
  GUI: 'Gui',
};

/** 通常文字と、US 配列のホスト配列での Shift 記号 */
const SHIFTED: Record<string, readonly [lower: string, upper: string]> = {
  '1': ['1', '!'],
  '2': ['2', '@'],
  '3': ['3', '#'],
  '4': ['4', '$'],
  '5': ['5', '%'],
  '6': ['6', '^'],
  '7': ['7', '&'],
  '8': ['8', '*'],
  '9': ['9', '('],
  '0': ['0', ')'],
  MINUS: ['-', '_'],
  MINS: ['-', '_'],
  EQUAL: ['=', '+'],
  EQL: ['=', '+'],
  LBRACKET: ['[', '{'],
  LEFT_BRACKET: ['[', '{'],
  LBRC: ['[', '{'],
  RBRACKET: [']', '}'],
  RIGHT_BRACKET: [']', '}'],
  RBRC: [']', '}'],
  BSLASH: ['\\', '|'],
  BACKSLASH: ['\\', '|'],
  BSLS: ['\\', '|'],
  SCOLON: [';', ':'],
  SEMICOLON: [';', ':'],
  SCLN: [';', ':'],
  QUOTE: ["'", '"'],
  QUOT: ["'", '"'],
  GRAVE: ['`', '~'],
  GRV: ['`', '~'],
  COMMA: [',', '<'],
  COMM: [',', '<'],
  DOT: ['.', '>'],
  SLASH: ['/', '?'],
  SLSH: ['/', '?'],
};

/** Shift で変わらないキーの略称 */
const NAMED: Record<string, string> = {
  ENTER: 'Ent',
  ENT: 'Ent',
  BSPACE: 'Bspc',
  BSPC: 'Bspc',
  BACKSPACE: 'Bspc',
  TAB: 'Tab',
  ESCAPE: 'Esc',
  ESC: 'Esc',
  DELETE: 'Del',
  DEL: 'Del',
  INSERT: 'Ins',
  INS: 'Ins',
  CAPSLOCK: 'Caps',
  CAPS_LOCK: 'Caps',
  CAPS: 'Caps',
  SPACE: 'Spc',
  SPC: 'Spc',
  HOME: 'Home',
  END: 'End',
  PGUP: 'PgUp',
  PAGE_UP: 'PgUp',
  PGDOWN: 'PgDn',
  PGDN: 'PgDn',
  PAGE_DOWN: 'PgDn',
  PSCREEN: 'PScr',
  PSCR: 'PScr',
  PRINT_SCREEN: 'PScr',
  LSHIFT: 'Sft',
  RSHIFT: 'Sft',
  LSFT: 'Sft',
  RSFT: 'Sft',
  LEFT_SHIFT: 'Sft',
  RIGHT_SHIFT: 'Sft',
  LCTRL: 'Ctl',
  RCTRL: 'Ctl',
  LCTL: 'Ctl',
  RCTL: 'Ctl',
  LEFT_CTRL: 'Ctl',
  RIGHT_CTRL: 'Ctl',
  LALT: 'Alt',
  RALT: 'Alt',
  LOPT: 'Alt',
  ROPT: 'Alt',
  LEFT_ALT: 'Alt',
  RIGHT_ALT: 'Alt',
  LGUI: 'Gui',
  RGUI: 'Gui',
  LCMD: 'Gui',
  RCMD: 'Gui',
  LWIN: 'Gui',
  RWIN: 'Gui',
  LEFT_GUI: 'Gui',
  RIGHT_GUI: 'Gui',
  UP: '↑',
  DOWN: '↓',
  LEFT: '←',
  RIGHT: '→',
  MUTE: 'Mute',
  AUDIO_MUTE: 'Mute',
  VOLU: 'Vol+',
  AUDIO_VOL_UP: 'Vol+',
  VOLD: 'Vol-',
  AUDIO_VOL_DOWN: 'Vol-',
  MPLY: 'Play',
  MEDIA_PLAY_PAUSE: 'Play',
  MNXT: 'Next',
  MPRV: 'Prev',
  BTN1: 'Btn1',
  BTN2: 'Btn2',
  BTN3: 'Btn3',
  BTN4: 'Btn4',
  BTN5: 'Btn5',
  WH_U: 'WhU',
  WH_D: 'WhD',
  WH_L: 'WhL',
  WH_R: 'WhR',
};

/** キーコードを、キートップに書く文字に変える */
export function legendOf(keycode: Keycode | null, maxWidth: number): Legend {
  if (!keycode || keycode === 'KC_NO') return single('');
  if (keycode === 'KC_TRNS') return single('▽');

  const mo = keycode.match(/^MO\((\d+)\)$/);
  if (mo) return single(`L${mo[1]}`);

  const lt = keycode.match(/^LT\((\d+),\s*(\w+)\)$/);
  if (lt) return withHold(`L${lt[1]}`, lt[2]!, maxWidth);

  const modTap = keycode.match(/^[LR](CTL|SFT|ALT|GUI)_T\((\w+)\)$/);
  if (modTap) return withHold(MOD_TAP[modTap[1]!]!, modTap[2]!, maxWidth);

  const user = keycode.match(/^USER(\d+)$/);
  if (user) return single(`U${user[1]}`);

  const name = keycode.replace(/^KC_/, '');

  if (/^[A-Z]$/.test(name)) return single(name);

  const shifted = SHIFTED[name];
  if (shifted) return { upper: shifted[1], upperKind: 'shifted', lower: shifted[0] };

  const named = NAMED[name];
  if (named) return single(named);

  if (/^F\d{1,2}$/.test(name)) return single(name);

  // 知らないキーコードは、名前を枠に収まるよう切り詰めて出す
  return single(name.slice(0, maxWidth));
}

/** 上段のない 1 段のキー */
function single(lower: string): Legend {
  return { upper: null, upperKind: null, lower };
}

/** ホールドとタップがあるキー。上段にホールドを出し、タップの Shift 記号は出さない */
function withHold(hold: string, tap: Keycode, maxWidth: number): Legend {
  return { upper: hold, upperKind: 'hold', lower: legendOf(tap, maxWidth).lower };
}

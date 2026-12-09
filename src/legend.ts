import { isShiftableKey, type Binding, type Hold, type KeyName, type Modifier, type NamedKey, type ShiftableKey } from './keymap.js';

/** キートップに書く文字。上段がないキーは 1 段で表示する。 */
export type Legend = {
  /** 上段。Shift 記号かホールド。どちらもないキーは null */
  upper: string | null;
  /** 上段の種類。上段がないキーは null */
  upperKind: 'shifted' | 'hold' | null;
  /** 下段。通常文字、タップ、または機能キーの略称 */
  lower: string;
};

/** 修飾キーの略称 */
const MODIFIER: Record<Modifier, string> = {
  ctrl: 'Ctl',
  shift: 'Sft',
  alt: 'Alt',
  gui: 'Gui',
};

/** 通常文字と、US 配列のホスト配列での Shift 記号 */
const SHIFTED: Record<ShiftableKey, readonly [lower: string, upper: string]> = {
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
  EQUAL: ['=', '+'],
  LEFT_BRACKET: ['[', '{'],
  RIGHT_BRACKET: [']', '}'],
  BACKSLASH: ['\\', '|'],
  SEMICOLON: [';', ':'],
  QUOTE: ["'", '"'],
  GRAVE: ['`', '~'],
  COMMA: [',', '<'],
  DOT: ['.', '>'],
  SLASH: ['/', '?'],
};

/** Shift で変わらないキーの略称 */
const NAMED: Record<NamedKey, string> = {
  ENTER: 'Ent',
  BACKSPACE: 'Bspc',
  TAB: 'Tab',
  ESCAPE: 'Esc',
  DELETE: 'Del',
  INSERT: 'Ins',
  CAPS_LOCK: 'Caps',
  SPACE: 'Spc',
  HOME: 'Home',
  END: 'End',
  PAGE_UP: 'PgUp',
  PAGE_DOWN: 'PgDn',
  PRINT_SCREEN: 'PScr',
  LEFT_SHIFT: 'Sft',
  RIGHT_SHIFT: 'Sft',
  LEFT_CTRL: 'Ctl',
  RIGHT_CTRL: 'Ctl',
  LEFT_ALT: 'Alt',
  RIGHT_ALT: 'Alt',
  LEFT_GUI: 'Gui',
  RIGHT_GUI: 'Gui',
  UP: '↑',
  DOWN: '↓',
  LEFT: '←',
  RIGHT: '→',
  MUTE: 'Mute',
  VOLUME_UP: 'Vol+',
  VOLUME_DOWN: 'Vol-',
  PLAY_PAUSE: 'Play',
  NEXT_TRACK: 'Next',
  PREVIOUS_TRACK: 'Prev',
  MOUSE_BUTTON_1: 'Btn1',
  MOUSE_BUTTON_2: 'Btn2',
  MOUSE_BUTTON_3: 'Btn3',
  MOUSE_BUTTON_4: 'Btn4',
  MOUSE_BUTTON_5: 'Btn5',
  WHEEL_UP: 'WhU',
  WHEEL_DOWN: 'WhD',
  WHEEL_LEFT: 'WhL',
  WHEEL_RIGHT: 'WhR',
  LANG1: 'かな',
  LANG2: '英数',
};

/** 割り当てを、キートップに書く文字に変える */
export function legendOf(binding: Binding | null, maxWidth: number): Legend {
  switch (binding?.kind) {
    case undefined:
    case 'none':
      return single('');
    case 'transparent':
      return single('▽');
    case 'layer':
      return single(`L${binding.layer}`);
    case 'hold-tap':
      return withHold(holdOf(binding.hold), binding.tap, maxWidth);
    case 'mouse-click':
      return single(binding.button === 'left' ? 'LClk' : 'RClk');
    case 'output':
      return single(binding.output === 'usb' ? 'USB' : 'BLE');
    case 'bluetooth-next':
      return single('BT>');
    case 'user':
      return single(`U${binding.id}`);
    case 'key':
      return keyLegend(binding.key);
    case 'key-with-shift':
      // 押しただけで出る文字を 1 段で書く。英字は Shift しても名前のまま
      return single(isShiftableKey(binding.key) ? SHIFTED[binding.key][1] : binding.key);
    case 'unknown':
      // 知らない割り当ては、名前を枠に収まるよう切り詰めて出す
      return single(binding.name.slice(0, maxWidth));
  }
}

function keyLegend(key: KeyName): Legend {
  if (isShiftableKey(key)) {
    const [lower, upper] = SHIFTED[key];
    return { upper, upperKind: 'shifted', lower };
  }
  if (key in NAMED) return single(NAMED[key as NamedKey]);
  // 英字とファンクションキーは名前のまま 1 段で出す
  return single(key);
}

function holdOf(hold: Hold): string {
  return hold.kind === 'layer' ? `L${hold.layer}` : MODIFIER[hold.modifier];
}

/** 上段のない 1 段のキー */
function single(lower: string): Legend {
  return { upper: null, upperKind: null, lower };
}

/** ホールドとタップがあるキー。上段にホールドを出し、タップの Shift 記号は出さない */
function withHold(hold: string, tap: Binding, maxWidth: number): Legend {
  return { upper: hold, upperKind: 'hold', lower: legendOf(tap, maxWidth).lower };
}

import type { Keymap } from './keymap.js';
import { parseVil } from './vil.js';
import { parseZmk } from './zmk.js';

/** ファイルの拡張子で形式を決めて読み込む。`.keymap` は ZMK、それ以外は `.vil` として読む */
export function parseKeymap(path: string, source: string): Keymap {
  return path.endsWith('.keymap') ? parseZmk(source) : parseVil(source);
}

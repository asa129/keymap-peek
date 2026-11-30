// PROTOTYPE — 捨てるコード。本番では使わない。
// 問い: ホールドのキートップをどう見せるか（#5）
//   案1: 印なし（色だけ）  案2: ▴L1 のような印付き  案3: 修飾キーを ⌃⇧⌥⌘ で表示
// 実行: npx tsx src/prototype-hold-legend.tsx
// 操作: ←/→ で案を切り替え、m で色なし表示、q で終了

import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { Box, render, Text, useApp, useInput } from 'ink';
import { parseVil } from './keymap.js';
import { findKeyboard, type PhysicalKey } from './keyboards.js';
import { legendOf } from './legend.js';

type Upper = { text: string; kind: 'shifted' | 'hold' } | null;
type Cap = { upper: Upper; lower: string };
type Variant = { key: string; name: string; cap: (keycode: string) => Cap };

const MOD_NAME: Record<string, string> = { CTL: 'Ctl', SFT: 'Sft', ALT: 'Alt', GUI: 'Gui' };
const MOD_SYMBOL: Record<string, string> = { CTL: '⌃', SFT: '⇧', ALT: '⌥', GUI: '⌘' };

/** ホールドとタップに分ける。ホールドがないキーは null */
function splitHold(keycode: string): { layer?: number; mod?: string; tap: string } | null {
  const lt = keycode.match(/^LT\((\d+),\s*(\w+)\)$/);
  if (lt) return { layer: Number(lt[1]), tap: lt[2]! };
  const mt = keycode.match(/^[LR](CTL|SFT|ALT|GUI)_T\((\w+)\)$/);
  if (mt) return { mod: mt[1]!, tap: mt[2]! };
  return null;
}

function plainCap(keycode: string): Cap {
  const mo = keycode.match(/^MO\((\d+)\)$/);
  if (mo) return { upper: null, lower: `L${mo[1]}` };
  const { upper, lower } = legendOf(keycode, 4);
  return { upper: upper ? { text: upper, kind: 'shifted' } : null, lower };
}

function holdCap(keycode: string, holdText: (h: { layer?: number; mod?: string }) => string): Cap {
  const hold = splitHold(keycode);
  if (!hold) return plainCap(keycode);
  return { upper: { text: holdText(hold), kind: 'hold' }, lower: legendOf(hold.tap, 4).lower };
}

const variants: Variant[] = [
  {
    key: '1',
    name: '印なし（色だけ）',
    cap: (kc) => holdCap(kc, (h) => (h.mod ? MOD_NAME[h.mod]! : `L${h.layer}`)),
  },
  {
    key: '2',
    name: '▴ 印付き',
    cap: (kc) => holdCap(kc, (h) => `▴${h.mod ? MOD_NAME[h.mod]! : `L${h.layer}`}`),
  },
  {
    key: '3',
    name: '修飾キーを ⌃⇧⌥⌘ で表示',
    cap: (kc) => holdCap(kc, (h) => (h.mod ? MOD_SYMBOL[h.mod]! : `L${h.layer}`)),
  },
];

/** 見比べる 3 キー */
const FOCUS = ['LT(1,KC_SPC)', 'LCTL_T(KC_A)', 'KC_2'];

/** サンプルのレイヤー 0 に、ホールド付きのキーを混ぜる（ホームロウ修飾の想定） */
const REPLACE: Record<string, string> = {
  KC_Q: 'KC_2',
  KC_A: 'LCTL_T(KC_A)',
  KC_S: 'LSFT_T(KC_S)',
  KC_D: 'LALT_T(KC_D)',
  KC_F: 'LGUI_T(KC_F)',
};

function KeyCap({ cap, mono, kind }: { cap: Cap; mono: boolean; kind?: PhysicalKey['kind'] }) {
  const color = cap.upper?.kind === 'hold' && !mono ? 'cyan' : undefined;
  return (
    <Box
      width={6}
      height={4}
      flexDirection="column"
      alignItems="center"
      borderStyle={kind === 'encoder' ? 'round' : 'single'}
    >
      <Text color={color} bold={!!color}>
        {cap.upper?.text ?? ' '}
      </Text>
      <Text>{cap.lower || ' '}</Text>
    </Box>
  );
}

function Prototype({ layer0 }: { layer0: { key: PhysicalKey; keycode: string | null }[] }) {
  const { exit } = useApp();
  const [index, setIndex] = useState(0);
  const [mono, setMono] = useState(false);
  const variant = variants[index]!;

  useInput((input, key) => {
    if (input === 'q') exit();
    if (input === 'm') setMono((m) => !m);
    if (key.rightArrow) setIndex((i) => (i + 1) % variants.length);
    if (key.leftArrow) setIndex((i) => (i + variants.length - 1) % variants.length);
  });

  const grid = Array.from({ length: 4 }, (_, y) =>
    Array.from({ length: 14 }, (_, x) => layer0.find((k) => k.key.x === x && k.key.y === y)),
  );

  return (
    <Box flexDirection="column">
      <Text inverse> PROTOTYPE: ホールドの見せ方 </Text>
      <Text>
        案{variant.key}/{variants.length}: <Text bold>{variant.name}</Text>
        {mono ? '  [色なし]' : ''}
      </Text>

      <Box marginTop={1}>
        {FOCUS.map((kc) => (
          <Box key={kc} flexDirection="column" alignItems="center" marginRight={2}>
            <KeyCap cap={variant.cap(kc)} mono={mono} />
            <Text dimColor>{kc}</Text>
          </Box>
        ))}
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text dimColor>レイヤー 0（Q→KC_2、A S D F→ホームロウ修飾、左親指 Spc→LT(1,KC_SPC)）</Text>
        {grid.map((cells, y) => (
          <Box key={y}>
            {cells.map((cell, x) => (
              <Box key={x} marginLeft={x === 7 ? 2 : 0}>
                {cell ? (
                  <KeyCap cap={variant.cap(cell.keycode ?? '')} mono={mono} kind={cell.key.kind} />
                ) : (
                  <Box width={6} height={4} />
                )}
              </Box>
            ))}
          </Box>
        ))}
      </Box>

      <Text dimColor>←/→ 案を切り替え   m 色なし表示   q 終了</Text>
    </Box>
  );
}

const source = readFileSync(new URL('../samples/cornix-default-keymap.vil', import.meta.url), 'utf8');
const keymap = parseVil(source);
const keyboard = findKeyboard(keymap.uid)!;
const layer0 = keyboard.keys.map((key) => {
  const [row, col] = key.matrix;
  let keycode = keymap.layers[0]?.[row]?.[col] ?? null;
  if (keycode && REPLACE[keycode]) keycode = REPLACE[keycode]!;
  // 左親指の Spc（マトリクス位置 [3, 5]）だけを LT にする
  if (row === 3 && col === 5) keycode = 'LT(1,KC_SPC)';
  return { key, keycode };
});

render(<Prototype layer0={layer0} />);

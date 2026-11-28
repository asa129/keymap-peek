#!/usr/bin/env node
/// <reference types="node" />
// PROTOTYPE — レイヤー表示の見た目を 3 案で比べるための使い捨て CLI。
// 「Cornix のレイヤー表示を 3 案（A キーキャップ型 / B コンパクト型 / C Shift 面分離型）で並べ、←/→ で切り替える」
// 実行: npm run prototype:layer-view -- [path.vil] [--variant=B]
import { Box, Text, render, useApp, useInput } from 'ink';
import { useState } from 'react';
import { loadLayers } from './data.js';
import * as A from './VariantA.js';
import * as B from './VariantB.js';
import * as C from './VariantC.js';

const VARIANTS = [
  { key: 'A', name: A.name, View: A.VariantA },
  { key: 'B', name: B.name, View: B.VariantB },
  { key: 'C', name: C.name, View: C.VariantC },
];

const args = process.argv.slice(2);
const path = args.find((a) => !a.startsWith('--')) ?? 'samples/cornix-default-keymap.vil';
const initial = Math.max(0, VARIANTS.findIndex((v) => `--variant=${v.key}` === args.find((a) => a.startsWith('--variant='))));
const { uid, layers } = loadLayers(path);

function Switcher({ v }: { v: number }) {
  const cur = VARIANTS[v]!;
  return (
    <Box marginTop={1}>
      <Text backgroundColor="white" color="black">
        {` ◀  ${cur.key} (${cur.name})  ▶ `}
      </Text>
      <Text dimColor>{`  ←/→ 案  ↑/↓・0-9 レイヤー  q 終了   再現: --variant=${cur.key}`}</Text>
    </Box>
  );
}

function PrototypeApp() {
  const { exit } = useApp();
  const [v, setV] = useState(initial);
  const [layer, setLayer] = useState(0);
  const n = VARIANTS.length;
  const L = layers.length;

  useInput((input, key) => {
    if (input === 'q') exit();
    if (key.leftArrow) setV((x) => (x + n - 1) % n);
    if (key.rightArrow) setV((x) => (x + 1) % n);
    if (key.upArrow) setLayer((x) => (x + L - 1) % L);
    if (key.downArrow || key.tab) setLayer((x) => (x + 1) % L);
    if (/^\d$/.test(input) && Number(input) < L) setLayer(Number(input));
  });

  const { View } = VARIANTS[v]!;
  return (
    <Box flexDirection="column">
      <Text dimColor>keymap-peek [PROTOTYPE]  {path}  uid={uid}</Text>
      <Box marginTop={1}><View layers={layers} current={layer} /></Box>
      <Switcher v={v} />
    </Box>
  );
}

render(<PrototypeApp />);

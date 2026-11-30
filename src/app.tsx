import { useEffect, useMemo } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { parseVil, type Keycode, type Keymap } from './keymap.js';
import { findKeyboard, type Keyboard, type PhysicalKey } from './keyboards.js';
import { legendOf } from './legend.js';

/** キー 1 つの枠の幅（枠線を含む） */
const KEY_WIDTH = 6;
/** 枠の内側に書ける文字数 */
const LABEL_WIDTH = KEY_WIDTH - 2;
/** キー 1 つの枠の高さ（枠線を含む）。上段と下段の 2 段 */
const KEY_HEIGHT = 4;
/** 左手と右手の間の隙間 */
const SPLIT_GAP = 2;

type Props = {
  /** `.vil` ファイルの中身 */
  source: string;
};

export function App({ source }: Props) {
  const keymap = useMemo(() => parseVil(source), [source]);
  const keyboard = findKeyboard(keymap.uid);

  if (!keyboard) return <UnsupportedKeyboard uid={keymap.uid} />;
  return <KeymapView keymap={keymap} keyboard={keyboard} />;
}

function UnsupportedKeyboard({ uid }: { uid: bigint }) {
  const { exit } = useApp();
  const message = `対応していないキーボードです (uid: ${uid})`;

  useEffect(() => {
    exit(new Error(message));
  }, [exit, message]);

  return <Text color="red">{message}</Text>;
}

function KeymapView({ keymap, keyboard }: { keymap: Keymap; keyboard: Keyboard }) {
  const { exit } = useApp();
  const layer = 0;

  useInput((input) => {
    if (input === 'q') exit();
  });

  const rows = Array.from({ length: keyboard.height }, (_, y) =>
    Array.from({ length: keyboard.width }, (_, x) =>
      keyboard.keys.find((k) => k.x === x && k.y === y),
    ),
  );

  return (
    <Box flexDirection="column">
      <Text bold>
        {keyboard.name} - Layer {layer}
      </Text>
      {rows.map((cells, y) => (
        <Box key={y}>
          {cells.map((key, x) => (
            <Box key={x} marginLeft={x === keyboard.splitAt ? SPLIT_GAP : 0}>
              {key ? (
                <KeyCap keycode={keycodeAt(keymap, layer, key)} kind={key.kind} />
              ) : (
                <Box width={KEY_WIDTH} height={KEY_HEIGHT} />
              )}
            </Box>
          ))}
        </Box>
      ))}
      <Text dimColor>q で終了</Text>
    </Box>
  );
}

function KeyCap({ keycode, kind }: { keycode: Keycode | null; kind: PhysicalKey['kind'] }) {
  const { upper, lower } = legendOf(keycode, LABEL_WIDTH);
  return (
    <Box
      width={KEY_WIDTH}
      height={KEY_HEIGHT}
      flexDirection="column"
      alignItems="center"
      borderStyle={kind === 'encoder' ? 'round' : 'single'}
    >
      <Text>{upper ?? ' '}</Text>
      <Text>{lower || ' '}</Text>
    </Box>
  );
}

function keycodeAt(keymap: Keymap, layer: number, key: PhysicalKey): Keycode | null {
  const [row, col] = key.matrix;
  return keymap.layers[layer]?.[row]?.[col] ?? null;
}

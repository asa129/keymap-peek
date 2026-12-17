import { useEffect, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { NONE, type Binding, type EncoderRotation, type KeyboardIdentity, type Keymap } from './keymap.js';
import { findKeyboard, isEmptyLayer, type Keyboard, type PhysicalKey } from './keyboards.js';
import { legendOf } from './legend.js';

/** キー 1 つの枠の幅（枠線を含む） */
const KEY_WIDTH = 6;
/** 枠の内側に書ける文字数 */
const LABEL_WIDTH = KEY_WIDTH - 2;
/** キー 1 つの枠の高さ（枠線を含む）。上段と下段の 2 段 */
const KEY_HEIGHT = 4;
/** ホールドの上段の色。上段は英字の略称か記号かで区別できるので、色は補助 */
const HOLD_COLOR = 'cyan';
/** 左手と右手の間の隙間 */
const SPLIT_GAP = 2;

type Props = {
  /** 読み込んだキーマップ。読み込み方（.vil / ZMK）には依存しない */
  keymap: Keymap;
  /** ターミナルの幅（文字数） */
  columns: number;
};

export function App({ keymap, columns }: Props) {
  const keyboard = findKeyboard(keymap.identity);

  if (!keyboard) return <UnsupportedKeyboard identity={keymap.identity} />;
  return <KeymapView keymap={keymap} keyboard={keyboard} columns={columns} />;
}

/** キーマップを描くのに必要なターミナルの幅。物理配置の列数とキーの幅から計算する */
function requiredWidth(keyboard: Keyboard): number {
  return keyboard.width * KEY_WIDTH + SPLIT_GAP;
}

function UnsupportedKeyboard({ identity }: { identity: KeyboardIdentity }) {
  const { exit } = useApp();
  const clue = identity.format === 'vil' ? `uid: ${identity.uid}` : `割り当ての数: ${identity.bindingCount}`;
  const message = `対応していないキーボードです (${clue})`;

  useEffect(() => {
    exit(new Error(message));
  }, [exit, message]);

  return <Text color="red">{message}</Text>;
}

function KeymapView({ keymap, keyboard, columns }: { keymap: Keymap; keyboard: Keyboard; columns: number }) {
  const { exit } = useApp();
  const [layer, setLayer] = useState(0);
  const lastLayer = keymap.layers.length - 1;

  useInput((input, key) => {
    if (input === 'q') exit();
    if (/^[0-9]$/.test(input) && Number(input) <= lastLayer) setLayer(Number(input));
    if (key.rightArrow) setLayer((l) => Math.min(l + 1, lastLayer));
    if (key.leftArrow) setLayer((l) => Math.max(l - 1, 0));
  });

  // 幅が足りないときは、崩れた表示の代わりに案内を出す。選んでいるレイヤーは保つ
  const needed = requiredWidth(keyboard);
  if (columns < needed) {
    return (
      <Box flexDirection="column">
        <Text color="yellow">ターミナルの幅を広げてください</Text>
        <Text>
          必要な幅: {needed} 文字 / 今の幅: {columns} 文字
        </Text>
        <Text dimColor>q で終了</Text>
      </Box>
    );
  }

  const rows = Array.from({ length: keyboard.height }, (_, y) =>
    Array.from({ length: keyboard.width }, (_, x) => ({
      key: keyboard.keys.find((k) => k.x === x && k.y === y),
      rotation: keyboard.rotations.find((r) => r.x === x && r.y === y),
    })),
  );

  return (
    <Box flexDirection="column">
      <Box>
        <Text bold>{keyboard.name}</Text>
        <LayerList keymap={keymap} keyboard={keyboard} current={layer} />
      </Box>
      {rows.map((cells, y) => (
        <Box key={y}>
          {cells.map(({ key, rotation }, x) => (
            <Box key={x} marginLeft={x === keyboard.splitAt ? SPLIT_GAP : 0}>
              {key ? (
                <KeyCap binding={bindingAt(keymap, layer, key)} kind={key.kind} />
              ) : rotation ? (
                <Rotation rotation={keymap.encoders[layer]?.[rotation.encoder]} />
              ) : (
                <Box width={KEY_WIDTH} height={KEY_HEIGHT} />
              )}
            </Box>
          ))}
        </Box>
      ))}
      <Text dimColor>0〜9 / ←→ でレイヤーを切り替え   q で終了</Text>
    </Box>
  );
}

/**
 * レイヤーの一覧。今のレイヤーは角括弧で囲み、空レイヤーは番号の前に · を付けてグレーにする。
 * 色がなくても区別できるよう、色と記号の両方を使う。
 */
function LayerList({ keymap, keyboard, current }: { keymap: Keymap; keyboard: Keyboard; current: number }) {
  return (
    <Box marginLeft={2} gap={1}>
      {keymap.layers.map((layer, n) => {
        const empty = isEmptyLayer(keyboard, layer);
        const name = `${empty ? '·' : ''}${n}`;
        return n === current ? (
          <Text key={n} inverse dimColor={empty}>
            [{name}]
          </Text>
        ) : (
          <Text key={n} dimColor={empty}>
            {' '}
            {name}{' '}
          </Text>
        );
      })}
    </Box>
  );
}

/** エンコーダーの回転の割り当て。枠は付けず、キー 1 つ分の場所に 2 行で書く */
function Rotation({ rotation }: { rotation: EncoderRotation | undefined }) {
  const [ccw, cw] = rotation ?? [null, null];
  return (
    <Box width={KEY_WIDTH} height={KEY_HEIGHT} flexDirection="column" justifyContent="center">
      {rotation && (
        <>
          <Text>↺ {legendOf(ccw, LABEL_WIDTH).lower}</Text>
          <Text>↻ {legendOf(cw, LABEL_WIDTH).lower}</Text>
        </>
      )}
    </Box>
  );
}

function KeyCap({ binding, kind }: { binding: Binding; kind: PhysicalKey['kind'] }) {
  const { upper, upperKind, lower } = legendOf(binding, LABEL_WIDTH);
  return (
    <Box
      width={KEY_WIDTH}
      height={KEY_HEIGHT}
      flexDirection="column"
      alignItems="center"
      borderStyle={kind === 'encoder' ? 'round' : 'single'}
    >
      <Text color={upperKind === 'hold' ? HOLD_COLOR : undefined}>{upper ?? ' '}</Text>
      <Text>{lower || ' '}</Text>
    </Box>
  );
}

function bindingAt(keymap: Keymap, layer: number, key: PhysicalKey): Binding {
  return keymap.layers[layer]?.[key.position] ?? NONE;
}

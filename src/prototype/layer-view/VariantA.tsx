// PROTOTYPE 案 A: キーキャップ型
// 1 キー = 枠付きの小さな箱。上段に Shift 記号、下段に通常文字（実物のキーキャップの刻印と同じ並び）。
// レイヤーは上部のタブ。エンコーダーは実物の位置（3 段目の内側）に丸い箱で描く。
import { Box, Text } from 'ink';
import type { Encoder, Key, Layer } from './data.js';

export const name = 'キーキャップ型';

const W = 7;

function Cap({ k }: { k: Key }) {
  const top = k.hold ? 'hold' : (k.shift ?? '');
  const color = k.kind === 'layer' ? 'cyan' : k.kind === 'func' ? 'yellow' : undefined;
  return (
    <Box flexShrink={0} borderStyle="single" borderDimColor={k.kind === 'none'} width={W} height={4} flexDirection="column" alignItems="center">
      <Text dimColor color={k.hold ? 'cyan' : undefined}>{top || ' '}</Text>
      <Text bold color={color} dimColor={k.kind === 'trans'}>{k.normal || ' '}</Text>
    </Box>
  );
}

function Knob({ e }: { e: Encoder }) {
  return (
    <Box flexShrink={0} borderStyle="round" borderColor="magenta" width={15} height={4} flexDirection="column" alignItems="center">
      <Text dimColor>↺{e.ccw.normal} ↻{e.cw.normal}</Text>
      <Text bold color="magenta">{e.press.normal || '·'}</Text>
    </Box>
  );
}

function Half({ rows, encoder, side }: { rows: Key[][]; encoder: Encoder; side: 'L' | 'R' }) {
  return (
    <Box flexDirection="column">
      {rows.map((row, r) => {
        const knob = r === 2 ? <Knob e={encoder} /> : <Box flexShrink={0} width={15} />;
        return (
          <Box key={r}>
            {side === 'R' && knob}
            {row.map((k, c) => <Cap key={c} k={k} />)}
            {side === 'L' && knob}
          </Box>
        );
      })}
    </Box>
  );
}

export function VariantA({ layers, current }: { layers: Layer[]; current: number }) {
  const layer = layers[current]!;
  return (
    <Box flexDirection="column">
      <Box gap={1} marginBottom={1}>
        {layers.map((l) => (
          <Text key={l.index} inverse={l.index === current} dimColor={l.empty && l.index !== current} strikethrough={l.empty}>
            {` L${l.index} `}
          </Text>
        ))}
      </Box>
      <Box gap={2}>
        <Half rows={layer.left} encoder={layer.encoders[0]} side="L" />
        <Half rows={layer.right} encoder={layer.encoders[1]} side="R" />
      </Box>
      {layer.empty && <Text dimColor>（このレイヤーは空）</Text>}
    </Box>
  );
}

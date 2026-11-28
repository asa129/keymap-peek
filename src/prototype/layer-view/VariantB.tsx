// PROTOTYPE 案 B: コンパクト型
// 枠なし・1 キー 1 行。「通常文字 + 小さく Shift 記号」を横に並べ、狭い端末でも収まる密度を優先。
// レイヤー一覧は左サイドバー（空レイヤーは薄く）。エンコーダーの詳細は下部の欄にまとめ、盤面には ◎ だけ置く。
import { Box, Text } from 'ink';
import type { Key, Layer } from './data.js';

export const name = 'コンパクト型';

const W = 6;

function Cell({ k }: { k: Key }) {
  if (k.kind === 'none') return <Text dimColor>{'·'.padEnd(W)}</Text>;
  if (k.kind === 'trans') return <Text dimColor>{'▽'.padEnd(W)}</Text>;
  if (k.kind === 'layer')
    return <Text color="cyan" underline>{k.normal}</Text>;
  const rest = W - k.normal.length - (k.shift ? k.shift.length : 0);
  return (
    <Text>
      <Text bold color={k.kind === 'func' ? 'yellow' : undefined}>{k.normal}</Text>
      {k.shift && <Text dimColor>{k.shift}</Text>}
      {' '.repeat(Math.max(1, rest))}
    </Text>
  );
}

function Grid({ layer }: { layer: Layer }) {
  return (
    <Box flexDirection="column">
      {layer.left.map((lrow, r) => (
        <Box key={r}>
          {lrow.map((k, c) => <Box key={c} width={W}><Cell k={k} /></Box>)}
          <Box width={3}><Text color="magenta">{r === 2 ? '◎' : ' '}</Text></Box>
          <Box width={4}><Text dimColor>│</Text></Box>
          <Box width={3}><Text color="magenta">{r === 2 ? '◎' : ' '}</Text></Box>
          {layer.right[r]!.map((k, c) => <Box key={c} width={W}><Cell k={k} /></Box>)}
        </Box>
      ))}
    </Box>
  );
}

export function VariantB({ layers, current }: { layers: Layer[]; current: number }) {
  const layer = layers[current]!;
  const [el, er] = layer.encoders;
  return (
    <Box>
      <Box flexDirection="column" width={10} borderStyle="single" borderTop={false} borderBottom={false} borderLeft={false} marginRight={1}>
        {layers.map((l) => (
          <Text key={l.index} bold={l.index === current} dimColor={l.empty && l.index !== current} color={l.index === current ? 'green' : undefined}>
            {l.index === current ? '▶ ' : '  '}L{l.index}{l.empty ? ' 空' : ''}
          </Text>
        ))}
      </Box>
      <Box flexDirection="column">
        <Text bold>Layer {layer.index}{layer.empty ? '  (空)' : ''}</Text>
        <Box marginY={1}><Grid layer={layer} /></Box>
        <Text dimColor>◎ 左ノブ  押:{el.press.normal || '-'}  ↺{el.ccw.normal}  ↻{el.cw.normal}</Text>
        <Text dimColor>◎ 右ノブ  押:{er.press.normal || '-'}  ↺{er.ccw.normal}  ↻{er.cw.normal}</Text>
        <Text dimColor>下線 = ホールドでレイヤー切替</Text>
      </Box>
    </Box>
  );
}

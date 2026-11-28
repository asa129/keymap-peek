// PROTOTYPE 案 C: Shift 面分離型
// 1 レイヤーを「通常の面」と「Shift の面」の 2 枚の表に分けて上下に描く。
// 1 マスに 1 文字だけなので読み間違えにくい代わりに、縦に長い。
// レイヤーは大きな見出し + ページ番号。エンコーダーは右の欄にまとめる。空レイヤーは表を畳む。
import { Box, Text } from 'ink';
import type { Key, Layer } from './data.js';

export const name = 'Shift 面分離型';

const W = 6;
const cell = (s: string) => {
  const pad = W - s.length;
  const l = Math.floor(pad / 2);
  return ' '.repeat(Math.max(0, l)) + s + ' '.repeat(Math.max(0, pad - l));
};

function Table({ rows, pick, title }: { rows: Key[][]; pick: (k: Key) => string; title: string }) {
  const n = rows[0]!.length;
  const line = (l: string, m: string, r: string) => l + Array(n).fill('─'.repeat(W)).join(m) + r;
  return (
    <Box flexDirection="column">
      <Text dimColor>{title}</Text>
      <Text dimColor>{line('┌', '┬', '┐')}</Text>
      {rows.map((row, r) => (
        <Box key={r} flexDirection="column">
          <Text>
            <Text dimColor>│</Text>
            {row.map((k, c) => (
              <Text key={c}>
                <Text bold={k.kind === 'char'} color={k.kind === 'layer' ? 'black' : k.kind === 'func' ? 'yellow' : undefined} backgroundColor={k.kind === 'layer' ? 'cyan' : undefined}>
                  {cell(pick(k))}
                </Text>
                <Text dimColor>│</Text>
              </Text>
            ))}
          </Text>
          {r < rows.length - 1 && <Text dimColor>{line('├', '┼', '┤')}</Text>}
        </Box>
      ))}
      <Text dimColor>{line('└', '┴', '┘')}</Text>
    </Box>
  );
}

function Plane({ layer, pick, title }: { layer: Layer; pick: (k: Key) => string; title: string }) {
  return (
    <Box gap={3}>
      <Table rows={layer.left} pick={pick} title={`${title}・左手`} />
      <Table rows={layer.right} pick={pick} title={`${title}・右手`} />
    </Box>
  );
}

export function VariantC({ layers, current }: { layers: Layer[]; current: number }) {
  const layer = layers[current]!;
  return (
    <Box flexDirection="column">
      <Box gap={2} marginBottom={1}>
        <Text bold color="green">━━ LAYER {layer.index} ━━</Text>
        <Text dimColor>{current + 1} / {layers.length}</Text>
        <Text dimColor>空: {layers.filter((l) => l.empty).map((l) => l.index).join(',') || 'なし'}</Text>
      </Box>
      {layer.empty ? (
        <Text dimColor>このレイヤーにはエンコーダー以外の割り当てがありません（表は省略）</Text>
      ) : (
        <Box gap={3}>
          <Box flexDirection="column">
            <Plane layer={layer} title="通常" pick={(k) => (k.kind === 'none' ? '' : k.normal)} />
            <Plane layer={layer} title="Shift" pick={(k) => (k.kind === 'char' ? (k.shift ?? '') : k.kind === 'layer' ? k.normal : '')} />
          </Box>
          <Box flexDirection="column" borderStyle="round" borderColor="magenta" paddingX={1} alignSelf="flex-start">
            <Text bold color="magenta">エンコーダー</Text>
            {layer.encoders.map((e, i) => (
              <Box key={i} flexDirection="column" marginTop={1}>
                <Text>{i === 0 ? '左' : '右'}（3段目・内側）</Text>
                <Text>  押す   {e.press.normal || '-'}</Text>
                <Text>  左回し {e.ccw.normal}</Text>
                <Text>  右回し {e.cw.normal}</Text>
              </Box>
            ))}
            <Text dimColor>{'\n'}水色 = ホールドで{'\n'}レイヤー切替</Text>
          </Box>
        </Box>
      )}
    </Box>
  );
}

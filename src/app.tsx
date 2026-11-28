import { Box, Text, useApp, useInput } from 'ink';

export function App() {
  const { exit } = useApp();

  useInput((input) => {
    if (input === 'q') exit();
  });

  return (
    <Box flexDirection="column" borderStyle="round" paddingX={1}>
      <Text bold>keymap-peek</Text>
      <Text dimColor>q で終了</Text>
    </Box>
  );
}

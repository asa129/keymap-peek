#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { render } from 'ink';
import { App } from './app.js';
import { parseVil } from './keymap.js';

const USAGE = 'Usage: keymap-peek <file.vil>';

const [file] = process.argv.slice(2);

if (!file) {
  console.error(USAGE);
  process.exit(1);
}

const keymap = parseVil(readFileSync(file, 'utf8'));
const app = () => <App keymap={keymap} columns={process.stdout.columns ?? 80} />;
const instance = render(app());

// ターミナルの大きさが変わったら、新しい幅を App に渡し直す
const onResize = () => instance.rerender(app());
process.stdout.on('resize', onResize);

try {
  await instance.waitUntilExit();
} catch {
  process.exitCode = 1;
} finally {
  process.stdout.off('resize', onResize);
}

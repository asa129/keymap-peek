#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { render } from 'ink';
import { App } from './app.js';

const USAGE = 'Usage: keymap-peek <file.vil>';

const [file] = process.argv.slice(2);

if (!file) {
  console.error(USAGE);
  process.exit(1);
}

const source = readFileSync(file, 'utf8');
const instance = render(<App source={source} />);

try {
  await instance.waitUntilExit();
} catch {
  process.exitCode = 1;
}

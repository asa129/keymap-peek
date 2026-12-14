#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { render } from 'ink';
import { App } from './app.js';
import { findKeyboard } from './keyboards.js';
import type { Keymap } from './keymap.js';
import { parseKeymap } from './parse.js';
import { VilError } from './vil.js';
import { ZmkError } from './zmk.js';

const USAGE = 'Usage: keymap-peek <file.vil>';

const [file] = process.argv.slice(2);

if (!file) {
  console.error(USAGE);
  process.exit(1);
}

const keymap = load(file);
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

/** ファイルを読み込む。読めないときは、TUI を開く前に理由を表示して終了する */
function load(path: string): Keymap {
  let source: string;
  try {
    source = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`ファイルが見つかりません: ${path}`);
    throw error;
  }

  let keymap: Keymap;
  try {
    keymap = parseKeymap(path, source);
  } catch (error) {
    if (error instanceof VilError) fail(`.vil として読めません: ${path}（${error.message}）`);
    if (error instanceof ZmkError) fail(`.keymap として読めません: ${path}（${error.message}）`);
    throw error;
  }

  const { identity } = keymap;
  if (identity.format === 'zmk' && !findKeyboard(identity)) {
    fail(`対応していないキーボードです: ${path}（割り当ての数: ${identity.bindingCount}）`);
  }
  return keymap;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

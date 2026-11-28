# 0001. TUI の実装に TypeScript + Ink を使う

- ステータス：採用（2026-11-28）

## 背景
- Vial で書き出した `.vil`（JSON）を読み込み、レイヤーごとにキーマップを Shift 記号付きで表示する TUI を作る
- MVP は Cornix（Vial）のみ。torabo-tsuki（ZMK `.keymap`）は MVP の後に対応する

## 決定
- TypeScript + Ink

## 理由
- React / TypeScript の経験をそのまま使えて、MVP を早く動かせる
- `.vil` は JSON なので、型を付けてそのまま読み込める
- npm で公開すれば `npx` で試してもらえる

## 検討した他の案
- Go + Bubble Tea
  - 単一バイナリで配りやすい（Homebrew など）
  - Lip Gloss がキーボードの格子を描くのに向いている
  - → 新しい言語を覚えるコストがかかるため見送り

## 影響
- 実行に Node.js（22 以上）が必要
- ZMK 対応を後から足せるよう、読み込み部分は差し替えられる作りにする

## 実装のルール

- 実装の前に、関係する ADR（`docs/adr/`）と `GLOSSARY.md` を読む
- 型・関数・変数の名前は、`GLOSSARY.md` の `_Code_` に合わせる。`_Avoid_` の言葉は、コード・コメント・コミットメッセージに使わない
- チケットの受け入れ条件にない振る舞いは足さない。必要そうだと気づいたら、実装せずに報告する

## 画面の確認

表示を目で確かめるときは `npm run frame -- <file.vil> [--columns 86] [--keys 1,right]` を使う。キーを押したあとの画面を文字で出力する。

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for asa129/keymap-peek, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels are used as-is (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

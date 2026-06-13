# AGENTS.md

このリポジトリは .loop/ でオーケストレーションされている(.loop/PROTOCOL.md参照)。

- 調査: 仕様は docs/specs/、製品定義は docs/product/。実装前に必ず現在のスライス仕様を読む。
- ゲート: quick = npm test、full = npm test + npm run check。submit時にloopctlが強制する。
- テスト: tests/ に node:test 形式。仕様の境界値を必ず固定する。テストを弱める変更は禁止。
- スコープ: 現在のスライスの範囲のみ変更する。範囲外の気づきはレポートへ。
- データ: インメモリ(永続化なし)。秘密情報なし。

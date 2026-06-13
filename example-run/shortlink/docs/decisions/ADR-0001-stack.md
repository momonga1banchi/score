# ADR-0001: 技術スタック

- 日付: 2026-06-12 / 状態: accepted

## 決定
Node.js 20+、外部依存ゼロ(node:http / node --test)。型検査はJSDoc+構文チェック(scripts/check-syntax.js)で開始する。

## 理由
- 社内APIの最小実装に依存管理コストを持ち込まない。退屈で枯れた構成を優先。
- node --test はランナー追加なしでテスト先行開発に十分。
- 捨てた選択肢: Express(この規模では不要) / TypeScriptビルド(後からtsc --noEmitへ昇格可能な書き方(JSDoc)を採用)。

## 影響
- 依存追加にはADR更新が必要。
- check-syntax.jsは型エラーを検出できない(構文のみ)。型保証が必要になったらtscへ昇格する。

---
step: foundation
decision: foundation_green
summary: Node20依存ゼロの土台(walking skeleton・gates・AGENTS.md・CI・ADR)を構築、gates full緑
---

## 技術選定

Node.js 20+/依存ゼロ(node:http, node --test)。型検査はJSDoc+構文チェックで開始し、必要になったらtscへ昇格。詳細と捨てた選択肢は docs/decisions/ADR-0001-stack.md。

## 作ったもの

- src/app.js(ルーティング)+ src/server.js(起動)— walking skeleton: GET /health
- tests/testHelper.js(ephemeralポート起動)+ tests/health.test.js(健全性2件)
- scripts/check-syntax.js(構文検査)
- AGENTS.md / .github/workflows/ci.yml(gates full相当)/ .gitignore / .node-version

## gates定義

- quick: npm test(約0.3s)
- full: npm test + npm run check(約0.5s)
- test_red: npm test(expect: fail。テスト先行の赤確認用)

## 確認結果

`node .loop/bin/loopctl.js gate full` → test PASS / syntax-check PASS(全緑)。

## 残課題

- git initと初期コミットは省略(このプロジェクトはフレームワークリポジトリ内のexampleのため、入れ子リポジトリを避けた)。実プロジェクトでは必須。
- CIワークフローは定義のみ(この環境では実行確認不可)。
- 自分の初稿のcheck-syntax.jsに無意味な即時関数(AI-2: 念のためコード相当)を混入させ、報告前の自己点検で除去した。レビュー観点の有効性の実例として記録する。

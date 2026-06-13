---
step: implement
decision: implemented_green
summary: linkStore(検証+発番+保持)とPOST /linksルートを実装、9テスト全緑
---

## 変更ファイル

| ファイル | 変更理由(1行) |
|---|---|
| src/services/linkStore.js | 新規: URL検証(必須/長さ/スキーム)・code発番(衝突回避)・インメモリ保持 |
| src/app.js | POST /links ルート追加。ボディ上限(16KB)と不正JSONの400処理。業務ルールはservices側へ |

## テスト結果

npm test: 9 tests, 9 pass, 0 fail。quickゲート緑(submit時にも強制)。

## 発見した問題

- ボディサイズ上限(16KB)は仕様にない防御(AC5のURL上限2048に対し桁余裕)。仕様外の判断のためレビューで妥当性を見てほしい。

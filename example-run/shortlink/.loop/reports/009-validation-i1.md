---
step: validation
decision: approve
summary: AC7件すべてテストと突合一致、gate full緑、open findings 0、記録整合を確認
---

## 受け入れ条件の照合

| 受け入れ条件 | 確認方法 | 結果 |
|---|---|---|
| AC1 正常登録(201/code形式/shortUrl) | tests::AC1 + 実装src/services/linkStore.js | 一致 |
| AC2 同一URL再登録は別code | tests::AC2(冪等性なしの仕様通り) | 一致 |
| AC3 url欠落・空は400 | tests::AC3 | 一致 |
| AC4 非http(s)スキーム400 | tests::AC4(ftp/javascript/data/相対の4種) | 一致 |
| AC5 長さ境界2048/2049 | tests::AC5(両端を明示検証) | 一致 |
| AC6 不正JSON400 | tests::AC6 | 一致 |
| AC7 インメモリ保持 | tests::AC7(linkStore経由。S2でHTTP経由観測に置換予定) | 一致 |

仕様外の追加: 16KBボディ上限(security-baseline根拠、F-001でテスト固定済み)。

## ゲート実行結果

`node .loop/bin/loopctl.js gate full` を自分で実行: test PASS(10件) / syntax-check PASS。open findings 0(F-001/F-002 resolved)。
実装レポートの変更ファイル一覧(linkStore.js新規・app.js変更・テスト追加)と実ファイルの存在・内容が一致。

## 人間が確認すべき点

1. AC2の「同一URLでも毎回別code」(冪等性なし)が利用側の期待と合うか。
2. 16KBボディ上限は仕様外の防御として導入した。S2以降の仕様(specファイル)へ明記すべきか。
3. AC7の観測がストアモジュール直接参照である点(S2のリダイレクト実装でHTTP経由の検証に置き換わる予定)。

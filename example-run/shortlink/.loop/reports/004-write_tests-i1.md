---
step: write_tests
decision: tests_red_ready
summary: S1の受け入れ条件7件をテスト7件に翻訳。未実装(POST /links不在)により全件赤を確認
---

## 受け入れ条件との対応

| 受け入れ条件 | テスト(ファイル::名前) |
|---|---|
| AC1 正常登録(201, code形式, shortUrl) | tests/createLink.test.js::AC1 |
| AC2 同一URL再登録は別code | 同::AC2 |
| AC3 url欠落・空文字は400 | 同::AC3 |
| AC4 非http(s)スキームは400 | 同::AC4 |
| AC5 長さ境界2048/2049 | 同::AC5 |
| AC6 不正JSONは400 | 同::AC6 |
| AC7 インメモリ保持 | 同::AC7(linkStoreモジュール経由で観測) |

## 赤の確認

npm test: 9 tests, 2 pass(既存walking skeleton), 7 fail。7件の失敗はすべて POST /links 未実装(404)と linkStore 不在によるもので、意図した赤。

## 発見した問題

- AC7の「保持」はS2実装前はHTTP経由で観測できないため、ストアモジュール(src/services/linkStore)のIFを仕様の一部として暗黙に決めた。仕様にIF記載がない点はselect_sliceへのフィードバック候補(今回はモジュール名のみの最小合意とする)。

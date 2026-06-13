---
step: select_slice
decision: spec_ready
summary: S1-create-linkを選定し、境界値付き受け入れ条件7件を仕様化した
set_slice: S1-create-link
---

## 選定理由

backlog先頭。リンクが登録できなければS2/S3は成立しない。briefの成功条件1・2に直接効く。

## 受け入れ条件

7件(docs/specs/S1-create-link.md と同内容): 正常登録(201, code形式) / 同一URL再登録は別code / url欠落・空は400 / 非http(s)スキームは400 / 長さ境界2048・2049 / 不正JSONは400 / インメモリ保持の明記。

## 対象外

リダイレクト(S2)、参照数(S3)、カスタムコード、冪等性、永続化。

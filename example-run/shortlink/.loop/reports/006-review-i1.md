---
step: review
decision: reject
summary: 仕様外の16KBボディ上限が未テスト(major)+バイト数計上が文字数ベース(minor)の2件
---

## 検査範囲

implementの差分: src/services/linkStore.js(新規)、src/app.js(POST /links追加)。仕様 docs/specs/S1-create-link.md と突合。

## findings

| ID | status | severity | 根拠(file:line) | 内容 |
|---|---|---|---|---|
| F-001 | new | major | src/app.js:5,21-27 | MAX_BODY_BYTES(16KB)の拒否経路がどのテストにも固定されていない。仕様外の防御コードが未検証のまま出荷される(AI-2に片足。security-baselineの「サイズ上限」としては妥当なので、削除ではなくテストで固定すること) |
| F-002 | new | minor | src/app.js:22 | `raw.length` はUTF-16文字数でありバイト数ではない。マルチバイト入力では16KB「バイト」を超えても通過する。`Buffer.byteLength(raw)` で計上すべき(定数名とも不一致) |

## 観点別所見

- 品質: 層分離(HTTP境界=app.js / 業務ルール=linkStore)は良い。エラーメッセージは静的文字列のみで内部情報漏れなし。発番の衝突回避ループも store規模前提では妥当。
- AIアンチパターン: 8項目を照合。AI-2(念のためコード)に該当しかけるのがF-001の16KB上限だが、security-baselineポリシーが根拠を与えるため「テストで固定して残す」が正しい処置。AI-3(テスト弱体化)・AI-4(範囲逸脱)なし。実装者がレポートで仕様外判断を自己申告している点は良い。
- テスト妥当性: AC1〜AC7の対応は完全。境界2048/2049明示。ただしF-001の通り、実装が持つ分岐(ボディ過大)がテストにない。JSONが非オブジェクト(`[1]`等)のケースは未テストだが現挙動(400)は安全なので指摘に留めない。

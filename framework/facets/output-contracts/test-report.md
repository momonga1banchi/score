<!-- required-sections: 受け入れ条件との対応, 赤の確認, 発見した問題 -->

```markdown
---
step: write_tests
decision: tests_red_ready | blocked
summary: <1行>
---

## 受け入れ条件との対応
| 受け入れ条件 | テスト(ファイル::名前) |
|---|---|

## 赤の確認
<テスト実行結果の要約。何件が「未実装ゆえに」赤か>

## 発見した問題
<仕様の曖昧さ・暗黙の期待など(なければ「なし」)>
```

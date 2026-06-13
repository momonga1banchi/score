findingsの表は必ず次の列順で書く: | ID | status | severity | 根拠(file:line) | 内容 |
statusは new / persists / resolved のみ。IDは F-連番。

<!-- required-sections: 検査範囲, findings, 観点別所見 -->

```markdown
---
step: review
decision: approve | reject
summary: <1行>
---

## 検査範囲
<見た差分・ファイル>

## findings
| ID | status | severity | 根拠(file:line) | 内容 |
|---|---|---|---|---|
| F-001 | new | major | src/x.js:42 | <問題と期待> |
(指摘ゼロの場合は「なし」と書く)

## 観点別所見
- 品質: <1-2行>
- AIアンチパターン: <照合した結果。該当ありはAI-番号で>
- テスト妥当性: <受け入れ条件との対応の評価>
- 設計忠実性: <設計書との乖離の有無>
```

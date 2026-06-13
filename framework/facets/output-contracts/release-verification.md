findingsを出す場合はreview-reportと同じ表形式。

<!-- required-sections: 検証結果, 人間が確認すべき点 -->

```markdown
---
step: verify_staging
decision: verified | failed
summary: <1行>
---

## 検証結果
| 検証項目 | 方法 | 結果 |
|---|---|---|

## findings(failedの場合)
| ID | status | severity | 根拠 | 内容 |
|---|---|---|---|---|

## 人間が確認すべき点
<staging実環境での確認(コマンド/URL付き)とproduction昇格の判断材料>
```

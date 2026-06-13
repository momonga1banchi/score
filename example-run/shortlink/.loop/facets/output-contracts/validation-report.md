findingsを出す場合はreview-reportと同じ表形式(| ID | status | severity | 根拠 | 内容 |)。

<!-- required-sections: 受け入れ条件の照合, ゲート実行結果, 人間が確認すべき点 -->

```markdown
---
step: validation
decision: approve | reject
summary: <1行>
---

## 受け入れ条件の照合
| 受け入れ条件 | 確認方法 | 結果 |
|---|---|---|

## ゲート実行結果
<gate fullを自分で実行した結果>

## findings(rejectの場合)
| ID | status | severity | 根拠(file:line) | 内容 |
|---|---|---|---|---|

## 人間が確認すべき点
<3つ以内>
```

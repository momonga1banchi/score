仕様本体は docs/specs/{スライスID}.md に保存し、レポートには要約を書く。

<!-- required-sections: 選定理由, 受け入れ条件, 対象外 -->

```markdown
---
step: select_slice
decision: spec_ready | backlog_empty | blocked
summary: <1行>
set_slice: <スライスID(spec_readyの場合必須)>
---

## 選定理由
<なぜこのスライスが次か。briefのどの成功条件に効くか>

## 受け入れ条件
<Given/When/Then形式。境界値を明示。specファイルと同内容>

## 対象外
<このスライスでやらないこと>
```

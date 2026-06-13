変更仕様本体は docs/specs/{スライスID}.md に保存し、レポートには要約を書く。

<!-- required-sections: 変更の目的, 受け入れ条件, 影響分析, 回帰リスク, 対象外 -->

```markdown
---
step: intake_change
decision: spec_ready | blocked
summary: <1行>
set_slice: <スライスID(spec_readyの場合必須)>
---

## 変更の目的
<誰のどの問題を解くか>

## 受け入れ条件
<Given/When/Then+境界値>

## 影響分析
<触る既存モジュール / 変えてはいけない既存挙動とそれを守る既存テスト / 外部連携の契約>

## 回帰リスク
<壊れやすい箇所と検出手段>

## 対象外
<やらないこと>

## 質問(blockedの場合のみ)
<人間への質問リスト>
```

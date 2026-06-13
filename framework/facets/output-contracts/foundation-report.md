<!-- required-sections: 技術選定, 作ったもの, gates定義, コーディング規約, 環境とリリース, 確認結果, 残課題 -->

```markdown
---
step: foundation
decision: foundation_green | blocked
summary: <1行>
---

## 技術選定
<スタックと理由の要約。詳細はADR-0001参照>

## 作ったもの
<リポジトリ骨格・walking skeleton・AGENTS.md・CIの一覧>

## gates定義
<quick/full/test_redの各コマンドと所要時間>

## コーディング規約
<docs/standards/coding-standards.md の要点(層責務・命名・エラー形式)>

## 環境とリリース
<config集約・.env.example・昇格モデルとロールバック骨子(docs/releases/RELEASE.md)>

## 確認結果
<gate fullの実行結果(全緑であること)>

## 残課題
<意図的に後回しにしたこと>
```

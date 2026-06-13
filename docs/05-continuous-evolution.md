# 05. 継続開発 — 作って終わりにしない

## ライフサイクル

```
greenfieldラン(一度だけ): inception → foundation → スライス反復 → release → retro → COMPLETE
        ↓ 以後、変更のたびに
evolutionラン(何度でも): start evolution → intake_change → [人間] → feature-loop → retro_light → COMPLETE
```

```bash
# greenfield完了後、機能追加・改修・他システム連携が来たら:
node .loop/bin/loopctl.js start evolution
node .loop/bin/loopctl.js next
```

`start` は新しいランを開始するが、**journal・レポート・finding台帳(resolved履歴)・テスト資産・規約は
すべて引き継ぐ**。リセットされるのは現在地(step/vars/cycles)だけ。途中のランがあるのに start は
できない(open findingが残っている場合も拒否。人間判断で `--force` は可能で、journalに残る)。

## evolutionワークフローがgreenfieldと違う点

1. **intake_change**(設計tier)が入口。既存資産(brief/specs/src/tests)を読んでから、変更を
   影響分析付きの仕様にする:
   - 変えてはいけない既存挙動と、それを守っている既存テストの対応
   - 回帰リスクの高い箇所と検出手段
   - 他システム連携なら相手のIF契約(形式・失敗時挙動)
2. **gate_change**(人間)が着手前に影響分析を承認する。greenfieldより1段厳しいのは、壊せる資産が
   既にあるから。
3. その先は同じ feature-loop。**既存テスト+gates fullがそのまま回帰検査になる**(greenfieldで
   ハーネス先行に投資した回収局面)。

## 既存テストが赤になったら

変更で既存テストが落ちるのは2通りしかない:

- **回帰**(壊した): 実装を直す。
- **意図的な仕様変更**: intake_changeの仕様に「このテストの期待値がこう変わる」と明記されている場合のみ、
  テストを更新してよい(fixレポートに根拠を書く)。仕様に書いていない場合は blocked で差し戻す
  (レビューはAI-3: テスト弱体化として検査する)。

## 別システムとの連携

- 相手の実体に結合したテストを書かない。**契約(リクエスト/レスポンス例)を仕様に固定**し、スタブで検証する。
- 実環境との疎通・認証・レート制限の確認は自動ループの外に置き、validation の「人間が確認すべき点」と
  gate_feature のチェック対象にする。
- 相手側仕様が動く可能性は契約ファイル(仕様内の例)の更新として扱い、evolutionランを1本立てる。

## 大きい変更・複数変更

- 1ランは1変更(1スライス)が原則。大きい変更は intake_change が分割し、backlog に積んでランを繰り返す。
- 並行開発が必要になったら、プロジェクトをgit worktreeで分け、それぞれに `.loop/` を持たせる
  (状態はディレクトリ内で完結しているため衝突しない)。マージ戦略は人間の領分。

## 資産の育ち方

| ラン | 増える資産 | 次のランでの効き方 |
|---|---|---|
| greenfield | brief / 規約 / gates / walking skeleton / スライス仕様+テスト | すべての土台 |
| evolution 1回目 | 変更仕様(影響分析) / 回帰テスト / ADR | 次のintakeの参照資料 |
| evolution N回目 | journal上の意思決定史 / finding傾向 / retro提案 | レビュー観点・規約・ワークフローの改善 |

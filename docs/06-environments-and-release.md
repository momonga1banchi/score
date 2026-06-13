# 06. 環境とリリース — dev / staging / production

## 役割分担(誰が何をするか)

| 作業 | 担当 | SCOREでの位置 |
|---|---|---|
| リリース計画(内容・互換性・マイグレーション・ロールバック) | エージェント(design tier) | releaseワークフロー prepare_release |
| stagingへの実デプロイ | 人間 / CI-CD | gate_staging(完了後にapprove) |
| staging検証 | エージェント(機械検証)+人間(実環境確認) | verify_staging + smokeゲート |
| productionへの昇格判断・実デプロイ | 人間 / CI-CD | gate_production |
| リリース記録・振り返り | エージェント | post_release |

**エージェントは実環境(staging/production)に触れない**(scopeポリシーで禁止)。SCOREが保証するのは
「リリースの紙(計画・検証・ロールバック手順・証跡)が必ず揃っている」こと。ボタンを押すのは人間とCI/CDである。

## 使い方

```bash
# リリースしたくなったら(featureランの合間ならいつでも):
node .loop/bin/loopctl.js start release
node .loop/bin/loopctl.js next   # → prepare_release から始まる
```

リリース計画は docs/releases/ に蓄積され、journalに「いつ・どのコミット相当・誰が承認したか」が残る。

## 環境の原則(foundationが初期化する)

- 環境差は環境変数のみ。読み込みはconfig層1箇所。ビジネスロジックに `if (env === 'prod')` を書かない。
- .env.example が必要変数の正(実値なし)。エージェントは実 .env を読まない。
- build once, promote: 同一成果物を昇格する。環境ごとの再ビルドはビルド差異という未検証要素を持ち込むため禁止。
- gates.json に `smoke` プロファイルを定義すると、verify_stagingのsubmit時に機械強制される
  (例: ヘルスチェック・代表動線の確認。実環境に依存する検査はCI側に置き、SCOREでは確認方法を記録)。

## マイグレーションとロールバック

- DBスキーマ変更は expand(互換追加)→ migrate(データ移行)→ contract(旧形撤去)の3リリースに分ける。
  1リリースで破壊的変更をしない(ロールバック可能性が消えるため)。
- **ロールバック手順の書けないリリース計画はprepare_releaseの契約で弾かれる**(必須セクション)。
- 戻す対象は2つ: 成果物(前バージョンへの昇格し直し)とデータ(migrateの逆操作 or 互換維持)。

## CI/CDへの接続

```
PR → gates full(required check)
main → build(1回)→ dev自動デプロイ
リリース → SCORE releaseラン: 計画 → [人間: staging昇格] → 検証 → [人間: production昇格] → 記録
```

CI/CD側のパイプライン定義(GitHub Actions等)はfoundationが骨子を置き、プロジェクトの実情に合わせて
人間が育てる。SCOREのreleaseランはパイプラインの**承認と証跡の層**として機能し、置き換えではない。

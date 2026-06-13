# example-run: shortlink(実走記録)

`shortlink/` は、このフレームワークを実際に使ってゼロから開発した実走記録。やらせ無しで、
inception → 人間ゲート → foundation(ハーネス先行) → スライス選定 → feature-loop(テスト先行 → 実装 →
レビューreject(本物のfinding 2件) → 修正 → 再レビューapprove → validation → 人間ゲート)を一周している。

- 全行程の監査証跡: `shortlink/.loop/journal.jsonl`(`node .loop/bin/loopctl.js journal 30`)
- 各ステップのレポート: `shortlink/.loop/reports/001〜009`
- findingの実例: F-001(仕様外の16KB上限が未テスト・major) / F-002(バイト計上が文字数ベース・minor)→ いずれもresolved

実走時の人間ゲートは制作者が「example-run操作者」として承認した(journalに明記)。

## 続きをチュートリアルとして使う

状態は `select_slice`(S2選定待ち)で止めてある。任意のエージェント(Claude Desktop / Codex / CLI)で:

```
cd example-run/shortlink
node .loop/bin/loopctl.js status   # 現在地の確認
node .loop/bin/loopctl.js next     # S2-resolve-redirect の仕様化から再開
```

shortlinkの `.loop/`(loopctl・workflows・facets)はフレームワーク最新版に同期済み。S1実走時のfeature-loopには
design(実装設計)ステップが無かったため reports に design レポートは無いが、S2以降は design から始まる。

注意: 隣の `linklet/` は制作時のファイルシステム障害で破損した初期化残骸(空ファイル)。中身は無効なので手動で削除してよい。

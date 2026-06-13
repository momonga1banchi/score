# 00. コンセプト — デスクトップでも回るオーケストレーション

## 名前: SCORE

**SCORE** = **S**tate-machine / **C**ontracts / **O**rchestration / **R**eview / **E**nforcement(5本柱の頭字語)。

由来は音楽の「楽譜(score)」。TAKTが指揮棒(外部プロセスがテンポを振る)なら、SCOREは譜面をディスクに
置く——**奏者(エージェント)が誰でも、何度交代しても、譜面どおりに演奏は続く**。これが
Claude Desktop / Codex Desktop / CLI を跨いで同じワークフローが回る理由そのものである。

## TAKTから学んだこと、変えたこと

本フレームワークは [TAKT](https://github.com/nrslib/takt) の設計思想——**プロンプトより構造**、faceted prompting
(persona/policy/instruction/knowledge/output contractの分離)、レビューを省略不能にするrules、
finding追跡、ループ監視——を下敷きにしている。

変えたのは駆動方式。TAKTは「外部プロセス(takt CLI)がエージェントCLI/SDKを呼び出す」モデルで、
Claude DesktopやCodex Desktopのような**対話環境のエージェントを外から駆動できない**。
そこで制御を反転した:

> オーケストレーターを「エージェントを所有するプロセス」ではなく「ディスク上の状態機械」にする。
> エージェントは誰でもよい実行者になり、loopctlが決定的な部分だけを強制する。

| | TAKT | 本フレームワーク |
|---|---|---|
| 駆動 | takt CLIがprovider(CLI/SDK)を起動 | エージェント自身が next→作業→submit を回す |
| 状態 | takt内部+worktree | すべて .loop/(state.json / journal / reports) |
| 対応環境 | CLI/SDKプロバイダ | シェルが使える環境すべて(Desktop対話含む) |
| 強制点 | プロセスがステップを管理 | submitが契約・ゲート・遷移を検証(通らねば進まない) |
| 再開 | タスク管理 | どのセッションからでも status→next で再開 |

## エージェントを信用しない設計(信用しなくても回る設計)

エージェントの善意・記憶に依存しない:

- **出力契約**: front-matter(step/decision/summary)と必須セクションをsubmitが機械検証。
- **decisionの拘束**: ワークフローのrulesにあるidしか受理しない。「だいたい終わった」は存在しない。
- **quality gates**: 遷移条件のコマンド実行(exit code照合)。自己申告の「テスト通りました」を信じない。
- **finding台帳**: レビュー指摘はIDで台帳管理。幻のID操作・根拠なきrejectはsubmitが拒否。
- **ループ監視**: 同じ赤の持続・サイクル超過は自動でエスカレーションへ。進まないループを回し続けない。
- **人間ゲート**: approve/rejectは人間のコマンド。記録なしに通過できない。

## ゼロから(greenfield)に最適化

既存システムの「挙動固定」ではなく、**契約の先行確定**で足場を作る:
brief(何を作るか)→ 受け入れ条件(何ができたら完了か)→ gates(常に保つ品質)。
詳細は 02-greenfield-method.md。

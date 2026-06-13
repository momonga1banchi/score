# SCORE — ゼロから自律ループ開発するためのハーネスフレームワーク

**SCORE** = **S**tate-machine / **C**ontracts / **O**rchestration / **R**eview / **E**nforcement。
TAKTが指揮棒なら、SCOREは楽譜——譜面(状態と契約)をディスクに置き、奏者(エージェント)が誰でも・
何度交代しても演奏が続く。

ゼロからのプロダクト開発を、AIエージェントの自律ループで進めるためのオーケストレーション・フレームワーク。
[TAKT](https://github.com/nrslib/takt) の設計思想(プロンプトより構造 / faceted prompting / 省略不能なレビュー / finding追跡)を下敷きに、**Claude Desktop・Codex Desktopのような対話環境でも回る**よう制御を反転した:

> オーケストレーターは「エージェントを駆動する外部プロセス」ではなく「ディスク上の状態機械」。
> どのエージェントでも `next → 作業 → レポート → submit` を繰り返せば、loopctlが契約検証・quality gates・状態遷移を強制する。状態はすべて `.loop/` にあり、セッションが切れても、エージェントを乗り換えても再開できる。

## まずこれを読む

**[docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)** — 何をどう動かすかゼロから全部(初回はここから。
「loopctlはどこ?」「最初のステップはどう始まる?」への答えもここ)。

## 30秒の体験(セルフテスト)

```bash
bash bin/selftest.sh   # 全経路+拒否系36項目を一時ディレクトリで検証
```

## 新しいプロダクトを始める

```bash
node bin/loopctl.js init ~/work/my-product
cd ~/work/my-product
node .loop/bin/loopctl.js next     # → inception(製品定義)のプロンプトが合成される
```

あとはエージェント(または人間)が `.loop/current-prompt.md` の指示に従い、レポートを書いて
`node .loop/bin/loopctl.js submit`。ワークフローは自動で進む:

```
inception → [人間gate] → foundation(ハーネス先行・プロジェクト規約生成) → [人間gate]
  → select_slice → feature-loop(実装設計→テスト先行→実装→レビュー⇄修正→検証) → [人間gate] → 次のスライスへ…
  → release → retro
リリース後: `loopctl start evolution` で影響分析→人間承認→feature-loop を何度でも(継続開発)
リリース時: `loopctl start release` で計画→staging昇格[人間]→検証→production昇格[人間]→記録
```

人間の介入は **brief承認・土台承認・スライス受け入れ** の3点に集約される。レビューの省略、根拠なきreject、
ゲート赤での前進、幻のfinding操作は submit が機械的に拒否する。進まないループは loop monitor がエスカレーションさせる。

## モデル混成(設計=高能力 / 実装=安価)

各ステップに tier(design / impl)が付いており、**要求整理・設計・テスト作成・レビューは Claude Fable 5 等の
高能力モデル、実装と修正は GPT-5.5 / Codex 等**という分業をそのまま運用できる。状態はディスクが正なので、
tierが変わったらアプリを切り替えてブートストラップ文を貼り直すだけ。詳細: [docs/04-model-mixing.md](docs/04-model-mixing.md)

## エージェント別の運転方法(adapters/)

| 環境 | 方法 |
|---|---|
| Claude Desktop / Cowork | [adapters/claude-desktop.md](adapters/claude-desktop.md) — ブートストラップ文を貼るだけ |
| Codex Desktop / CLI | [adapters/codex-desktop.md](adapters/codex-desktop.md) |
| ヘッドレス自動運転 | [adapters/cli-headless.md](adapters/cli-headless.md) — 人間ゲート以外を無人で |

## 実走記録(やらせ無しのドッグフード)

[example-run/shortlink](example-run/) — URL短縮APIをこのフレームワーク自身でゼロから開発した記録。
レビューが本物のfinding 2件(仕様外防御の未テスト・バイト計上の不備)を捕まえ、修正→再レビュー→検証→受け入れまで一周。全証跡が `.loop/journal.jsonl` と `reports/001〜009` に残っている。状態はS2選定で止めてあり、続きをチュートリアルとして任意のエージェントで再開できる。

## 構成

```
score/
├── bin/loopctl.js       # 実行器(依存ゼロ単一ファイル。initでプロジェクトに自己複製)
├── bin/selftest.sh      # プロトコルのセルフテスト
├── framework/
│   ├── workflows/       # greenfield(ゼロイチ) / feature-loop(スライス実装) / evolution(継続開発) / release(環境昇格)
│   └── facets/          # personas(7) / policies(7) / instructions(14) / knowledge(5) / output-contracts(14)
├── adapters/            # Claude Desktop / Codex / ヘッドレスの運転手順
├── docs/                # GETTING-STARTED + 00〜06
└── example-run/         # shortlink 実走記録
```

## ドキュメント(読む順)

0. [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md) — **入門。最初はこれだけでよい**
1. [docs/00-concept.md](docs/00-concept.md) — 設計思想。TAKTとの関係、制御の反転、エージェントを信用しない設計
2. [docs/01-protocol.md](docs/01-protocol.md) — プロトコル仕様(状態・コマンド・ワークフローJSON・レポート契約・ループ監視)
3. [docs/02-greenfield-method.md](docs/02-greenfield-method.md) — 契約先行+ハーネス先行のグリーンフィールド手法
4. [docs/03-quality-system.md](docs/03-quality-system.md) — faceted prompting・役割分離・finding台帳・AIアンチパターン検査
5. [docs/04-model-mixing.md](docs/04-model-mixing.md) — モデル混成(Fable 5が檻を作り、GPT-5.5が中で働く)
6. [docs/05-continuous-evolution.md](docs/05-continuous-evolution.md) — 継続開発・他システム連携・回帰防止
7. [docs/06-environments-and-release.md](docs/06-environments-and-release.md) — dev/staging/production、昇格モデル、ロールバック規律

コーディング規約は2層: 共通ポリシー(`framework/facets/policies/coding.md`・`testing.md`、TAKT相当の詳細)+
プロジェクト固有規約(foundationステップが `docs/standards/coding-standards.md` を生成し、以後の全ステップに注入される)。

## カスタマイズ

- ワークフローを変える: `framework/workflows/*.json` を編集または追加(`init --workflow <name>`)。rulesとgatesの宣言だけでレビュー段数や分岐を変えられる。
- 観点を足す: `facets/policies/` にポリシーを追加し、該当ステップの `policies` 配列へ。レビュー観点の追加はワークフロー変更なしで効く。
- ゲートを育てる: プロジェクトの `.loop/gates.json`(foundationが整備)。quick/full/test_redの3プロファイルが規約。

## 既存プロジェクトへの導入は?

姉妹キット [best-practice-loop-development](../best-practice-loop-development/)(既存システム向け: characterization先行・テストガバナンス・CI強制)を参照。本フレームワークはその知見をゼロイチ向けに再構成したもの。

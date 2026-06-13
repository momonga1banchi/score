# GETTING STARTED — 何をどう動かすか、ゼロから全部

(このフレームワークの名前は **SCORE**。実行コマンドは `loopctl`、状態ディレクトリは `.loop/`)

このガイドだけで「新しいプロダクトの開発を始めて、最初のスライスが受け入れられる」ところまで行ける。

## 0. 全体像を30秒で

- このリポジトリ(`score/`)は**フレームワーク本体**。あなたのプロダクトはここには作らない。
- `node bin/loopctl.js init <あなたのプロジェクトフォルダ>` を実行すると、そのフォルダに **`.loop/`** が作られる。`.loop/` には loopctl 自身・ワークフロー定義・プロンプト部品(facets)がコピーされ、**プロジェクトは自己完結**になる(以後フレームワーク本体は不要。`example-run/` 配下にしか `.loop` が無いのは、そこが唯一の初期化済みプロジェクトだから)。
- 以後の操作はぜんぶこの形:

```
node .loop/bin/loopctl.js next     → いまのステップの指示書(.loop/current-prompt.md)が生成される
(エージェントが指示書どおり作業し、レポートを書く)
node .loop/bin/loopctl.js submit   → loopctlが検証して合格なら次のステップへ
```

- あなた(人間)の仕事は3つの承認ゲートだけ: **brief承認 → 土台承認 → スライス受け入れ**。

## 1. セットアップ(1分)

必要なもの: Node.js 20+、エージェント(Claude Desktop / Codex Desktop / Claude Code / Codex CLI のどれか)。

```bash
cd score
bash bin/selftest.sh        # 36項目が all pass なら環境OK
```

## 2. プロジェクトを始める(1分)

```bash
node bin/loopctl.js init ~/work/my-product
cd ~/work/my-product
node .loop/bin/loopctl.js status
#=> step: inception(製品定義)から始まる
```

作りたいもののメモがあるなら、プロジェクト直下に `README.md` か `NOTES.md` として置いておく(inceptionが読む)。

## 3. エージェントに運転させる

### Claude Desktop / Cowork の場合(一番簡単)

プロジェクトフォルダを開いた新しい会話に、これを貼るだけ:

> このプロジェクトは .loop/ でオーケストレーションされています。.loop/PROTOCOL.md を読んでから
> `node .loop/bin/loopctl.js status` で現在地を確認し、以後 next → current-prompt.md の指示どおり作業 →
> レポート保存 → submit のプロトコルだけで進めてください。submitが拒否されたら理由を直して再submit。
> status が awaiting_human になったら、承認に必要な情報を私に要約して停止してください。

エージェントが inception(製品定義)から自走を始める。

### Codex / CLI の場合

[adapters/codex-desktop.md](../adapters/codex-desktop.md) / [adapters/cli-headless.md](../adapters/cli-headless.md) 参照。本質は同じで、`.loop/current-prompt.md` を渡して作業させるだけ。

## 4. 最初の人間ゲートまでに起きること(具体例)

| # | 誰が | 何をする | 結果 |
|---|---|---|---|
| 1 | エージェント | `next` を実行 | `.loop/current-prompt.md` に inception の完全な指示書(ペルソナ・手順・出力契約・decision候補)が合成される |
| 2 | エージェント | 指示書どおり製品定義を作る | `docs/product/brief.md` と `docs/product/backlog.md` ができる |
| 3 | エージェント | レポートを `.loop/reports/001-inception-i1.md` に保存し `submit` | loopctlが front-matter・必須セクションを検証 → 合格なら `gate_brief` へ |
| 4 | エージェント | `next` → awaiting_human を検知 | あなたに「briefを承認してください」と要約して止まる |
| 5 | **あなた** | `docs/product/brief.md` を読む | 方向性・スライス分割・やらないことを確認 |
| 6 | **あなた** | `node .loop/bin/loopctl.js approve --note "方向OK"`(直すなら `reject --note "理由"`) | foundation(土台構築)へ進む |

以降も同じリズム。foundation 承認の後は feature-loop(設計→テスト→実装→レビュー→修正→検証)がスライスごとに回り、人間はスライス受け入れのときだけ呼ばれる。

## 5. 人間ゲートで何を見るか

| ゲート | 見るもの | 観点 |
|---|---|---|
| gate_brief | docs/product/brief.md | 解く問題は合っているか。スライスは縦切りか。「やらないこと」に異存はないか |
| gate_foundation | docs/decisions/ADR-0001 / docs/standards/coding-standards.md / .loop/gates.json | スタック選定は妥当か。ゲート(quick/full/test_red)は実コマンドか |
| gate_feature | validation-report(.loop/reports/の最新)+ diff | 受け入れ条件の照合表。「人間が確認すべき点」3項目に答えられるか |

承認・差し戻しは必ず `--note` 付きで(journalに残り、次のステップの文脈になる)。

## 6. モデルを使い分ける(設計=高能力 / 実装=安価)

各ステップに **tier** が付いている(`status` と指示書の冒頭に表示):

- `design` tier: inception / foundation / select_slice / 実装設計 / **テスト作成** / レビュー / 検証 → **Claude Fable 5 など高能力モデル**
- `impl` tier: implement / fix → **GPT-5.5 / Codex などで十分**

運用は単純で、**tierが変わったら使うアプリ/CLIを切り替えるだけ**。状態はすべてディスクにあるので、Claude Desktopでdesignステップを進め、`implement` になったらCodex Desktopで同じブートストラップ文を貼れば続きから動く。詳細と根拠は [04-model-mixing.md](04-model-mixing.md)。

## 6.5 リリースしたくなったら(dev / staging / production)

```bash
node .loop/bin/loopctl.js start release
```

リリース計画(内容・互換性・マイグレーション・**ロールバック手順**)→ [あなた: staging昇格] → 検証 →
[あなた: production昇格] → 記録、の儀式が回る。実デプロイはあなた/CI-CDが行い、SCOREは紙と証跡を保証する。
詳細: [06-environments-and-release.md](06-environments-and-release.md)

## 7. 開発が一巡したら(継続開発)

リリース後の機能追加・改修・他システム連携は evolution ワークフローで同じプロジェクトのまま回す:

```bash
node .loop/bin/loopctl.js start evolution
node .loop/bin/loopctl.js next   # → intake_change(影響分析付きの変更仕様)から始まる
```

journal・レポート・finding台帳・テスト資産はそのまま引き継がれる。詳細は [05-continuous-evolution.md](05-continuous-evolution.md)。

## 8. 困ったとき

| 症状 | 意味と対処 |
|---|---|
| `submit不可(status: awaiting_human)` | 人間ゲート。あなたが `approve` / `reject` を打つ |
| `decision「x」は許可されていない` | レポートのdecisionがそのステップの候補にない。指示書末尾のdecision表から選び直す |
| `必須セクション欠落: …` | 出力契約のセクションが足りない。指示書の出力契約どおりに追記 |
| `quality gatesが通っていない` | テスト等が赤。赤を直してから再submit(ゲートを緩めるのは禁止) |
| `finding F-x はopenに存在しない` | 台帳に無いIDを操作した。`status` でopen一覧を確認 |
| loop monitor発動 | review⇄fixが進んでいない。エスカレーション報告が作られ人間判断に回る(正常な安全装置) |
| 会話が長くなった/途切れた | 新しい会話で§3のブートストラップを貼り直すだけ。状態はディスクが正 |
| 何も覚えていないエージェントに引き継ぐ | 同上。`status` → `next` で誰でも続きから動ける |

## 9. よくある質問

**Q. loopctl.js はどこにある?** フレームワークの `bin/loopctl.js` が原本。`init` であなたのプロジェクトの `.loop/bin/loopctl.js` に複製され、以後はそちらを使う。

**Q. ワークフローや規約を変えたい。** プロジェクト側 `.loop/workflows/*.json` と `.loop/facets/**` を直接編集(そのプロジェクトだけに効く)。全プロジェクト共通にしたいならフレームワーク側 `framework/` を編集してから `init` する。

**Q. エージェントがプロトコルを無視したら?** 無視しても先に進めない。状態遷移は `submit` だけが行い、submitは契約・decision・ゲートを機械検証する。作業がレポートされない限り「進んだことにならない」。

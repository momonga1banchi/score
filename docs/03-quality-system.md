# 03. 品質システム — faceted prompting と finding 追跡

## faceted prompting(TAKT由来)

プロンプトを5つの関心に分離し、ステップごとに宣言合成する(nextコマンドが行う):

| facet | 問い | 置き場所 |
|---|---|---|
| persona | 誰として判断するか | facets/personas/ |
| knowledge | 何を前提にするか | facets/knowledge/ |
| instruction | 何をするか | facets/instructions/ |
| policy | 何を守るか | facets/policies/ |
| output contract | どう出すか | facets/output-contracts/ |

効果: 同じcoderペルソナをwrite_tests/implement/fixで再利用しつつ、指示だけ差し替えられる。
ポリシー変更は1ファイルの編集で全ステップに効く。レビューの観点(ai-antipattern)は
レビュワーのpolicyとして注入されるため「観点の取捨選択」をエージェントに委ねない。

## 役割分離

実装者(coder)は自分をレビューしない。レビュワー(quality-reviewer)はコードを直さない。
監督者(supervisor)は実装にもレビューにも踏み込まず、契約との照合と停止判断だけを行う。
ヘッドレス運転では各ステップを独立したエージェント呼び出しにすることで、分離が物理になる
(adapters/cli-headless.md)。デスクトップ対話では「ペルソナごとに会話を分ける」が同じ効果を持つ。

## finding のライフサイクル

```
new(発番: F-連番, severity, file:line根拠) → persists(未解消で持続) → resolved(解消を根拠付きで確認)
```

- 発行できるのはレビュー系ステップのみ。fixは「対処した」と主張するだけで、resolved判定は再レビューの権限。
- submitが台帳整合を強制: 既出IDのnew・未知IDのpersists/resolved・根拠なきreject(requires_findings)は拒否。
- persistsが閾値(既定2)に達するとloop monitorがエスカレーションへ送る。「直せないものを直せと言い続けるループ」を許さない。

## AIアンチパターン検査

facets/policies/ai-antipattern.md の8項目(フォールバック隠蔽 / 念のためコード / テスト弱体化 / 範囲逸脱 /
偽りの完了報告 / 推測実装 / エコー設計 / 過剰な将来対応)を、レビューごとに全項目照合する。
example-runでは実際にこの観点がF-001(仕様外防御の未テスト)を捕まえた。

## quality gates

ゲートはエージェントの自己申告を機械実行に置き換える装置。設計規約は v1(best-practice-loop-development/
docs/01-sensor-contract.md)のセンサー契約と同じ: 決定的・高速・1問題1行・exit code契約。
greenfieldでは foundation が最初に整備し、以後すべてのsubmitで強制される。

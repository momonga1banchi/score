# 04. モデル混成 — 設計は高能力、実装は安価に

## 考え方

性能が低めのモデル(例: GPT-5.5)に全工程を任せると、設計の一貫性・仕様解釈・レビュー品質に難が出る。
逆に全工程を最高性能モデルで回すとコストが嵩む。本フレームワークの答えは:

> **高能力モデルが檻(仕様・設計・テスト・レビュー)を作り、実装モデルは檻の中で働く。**

実装モデルが受け取るのは「曖昧さを潰した実装設計書 + 既に書かれた赤いテスト + 機械ゲート」。
設計判断の余地がほぼ無いため、実装力だけあれば回る。出てきたコードは高能力モデルのレビュー
(finding台帳つき)と機械ゲートが受け止める。

## tier割り当て(既定値)

| tier | ステップ | 担当の根拠 |
|---|---|---|
| design | inception / foundation / select_slice / intake_change | 製品・技術・スコープの判断そのもの |
| design | **design(実装設計)** | 実装者が迷わない設計書を書く=混成の要 |
| design | **write_tests** | テストは仕様の翻訳。檻の品質がここで決まるため高能力側に置く |
| design | review / validation / escalation / retro | 判定の質がループ全体の質を決める |
| impl | **implement / fix** | 設計書とテストの範囲内の作業。実装特化モデルで十分 |

tierはワークフローJSONの `"tier"` フィールド(ただのラベル)。プロジェクトの
`.loop/workflows/*.json` を編集すれば自由に変えられる(例: write_testsをimplに下げる)。

## 運用パターン

### A. デスクトップ手動切替(推奨・最も簡単)

1. Claude Desktop でブートストラップ文を貼って進める(design tierのステップが続く)。
2. `status` / 指示書冒頭の「推奨実行者tier」が **impl** になったら、Codex Desktop で同じプロジェクトを開き、同じブートストラップ文を貼る。
3. implement / fix が終わって review(design)に戻ったら、Claude Desktop 側の会話に「続けて」と言うだけ。

状態はディスクが正なので、アプリをまたいでも一切引き継ぎ作業がない。**会話がモデルごとに分かれること自体が、TAKTの「コンテキスト分離」と同じ品質効果を持つ**(実装者の言い訳・思い込みがレビュワーの文脈を汚さない)。

### B. ヘッドレス混成(自動)

adapters/cli-headless.md の混成版。tierを読んでコマンドを出し分ける:

```bash
TIER="$(node .loop/bin/loopctl.js status | sed -n 's/^tier     : \([a-z]*\).*/\1/p')"
case "$TIER" in
  impl) AGENT="codex exec --sandbox workspace-write" ;;
  *)    AGENT="claude -p --permission-mode acceptEdits --max-turns 50" ;;
esac
node .loop/bin/loopctl.js next
$AGENT "$(cat .loop/current-prompt.md)"
node .loop/bin/loopctl.js submit || true
```

### C. 単一モデル

tierを無視して全部同じモデルで回しても何も壊れない(tierは推奨ラベルであり強制ではない)。

## 監査

レポートのfront-matterに `executor: <モデル名>` を書かせると journal に記録され、
「どのステップをどのモデルがやったか」を後から追跡できる(retroの材料になる)。

## 実装モデルが弱いほど効く仕掛け(再掲)

- design-fidelityポリシー: 設計書からの逸脱は禁止。良い代案は実装せずレポートで提案(判断は設計tier)。
- 設計外判断が3つ発生したら blocked で設計へ差し戻し(設計の穴を実装者に埋めさせ続けない)。
- test_redゲート: 「最初から緑のテスト」を機械的に弾くため、実装前に檻の有効性が保証される。
- loop monitor: 実装が指摘を消化できない場合、3往復で自動的に人間へ(無限の手戻りを防ぐ)。

# 01. プロトコル仕様

## 状態(.loop/)

```
.loop/
├── bin/loopctl.js      # 実行器(自己完結・依存ゼロ)
├── state.json          # 現在地(workflow/step/iteration/vars/findings/cycles/stack)
├── journal.jsonl       # 監査証跡(全イベント追記)
├── gates.json          # quality gates定義(quick/full/test_red)
├── workflows/*.json    # ワークフロー定義
├── facets/             # personas/policies/instructions/knowledge/output-contracts
├── reports/NNN-step-iN.md  # 各ステップの成果レポート
├── current-prompt.md   # nextが合成した現在ステップの完全プロンプト
└── PROTOCOL.md         # エージェント向けクイックリファレンス
```

## コマンド

| コマンド | 役割 |
|---|---|
| `init <dir>` | プロジェクトに .loop/ を散布(自己完結化) |
| `status` | 現在地・findings・次の一手 |
| `next` | 現在ステップのプロンプトを合成(persona+knowledge+context+instruction+policy+contract+decision表+手順) |
| `submit [report]` | 検証(契約/decision/findings)→ gates実行 → 遷移。**唯一の前進手段** |
| `approve` / `reject` | 人間ゲートの記録(`--note`必須運用を推奨) |
| `gate [profile]` | ゲートの手動実行 |
| `journal [n]` | 証跡の閲覧 |
| `start <workflow>` | 完了済みプロジェクトで新しいラン開始(journal・findings・reports・規約は引き継ぐ)。open finding残存や実行中ランでは拒否(`--force`可・記録される) |

## ワークフロー定義(JSON)

step: `kind: agent | human | subworkflow`。agentは persona / policies / knowledge / instruction /
output_contract / context / rules / tier を持つ。`tier`(design/impl)はモデル混成の推奨実行者ラベルで、
status・合成プロンプト冒頭に表示される(docs/04-model-mixing.md)。`context` に使える項目:
brief / backlog / spec / design(実装設計書) / standards(プロジェクト規約) / last_report /
open_findings / gates / journal_tail。rulesの各エントリ:

```json
{ "id": "implemented_green", "when": "条件の自然言語説明", "next": "review",
  "gates": "quick", "requires_findings": false }
```

- `next`: ステップ名 | `COMPLETE` | `ABORT`。subworkflowはCOMPLETE/ABORTで親のrules(complete/aborted)へ復帰。
- `gates`: このdecisionで遷移する際に強制するゲートプロファイル(rule側がstep側より優先)。
- `requires_findings`: true なら new/persists のfindingが1件以上ないと受理しない(根拠なきreject防止)。
- YAMLでなくJSONなのは、依存ゼロでパーサ自作を避け、スキーマ検証と差分レビューを単純にするため。

## レポート契約

```markdown
---
step: <現在ステップ名>     # 不一致は拒否
decision: <rulesのid>      # 一覧外は拒否
summary: <1行>
set_<var>: <値>            # 任意。state.varsへ(例: set_slice)
---
## <output-contractの必須セクション>...
```

findings表(review/validation系): `| F-001 | new|persists|resolved | severity | 根拠 | 内容 |`
台帳整合はsubmitが検証する(既出IDのnew、未知IDのpersists/resolvedは拒否)。

## ループ監視

workflowの `loop_monitors`: `{"cycle": ["review","fix"], "max_cycles": 3, "persist_threshold": 2,
"escalate_to": "escalation_summary", "reset_on": "approve"}`。
降下エッジ(review→fix)の回数、またはopen findingの持続回数が閾値に達すると、遷移先を強制的に
escalate_toへ書き換える。journalに発動理由が残る。

#!/usr/bin/env bash
# loopctlプロトコルのセルフテスト。一時ディレクトリでワークフロー全経路+拒否系を検証する。
set -euo pipefail
FW="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)/proj"
LC="node $T/.loop/bin/loopctl.js"
pass=0; fail=0
ok(){ echo "  PASS: $1"; pass=$((pass+1)); }
ng(){ echo "  FAIL: $1"; fail=$((fail+1)); }
expect_ok(){ if "$@" >/dev/null 2>&1; then ok "$*"; else ng "$*"; fi }
expect_err(){ if "$@" >/dev/null 2>&1; then ng "(should fail) $*"; else ok "(rejected) $*"; fi }

echo "== init =="
node "$FW/bin/loopctl.js" init "$T" >/dev/null
expect_ok test -f "$T/.loop/state.json"
cd "$T"

echo "== inception: 拒否系 =="
$LC next >/dev/null
expect_err $LC submit                                   # レポートなし
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: inception\ndecision: invalid_id\nsummary: x\n---\n## 問題とユーザー\n' > "$RP"
expect_err $LC submit                                   # 不正decision
cat > "$RP" <<'EOF'
---
step: inception
decision: brief_ready
summary: brief作成
---
## 問題とユーザー
x
## 成功条件
x
## スライス分割
x
EOF
expect_err $LC submit                                   # 必須セクション欠落(walking skeleton等)

echo "== inception: 受理 =="
mkdir -p docs/product
echo brief > docs/product/brief.md; echo backlog > docs/product/backlog.md
cat > "$RP" <<'EOF'
---
step: inception
decision: brief_ready
summary: brief作成
---
## 問題とユーザー
x
## 成功条件
x
## スライス分割
x
## walking skeleton
x
## やらないこと
x
EOF
expect_ok $LC submit
$LC next >/dev/null   # gate_briefへ → awaiting_human
expect_err $LC submit                                   # humanステップでsubmit不可
expect_ok $LC approve --note ok

echo "== foundation: ゲート強制 =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
node -e '
const fs=require("fs");
const g=JSON.parse(fs.readFileSync(".loop/gates.json","utf8"));
g.quick=[{name:"ok",cmd:"true"}];
g.full=[{name:"broken",cmd:"exit 1"}];   // わざと赤
g.test_red=[{name:"tests-red",cmd:"exit 1",expect:"fail"}];
fs.writeFileSync(".loop/gates.json",JSON.stringify(g,null,2));'
cat > "$RP" <<'EOF'
---
step: foundation
decision: foundation_green
summary: 土台
---
## 技術選定
x
## 作ったもの
x
## gates定義
x
## コーディング規約
x
## 環境とリリース
x
## 確認結果
x
## 残課題
x
EOF
expect_err $LC submit                                   # fullゲート赤 → 遷移拒否
node -e '
const fs=require("fs");
const g=JSON.parse(fs.readFileSync(".loop/gates.json","utf8"));
g.full=[{name:"ok",cmd:"true"}];
fs.writeFileSync(".loop/gates.json",JSON.stringify(g,null,2));'
expect_ok $LC submit                                    # 緑にしたら通る
expect_ok $LC approve --note ok                         # gate_foundation

echo "== select_slice → feature-loop突入 =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
cat > "$RP" <<'EOF'
---
step: select_slice
decision: spec_ready
summary: slice-1選定
set_slice: slice-1
---
## 選定理由
x
## 受け入れ条件
x
## 対象外
x
EOF
expect_ok $LC submit
STEP="$(node -e 'const s=JSON.parse(require("fs").readFileSync(".loop/state.json","utf8"));console.log(s.workflow+"/"+s.step)')"
[ "$STEP" = "feature-loop/design" ] && ok "subworkflow突入: $STEP" || ng "subworkflow突入失敗: $STEP"

echo "== design(実装設計書) =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: design\ndecision: design_ready\nsummary: d\n---\n## 設計概要\nx\n## モジュールとIF\nx\n## エラー方針\nx\n## 実装手順\nx\n## 設計判断\nx\n' > "$RP"
expect_ok $LC submit

echo "== write_tests(test_redゲート: expect fail) =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: write_tests\ndecision: tests_red_ready\nsummary: t\n---\n## 受け入れ条件との対応\nx\n## 赤の確認\nx\n## 発見した問題\nなし\n' > "$RP"
expect_ok $LC submit

echo "== implement → review(reject+findings) → fixループ → loop monitor =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: implement\ndecision: implemented_green\nsummary: i\n---\n## 変更ファイル\nx\n## テスト結果\nx\n## 発見した問題\nなし\n' > "$RP"
expect_ok $LC submit

review_reject(){ # $1: findings行
  $LC next >/dev/null
  RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
  printf -- '---\nstep: review\ndecision: reject\nsummary: r\n---\n## 検査範囲\nx\n## findings\n| ID | status | severity | 根拠 | 内容 |\n|---|---|---|---|---|\n%s\n## 観点別所見\nx\n' "$1" > "$RP"
  $LC submit
}
fix_ok(){
  $LC next >/dev/null
  RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
  printf -- '---\nstep: fix\ndecision: fixed\nsummary: f\n---\n## 対応表\nx\n## テスト結果\nx\n' > "$RP"
  $LC submit
}
# 空reject(findingsなし)は拒否されるはず
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: review\ndecision: reject\nsummary: r\n---\n## 検査範囲\nx\n## findings\nなし\n## 観点別所見\nx\n' > "$RP"
expect_err $LC submit                                   # 根拠なきreject拒否
review_reject '| F-001 | new | major | src/x:1 | 問題A |' >/dev/null && ok "reject(F-001 new)受理" || ng "reject受理失敗"
fix_ok >/dev/null && ok "fix受理" || ng "fix受理失敗"
# 存在しないIDのresolveは拒否
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: review\ndecision: reject\nsummary: r\n---\n## 検査範囲\nx\n## findings\n| ID | status | severity | 根拠 | 内容 |\n|---|---|---|---|---|\n| F-999 | resolved | - | x | 幻 |\n## 観点別所見\nx\n' > "$RP"
expect_err $LC submit                                   # 幻のfinding操作拒否
# persists 2回でエスカレーション(persist_threshold=2)
review_reject '| F-001 | persists | major | src/x:1 | 未解消 |' >/dev/null && ok "reject(persists 1回目)" || ng "reject persists1"
fix_ok >/dev/null || ng fix2
OUT="$(review_reject '| F-001 | persists | major | src/x:1 | まだ未解消 |' 2>&1)" || true
echo "$OUT" | grep -q 'loop monitor発動' && ok "loop monitor発動" || ng "loop monitor不発: $OUT"
STEP="$(node -e 'const s=JSON.parse(require("fs").readFileSync(".loop/state.json","utf8"));console.log(s.step)')"
[ "$STEP" = "escalation_summary" ] && ok "escalation_summaryへ遷移" || ng "遷移先: $STEP"

echo "== escalation → 親workflowへ復帰 =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: escalation_summary\ndecision: summarized\nsummary: e\n---\n## 経緯\nx\n## 根本原因の仮説\nx\n## 人間への選択肢\nx\n' > "$RP"
expect_ok $LC submit
STEP="$(node -e 'const s=JSON.parse(require("fs").readFileSync(".loop/state.json","utf8"));console.log(s.workflow+"/"+s.step+"/"+s.status)')"
echo "$STEP" | grep -q 'greenfield/gate_escalation' && ok "親へ復帰: $STEP" || ng "復帰失敗: $STEP"
expect_ok $LC approve --note 続行

echo "== backlog_empty → release → retro → COMPLETE =="
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: select_slice\ndecision: backlog_empty\nsummary: 完了\n---\n## 選定理由\nx\n## 受け入れ条件\nx\n## 対象外\nx\n' > "$RP"
expect_ok $LC submit
expect_ok $LC approve --note リリース承認
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: retro\ndecision: done\nsummary: 振り返り\n---\n## 集計\nx\n## 問題パターン\nx\n## プロセス改善提案\nx\n' > "$RP"
expect_ok $LC submit
ST="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).status)')"
[ "$ST" = "complete" ] && ok "ワークフローCOMPLETE" || ng "status=$ST"

echo "== 継続開発: start evolution =="
expect_err $LC start evolution                          # 放棄スライスのopen findingが残っているため拒否
expect_ok $LC start evolution --force                   # 人間判断としての強制開始(journalに残る)
STEP="$(node -e 'const s=JSON.parse(require("fs").readFileSync(".loop/state.json","utf8"));console.log(s.workflow+"/"+s.step+"/"+s.status)')"
[ "$STEP" = "evolution/intake_change/running" ] && ok "evolutionラン開始: $STEP" || ng "開始失敗: $STEP"
$LC next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: intake_change\ndecision: spec_ready\nsummary: c\nset_slice: C1-change\n---\n## 変更の目的\nx\n## 受け入れ条件\nx\n## 影響分析\nx\n## 回帰リスク\nx\n## 対象外\nx\n' > "$RP"
expect_ok $LC submit
expect_ok $LC approve --note 着手承認
STEP="$(node -e 'const s=JSON.parse(require("fs").readFileSync(".loop/state.json","utf8"));console.log(s.workflow+"/"+s.step)')"
[ "$STEP" = "feature-loop/design" ] && ok "変更がfeature-loopへ流入: $STEP" || ng "流入失敗: $STEP"
# 実行中ランがある状態でのstartは拒否される
expect_err $LC start evolution

echo "== releaseワークフロー(別プロジェクトで全経路) =="
T2="$(mktemp -d)/proj2"
node "$FW/bin/loopctl.js" init "$T2" >/dev/null
cd "$T2"
LC2="node $T2/.loop/bin/loopctl.js"
expect_ok $LC2 start release --force                    # 初期ラン破棄の強制開始
$LC2 next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: prepare_release\ndecision: plan_ready\nsummary: r\n---\n## リリース内容\nx\n## 影響と互換性\nx\n## マイグレーション\nなし\n## ロールバック手順\nx\n## 検証手順\nx\n' > "$RP"
expect_ok $LC2 submit
expect_ok $LC2 approve --note staging昇格済み
$LC2 next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: verify_staging\ndecision: verified\nsummary: v\n---\n## 検証結果\nx\n## 人間が確認すべき点\nx\n' > "$RP"
expect_ok $LC2 submit
expect_ok $LC2 approve --note production昇格済み
$LC2 next >/dev/null
RP="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).pendingReport)')"
printf -- '---\nstep: post_release\ndecision: done\nsummary: p\n---\n## 集計\nx\n## 問題パターン\nx\n## プロセス改善提案\nx\n' > "$RP"
expect_ok $LC2 submit
ST="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".loop/state.json","utf8")).status)')"
[ "$ST" = "complete" ] && ok "releaseランCOMPLETE" || ng "release status=$ST"

echo
echo "selftest: $pass passed, $fail failed"
[ "$fail" -eq 0 ]

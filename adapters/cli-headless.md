# ヘッドレス自動運転(Claude Code / Codex CLI)

人間ゲート以外を無人で回すループ。各ステップを**独立したエージェント呼び出し**にするのが肝
(コンテキスト汚染を防ぎ、ペルソナ分離を実効化する。TAKTと同じ思想)。

```bash
#!/usr/bin/env bash
# run-headless.sh — awaiting_human か complete/aborted まで回す
set -euo pipefail
LC="node .loop/bin/loopctl.js"
AGENT="${AGENT_CMD:?例: claude -p --permission-mode acceptEdits --max-turns 50}"

for i in $(seq 1 "${MAX_STEPS:-30}"); do
  STATUS="$($LC status | sed -n 's/^status   : \([a-z_]*\).*/\1/p')"
  case "$STATUS" in
    complete|aborted) echo "終了: $STATUS"; exit 0 ;;
    awaiting_human)   echo "人間ゲート待ち。approve/rejectしてから再実行"; exit 0 ;;
  esac
  $LC next
  $AGENT "$(cat .loop/current-prompt.md)"   # エージェントが作業しレポートを書く
  $LC submit || true   # エージェントが自分でsubmit済みなら何もしない/拒否理由はログに出る
done
echo "MAX_STEPS到達"; exit 1
```

- submitの強制があるため、エージェントがレポートを書き忘れる/契約を破ると先に進まない(そこで止まる)。
- 失敗が続くステップはloop monitorがエスカレーションに送る。無限リトライはしない。
- tier(design/impl)ごとにAGENT_CMDを出し分ける混成編成は docs/04-model-mixing.md のパターンB参照。

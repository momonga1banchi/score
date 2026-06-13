# .loop プロトコル(エージェント向けクイックリファレンス)

このプロジェクトはloopctlでオーケストレーションされている。どのAIエージェント/人間でも:

1. `node .loop/bin/loopctl.js status` — 現在地を確認
2. `node .loop/bin/loopctl.js next` — 現在ステップのプロンプトを .loop/current-prompt.md に合成
3. current-prompt.md の指示通りに作業し、レポートを指定パスに保存
4. `node .loop/bin/loopctl.js submit` — 検証・quality gates・遷移はloopctlが強制する
5. 繰り返し。人間ゲートでは approve / reject を人間が実行する

ルール: submitを飛ばして作業を進めない。decisionを偽らない。ゲートが赤なら直す。
状態は .loop/state.json、履歴は .loop/journal.jsonl にあり、どのセッションからでも再開できる。

# Codex Desktop / Codex CLI で運転する

Codexもシェルが使えるため、Claude Desktopと同じファイルプロトコルで運転できる。AGENTS.mdを自動で読む
エージェントには、リポジトリ直下のAGENTS.mdに「.loop/PROTOCOL.mdに従うこと」が書いてあるため導入が速い。

## Codex Desktop(対話)

新しいスレッドで:

> .loop/PROTOCOL.md を読んでください。以後、node .loop/bin/loopctl.js next → 作業 → レポート保存 →
> submit のプロトコルで進めてください。awaiting_humanになったら停止して私に報告してください。

## Codex CLI(半自動)

```bash
# 1ステップずつ(推奨: ステップごとに新しいコンテキストで品質が安定する)
node .loop/bin/loopctl.js next
codex exec --sandbox workspace-write "$(cat .loop/current-prompt.md)"
# エージェントがレポートを書いてsubmitする。しなければ:
node .loop/bin/loopctl.js submit
```

ポイント: プロンプトは毎回 current-prompt.md から渡す(完全合成済みなので会話履歴に依存しない)。

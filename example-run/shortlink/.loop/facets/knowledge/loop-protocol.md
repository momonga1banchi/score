# loopctlプロトコルの背景知識

- 状態は .loop/state.json、履歴は .loop/journal.jsonl。どのセッション・どのエージェントでも再開できる。
- findingsは台帳管理: new(発番) → persists(未解消で持続) → resolved(解消確認)。存在しないIDの操作はsubmitで拒否される。
- loop monitor: review↔fixのサイクルが上限を超える、または同じfindingが持続し続けると、自動的にエスカレーションへ遷移する。「進まないループを回し続けない」ことはプロトコルの一部。
- 人間ゲート: approve/rejectは人間がコマンドで記録する。エージェントが代行してはならない。
- journalは監査証跡: いつ・どのステップが・どのdecisionで・どのゲート結果で進んだかが残る。振り返り(retro)の原資。

# スコープポリシー

- 変更は現在のステップ・スライスの範囲に限定する。範囲外の問題は直さず、レポートの「発見した問題」に書く。
- .loop/ 配下(state.json・workflows・facets・journal)を作業として書き換えない。レポートの保存とgates.jsonの整備(foundationのみ)は除く。
- 仕様(brief・slice spec)の書き換えは担当ステップ(inception/select_slice)以外では禁止。矛盾を見つけたら報告する。
- 依存パッケージの追加は、そのスライスの仕様に必要な場合のみ。理由をレポートに書く。
- 秘密情報(トークン・鍵)をコード・レポート・journalに書かない。.envの実値を読まない(.env.exampleを正とする)。
- 実環境(staging / production)への操作をしない: デプロイ・実データ変更・本番設定変更・外部システムへの実リクエストは人間とCI/CDの領分(knowledge/environments-release.md)。エージェントが動かしてよいのはローカル/dev内のみ。

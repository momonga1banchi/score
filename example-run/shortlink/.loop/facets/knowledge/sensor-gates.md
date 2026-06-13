# Quality Gates(センサー)の契約

gatesはloopctlがsubmit時に実行する機械検査。エージェントの自己申告を信用しないための仕組み。

- プロファイル: quick(編集ループ用・1分以内) / full(受け入れ用・全数) / test_red(テスト先行の赤確認。expect: fail)。
- 定義は .loop/gates.json。形式: {"name": "...", "cmd": "シェルコマンド", "expect": "pass"|"fail"}。
- gatesが赤のままsubmitしても遷移は拒否される。赤を直すのが先。
- gatesを通すためにgates.json自体を弱める行為は範囲外(foundation以外でのgates.json変更はスコープ違反)。
- テストはgatesの一部である: 決定的・高速・失敗が読みやすいこと。flakyなテストはgates失格なので隔離して報告する。

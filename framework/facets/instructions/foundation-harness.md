briefを前提に、機能開発を始める前の土台を作る。**ハーネスが先、機能は後。**

手順:
1. 技術選定: 言語・ランタイム・テストランナー・lint/型検査を決め、docs/decisions/ADR-0001-stack.md に理由と捨てた選択肢を書く。退屈で枯れた構成を選ぶ。
2. リポジトリ骨格: src/ tests/ docs/ を作り、git init・初期コミット(baseline)・.gitignore を整える。
3. quality gatesの整備(このステップの主成果物):
   - .loop/gates.json に quick(test/lint/型検査。1分以内)・full(quick+ビルド等の全数検査)・test_red(テスト実行、expect: fail用)を定義する。
   - それぞれの実コマンド(npm test等)をプロジェクトに実装し、空のプロジェクトで quick/full が緑になることを確認する(最低1つの自明なテストを置く)。
4. walking skeleton: 最薄の端から端(例: ヘルスチェック1本のHTTPサーバ+その統合テスト)を実装し、テストで固定する。
5. AGENTS.md をリポジトリ直下に置く(調査原則・スコープ・テスト方針・ゲートコマンド。簡潔に)。
6. **プロジェクト・コーディング規約**を docs/standards/coding-standards.md に書く。共通ポリシー(coding/testing)を
   選定スタックで具体化したもの: ディレクトリ構成と各層の責務 / 命名規約(ファイル・関数・テスト名) /
   エラー型と応答形式の統一 / import順序・モジュール形式 / このスタック特有の禁止事項。
   以後の design / implement / review はこの規約を文脈として受け取り、従う。
7. **環境戦略の初期化**: 設定読み込みをconfig層の1箇所に集約し(環境変数経由)、.env.example(実値なし)を置く。
   docs/releases/RELEASE.md に昇格モデル(build once → dev → staging → production)とロールバックの考え方の骨子を書く
   (詳細は knowledge/environments-release.md の原則に従う)。
8. CI設定ファイル(例: .github/workflows/ci.yml で gates full 相当)を置く。実行確認は不要、定義の妥当性をレポートに書く。

確認: `node .loop/bin/loopctl.js gate full` が緑であること(submit時にも強制される)。

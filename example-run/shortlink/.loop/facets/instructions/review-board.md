**これは {step_iteration} 回目のレビュー。** 現在のスライス: {slice}

初回は出し切る。2回目以降は、まずopen findingの解消確認を行い、その後に新規の検出を行う。

4観点で差分(直近の実装・修正)を検査する:

1. **品質**: コーディングポリシー・プロジェクト規約(docs/standards/)違反・エラー処理の穴。
2. **AIアンチパターン**: ai-antipatternポリシーの12項目を1つずつ差分と照合する(取捨選択しない)。
3. **テスト妥当性**: 受け入れ条件とテストの対応が完全か。境界値・不変条件が固定されているか。テストが実装の写しになっていないか。
4. **設計忠実性**: 実装が設計書(docs/specs/{slice}-design.md)のモジュール分割・IF・エラー方針に従っているか。乖離・設計外判断が報告されているか。

手順:
1. 仕様と差分を読み、観点ごとに検査する。
2. open findingがある場合、各IDについて resolved / persists を根拠付きで判定する(放置しない)。
3. 新しい問題は F-{連番} で発番し、severity(blocker/major/minor)と file:line 根拠を付ける。
4. blocker/majorのnew/persistsが1件以上 → decision: reject。それ以外(minorのみ含む) → approve。
   minorは指摘として残すが、approveを妨げない。

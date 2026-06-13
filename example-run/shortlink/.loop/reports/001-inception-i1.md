---
step: inception
decision: brief_ready
summary: shortlink(社内URL短縮API)のbrief・backlog・walking skeletonを定義した
---

## 問題とユーザー

長いURLの共有で可読性低下とコピーミスが起きる。外部SaaS非依存の最小URL短縮APIを社内ツール開発者へ提供する。UIなし、APIのみ。

## 成功条件

1. 登録→リダイレクトの端から端が動く。
2. 不正入力が安全に拒否される。
3. 受け入れ条件がテストで固定され、gates fullが緑。

## スライス分割

S1-create-link(登録) → S2-resolve-redirect(リダイレクト) → S3-link-stats(参照数)。
詳細は docs/product/backlog.md。

## walking skeleton

GET /health のHTTPサーバ+統合テスト。以後の全スライスの足場(起動・ルーティング・テストヘルパ)を最薄で通す。

## やらないこと

認証 / 永続化(インメモリと明記) / カスタムコード / 有効期限 / UI。

## 質問(blockedの場合のみ)

なし(【仮定】社内ネットワーク前提で認証なし。gate_briefで要確認)

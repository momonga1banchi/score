# S1-create-link: リンク登録

## 目的

briefの成功条件1(端から端)と2(不正入力の拒否)の前半を実現する。S2(リダイレクト)の前提。

## 受け入れ条件

1. Given 有効な http/https URL、When `POST /links` に `{"url": "..."}`、Then 201 と `{code, shortUrl}` を返す。
   - code は `[a-z0-9]{6}`。shortUrl は `/{code}` 形式の相対パス。
2. Given 同じURLを2回登録、When それぞれPOST、Then 各回で**異なる**codeが発行される(冪等性は提供しない。シンプルさ優先)。
3. Given bodyに `url` がない/空文字、Then 400 と `{error}`。
4. Given `url` が http/https 以外のスキーム(ftp:, javascript: 等)、Then 400(オープンリダイレクト・XSS対策の最低線)。
5. Given `url` が2048文字を超える、Then 400。境界: 2048文字ちょうどは201、2049文字は400。
6. Given bodyがJSONとして不正、Then 400(500を返さない)。
7. 登録されたリンクはプロセス内メモリに保持される(再起動で消える。仕様として明記)。

## API

POST /links
リクエスト: {"url": "https://example.com/very/long?x=1"}
成功: 201 {"code": "a1b2c3", "shortUrl": "/a1b2c3"}
失敗: 400 {"error": "<理由>"}

## 対象外

- リダイレクト本体(S2) / 参照数(S3) / カスタムコード / 重複URLの同一コード返却 / 永続化

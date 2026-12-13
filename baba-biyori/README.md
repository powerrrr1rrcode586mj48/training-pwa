# 馬場日和（Claude版）

JRA全10場の天気と、開催場の馬場情報・レース一覧を1画面で見るダッシュボード。

- 画面: Claudeのアーティファクト「馬場日和」（slug `7976a9cc-e995-4508-b624-e2ab765e0990`）
- 画面は外部サイトへ直接アクセスできないため、データは Claude が `update.mjs` で取得してアーティファクトのDB（`dash/latest`）に保存する

## 更新手順（Claudeが行う）

1. `db_get` で `dash/latest` を読み、`prev.json` に保存（前回データ。失敗時の保持に使う）
2. `node update.mjs prev.json latest.json --slots "6,0@7:55,11:55,14:55,15:27;5@16:55"`
   - 定期実行（土日 7:55・11:55・14:55・15:27、金 16:55）に合わせた指定。次回自動更新時刻の計算に使う
3. `db_write_files` で `latest.json` を `dash/latest` に `set`（`ifVersion` は手順1の version）

必要な通信先: `api.open-meteo.com`, `www.jra.go.jp`（クラウド環境「baba-biyori」で許可済み）

## JRAへの負荷

- 通常の更新: kaisai_info・クッション値・含水率の3件だけ
- レース一覧: 開催日が変わった時だけ、場ごとに一覧ページ1件（3場なら3件）
- リクエストは1.5秒間隔で順番に送る。403が出たらその場で中止し、20分間はJRAへ行かない（天気だけ更新）
- テスト: `BABA_TEST=403 node update.mjs ...` で403を疑似発生できる（JRAには1件も送らない）

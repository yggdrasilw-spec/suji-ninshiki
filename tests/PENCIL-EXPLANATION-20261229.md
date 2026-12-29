# 筆算説明アプリ：えんぴつ演出 / かけ算新規（2026-12-29）

## 画面と学習の契約
- 足し算・引き算は既存の問題生成、計算段階、繰り上げ／繰り下げ、ブロック・カード図解、読み上げ、表示順を保持。SVG筆算を描いた直後に、前段との差だけを別の一時SVGレイヤーで筆順表示する。元のSVGは数学上の唯一の確定状態。すぐ表示ではレイヤーを作らない。もどる／問題生成／設定変更では確定状態を復元する。繰り上げの2桁分割移動は学習そのものなので従来アニメをそのまま残す。
- 新規 `kakezan_hissan_setsumei.html` は児童がまず具体的に見て学ぶ説明専用。初めてでも一つずつ進められ、練習は既存の `kakezan.html` と `3nen_kakezan_hissan.html` へのリンクで分けた。数字4桁までの整数／小数、かけ算は一番右の数字を揃え、位ごとに九九・繰り上がり・部分積のずらし・段を足す・小数点以下の桁数で最後の点を打つ。説明／図／筆算ノート・戻る／すすむ／もういちど／自動の区切り。音声・筆記音・えんぴつは独立してON/OFF。端末の動き軽減は優先。色だけに頼らず説明文と式で対応。
- 数字ストローク: KanjiVG © 2009–2011 Ulrich Apel, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) ([KanjiVG](http://kanjivg.tagaini.net/)). 原本は割り算筆算の既存データと同じ; 数字データを `js/pencil-strokes.js` に分離。小数点・演算記号と鉛筆/消しゴムSVGはコードで描画。
- 効果音: 割り算の調整済みCC0素材を `js/pencil-sounds.js` に分離。JelloApocalypse [Pencil - Drawing a Single Hard Line](https://freesound.org/people/JelloApocalypse/sounds/802603/)、jonahlpayne [消しゴム](https://freesound.org/people/jonahlpayne/sounds/827465/)、CaptainYulef [接触音](https://freesound.org/people/CaptainYulef/sounds/594226/)。1ストロークに1回、速度をストローク長に合わせ、途中キャンセルで停止。読み上げON時は筆記音を控えめにする。
- Firebase入口は既存28・29、新規195の正しいIDを用い、アイコンだけの小型表示とする。送信の実データは発生させない。

## 回帰
`node tests/kakezan-hissan-setsumei.test.cjs` : 10,100組の整数/小数境界と全段の部分積・最終筆算の独立照合。
`node tests/pencil-browser.cjs` : Playwright/ChromeによるPC、狭幅タッチ、筆記途中ON/OFF・戻る・再生・誤入力と小数点・減動作。ローカルの `PLAYWRIGHT_PATH`、`CHROME_PATH` でも実行可能。スクリーンショットは一時ディレクトリに保存し、公開ファイルに混ぜない。学校管理Chromebook、実児童、実音声の聴取効果、Firebase本番送信は別検証。

## 教室での試用
24×3 → 48×26 → 1.2×0.4を同じ子に無理なく順に提示。右端、くり上がり、小数点で迷った箇所を観察し、「もういちど」で必要な場面だけ復習。練習画面への移行は教師または児童が選択する。自力練習の結果を説明閲覧だけで習熟判定しない。

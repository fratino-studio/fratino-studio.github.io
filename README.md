# Fratino ティーザーページ

左に縦書きの文字が流れ、右のスライドショーが赤と黒の板で切り替わるティーザーページです（lam-illust.com の動きを再実装）。
スライドは次の7つです。

1. **Fratino Official Page**（ロゴモーション `slides/fratino-hero.html`、15秒。表示されるたびに頭から再生）
2. **Members**（メンバー紹介、15秒。Rin / LiCu / Tateshi Starwalker）
3. **春が手を振る キービジュアル**（`images/haru-ga-te-wo-furu.jpg`、5秒。メロンブックスと BOOTH へのリンク付き）
4. **春が手を振る MV ハイライト**（`movies/haru-ga-te-wo-furu-mv-highlight.mp4`、28秒。SOUND ボタンで音を出せる。YouTube のフル MV へのリンク付き）
5. **はじまりの予感 Studio Recording ハイライト**（`movies/hajimari-no-yokan-highlight.mp4`、27秒。SOUND ボタンで音を出せる。YouTube の劇伴 PV へのリンク付き）
6. **DRUM SUPPS 紹介映像ハイライト**（`movies/drum-supps-highlight.mp4`、10秒・音なし。「開発ディレクション / 開発」のクレジットとサービスサイトへのリンク付き）
7. **WE'RE MAKING A GAME.**（`slides/pixel-game.html`、14秒。ドット絵でゲーム制作中を伝えるスライド）

## ファイル構成

```
index.html                    … ページ本体。スライドの指定もここ
css/style.css                 … 見た目
js/main.js                    … 動き（文字スクロール／スライドショー／円／一時停止／SOUND・音量）
slides/fratino-hero.html      … ロゴモーション（three.js）。単体で開けば従来どおり15秒ループ
slides/pixel-game.html        … ドット絵スライド。単体で開けば14秒ループ
images/fratino-wordmark.png   … 左上のロゴ（白抜き。背景に合わせて反転する）
images/members/               … メンバーの顔写真（rin.jpg / licu.jpg / tateshi.jpg、3:4）
images/haru-ga-te-wo-furu.jpg … キービジュアル
images/haru-ga-te-wo-furu-mv-poster.jpg … MV の poster
images/hajimari-no-yokan-poster.jpg … レコーディング映像の poster
images/drum-supps-poster.jpg … DRUM SUPPS の poster
favicon.ico / images/icon-192.png / images/apple-touch-icon.png … ブラウザのタブやリンクプレビューに出るアイコン
images/og.jpg                 … リンクを貼ったときの画像（1200×630。トップのロゴ画面に「FRATINO OFFICIAL SITE」の小さな見出し）
movies/haru-ga-te-wo-furu-mv-highlight.mp4 … MV のハイライト（約8MB）
movies/drum-supps-highlight.mp4 … DRUM SUPPS のハイライト（約1.6MB）
movies/hajimari-no-yokan-highlight.mp4 … レコーディング映像のハイライト（約14MB）
```

サーバーにフォルダごとアップすれば動きます。
ローカルで確認するときは、フォルダ内で `npx serve .` を実行して表示された URL を開いてください（Chrome なら index.html をダブルクリックでも動きます）。

## 操作

| 操作 | 動き |
|---|---|
| 左カラム上部の **≡ INDEX** / 文字の部分をクリック | 作品一覧（INDEX）が開く。作品名をクリックするとワイプでそのスライドへ。Esc か × で閉じる |
| 左カラム上部の **‹**（スマホは下の帯の **∨**） | 左カラムを閉じてスライドを全面に。画面の端の **FRATINO** タブで開き直す。閉じた状態はブラウザが覚える |
| 右下の円 | 次のスライドへ |
| ページ数（円）にカーソルを重ねる | 円の上に **‹ ❚❚ ›** が出る：前のスライドへ / 自動送りの一時停止・再開 / 次のスライドへ（止めている間は出たまま。スマホは常に表示） |
| スワイプ（スマホ） | 左へ＝次、右へ＝前（赤黒の板も指の向きに合わせて流れる） |
| キーボードの → / ← / スペース | 次 / 前のスライドへ / 一時停止・再開 |
| **SOUND** にカーソルを合わせる | 左に音量スライダーが出る（スマホは SOUND ON の間だけ表示）。次に来たときも同じ音量。iPhone / iPad は本体の音量ボタンで調整するため出ません |

一時停止すると、円・動画・HTML スライドがその場で止まり、自動では次へ進みません（円がゆっくり点滅）。
止めたまま ‹ › や INDEX で移動すると、移った先のスライドは中身だけ流れ、時間は数えません。再生ボタンでそこから自動送りに戻ります。

スマホでは INDEX が下から出るシートになり、下の帯の ≡ / ∨ で操作します。横向きのスマホでは左カラムが細くなり、ドット絵スライドは「左にステージ・右に文字」の配置になります。
iPhone のホームバーやノッチに帯やタブが隠れないよう、安全領域（safe-area）に合わせて余白を取っています。

INDEX に出る名前と種類は、各スライドの `title` と `kind` です。

## スライドの指定（index.html の `TEASER_CONFIG`）

種類は拡張子から自動判定します（`.mp4/.webm/.mov` → 動画、`.html` → HTML、それ以外 → 画像）。

| オプション | 意味 |
|---|---|
| `duration` | 表示時間（ms）。画像の既定は 5000。動画は指定なしなら最後まで、指定すればその秒数で次へ（短ければループ）。HTML は指定なしならページが申告した長さ |
| `poster` | 動画の読み込み前・自動再生できないときに出す画像 |
| `sound: true` | 音のある動画。表示中だけ **SOUND OFF / ON** ボタンが出る |
| `cleanOverlay: true` | 素材にロゴやテロップが焼き込まれている場合、そのスライドの間だけサイト側のロゴ・リンクを隠す |
| `fit` | 収め方。`'auto'`（既定）は、画面と縦横比が大きく違うとき（切り取りが20%超）だけ全体を収め、余白に素材の色をぼかして敷く。`'cover'` で常に全面、`'contain'` で常に全体 |
| `position` | 全面表示（cover）のときのトリミング位置（CSS の `object-position`） |
| `credit` | 右上に出すカード。`{ label, title, role, note, url, linkText }`。`url` でリンクが1つ、`links: [{ url, text }, …]` で複数並ぶ（表示中だけ押せる） |
| `title` / `kind` | INDEX に出す名前と種類（例：`'DRUM SUPPS'` / `'APP DEVELOPMENT'`） |
| `alt` | 読み上げ用の説明 |

## メンバー紹介スライド

`index.html` の `<template id="tpl-members">` に書いてあります。名前・役割・紹介文・リンク・写真はそこを直接書き換えてください。
メンバーを増やすときは `<li class="member">` を1つコピーし、`style="--i:3"` のように番号を1つ増やします（写真が出る順番の時間差になります）。

- 1人分は「肩書き・名前（写真の上に重ねて表示）」「一文（`member__catch`）」「紹介文（`member__bio`）」「WORKS（`member__works`。作品は `<li>` に1つずつ、担当は `<li>作品名<span>担当</span></li>` のように `<span>` で小さく添えられます。受賞は `member__award` の一行）」「リンク」でできています
- PC では3人の「一文・紹介文・WORKS・リンク」の高さが横一列にそろいます（CSS の subgrid）。文章の長さが違ってもリンクは同じ高さに並びます
- 高さの低い画面や幅の狭い画面では、紹介文を省いて WORKS を優先して見せます
- 肩書きは `member__role-full`（PC 用の長い表記）と `member__role-short`（縦画面用の短い表記）の2つを書きます
- スマホ縦では情報を絞り、「写真・短い肩書き・名前・リンク」だけを表示します
- スマホではリンクを「Site: nakahodo.com」の形で表示します。写真の大きさは画面の高さから逆算するので、Safari のバーで表示域が短くなっても3人がスクロールなしで収まります
- ページ全体は固定してあり（`body { position: fixed }`）、指で引っ張ってもサイトが上下に揺れません
- 写真は `images/members/` にある縦長（3:4）の顔写真です。新しい写真も 3:4 で切り出して同じ名前で置き換えれば反映されます
- PC は3人を横に並べ、スマホ縦は「写真＋文字」を3段、スマホ横は写真と名前だけのコンパクト表示になります
- 表示されるたびに、赤い板が写真の上を走って写真が現れ、名前と紹介文が浮かびます
- スライドの種類は `template: '#tpl-members'`（パネル型）。ページ内の HTML をそのまま表示するので、リンクも押せます

## ドット絵スライド（slides/pixel-game.html）

レベルエディタでステージが1マスずつ置かれていき、オリジナルのドット絵キャラ（ヘッドホンの女の子）が降りてきて星を取り、音符を出します。
同時に RPG 風のウィンドウで次の英語メッセージを表示します。

- タイトル: **WE'RE MAKING A GAME.**
- ウィンドウ: **FRATINO** ／ *We're crafting a brand-new pixel adventure, one dot at a time.*
- 進捗バー: **BUILDING WORLD … 68%**（開発中なので100%にしない）
- **▶ COMING SOON**（点滅）

文言はファイル冒頭の `TEXT` で変えられます。横長の画面ではウィンドウが地面の上に、縦長（スマホ）ではタイトルの下に来ます。
フォントは Press Start 2P（jsDelivr）です。

## 文字・リンク・色

| 変えたいもの | 場所 |
|---|---|
| 左の大きい文字（FRATINO ENTERTAINMENT） | `index.html` の `.marquee--main .marquee__item` |
| 左の小さい文字（タグライン・事業内容・App Development・Now Making a Game） | `index.html` の `.marquee--sub .marquee__item`（2か所） |
| 区切りの星（ロゴの星をドットにしたもの） | `style.css` の `.star`。色は `--accent` |
| 流れる速さ・向き | 各 `.marquee` の `data-speed`（px/秒）、`data-reverse` |
| 左下のリンク（X / YouTube / BOOTH） | `index.html` の `.overlay__links` |
| ワイプの色 | `style.css` の `--wipe-1`（赤）/ `--wipe-2`（黒） |
| 左上ロゴの大きさ | `style.css` の `--logo-h` |

## 公開（GitHub Pages）

`fratino-studio/fratino-studio.github.io` の main ブランチにこのフォルダの中身を置くと、`https://fratino-studio.github.io/` で公開されます。
SNS シェア用のタグ（og:image など）はこの URL 前提で入れています。

リンクを貼ったときの説明文は「音楽IP・作曲プロダクション・アニメ／ゲーム・MV制作等を手掛けるクリエイティブチーム。」です（`og:description`）。LINE・Slack・Facebook などでは画像の下に出ますが、X のリンクカードは画像とドメインだけで説明文は出ません。
画像を差し替えたときは、`index.html` の `og.jpg?v=4` の数字を1つ上げると、SNS 側が新しい画像を取りに行きやすくなります。
SNS やチャットアプリはリンクの情報をしばらく保存するので、反映まで時間がかかることがあります（X はおおむね1週間。LINE は https://poker.line.naver.jp/ 、Facebook はシェアデバッガーで再取得できます）。

## HTML スライドの仕組み

HTML は iframe で表示します。`slides/` の2つのファイルには、スライドショーと連携する数行を入れています。

- 表示されたら親から `{teaser:'play'}` が届き、頭から再生
- 隠れたとき・一時停止したときは `{teaser:'pause'}` で描画を止める
- 一時停止から戻ったら `{teaser:'resume'}` で止めたところから続ける
- 準備ができたら `{teaser:'ready', duration}` を親に送る。円はこの長さに合わせて進む

単体で開いたとき（iframe の外）は連携せず、それぞれループ再生します。

## 動画について

### 春が手を振る MV ハイライト

MAIN_v03_1022.mov（63秒）から、次の3つを 0.5秒のクロスフェードでつないだ 28.1秒です。最後は音をフェードアウトしています。

| # | 元の映像の位置 | 内容 |
|---|---|---|
| 1 | 0:08.5–0:12.0 | タイトル「春が手を振る」が書かれる → イラスト |
| 2 | 0:33.0–0:45.6 | 頬を染めるアップ → 手を振る子 → 教室の3人 → シルエット |
| 3 | 0:47.6–1:00.6 | サビ「ココロ気づけば 桜色」→ タイトル → 光 → 「キミは特別な季節でした」 |

元が 640×360 なので、lanczos で 1280×720 に拡大しています（約8MB）。**フル解像度の書き出しがあれば、同じ区間で作り直すとかなりきれいになります。**

### DRUM SUPPS 紹介映像ハイライト

intro-video.mp4（45秒）から、ロゴ → 演奏と楽譜画面 → 機能紹介 → 手元 → ロゴ の5カットを 0.3秒のクロスフェードでつないだ 9.9秒です。
ナレーションが途中で切れるため音声は外しています。クレジットは index.html の `credit` で変えられます。

| # | 元の映像の位置 | 内容 |
|---|---|---|
| 1 | 0:01.2–0:03.1 | DRUM SUPPS ロゴ |
| 2 | 0:10.1–0:12.4 | ドラム演奏と楽譜の画面 |
| 3 | 0:21.4–0:23.8 | スピード調整・プレイリスト機能 |
| 4 | 0:30.3–0:32.5 | 叩いている手元 |
| 5 | 0:41.7–0:44.0 | 最後のロゴ |

### はじまりの予感 Studio Recording ハイライト

元の映像（2分）から、次の5カットを 0.5秒のクロスフェードでつないだ 27.5秒のハイライトです。最後は音をフェードアウトしています。

| # | 元の映像の位置 | 内容 |
|---|---|---|
| 1 | 0:28.5–0:34.5 | バイオリン手元のアップ |
| 2 | 1:02.0–1:10.0 | 演奏の全身ショット（曲のピーク） |
| 3 | 1:24.0–1:29.0 | 手元の多重露光 |
| 4 | 1:33.5–1:38.0 | 別アングルの演奏 |
| 5 | 1:43.5–1:49.5 | 録り終えて喜ぶ場面 |

H.264 1080p / AAC 160kbps / faststart、約14MB。自動再生はミュートで始まり、**SOUND** を押すと音が出ます。

別のカットで作り直すときの手順（各カットを書き出してから、xfade でつなぐ）:

```bash
# 1カットずつ書き出し（-ss 開始秒、-t 長さ）
ffmpeg -ss 28.5 -i original.mp4 -t 6 -c:v libx264 -crf 14 -preset veryfast -r 30 -c:a pcm_s16le cut0.mkv
# … cut1〜cut4 も同様に。つなぎは xfade（映像）と acrossfade（音声）
```

## 注意

- キービジュアルは 1024×576 なので、大きい画面では少しぼやけます。高解像度版があれば同じファイル名で差し替えてください
- ロゴモーションは three.js r128 を CDN（cdnjs / jsDelivr）から読み込んでいます
- `prefers-reduced-motion` が有効な環境では、文字スクロール・ワイプ・動画の自動再生を止めます（HTML スライドは完成形の静止画になります）

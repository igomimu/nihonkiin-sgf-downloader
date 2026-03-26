Nihonkiin SGF Downloader (Microsoft Edge)

概要
- Microsoft Edge（Chromium）向け。日本棋院ライブのビューア画面（viewer.asp）に「SGF保存」ボタンを追加し、押下または Alt+S でSGFをダウンロードします。

インストール（開発者モード）
1) Edge で `edge://extensions` を開く
2) 左下の「開発者モード」をオン
3) 「展開して読み込む」→ 本フォルダ `edge_ext/nihonkiin-sgf-downloader` を選択

使い方
- ビューアページを開くと、右上に「SGF保存」ボタンが表示されます。クリックでダウンロード。
- Alt+S でも保存（オプションページでON/OFF可能）。

保存先とファイル名
- 既定のダウンロードフォルダ配下に共通フォルダ `nihonkiin_sgf/` を作成し、`YYYY-MM-DD_EV_PB_vs_PW.sgf` で保存

注意
- 初回はEdgeがサイトアクセスの権限確認を行う場合があります。許可してください。
- 一覧ページからの直接DL機能は含めていません（ビューアページに専念）。

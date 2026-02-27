# Stream Notification Tool

TwitchとYouTubeの配信状況を確認し、通知・一覧表示するChrome/Vivaldi用拡張機能です。

## 機能
- **Twitch連携**: ログイン中のアカウントでフォローしているチャンネルの配信状況を表示。
- **YouTube連携**: 登録したチャンネルの配信状況を表示（APIまたはスクレイピング）。
- **定期確認**: 5分ごとにバックグラウンドで状況を更新し、アイコンに配信中の数をバッジ表示。
- **ポップアップ**: アイコンクリックで配信一覧を表示し、ワンクリックで視聴ページへ移動。

## インストール方法

1. **拡張機能の読み込み**
    - ブラウザのアドレスバーに `chrome://extensions` (Vivaldiの場合は `vivaldi://extensions`) と入力して開きます。
    - 右上の「デベロッパーモード」をONにします。
    - 「パッケージ化されていない拡張機能を読み込む」をクリックし、このフォルダ（`Stream_notification_tool`）を選択します。

## 設定手順 (必須)

インストール後、拡張機能のオプション画面またはポップアップの歯車アイコンから設定を行ってください。

### 1. Twitch設定
1. **Developer Consoleでアプリ作成**:
    - [Twitch Developers Console](https://dev.twitch.tv/console) にアクセスします。
    - アプリケーションを登録します。
        - **名前**: 任意 (例: My Stream Notifier)
        - **OAuth Redirect URIs**: `https://<Extension-ID>.chromiumapp.org/`
            - `<Extension-ID>` は拡張機能管理画面 (`chrome://extensions`) で確認できるIDです。
        - **カテゴリー**: Browser Extension
    - 作成後、**Client ID** をコピーします。
2. **設定画面に入力**:
    - 拡張機能の設定画面で「Twitch Client ID」に入力し、「保存」します。
    - 「Twitchでログイン」ボタンを押し、認証します。

### 2. YouTube設定
1. **Google Cloud ConsoleでAPIキー取得**:
    - [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成します。
    - 「APIとサービス」→「ライブラリ」から **YouTube Data API v3** を有効にします。
    - 「認証情報」を作成し、**APIキー** を取得します。
2. **設定画面に入力**:
    - 拡張機能の設定画面で「YouTube Data API Key」に入力し、「保存」します。
3. **チャンネル登録**:
    - 監視したいチャンネルのID (例: `UC...`) を入力して追加します。
    - ※APIの無料枠制限を回避するため、配信チェックにはスクレイピング（Web解析）方式を併用していますが、チャンネル名の取得などにAPIキーを使用します。

## 開発者向け情報
- **更新頻度**: 5分間隔 (`checkStreams` alarm)。
- **YouTube仕様**: `checkStreams` 時はスクレイピング等で低コストに確認を行いますが、YouTubeの仕様変更により動作しなくなる可能性があります。


# セルフホステッドランナー セットアップ・運用手順書

このドキュメントでは、GitHub Actions のクレジット消費を抑えるために導入した「セルフホステッドランナー」のセットアップ方法と日々の運用手順（起動・停止）についてまとめます。

## 1. 前提知識

セルフホステッドランナーは、GitHub が提供するサーバー（`ubuntu-latest`など）の代わりに、自分のサーバー（またはローカルマシン）で CI/CD ジョブを実行する仕組みです。

- **メリット**: GitHub Actions の課金枠（クレジット）を消費しない。マシンスペックを自由に選べる。
- **注意点**: サーバーの維持管理が必要。セキュリティに配慮が必要（パブリックリポジトリでは注意）。

## 2. 新規セットアップ手順（初回のみ）

もしランナー環境を一から作り直す場合は、以下の手順を行います。

1. **GitHub でトークンを取得**

   - リポジトリの `Settings` > `Actions` > `Runners` を開く。
   - `New self-hosted runner` ボタンをクリック。
   - OS（Linux）とアーキテクチャ（x64 など）を選択。

2. **ランナーのダウンロードと設定**

   - GitHub の画面に表示されるコマンド（Download, Configure）をサーバー上で実行します。
   - `config.sh` 実行時に、ランナーの名前やラベルなどを聞かれますが、基本はデフォルト（Enter 連打）で OK です。

   ```bash
   # 例（バージョンやトークンは画面の指示に従ってください）
   mkdir actions-runner && cd actions-runner
   curl -o actions-runner-linux-x64-2.320.0.tar.gz -L https://github.com/actions/runner/releases/download/v2.320.0/actions-runner-linux-x64-2.320.0.tar.gz
   tar xzf ./actions-runner-linux-x64-2.320.0.tar.gz

   # 設定（注意：このトークンは登録用で、1時間程度で期限切れになります。
   #       しかし、一度設定が完了すれば、その後はトークン不要で永続的に動作します。）
   ./config.sh --url https://github.com/morijyobi-2025-test-e2e/MasatoIshikawa-class-reviews --token XXXXXXXXXXXXXX
   ```

## 3. 起動用スクリプトについて

root ユーザーで実行する場合など、環境変数の設定が必要なため、専用の起動スクリプト `bin/start-runner` を用意しています。

**`bin/start-runner` の内容:**

```bash
#!/bin/bash
# rootでの実行を許可する設定
export RUNNER_ALLOW_RUNASROOT=1
# actions-runnerディレクトリに移動して起動
cd $(dirname $0)/../actions-runner
./run.sh
```

## 4. ランナーの起動方法

### A. 一時的に起動する場合（デバッグなど）

ターミナルを開いたままにしておく必要があります。ログが直接見れます。

```bash
bin/start-runner
```

停止するには `Ctrl + C` を押します。

### B. バックグラウンドで常駐させる場合（推奨）

ターミナルを閉じても動き続けるようにします。

```bash
nohup bin/start-runner > runner.log 2>&1 &
```

- `nohup`: ログアウトしてもプロセスを終了させないコマンド。
- `> runner.log 2>&1`: ログを `runner.log` に保存する設定。
- `&`: バックグラウンド実行。

## 5. 動作確認と停止方法

### 動作確認

ランナーが動いているか確認するには以下のコマンドを使います。

```bash
ps aux | grep Runner.Listener
```

プロセスが表示されれば起動中です。

### 停止方法

バックグラウンドで動いているランナーを止めるには、プロセス ID（PID）を指定して `kill` します。

1. PID を調べる

   ```bash
   ps aux | grep Runner.Listener
   # 出力例: root 12345 ... /bin/Runner.Listener run
   # この場合 12345 がPID
   ```

2. プロセスを終了
   ```bash
   kill 12345
   # 強制終了の場合は kill -9 12345
   ```

## 6. CI ワークフローの設定

セルフホステッドランナーを使用するには、`.github/workflows/ci.yml` などのワークフローファイルで `runs-on` を指定します。

```yaml
jobs:
  test:
    runs-on: self-hosted # ここを ubuntu-latest から変更
    steps:
      - uses: actions/checkout@v4
      # ...
```

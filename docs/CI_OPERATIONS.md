# 🚀 CI/CD 運用ガイド

## 📋 現在のファイル構成

```
.github/workflows/
├── ci.yml              # GitHub hosted runners (メイン運用)
└── ci-self-hosted.yml  # セルフホステッド runners (フォールバック)
```

**重要**: 両方のファイルの実行内容は完全に同一です。違いは `runs-on` の設定のみです。

## ⚡ 運用手順

### 🟢 **通常運用** (GitHub Actions)

**現在の状態**: `ci.yml`が有効、`ci-self-hosted.yml`は無効

```bash
# 通常時は何もする必要なし
# ci.ymlが自動でPR/pushイベントで実行される
```

### 🔴 **クレジット枯渇時** (セルフホステッド切り替え)

**手順**:

1. **GitHub Actions無効化**:
   ```bash
   git mv .github/workflows/ci.yml .github/workflows/ci-disabled.yml
   ```

2. **セルフホステッド有効化**:
   ```bash
   git mv .github/workflows/ci-self-hosted.yml .github/workflows/ci.yml
   ```

3. **コミット・プッシュ**:
   ```bash
   git add .github/workflows/
   git commit -m "switch: GitHub Actions → Self-hosted Runner (credit exhausted)"
   git push
   ```

### 🟢 **復旧手順** (GitHub Actionsに戻す)

**手順**:

1. **セルフホステッド無効化**:
   ```bash
   git mv .github/workflows/ci.yml .github/workflows/ci-self-hosted.yml
   ```

2. **GitHub Actions復旧**:
   ```bash
   git mv .github/workflows/ci-disabled.yml .github/workflows/ci.yml
   ```

3. **コミット・プッシュ**:
   ```bash
   git add .github/workflows/
   git commit -m "switch: Self-hosted Runner → GitHub Actions (credit restored)"
   git push
   ```

## 📊 ファイル比較

| 項目 | ci.yml (GitHub) | ci-self-hosted.yml |
|------|-----------------|---------------------|
| Runner | `ubuntu-latest` | `self-hosted` |
| Ruby Setup | `ruby/setup-ruby@v1` | `ruby/setup-ruby@v1` |
| Package Install | `sudo apt-get install` | `sudo apt-get install` |
| Test Command | `bin/rails db:test:prepare test test:system` | `bin/rails db:test:prepare test test:system` |
| 実行内容 | **完全に同一** | **完全に同一** |
| コスト | GitHub Credits | 無料 |
| メンテナンス | 不要 | ランナー管理必要 |

## 🛠️ セルフホステッドランナー セットアップ

### 必要な環境:
- **OS**: Ubuntu 22.04 LTS  
- **Ruby**: ruby/setup-ruby@v1 アクションが動作する環境
- **Node.js**: システムにインストール済み
- **Browser**: Google Chrome
- **Build Tools**: build-essential, git, libyaml-dev, pkg-config

### セットアップ手順:

1. **GitHub Actions Runner インストール**:
   ```bash
   mkdir ~/actions-runner && cd ~/actions-runner
   curl -o actions-runner-linux-x64-2.317.0.tar.gz -L https://github.com/actions/runner/releases/download/v2.317.0/actions-runner-linux-x64-2.317.0.tar.gz
   tar xzf actions-runner-linux-x64-2.317.0.tar.gz
   ./config.sh --url https://github.com/morijyobi-2025-test-e2e/MasatoIshikawa-class-reviews --token YOUR_TOKEN
   ./run.sh
   ```

2. **必要なパッケージ** (ランナー環境で事前インストール推奨):
   ```bash
   sudo apt-get update
   sudo apt-get install -y build-essential git libyaml-dev pkg-config google-chrome-stable
   ```

3. **ruby/setup-ruby@v1 が自動でRuby環境を管理**

## 🚨 注意事項

1. **実行内容同一**: 両ファイルの処理は完全に同じ
2. **環境差異**: セルフホステッドランナーの環境設定が重要
3. **パフォーマンス**: セルフホステッドは環境次第で速度が変わる
4. **メンテナンス**: ランナーの更新・監視が必要

## 🔧 手動実行

### GitHub Actions (通常時):
```bash
# GitHubのActions画面から手動実行
```

### セルフホステッド:
```bash
# GitHubのActions画面でworkflow_dispatchを実行
# またはローカルで品質チェック:
bundle exec rubocop
bundle exec brakeman  
rails test
```

## 📞 トラブルシューティング

### ruby/setup-ruby@v1 が動かない:
- セルフホステッドランナーでも GitHub Actions と同じアクションが利用可能
- ランナー環境に必要な依存関係がインストールされているか確認

### パッケージインストールエラー:
```bash
# sudoアクセス確認
sudo -n apt-get update
```
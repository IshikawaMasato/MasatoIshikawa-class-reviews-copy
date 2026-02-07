# 🚀 開発ワークフローガイド

> **統合開発ルール**: ブランチ戦略・品質管理・PR運用の完全ガイド（2024年11月10日統合版）

## 🎯 基本方針

### 開発原則
1. **ブランチベース開発**: 全開発作業はブランチで実施
2. **品質ファースト**: コミット前の必須品質チェック
3. **PR文化**: mainブランチへの直接push禁止
4. **継続的改善**: 自動化とベストプラクティス採用

### 技術スタック最適化
- **Rails 8.1**: 最新機能の積極的活用
- **Hotwire**: SPA風体験の効率的実装
- **TailwindCSS**: 迅速なUI開発
- **GitHub Actions**: 完全自動化CI/CD

## 🌿 ブランチ戦略

### ブランチ命名規則
```bash
fix/specific-issue-name         # バグ修正
feature/new-feature-name        # 新機能開発  
docs/documentation-update       # ドキュメント更新
chore/maintenance-task          # 設定・依存関係更新
refactor/component-improvement  # リファクタリング
```

### ブランチ構成
```
main (保護ブランチ)
├── fix/users-controller-callback-error
├── feature/review-posting-system
├── docs/workflow-documentation
└── chore/rails-upgrade
```

## ✅ 開発ワークフロー

### 1. 作業開始
```bash
# 最新のmainから開始（必須）
git checkout main
git pull origin main

# 適切な命名でブランチ作成
git checkout -b feature/review-posting-system
```

### 2. 開発・実装
```bash
# コード実装
# ファイル編集...

# 必須品質チェック（コミット前）
rails test              # 全テスト成功必須
bundle exec rubocop     # 0 violations必須  
bundle exec brakeman    # 0 warnings必須
```

### 3. コミット
```bash
git add .
git commit -m "feat: Review投稿機能実装

星評価・テキスト・受講情報の投稿機能を追加
- ReviewsController: CRUD操作完全実装
- 投稿フォーム: TailwindCSSによるレスポンシブUI
- バリデーション: サーバーサイド・クライアントサイド両対応

Fixes: #123"
```

### 4. プッシュ・PR
```bash
# プッシュ
git push origin feature/review-posting-system

# GitHub でPR作成
# タイトル: "feat: Review投稿機能実装"
# 説明: 変更内容・テスト結果・スクリーンショット
```

### 5. マージ後クリーンアップ
```bash
# マージ後
git checkout main
git pull origin main
git branch -d feature/review-posting-system
git push origin --delete feature/review-posting-system
```

## 📝 コミットメッセージ規則

### フォーマット
```
<type>: <subject>

<body>

<footer>
```

### Type一覧
- **feat**: 新機能追加
- **fix**: バグ修正
- **docs**: ドキュメント更新
- **style**: コード整形（機能変更なし）
- **refactor**: リファクタリング
- **test**: テスト追加・修正
- **chore**: ビルド・設定変更

### 良い例
```
feat: Review投稿機能実装

星評価・テキスト・受講情報の投稿機能を完全実装
- ReviewsController: new, create, show, edit, update, destroy
- UI: TailwindCSSレスポンシブフォーム
- バリデーション: 重複投稿防止・権限チェック
- テスト: 12件追加（全成功）

Fixes: #123
Co-authored-by: Developer <dev@example.com>
```

## 🧪 品質保証

### 必須チェック（コミット前）
```bash
# テストスイート
rails test                    # 全テスト成功
rails test:system            # システムテスト

# コード品質
bundle exec rubocop           # Ruby スタイル
bundle exec brakeman          # セキュリティ

# カバレッジ確認（推奨）
open coverage/index.html      # テストカバレッジ
```

### 品質基準
- **テスト**: 0 failures, 0 errors, 0 skips（可能な限り）
- **RuboCop**: 0 violations
- **Brakeman**: 0 warnings
- **カバレッジ**: 新機能は必ずテスト追加

## 📋 Pull Request ルール

### PR作成前チェックリスト
- [ ] 適切なブランチ命名
- [ ] `rails test` 全成功
- [ ] `bundle exec rubocop` 0 violations
- [ ] `bundle exec brakeman` 0 warnings
- [ ] 明確なPR説明・変更内容
- [ ] 小さな変更単位（1機能・1修正）
- [ ] スクリーンショット（UI変更時）

### PRテンプレート
```markdown
## 📋 変更内容

### 🎯 目的
- [ ] バグ修正
- [ ] 新機能追加
- [ ] リファクタリング
- [ ] ドキュメント更新

### ✅ 変更詳細
（具体的な実装内容・変更されたファイル・機能）

### 🧪 テスト
- [ ] 既存テスト全成功: `rails test`
- [ ] 新規テスト追加: X件
- [ ] 手動テスト実行: ブラウザでの動作確認

### 📊 品質チェック
- [ ] RuboCop: 0 violations
- [ ] Brakeman: 0 warnings
- [ ] コードレビュー実施

### 📱 スクリーンショット（UI変更時）
（画面キャプチャまたはGIF）

### 🔗 関連リンク
- Fixes: #issue-number
- Related: #pr-number
```

## 🚫 禁止事項

### ❌ 絶対禁止
1. **mainブランチへの直接push**
2. **テストなしでのコミット・PR**
3. **品質チェックなしでのPR作成**
4. **複数機能を1つのPRにまとめる**
5. **曖昧なコミットメッセージ**

### ⚠️ 推奨しない
- 長期間のブランチ保持（1週間以上）
- 大きすぎる変更のPR（500行以上）
- レビューなしでのマージ
- 破壊的変更の予告なし実装

## ⚡ 開発効率化

### Git エイリアス設定
```bash
# ~/.gitconfig に追加
[alias]
    co = checkout
    br = branch
    ci = commit
    st = status
    
    # カスタムエイリアス
    new-feature = "!f() { git checkout main && git pull origin main && git checkout -b feature/$1; }; f"
    new-fix = "!f() { git checkout main && git pull origin main && git checkout -b fix/$1; }; f"
    quality = "!rails test && bundle exec rubocop && bundle exec brakeman"
    cleanup = "!git branch --merged main | grep -v main | xargs git branch -d"
```

### 使用例
```bash
# 新機能開発開始
git new-feature review-posting-system

# バグ修正開始
git new-fix users-controller-error

# 品質チェック一括実行
git quality

# マージ済みブランチ削除
git cleanup
```

## 🔄 継続的改善

### 定期レビュー
- **週次**: ワークフローの問題点・改善点
- **月次**: 品質指標・開発効率の評価
- **プロジェクト終了時**: 全体振り返り・次回改善

### メトリクス追跡
```bash
# PR統計
gh pr list --state merged --limit 50

# コミット統計  
git log --oneline --since="1 month ago" | wc -l

# 品質指標
rails stats
```

## 📊 トラブルシューティング

### よくある問題

#### 🔧 テスト失敗
```bash
# 個別テスト実行
rails test test/models/user_test.rb

# システムテストデバッグ
rails test test/system/courses_test.rb --verbose
```

#### 🔧 RuboCop違反
```bash
# 自動修正実行
bundle exec rubocop --auto-correct

# 特定ファイルのチェック
bundle exec rubocop app/controllers/users_controller.rb
```

#### 🔧 マージコンフリクト
```bash
# 最新mainを取得
git checkout main && git pull origin main

# ブランチでリベース
git checkout feature/your-branch
git rebase main
# コンフリクト解決後
git rebase --continue
```

---

**最終更新**: 2024年11月10日  
**適用開始**: 即座  
**レビュー**: 毎月実施

> 📚 **関連ドキュメント**: 
> - [コードスタイル](CODE_STYLE_RULES.md)
> - [テスト戦略](TEST_RULES.md)  
> - [セキュリティ](SECURITY_RULES.md)
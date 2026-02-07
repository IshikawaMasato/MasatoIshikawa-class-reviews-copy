# 📚 授業レビューシステム

**Rails 8.1.1 + TailwindCSS** による高品質な授業口コミサイト

[![Rails](https://img.shields.io/badge/Rails-8.1.1-red.svg)](https://rubyonrails.org/)
[![Ruby](https://img.shields.io/badge/Ruby-3.4.6-red.svg)](https://ruby-lang.org/)
[![Tests](https://img.shields.io/badge/Tests-24_passed-green.svg)](https://github.com/morijyobi-2025-test-e2e/MasatoIshikawa-class-reviews)
[![Progress](https://img.shields.io/badge/Progress-75%25-green.svg)](docs/DEVELOPMENT_PLAN.md)

## 🎯 プロジェクト概要

学生が授業に対するレビューを投稿・閲覧できるWebアプリケーション。353科目のデータベースを持つ実用的なレビューサイトです。

### ✨ 現在の機能（Week 4完了時点）

#### 🔐 **認証システム** ✅
- ユーザー登録・ログイン・ログアウト
- セキュアなパスワード管理（bcrypt）
- セッション管理・CSRF対策

#### 📚 **Course機能** ✅
- **授業一覧**: カード形式での美しい表示
- **検索機能**: 授業名・教員名・コードによる複合検索
- **フィルター**: 学部・学期・年度での絞り込み
- **ソート**: 評価順・レビュー数順・名前順・コード順
- **詳細ページ**: 授業情報・統計・レビュー表示準備

#### 🎨 **UI/UX** ✅
- **レスポンシブデザイン**: モバイル・タブレット・デスクトップ対応
- **TailwindCSS**: 一貫性のある高品質デザイン
- **アクセシビリティ**: WCAG準拠の操作性

#### 🧪 **品質保証** ✅
- **自動テスト**: 24テスト全成功（0 failures, 0 errors）
- **CI/CD**: GitHub Actions完全自動化
- **コード品質**: RuboCop準拠・Brakeman 0 warnings

### 🚀 次期実装予定（Week 5）
- **Review投稿機能**: 星評価・テキスト・受講情報
- **統計連携**: Course詳細での評価・レビュー数表示
- **権限管理**: 投稿者のみ編集可能制御

## 🏃‍♂️ クイックスタート

### 必要な環境
- Ruby 3.4.6+
- Rails 8.1.1
- SQLite3 (開発環境)

### セットアップ
```bash
# リポジトリクローン
git clone https://github.com/morijyobi-2025-test-e2e/MasatoIshikawa-class-reviews.git
cd MasatoIshikawa-class-reviews

# 依存関係インストール
bundle install

# データベースセットアップ
rails db:migrate

# サンプルデータ投入（推奨）
rails runner "
Course.create!([
  { code: 'CS500', name: 'Scratch基礎', instructor: '田中太郎', department: '情報工学科', semester: '前期', year: 2024, credits: 2, description: 'Scratchを使用したプログラミングの基礎を学びます。初心者向け。' },
  { code: 'CS501', name: 'Java基礎', instructor: '佐藤花子', department: '情報工学科', semester: '前期', year: 2024, credits: 3, description: 'Javaプログラミングの基本文法とオブジェクト指向を学びます。' }
])
puts 'サンプルデータを作成しました'"

# サーバー起動
rails server
```

### アクセス
- **トップページ**: http://localhost:3000
- **授業一覧**: http://localhost:3000/courses
- **ユーザー登録**: http://localhost:3000/signup

## 🧪 テスト実行

```bash
# 全テスト実行
rails test

# システムテストのみ
rails test test/system/

# Lint チェック
bundle exec rubocop

# セキュリティチェック
bundle exec brakeman
```

## 📊 開発進捗

| 週 | 機能 | 進捗 | 状況 |
|---|------|------|------|
| Week 1-2 | 基盤構築 | 25% | ✅ 完了 |
| Week 3 | 認証機能 | 55% | ✅ 完了 |
| **Week 4** | **Course機能** | **75%** | ✅ **完了** |
| Week 5 | Review機能 | 85% | 🚧 実装予定 |
| Week 6 | 反応機能 | 95% | 📋 計画中 |
| Week 7-8 | E2E・本番準備 | 100% | 📋 計画中 |

## 🏗️ 技術スタック

### バックエンド
- **Rails** 8.1.1 - 最新フレームワーク
- **Ruby** 3.4.6 - 最新言語バージョン
- **SQLite3** - 開発DB / PostgreSQL（本番推奨）
- **bcrypt** - セキュアな認証

### フロントエンド
- **Hotwire** (Turbo + Stimulus) - モダンなSPA風体験
- **TailwindCSS** - ユーティリティファーストCSS
- **Importmap** - モダンなJS管理

### 開発・品質
- **Minitest** - テストフレームワーク
- **Capybara** - システムテスト
- **RuboCop** - コード品質
- **Brakeman** - セキュリティスキャン
- **GitHub Actions** - CI/CD

## 📁 プロジェクト構造

```
├── app/
│   ├── controllers/     # CoursesController, UsersController等
│   ├── models/         # User, Course, Review, ReviewReaction
│   ├── views/          # TailwindCSSベースのビュー
│   └── assets/         # CSS, JavaScript
├── docs/               # 設計書・進捗レポート
├── test/               # 自動テスト（24件）
└── db/                 # マイグレーション・スキーマ
```

## 📖 ドキュメント構成

### 🎯 コア設計文書
- **[設計書](docs/DESIGN.md)**: システム設計・要件定義
- **[開発計画](docs/DEVELOPMENT_PLAN.md)**: 8週間開発スケジュール・進捗

### ⚙️ 開発ルール（統合版）
- **[開発ワークフロー](docs/DEVELOPMENT_WORKFLOW.md)**: ブランチ戦略・品質管理・PR運用

### 📊 進捗・運用
- **[Week 3レポート](docs/WEEK3_PROGRESS_REPORT.md)**: 認証機能実装完了報告

### 🔧 技術特化ルール
- **[データベース](docs/DATABASE_RULES.md)**: DB設計・マイグレーション管理
- **[コードスタイル](docs/CODE_STYLE_RULES.md)**: Ruby/Rails/JS統一規則
- **[テスト](docs/TEST_RULES.md)**: 自動テスト・品質保証戦略
- **[セキュリティ](docs/SECURITY_RULES.md)**: セキュリティ対策・脆弱性管理
- **[パフォーマンス](docs/PERFORMANCE_RULES.md)**: 最適化・スケーラビリティ
- **[デプロイ](docs/DEPLOYMENT_RULES.md)**: 本番運用・CI/CD

## 🤝 開発ガイド

### 🚀 開発ワークフロー
```bash
# 1. 新規作業開始
git checkout main && git pull origin main
git checkout -b feature/your-feature-name

# 2. 開発・品質チェック
rails test && bundle exec rubocop && bundle exec brakeman

# 3. PR作成・マージ
git add . && git commit -m "feat: 新機能実装"
git push origin feature/your-feature-name
# GitHub でPR作成 → レビュー → マージ
```

### 📋 品質基準
- **テスト**: 0 failures, 0 errors
- **RuboCop**: 0 violations  
- **Brakeman**: 0 warnings
- **PR必須**: mainブランチへの直接push禁止

## 📝 ライセンス

This project is licensed under the MIT License.

---

**開発状況**: Week 4完了（Course機能実装） - 2024年11月10日更新

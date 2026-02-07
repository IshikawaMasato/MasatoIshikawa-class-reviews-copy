# 📚 授業レビューシステム ドキュメント総合目次

> **GitHubベースのバージョン管理**: 各ドキュメントは最新版のみを管理し、変更履歴はGitコミットで追跡します。

## 🎯 プロジェクト概要

**森情報専門学校 授業レビューシステム**  
学生が授業に対する口コミ・評価を投稿・閲覧できるWebアプリケーション

- **開発期間**: 8週間
- **技術スタック**: Rails 8.0 + Hotwire + TailwindCSS
- **データベース**: 4つの主要モデル（User, Course, Review, ReviewReaction）
- **目標**: 353科目の口コミ投稿システム

## 📋 ドキュメント構成

### 🎨 設計・仕様書
| ドキュメント | 内容 | 対象者 | 最終更新 |
|-------------|------|--------|----------|
| **[DESIGN.md](./DESIGN.md)** | 初期設計書・システム仕様 | 全員 | 2024-10-22 |

### 📅 計画・管理
| ドキュメント | 内容 | 対象者 | 更新頻度 |
|-------------|------|--------|----------|
| **[DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md)** | 8週間開発計画・進捗管理 | 全員 | 週次 |

### 🔧 開発ルール
| ドキュメント | 内容 | 対象者 | 重要度 |
|-------------|------|--------|--------|
| **[DATABASE_RULES.md](./DATABASE_RULES.md)** | DB設計・マイグレーション・N+1対策 | 開発者 | ★★★ |
| **[DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md)** | Rails開発・Hotwire・効率化 | 開発者 | ★★★ |
| **[TEST_RULES.md](./TEST_RULES.md)** | テスト戦略・Playwright・自動化 | 開発者 | ★★★ |
| **[CODE_STYLE_RULES.md](./CODE_STYLE_RULES.md)** | Ruby/Rails/JS コーディング規約 | 開発者 | ★★☆ |

### 🔄 GitHub・チーム開発
| ドキュメント | 内容 | 対象者 | 重要度 |
|-------------|------|--------|--------|
| **[GITHUB_RULES.md](./GITHUB_RULES.md)** | ブランチ戦略・PR・レビュー | 全員 | ★★★ |

### 🛡️ 品質・運用
| ドキュメント | 内容 | 対象者 | 重要度 |
|-------------|------|--------|--------|
| **[SECURITY_RULES.md](./SECURITY_RULES.md)** | セキュリティ対策・認証 | 開発者 | ★★☆ |
| **[PERFORMANCE_RULES.md](./PERFORMANCE_RULES.md)** | パフォーマンス最適化 | 開発者 | ★★☆ |
| **[DEPLOYMENT_RULES.md](./DEPLOYMENT_RULES.md)** | デプロイ・環境管理 | 運用者 | ★☆☆ |

## 🗓️ ドキュメント更新スケジュール

### Phase 1: 基盤構築（Week 1-2） ✅
- [x] README.md（このファイル）
- [x] DEVELOPMENT_PLAN.md
- [x] DATABASE_RULES.md
- [x] GITHUB_RULES.md

### Phase 2: 開発本格化（Week 3-4）
- [ ] DEVELOPMENT_RULES.md
- [ ] TEST_RULES.md
- [ ] CODE_STYLE_RULES.md

### Phase 3: 品質・運用準備（Week 5-6）
- [ ] SECURITY_RULES.md
- [ ] PERFORMANCE_RULES.md
- [ ] DEPLOYMENT_RULES.md

## 🎯 各ドキュメントの使い方

### 📖 開発開始時に読むべきもの
1. **[DESIGN.md](./DESIGN.md)** - システム全体の理解
2. **[DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md)** - 開発スケジュール確認
3. **[GITHUB_RULES.md](./GITHUB_RULES.md)** - 開発フロー理解

### 🔧 開発中に参照するもの
- **データベース作業時**: [DATABASE_RULES.md](./DATABASE_RULES.md)
- **機能実装時**: [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md)
- **テスト実装時**: [TEST_RULES.md](./TEST_RULES.md)
- **コードレビュー時**: [CODE_STYLE_RULES.md](./CODE_STYLE_RULES.md)

### 🛡️ 品質向上・運用準備時
- **セキュリティ実装時**: [SECURITY_RULES.md](./SECURITY_RULES.md)
- **パフォーマンス改善時**: [PERFORMANCE_RULES.md](./PERFORMANCE_RULES.md)
- **デプロイ準備時**: [DEPLOYMENT_RULES.md](./DEPLOYMENT_RULES.md)

## 🔍 ドキュメント検索ガイド

### 💡 やりたいことから探す

**「データベースを変更したい」**
→ [DATABASE_RULES.md](./DATABASE_RULES.md) のマイグレーションルール

**「新機能を実装したい」**
→ [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) の実装パターン

**「テストを書きたい」**
→ [TEST_RULES.md](./TEST_RULES.md) のテスト戦略

**「Pull Requestを作りたい」**
→ [GITHUB_RULES.md](./GITHUB_RULES.md) のPRルール

**「コードをレビューしたい」**
→ [CODE_STYLE_RULES.md](./CODE_STYLE_RULES.md) の品質基準

**「セキュリティを強化したい」**
→ [SECURITY_RULES.md](./SECURITY_RULES.md) の対策一覧

**「パフォーマンスを改善したい」**
→ [PERFORMANCE_RULES.md](./PERFORMANCE_RULES.md) の最適化手法

## 📝 ドキュメント更新ルール

### 更新が必要なタイミング
- ✅ 新機能追加時 → 関連ルールの更新
- ✅ 開発プロセス変更時 → 該当ルールの更新
- ✅ 問題発生・解決時 → ルールの追加・修正
- ✅ フェーズ完了時 → 進捗状況の更新

### 更新プロセス
1. **変更検討** → チームで議論
2. **Pull Request** → レビューと承認
3. **マージ** → 最新版に反映
4. **周知** → チームへの変更通知

### Gitタグでの履歴管理
```bash
# 重要なマイルストーンでタグを作成
git tag -a v1.0-docs "Week 2: 基本ドキュメント完成"
git tag -a v2.0-docs "Week 4: 開発ルール確立"
git tag -a v3.0-docs "Week 6: 品質ルール整備"
```

## 🚀 効率的な開発のために

### 📋 チェックリスト：開発開始前
- [ ] DESIGN.mdで要件を理解
- [ ] DEVELOPMENT_PLAN.mdで今週のタスクを確認
- [ ] GITHUB_RULES.mdで作業ブランチを作成
- [ ] DATABASE_RULES.mdで DB変更方法を確認

### 📋 チェックリスト：機能実装時
- [ ] DEVELOPMENT_RULES.mdで実装パターンを確認
- [ ] CODE_STYLE_RULES.mdで コーディング規約を確認
- [ ] TEST_RULES.mdで テスト実装方法を確認
- [ ] SECURITY_RULES.mdで セキュリティ要件を確認

### 📋 チェックリスト：Pull Request前
- [ ] CODE_STYLE_RULES.mdで コード品質をチェック
- [ ] TEST_RULES.mdで テストが通ることを確認
- [ ] GITHUB_RULES.mdで PRテンプレートを使用
- [ ] 関連ドキュメントの更新を確認

## 📞 サポート・質問

### 💬 ドキュメントに関する質問
- **GitHub Issues**: ドキュメント改善提案
- **Pull Request**: 直接的な修正提案
- **チーム会議**: 大きな変更の相談

### 🆘 緊急時の対応
重要な問題やブロッカーが発生した場合は、まずチームに相談してから関連ドキュメントを更新してください。

---

**最終更新**: 2024年10月27日  
**ドキュメント管理者**: 開発チーム  
**次回レビュー**: Week 2完了時

> 💡 このドキュメント体系により、8週間での効率的な開発と高品質なシステム構築を実現します！
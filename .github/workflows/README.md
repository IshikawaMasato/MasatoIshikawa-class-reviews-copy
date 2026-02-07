# CI Workflow Configuration - ハイブリッド自動フォールバック

このプロジェクトでは **自動フォールバック機能付きハイブリッドCI** を使用しています。

## 🔄 自動運用フロー

### 1. GitHub Actions優先実行
- **クレジット利用可能時**: 自動的にGitHub Actionsで実行
- **高速**: GitHub提供の最適化されたランナー
- **メンテナンス不要**: インフラ管理が不要

### 2. 自動フォールバック
- **クレジット枯渇時**: 自動的にSelf-hostedランナーに切り替え
- **継続実行**: CI停止なし
- **手動操作不要**: 完全自動切り替え

## 🎯 運用パターン

### 自動モード (推奨)
```yaml
# Pull Request作成時・Push時: 自動的に最適なランナーを選択
# GitHub Actions利用可能 → GitHub Actions
# 利用不可 → Self-hosted
```

### 手動指定モード
```bash
# GitHub Actions強制実行
gh workflow run ci.yml --ref feature/branch -f force_runner=github-actions

# Self-hosted強制実行  
gh workflow run ci.yml --ref feature/branch -f force_runner=self-hosted
```

## 📊 ランナー選択ロジック

| 状況 | 実行ランナー | 理由 |
|------|-------------|------|
| **通常時** | GitHub Actions | クレジット効率的利用 |
| **クレジット枯渇** | Self-hosted | 継続的CI実行 |
| **手動指定** | 指定されたランナー | 明示的制御 |

## ✨ 利点

| 項目 | 従来 | ハイブリッド |
|------|------|-------------|
| **運用** | 手動切り替え | 完全自動 |
| **クレジット** | 消費 or 利用不可 | 最適化 |
| **CI継続性** | 停止リスク | 常時実行 |
| **管理負荷** | 高 | 低 |
| **パフォーマンス** | 一定 | 最適化 |

---
**更新日**: 2025-11-17  
**機能**: 自動フォールバック  
**担当**: GitHub Copilot CLI

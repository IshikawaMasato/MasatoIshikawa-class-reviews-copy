#!/bin/bash
# プロジェクト用の環境設定スクリプト

echo "=== 授業口コミサイト開発環境セットアップ ==="

# プロジェクトディレクトリに移動
cd "/root/Develop/E2E/github.com/morijyobi-2025-test-e2e/MasatoIshikawa-class-reviews"

# miseの環境を有効化
eval "$(mise hook-env)"

echo "✅ Ruby version: $(ruby -v)"
echo "✅ Rails version: $(rails -v)"
echo "✅ Gem version: $(gem -v)"
echo "✅ Node.js version: $(node -v)"
echo "✅ npm version: $(npm -v)"
echo ""
echo "開発環境の準備が完了しました！"
echo "このディレクトリでRails開発を開始できます。"

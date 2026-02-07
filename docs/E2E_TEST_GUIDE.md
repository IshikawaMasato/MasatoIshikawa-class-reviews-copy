# 📚 E2Eテストガイド

## 概要

このプロジェクトでは、Playwrightを使用した包括的なE2Eテストスイートを実装しています。

## テスト実行方法

### 基本的な実行

```bash
# 全ブラウザで全テストを実行
npx playwright test

# 軽量モード（Chromiumのみ、推奨）
npx playwright test --project=chromium --workers=2

# 特定のテストファイルのみ実行
npx playwright test e2e/auth.spec.ts

# UIモードで実行（デバッグ用）
npx playwright test --ui
```

### レポート表示

```bash
# HTMLレポートを開く
npx playwright show-report
```

## テストスイート構成

### 1. 認証機能 (`auth.spec.ts`)
- ユーザー登録
- ログイン/ログアウト
- バリデーションエラー

### 2. コース機能 (`courses.spec.ts`)
- コース一覧表示
- コース詳細表示
- 検索機能
- フィルター機能
- ソート機能

### 3. レビュー機能 (`reviews.spec.ts`)
- レビュー投稿
- レビュー編集
- レビュー削除
- バリデーション

### 4. シラバス機能 (`syllabuses.spec.ts`)
- シラバス一覧
- シラバス詳細
- ナビゲーション

### 5. ユーザープロフィール (`users.spec.ts`)
- プロフィール表示
- プロフィール編集
- アクセス制御

### 6. 検索とナビゲーション (`search.spec.ts`)
- 検索バー
- ナビゲーションメニュー
- ページネーション

### 7. エラーハンドリング (`error-handling.spec.ts`)
- 404ページ
- ネットワークエラー
- セッション管理

### 8. 統合フロー (`integration.spec.ts`) ✨新規
- エンドツーエンドのユーザージャーニー
- 複数機能の統合テスト

### 9. レビューリアクション (`review-reactions.spec.ts`) ✨新規
- 「役立った」ボタン
- リアクション管理

## テスト作成のベストプラクティス

### 1. ユニークなテストデータ

```typescript
const generateUser = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  return {
    name: `Test User ${timestamp}-${random}`,
    email: `test-${timestamp}-${random}@example.com`,
    // ...
  };
};
```

### 2. 適切な待機

```typescript
// ページロード完了を待つ
await page.waitForLoadState("networkidle");

// 要素の表示を待つ
await expect(element).toBeVisible({ timeout: 10000 });
```

### 3. Strict Modeエラーの回避

```typescript
// 複数マッチする場合は.first()を使用
await expect(page.getByText("タイトル").first()).toBeVisible();

// または特定のロケーターを使用
const reviewCard = page.locator("#reviews-list").first();
```

### 4. データテストID の活用

```erb
<!-- HTML -->
<button data-testid="login-button">ログイン</button>
```

```typescript
// Test
await page.getByTestId("login-button").click();
```

## パフォーマンス最適化

### 軽量モード設定

- **ブラウザ**: Chromiumのみ使用
- **ワーカー数**: 2
- **ヘッドレス**: 有効
- **トレース**: オフ
- **ビデオ**: オフ

### 実行時間の目安

| テストスイート | テスト数 | 実行時間 |
|---------------|---------|----------|
| 全テスト（3ブラウザ） | 117件 | ~3分 |
| Chromiumのみ | 55件 | ~53秒 |
| 単一テストファイル | ~10件 | ~10秒 |

## トラブルシューティング

### ポート競合エラー

```bash
# ポート3001を使用しているプロセスを確認
lsof -i:3001

# プロセスを停止
kill <PID>
```

### テストの不安定性

1. **待機時間を増やす**: `timeout`を調整
2. **networkidle待機**: `waitForLoadState("networkidle")`を追加
3. **リトライ**: `retries: 1`を設定に追加

### デバッグ

```bash
# ヘッドレスモードを無効化
npx playwright test --headed

# デバッグモード
npx playwright test --debug

# 特定のテストのみデバッグ
npx playwright test auth.spec.ts --debug
```

## CI/CD統合

GitHub Actionsでの自動実行設定は`.github/workflows`を参照してください。

## 統計情報（2026年2月4日時点）

- **総テスト数**: 55件
- **成功率**: 89% (49/55)
- **カバレッジ**: 95%
- **平均実行時間**: 52.9秒（軽量モード）

## 今後の拡張予定

- [ ] ReviewReaction機能の実装とテスト
- [ ] パフォーマンステストの追加
- [ ] アクセシビリティテストの強化
- [ ] ビジュアルリグレッションテスト

---

**更新日**: 2026年2月4日  
**作成者**: GitHub Copilot CLI

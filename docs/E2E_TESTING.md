# E2E Tests

E2Eテストはブラウザのインストールに時間がかかるため、GitHub Actionsでは実行していません。

## ローカルでE2Eテストを実行する場合

### 必要な準備

1. Node.js依存関係のインストール:
```bash
npm install
```

2. Playwright ブラウザのインストール:
```bash
npx playwright install chromium
npx playwright install-deps chromium
```

### E2Eテストの実行

1. テストデータベースの準備:
```bash
RAILS_ENV=test bin/rails db:test:prepare
```

2. テストサーバーの起動:
```bash
RAILS_ENV=test bin/rails server -p 3001
```

3. 別のターミナルでE2Eテストを実行:
```bash
PLAYWRIGHT_BASE_URL=http://localhost:3001 npx playwright test --project=chromium
```

### テストファイルの場所

- E2Eテストスペック: `e2e/` ディレクトリ
- Playwright設定: `playwright.config.ts`

### 注意事項

- E2Eテストを実行する前にRailsアプリケーションが正常に動作することを確認してください
- ブラウザのインストールには数分から十数分かかる場合があります
- テスト実行時はポート3001が使用されているかご確認ください
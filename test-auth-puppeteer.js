// 直接Node.jsでのテスト（Puppeteer使用）
const puppeteer = require('puppeteer');

async function testAuth() {
  console.log('🎯 **認証機能テスト開始**');
  
  const browser = await puppeteer.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  try {
    // 1. トップページアクセス
    console.log('### 📍 **トップページアクセス**');
    await page.goto('http://localhost:3000');
    await page.waitForSelector('body', { timeout: 10000 });
    console.log('✅ トップページ読み込み成功');

    // 2. サインアップページへ移動
    console.log('### 📍 **サインアップページへ**');
    const signupLink = await page.$('[data-testid="signup-link"]');
    if (!signupLink) {
      throw new Error('サインアップリンクが見つかりません');
    }
    await signupLink.click();
    await page.waitForURL(/\/signup/, { timeout: 10000 });
    console.log('✅ サインアップページ遷移成功');

    // 3. フォーム入力
    console.log('### 📝 **ユーザー情報入力**');
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    const testUser = {
      name: `Test User ${timestamp}-${random}`,
      email: `test${timestamp}-${random}@example.com`,
      password: 'MySecretKey123!',
      studentId: `S${timestamp.toString().slice(-8)}${random}`
    };

    await page.fill('[data-testid="name-input"]', testUser.name);
    await page.fill('[data-testid="email-input"]', testUser.email);
    await page.fill('[data-testid="student-id-input"]', testUser.studentId);
    await page.fill('[data-testid="password-input"]', testUser.password);
    await page.fill('[data-testid="password-confirmation-input"]', testUser.password);
    console.log('✅ フォーム入力完了');

    // 4. サインアップ送信
    console.log('### 🚀 **サインアップ送信**');
    await Promise.all([
      page.waitForResponse(response => 
        response.url().endsWith('/users') && 
        [200, 201, 302].includes(response.status())
      , { timeout: 15000 }),
      page.click('[data-testid="signup-button"]')
    ]);
    console.log('✅ サインアップ送信完了');

    // 5. ログイン状態確認
    console.log('### ✅ **ログイン状態確認**');
    await page.waitForSelector('[data-testid="user-menu"]', { timeout: 15000 });
    console.log('✅ ユーザーメニュー表示確認');

    const userName = await page.textContent(`text=${testUser.name}`);
    if (userName) {
      console.log('✅ ユーザー名表示確認');
    }

    console.log('🎉 **認証テスト成功**');
    console.log(`👤 テストユーザー: ${testUser.name} (${testUser.email})`);

  } catch (error) {
    console.error('❌ **テスト失敗**');
    console.error('エラー詳細:', error.message);
    
    // スクリーンショット撮影
    await page.screenshot({ path: 'test-failure-screenshot.png', fullPage: true });
    console.log('📸 失敗時スクリーンショット: test-failure-screenshot.png');
  } finally {
    await browser.close();
  }
}

testAuth().catch(console.error);
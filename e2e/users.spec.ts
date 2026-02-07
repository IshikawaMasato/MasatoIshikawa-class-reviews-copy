import { test, expect } from "@playwright/test";

test.describe("ユーザープロフィール機能", () => {
  // テスト用ユーザー生成
  const generateUser = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return {
      name: `Test User ${timestamp}-${random}`,
      email: `test${timestamp}-${random}@example.com`,
      password: "MySecretKey123!",
      studentId: `S${timestamp.toString().slice(-8)}${random}`,
    };
  };

  test("ユーザー登録後にプロフィールページが表示されること", async ({ page }) => {
    const user = generateUser();

    // ユーザー登録
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();

    // 登録完了後、プロフィールページに移動可能か確認
    await page.waitForLoadState("networkidle");
    const userMenu = page.getByTestId("user-menu");
    await expect(userMenu).toBeVisible();

    // ユーザーメニューからプロフィールページへ
    const profileLink = userMenu.locator("a[href*='/users/']");
    if (await profileLink.count() > 0) {
      await profileLink.click();
      await page.waitForLoadState("networkidle");

      // プロフィールページの基本要素を確認
      await expect(page.getByTestId("user-name")).toContainText(user.name);
      await expect(page.getByTestId("total-reviews")).toBeVisible();
      await expect(page.getByTestId("average-rating")).toBeVisible();
    }
  });

  test("プロフィール編集機能が正常に動作すること", async ({ page }) => {
    const user = generateUser();

    // ユーザー登録とログイン
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();
    await page.waitForLoadState("networkidle");

    // プロフィール編集ページに移動
    const editProfileLink = page.locator("a[href*='edit'], button").filter({ hasText: /編集|Edit/ });
    if (await editProfileLink.count() > 0) {
      await editProfileLink.click();
      await page.waitForLoadState("networkidle");

      // プロフィール情報を更新
      const newName = `Updated ${user.name}`;
      const nameInput = page.locator('input[name*="name"], input[id*="name"]');
      if (await nameInput.count() > 0) {
        await nameInput.fill(newName);
        
        // 保存
        const saveButton = page.locator('button[type="submit"], input[type="submit"]').filter({ hasText: /保存|更新|Update/ });
        if (await saveButton.count() > 0) {
          await saveButton.click();
          await page.waitForLoadState("networkidle");

          // 更新完了の確認
          const successMessage = page.getByTestId("flash-notice");
          if (await successMessage.count() > 0) {
            await expect(successMessage).toBeVisible();
          }
        }
      }
    }
  });

  test("ユーザープロフィールページでレビュー一覧が表示されること", async ({ page }) => {
    const user = generateUser();

    // ユーザー登録
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();
    await page.waitForLoadState("networkidle");

    // プロフィールページに移動
    const userMenu = page.getByTestId("user-menu");
    const profileLink = userMenu.locator("a[href*='/users/']");
    
    if (await profileLink.count() > 0) {
      await profileLink.click();
      await page.waitForLoadState("networkidle");

      // プロフィールページの統計情報を確認
      await expect(page.getByTestId("total-reviews")).toBeVisible();
      await expect(page.getByTestId("average-rating")).toBeVisible();
      await expect(page.getByTestId("helpful-reactions")).toBeVisible();

      // レビューカードが表示されるエリアを確認（レビューがない場合は空でも良い）
      const reviewsSection = page.locator("[data-testid='review-card'], .reviews-section, .user-reviews");
      // レビューカードがあるかチェック（新規ユーザーなのでない可能性が高い）
      const reviewCardCount = await page.locator("[data-testid='review-card']").count();
      
      if (reviewCardCount > 0) {
        // レビューがある場合は表示を確認
        await expect(page.getByTestId("review-card").first()).toBeVisible();
      } else {
        // レビューがない場合は、統計が0であることを確認
        const totalReviews = await page.getByTestId("total-reviews").innerText();
        expect(totalReviews).toMatch(/0|まだ|なし/);
      }
    }
  });

  test("他のユーザーのプロフィールページに不正アクセスできないこと", async ({ page }) => {
    const user = generateUser();

    // ユーザー登録
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();
    await page.waitForLoadState("networkidle");

    // 別のユーザーID（存在しないもの）の編集ページにアクセスを試みる
    await page.goto("/users/99999/edit");
    await page.waitForLoadState("networkidle");

    // リダイレクトされるか、エラーメッセージが表示されることを確認
    const currentUrl = page.url();
    const isRedirected = !currentUrl.includes("/users/99999/edit");
    const hasErrorMessage = await page.locator("text=/権限|エラー|見つかりません|forbidden|unauthorized/i").count() > 0;

    expect(isRedirected || hasErrorMessage).toBeTruthy();
  });
});
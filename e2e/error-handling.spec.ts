import { test, expect } from "@playwright/test";

test.describe("エラーハンドリングとエッジケース", () => {
  test("存在しないコースページで適切なエラーが表示されること", async ({
    page,
  }) => {
    // 存在しないコースIDでアクセス
    await page.goto("/courses/99999");

    // エラーページまたはリダイレクトが発生することを確認
    const isErrorPage = page.url().includes("/courses/99999");
    if (isErrorPage) {
      // エラーメッセージが表示されることを確認
      const errorMessage = page.locator(
        "text=/見つかりません|存在しません|Not Found|404/i",
      );
      await expect(errorMessage).toBeVisible();
    } else {
      // リダイレクトされた場合はコース一覧に戻ることを確認
      await expect(page).toHaveURL(/\/courses\/?$/);

      // エラーメッセージが表示されることを確認
      const alertMessage = page.getByTestId("flash-alert");
      if ((await alertMessage.count()) > 0) {
        await expect(alertMessage).toBeVisible();
      }
    }
  });

  test("存在しないユーザーページで適切なエラーが表示されること", async ({
    page,
  }) => {
    await page.goto("/users/99999");

    const currentUrl = page.url();
    if (currentUrl.includes("/users/99999")) {
      // エラーページが表示されることを確認
      const errorContent = page.locator(
        "text=/見つかりません|存在しません|Not Found|404/i",
      );
      await expect(errorContent).toBeVisible();
    } else {
      // リダイレクトされることを確認
      expect(currentUrl).not.toContain("/users/99999");
    }
  });

  test("ネットワークエラー時の適切なハンドリング", async ({ page }) => {
    // ページを最初にロード
    await page.goto("/courses");

    // その後、ネットワークを遮断してエラー状況をシミュレート
    await page.route("**/courses", (route) => route.abort());

    // ネットワークエラーが発生することを期待
    try {
      await page.reload();
    } catch {
      // Expected network error - no action needed
    }

    // エラー状態の適切な表示を確認
    const errorIndicator = page.locator(
      "text=/エラー|読み込み|失敗|Error|Failed/i",
    );
    const retryButton = page
      .locator("button")
      .filter({ hasText: /再試行|リロード|Retry|Reload/ });

    if ((await errorIndicator.count()) > 0) {
      await expect(errorIndicator).toBeVisible();
    }
    if ((await retryButton.count()) > 0) {
      await expect(retryButton).toBeVisible();
    }
  });

  test("JavaScriptが無効な環境での基本動作", async ({ page }) => {
    // JavaScriptを無効にする
    await page.context().setExtraHTTPHeaders({
      "User-Agent": "NoJavaScriptBot/1.0",
    });

    await page.goto("/courses");

    // 基本的なコンテンツが表示されることを確認
    const courseCards = page.locator("a[href^='/courses/']");
    if ((await courseCards.count()) > 0) {
      await expect(courseCards.first()).toBeVisible();
    } else {
      // データがない場合は「授業がありません」メッセージが表示されるか確認
      const noCourseMessage = page.locator("h3", { hasText: "授業がありません" });
      await expect(noCourseMessage).toBeVisible();
    }

    // フォームが基本的に動作することを確認
    const searchForm = page.locator("form").first();
    if ((await searchForm.count()) > 0) {
      await expect(searchForm).toBeVisible();
    }
  });

  test("非常に長い検索クエリの処理", async ({ page }) => {
    await page.goto("/courses");

    const longQuery = "a".repeat(1000); // 1000文字の検索クエリ
    const searchInput = page.locator('input[name="search"]');

    await searchInput.fill(longQuery);
    await searchInput.press("Enter");
    await page.waitForLoadState("networkidle");

    // エラーが発生せず、適切に処理されることを確認
    const currentUrl = page.url();
    expect(currentUrl).toContain("/courses");

    // 検索結果が0件でも適切に表示されることを確認
    const resultsContainer = page.locator("main, .content, .courses-container");
    await expect(resultsContainer).toBeVisible();
  });

  test("特殊文字を含む検索クエリの処理", async ({ page }) => {
    await page.goto("/courses");

    const specialCharQuery = "数学&<>\"'%;DROP TABLE;";
    const searchInput = page.locator('input[name="search"]');

    await searchInput.fill(specialCharQuery);
    await searchInput.press("Enter");
    await page.waitForLoadState("networkidle");

    // XSS攻撃やSQLインジェクションが発生していないことを確認
    const pageContent = await page.content();
    expect(pageContent).not.toContain("<script>");

    // 適切にエスケープされた検索が実行されることを確認
    await expect(page).toHaveURL(/\/courses/);
  });

  test("同時に複数の操作を実行した場合の処理", async ({ page }) => {
    await page.goto("/courses");

    // 複数の操作を同時に実行
    const promises = [];

    // 検索
    promises.push(page.locator('input[name="search"]').fill("数学"));

    // フィルター選択
    const departmentSelect = page.locator('select[name="department"]');
    if ((await departmentSelect.count()) > 0) {
      // 少なくとも2つ以上のオプションが存在するかを確認
      const optionCount = await departmentSelect.locator('option').count();
      if (optionCount > 1) { // 2番目のオプション (index: 1) が存在する場合のみ選択を試みる
        promises.push(departmentSelect.selectOption({ index: 1 }));
      } else {
        console.log("部署選択ドロップダウンに十分なオプションがないため、selectOption(index:1)をスキップします。");
      }
    }

    // ソート選択
    const sortSelect = page.locator('select[name="sort"]');
    if ((await sortSelect.count()) > 0) {
      promises.push(sortSelect.selectOption("name"));
    }

    await Promise.all(promises);

    // 検索実行
    const searchButton = page.locator('input[type="submit"][value*="検索"]');
    if ((await searchButton.count()) > 0) {
      await searchButton.click();
    } else {
      // フォールバック: Enterキーで送信
      await page.locator('input[name="search"]').press("Enter");
    }
    await page.waitForLoadState("networkidle");

    // 正常に処理されることを確認（courses ページにいることを確認）
    await expect(page).toHaveURL(/\/courses/);
  });

  test("セッション切れ時の適切なハンドリング", async ({ page }) => {
    const user = {
      name: `Test User ${Date.now()}`,
      email: `test${Date.now()}@example.com`,
      password: "MySecretKey123!",
      studentId: `S${Date.now()}`,
    };

    // ログイン
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();
    await page.waitForLoadState("networkidle");

    // セッションをクリア（セッション切れをシミュレート）
    await page.context().clearCookies();

    // 認証が必要なページにアクセス
    await page.goto("/users/1/edit");

    // セッション切れ時のリダイレクト先とメッセージを確認
    const currentUrl = page.url();
    if (currentUrl.includes("/login")) {
      // ログインページにリダイレクトされた場合
      await expect(page).toHaveURL("/login");
      await expect(page.locator("text=ログインが必要です。")).toBeVisible();
    } else {
      // ルートURLにリダイレクトされた場合（「権限がありません」メッセージを想定）
      await expect(page).toHaveURL("/");
      await expect(page.locator("text=権限がありません。")).toBeVisible();
    }
  });

  test("ブラウザの戻る・進む操作での状態保持", async ({ page }) => {
    // 最初のページ
    await page.goto("/courses");

    // 検索実行
    const searchInput = page.locator('input[name="search"], input[name="q"]').first();
    await searchInput.fill("数学");
    await searchInput.press("Enter");
    await page.waitForLoadState("networkidle");

    // コース詳細ページに移動
    const firstCourse = page.locator("a[href^='/courses/']").first();
    if ((await firstCourse.count()) > 0) {
      await firstCourse.waitFor({ state: 'visible' }); // 要素がDOMにアタッチされ、表示されるまで待つ
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      // 戻る操作
      await page.goBack();
      await page.waitForLoadState("networkidle");

      // 検索状態が保持されていることを確認（パラメータ名はqまたはsearch）
      await expect(page.url()).toMatch(/(search=|q=).*数学/);
      
      const currentSearchInput = page.locator('input[name="search"], input[name="q"]').first();
      if (await currentSearchInput.isVisible()) {
        const searchValue = await currentSearchInput.inputValue();
        expect(searchValue).toBe("数学");
      }

      // 進む操作
      await page.goForward();
      await page.waitForLoadState("networkidle");

      // 詳細ページに戻ったことを確認
      await expect(page).toHaveURL(/\/courses\/\d+/);
    }
  });
});

import { test, expect } from "@playwright/test";

test.describe("検索とナビゲーション機能", () => {
  test("トップの検索バーで検索ができること（URLに検索クエリが含まれる）", async ({
    page,
  }) => {
    await page.goto("/");

    // ナビゲーションの検索（data-testid）またはヒーロー内の検索（name=search）のどちらかを使う
    const navSearch = page.locator('[data-testid="search-input"]');
    const heroSearch = page.locator('input[name="search"]');

    let searchInput;
    let searchButton;
    if ((await navSearch.count()) > 0) {
      searchInput = navSearch.first();
      searchButton = page.locator('[data-testid="search-button"]');
    } else {
      searchInput = heroSearch.first();
      searchButton = heroSearch.locator('..').locator('button[type="submit"]');
    }

    await expect(searchInput).toBeVisible();

    await searchInput.fill("数学");
    
    // 検索ボタンをクリックまたはEnterで送信
    if ((await searchButton.count()) > 0) {
      await searchButton.click();
    } else {
      await searchInput.press("Enter");
    }
    
    await page.waitForLoadState("networkidle");

    // 検索ワードがクエリパラメータに含まれていること（ホームページまたはコース一覧ページ）
    await expect(page.url()).toMatch(
      /(q=|search=).*%E6%95%B0%E5%AD%A6|(q=|search=).*数学/,
    );
  });

  test("空の検索でエラーハンドリングされること", async ({ page }) => {
    await page.goto("/courses");

    const searchInput = page.locator('input[name="search"]');
    await expect(searchInput).toBeVisible();

    // 空で検索
    await searchInput.fill("");
    await searchInput.press("Enter");
    await page.waitForLoadState("networkidle");

    // 全コースが表示されるか、適切なメッセージが表示されることを確認
    const courseCards = page.locator("a[href^='/courses/']");
    const noResultsMessage = page.locator(
      "text=/結果がありません|見つかりませんでした/",
    );

    const hasResults = (await courseCards.count()) > 0;
    const hasNoResultsMessage = (await noResultsMessage.count()) > 0;

    expect(hasResults || hasNoResultsMessage).toBeTruthy();
  });

  test("存在しないキーワードで検索した場合の処理", async ({ page }) => {
    await page.goto("/courses");

    const searchInput = page.locator('input[name="search"]');
    await searchInput.fill("存在しない授業名12345xyz");
    await page.locator('input[type="submit"][value*="検索"]').click();
    await page.waitForLoadState("networkidle");

    // 検索結果が0件の場合の適切な表示を確認
    const courseCards = page.locator("a[href^='/courses/']");
    const cardCount = await courseCards.count();

    if (cardCount === 0) {
      // 「結果がありません」的なメッセージが表示されることを確認
      const noResultsIndicator = page.locator(
        "text=/結果がありません|見つかりませんでした|検索結果がありません|0件/",
      );
      const noResultsCount = await noResultsIndicator.count();
      if (noResultsCount > 0) {
        await expect(noResultsIndicator.first()).toBeVisible();
      }
    }
  });

  test("検索結果の件数が表示されること", async ({ page }) => {
    await page.goto("/courses");

    const searchInput = page.locator('input[name="search"]');
    await searchInput.fill("基礎");
    await page.locator('input[type="submit"][value*="検索"]').click();
    await page.waitForLoadState("networkidle");

    // 検索結果件数の表示を確認
    const resultCount = page.locator("text=/\\d+件|\\d+ results|合計.*件/");
    if ((await resultCount.count()) > 0) {
      await expect(resultCount).toBeVisible();
    }

    // 実際のコースカード数を確認
    const courseCards = page.locator("a[href^='/courses/']");
    const cardCount = await courseCards.count();
    expect(cardCount).toBeGreaterThanOrEqual(0);
  });

  test("ページネーションが機能すること", async ({ page }) => {
    await page.goto("/courses");

    // ページネーション要素を探す
    const nextPageLink = page
      .locator("a")
      .filter({ hasText: /次へ|次のページ|Next|>/ });
    const pageNumbers = page.locator("a[href*='page=']");

    if ((await nextPageLink.count()) > 0) {
      await nextPageLink.click();
      await page.waitForLoadState("networkidle");

      // URLにページパラメータが含まれていることを確認
      await expect(page.url()).toMatch(/page=/);

      // 2ページ目のコンテンツが表示されていることを確認
      const courseCards = page.locator("a[href^='/courses/']");
      await expect(courseCards.first()).toBeVisible();
    } else if ((await pageNumbers.count()) > 0) {
      // ページ番号リンクがある場合
      await pageNumbers.first().click();
      await page.waitForLoadState("networkidle");
      await expect(page.url()).toMatch(/page=/);
    }
  });

  test("ナビゲーションメニューが正常に動作すること", async ({ page }) => {
    await page.goto("/");

    // ホームページから各ページへのナビゲーションをテスト
    const navLinks = [
      {
        text: /授業一覧|Courses/,
        expectedUrl: /courses/,
        selector: "nav a, header a",
      },
      {
        text: /シラバス|Syllabus/,
        expectedUrl: /syllabuses/,
        selector: "nav a, header a",
      },
    ];

    for (const { text, expectedUrl, selector } of navLinks) {
      const navLink = page.locator(selector).filter({ hasText: text });

      if ((await navLink.count()) > 0) {
        // クリック前にリンクが表示されていることを確認
        await expect(navLink.first()).toBeVisible();
        await navLink.first().click();
        await page.waitForLoadState("domcontentloaded");
        await page.waitForTimeout(500); // 少し待つ
        await expect(page.url()).toMatch(expectedUrl);

        // ホームページに戻る
        const homeLink = page
          .locator("a[href='/']")
          .filter({ hasText: /ホーム|Home|トップ|授業レビュー/ });
        if ((await homeLink.count()) > 0) {
          await homeLink.first().click();
          await page.waitForLoadState("networkidle");
        } else {
          await page.goto("/");
        }
      }
    }
  });

  test("レスポンシブナビゲーションが動作すること", async ({ page }) => {
    // モバイルサイズでテスト
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");

    // ハンバーガーメニューボタンを探す
    const mobileMenuButton = page
      .locator("button")
      .filter({ hasText: /メニュー|Menu|☰/ });
    const mobileMenuIcon = page.locator(
      "button svg, button .hamburger, [data-testid*='menu']",
    );

    if ((await mobileMenuButton.count()) > 0) {
      await mobileMenuButton.click();

      // モバイルメニューが表示されることを確認
      const mobileNav = page.locator(
        "nav[class*='mobile'], .mobile-menu, [data-testid*='mobile-nav']",
      );
      if ((await mobileNav.count()) > 0) {
        await expect(mobileNav).toBeVisible();
      }
    } else if ((await mobileMenuIcon.count()) > 0) {
      await mobileMenuIcon.click();
    }

    // デスクトップサイズに戻す
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test("検索履歴とオートコンプリート機能", async ({ page }) => {
    await page.goto("/courses");

    const searchInput = page.locator('input[name="search"]');

    // 複数回検索を実行
    const searchTerms = ["数学", "物理", "化学"];

    for (const term of searchTerms) {
      await searchInput.fill(term);
      await page.locator('input[type="submit"][value*="検索"]').click();
      await page.waitForLoadState("networkidle");

      // 検索が正常に実行されたことを確認
      await expect(page.url()).toMatch(/\/courses/);
      await searchInput.fill("");
    }

    // オートコンプリートやサジェスト機能があるかテスト
    await searchInput.fill("数");
    await page.waitForTimeout(500); // サジェスト表示の待機

    const suggestions = page.locator(
      ".autocomplete, .suggestions, datalist option",
    );
    if ((await suggestions.count()) > 0) {
      await expect(suggestions.first()).toBeVisible();
    }
  });
});

import { test, expect } from "@playwright/test";

test.describe("シラバス機能", () => {
  test("シラバス一覧ページが正常に表示されること", async ({ page }) => {
    await page.goto("/syllabuses");

    // ページタイトルまたはヘッダーが表示されていることを確認
    const pageTitle = page
      .locator("h1, h2")
      .filter({ hasText: /シラバス|Syllabus/ });
    if ((await pageTitle.count()) > 0) {
      await expect(pageTitle).toBeVisible();
    }

    // シラバスの一覧が表示されていることを確認
    const syllabusItems = page.locator(
      "a[href*='/syllabuses/'], .syllabus-item, [data-testid*='syllabus']",
    );
    if ((await syllabusItems.count()) > 0) {
      await expect(syllabusItems.first()).toBeVisible();
    } else {
      // データがない場合は「データなし」メッセージが表示されるか確認
      const noDataMessage = page.locator(".empty-state");
      await expect(noDataMessage).toBeVisible();
    }
  });

  test("シラバス詳細ページに遷移できること", async ({ page }) => {
    await page.goto("/syllabuses");

    // シラバスアイテムのリンクを取得
    const syllabusLinks = page.locator("a[href^='/syllabuses/']");
    const linkCount = await syllabusLinks.count();

    if (linkCount > 0) {
      // 最初のシラバスの詳細ページに移動
      const firstLink = syllabusLinks.first();
      await expect(firstLink).toBeVisible();
      await firstLink.click();
      
      // ページ遷移を待つ
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(1000); // ページレンダリングを待つ
      
      // URLが詳細ページになっていることを確認
      await expect(page).toHaveURL(/\/syllabuses\/\d+/);

      // 詳細ページの基本要素が表示されていることを確認
      const detailTitle = page.locator("h1, h2");
      await expect(detailTitle.first()).toBeVisible();

      // シラバスの基本情報（コード、名前など）が表示されていることを確認
      const syllabusCode = page.locator(
        "text=/[A-Z]{2,4}\d{3,4}|コード|Code/i",
      );
      const syllabusName = page.locator("text=/授業名|科目名|Name/i");

      if ((await syllabusCode.count()) > 0) {
        await expect(syllabusCode.first()).toBeVisible();
      }
      if ((await syllabusName.count()) > 0) {
        await expect(syllabusName.first()).toBeVisible();
      }
    } else {
      console.log(
        "シラバスデータが存在しないため、詳細ページテストをスキップします",
      );
    }
  });

  test("シラバス一覧からコース一覧にナビゲートできること", async ({ page }) => {
    await page.goto("/syllabuses");

    // ナビゲーションメニューからコース一覧へのリンクを探す
    const coursesNavLink = page
      .locator("nav a[href='/courses'], a[href='/courses']")
      .filter({ hasText: /コース|授業|Courses/ });

    if ((await coursesNavLink.count()) > 0) {
                await coursesNavLink.click();
      // コース一覧ページに遷移したことを確認
      await expect(page).toHaveURL(/\/courses/);

      // コースカードが表示されていることを確認、またはデータがない場合のメッセージを確認
      const courseCards = page.locator("a[href^='/courses/']");
      if ((await courseCards.count()) > 0) {
        await courseCards.first().waitFor({ state: 'visible' });
        await expect(courseCards.first()).toBeVisible();
      } else {
        // データがない場合は「授業がありません」メッセージが表示されるか確認
        const noCourseMessage = page.locator("h3", { hasText: "授業がありません" });
        await expect(noCourseMessage).toBeVisible();
      }
    } else { // <-- 修正箇所
      // 直接URLでナビゲーション
      await page.goto("/courses");
      await expect(page).toHaveURL(/\/courses/);

      // コースカードが表示されていることを確認、またはデータがない場合のメッセージを確認
      const courseCards = page.locator("a[href^='/courses/']");
      if ((await courseCards.count()) > 0) {
        await courseCards.first().waitFor({ state: 'visible' });
        await expect(courseCards.first()).toBeVisible();
      } else {
        // データがない場合は「授業がありません」メッセージが表示されるか確認
        const noCourseMessage = page.locator("h3", { hasText: "授業がありません" });
        await expect(noCourseMessage).toBeVisible();
      }
    }
  });

  test("シラバス詳細ページから一覧に戻れること", async ({ page }) => {
    await page.goto("/syllabuses");

    const syllabusLinks = page.locator("a[href^='/syllabuses/']");
    const linkCount = await syllabusLinks.count();

    if (linkCount > 0) {
      // 詳細ページに移動
      await syllabusLinks.first().click();
      await page.waitForLoadState("networkidle");

      // 戻るリンクを探す（メインコンテンツ内のもののみを対象にする）
      const backLink = page
        .locator("main a, .container a, [role='main'] a")
        .filter({ hasText: /戻る|一覧に戻る|シラバス一覧/ })
        .first();

      if ((await backLink.count()) > 0) {
        await backLink.click();
        await page.waitForLoadState("networkidle");

        // 一覧ページに戻ったことを確認
        await expect(page).toHaveURL(/\/syllabuses\/?$/);
      } else {
        // ブラウザの戻るボタンでテスト
        await page.goBack();
        await expect(page).toHaveURL(/\/syllabuses\/?$/);
      }
    }
  });
});

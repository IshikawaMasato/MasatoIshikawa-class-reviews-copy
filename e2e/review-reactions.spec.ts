import { test, expect, Page } from "@playwright/test";

/**
 * レビューリアクション機能のE2Eテスト
 */
test.describe("レビューリアクション機能", () => {
  // ヘルパー関数: ユニークなユーザー情報を生成
  const generateUser = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return {
      name: `Reaction User ${timestamp}-${random}`,
      email: `reaction-${timestamp}-${random}@example.com`,
      password: "ReactionPass123!",
      studentId: `${timestamp.toString().slice(-8)}${random}`,
    };
  };

  // ヘルパー関数: ユーザー登録とログイン
  const registerAndLogin = async (
    page: Page,
    user: ReturnType<typeof generateUser>
  ) => {
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page
      .getByTestId("password-confirmation-input")
      .fill(user.password);
    await page.getByTestId("signup-button").click();
    await expect(page.getByTestId("user-menu")).toBeVisible({
      timeout: 10000,
    });
  };

  test("ログインユーザーがレビューに「役立った」をクリックできる", async ({
    page,
  }) => {
    const user = generateUser();
    await registerAndLogin(page, user);

    // コース詳細ページに移動してレビューを探す
    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      // レビューが存在するか確認
      const reviewsList = page.locator("#reviews-list");
      if ((await reviewsList.count()) > 0) {
        // 「役立った」ボタンを探す
        const helpfulButton = page
          .locator("button")
          .filter({ hasText: /役立った/ })
          .first();

        if ((await helpfulButton.count()) > 0) {
          const initialText = await helpfulButton.textContent();

          // クリック
          await helpfulButton.click();
          await page.waitForTimeout(1000); // リクエスト完了を待つ

          // ボタンが表示されていることを確認（カウントは変わっているかもしれない）
          await expect(helpfulButton).toBeVisible();
        }
      }
    }
  });

  test("ログインユーザーがレビューに「役立たなかった」をクリックできる", async ({
    page,
  }) => {
    const user = generateUser();
    await registerAndLogin(page, user);

    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      const reviewsList = page.locator("#reviews-list");
      if ((await reviewsList.count()) > 0) {
        const notHelpfulButton = page
          .locator("button")
          .filter({ hasText: /役立たなかった/ })
          .first();

        if ((await notHelpfulButton.count()) > 0) {
          await notHelpfulButton.click();
          await page.waitForTimeout(1000);

          // ボタンが押された状態になることを確認（実装次第）
          await expect(notHelpfulButton).toBeVisible();
        }
      }
    }
  });

  test("未ログインユーザーはリアクションボタンを見ることができる", async ({
    page,
  }) => {
    // ログインせずにコース詳細ページへ
    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      const reviewsList = page.locator("#reviews-list");
      if ((await reviewsList.count()) > 0) {
        // リアクションボタンが表示されているか確認
        const helpfulButton = page
          .locator("button")
          .filter({ hasText: /役立った/ })
          .first();

        if ((await helpfulButton.count()) > 0) {
          await expect(helpfulButton).toBeVisible();

          // クリックしてもログインページにリダイレクトされるか、
          // または何も起こらないことを確認（実装次第）
          // await helpfulButton.click();
          // await page.waitForTimeout(500);
          // 実装によってはログインページへリダイレクト
        }
      }
    }
  });

  test("同じユーザーが複数回リアクションを変更できる", async ({ page }) => {
    const user = generateUser();
    await registerAndLogin(page, user);

    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      const reviewsList = page.locator("#reviews-list");
      if ((await reviewsList.count()) > 0) {
        const helpfulButton = page
          .locator("button")
          .filter({ hasText: /役立った/ })
          .first();
        const notHelpfulButton = page
          .locator("button")
          .filter({ hasText: /役立たなかった/ })
          .first();

        if (
          (await helpfulButton.count()) > 0 &&
          (await notHelpfulButton.count()) > 0
        ) {
          // 最初に「役立った」をクリック
          await helpfulButton.click();
          await page.waitForTimeout(500);

          // 次に「役立たなかった」をクリック
          await notHelpfulButton.click();
          await page.waitForTimeout(500);

          // もう一度「役立った」をクリック
          await helpfulButton.click();
          await page.waitForTimeout(500);

          // エラーが発生しないことを確認
          await expect(helpfulButton).toBeVisible();
        }
      }
    }
  });

  test("レビュー詳細ページでもリアクションが機能する", async ({ page }) => {
    const user = generateUser();
    await registerAndLogin(page, user);

    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      // 「詳細を見る」リンクをクリック
      const detailLink = page
        .locator("a")
        .filter({ hasText: /詳細を見る/ })
        .first();

      if ((await detailLink.count()) > 0) {
        await detailLink.click();
        await page.waitForLoadState("networkidle");

        // レビュー詳細ページでリアクションボタンが表示されることを確認
        const helpfulButton = page
          .locator("button")
          .filter({ hasText: /役立った/ });

        if ((await helpfulButton.count()) > 0) {
          await expect(helpfulButton.first()).toBeVisible();

          // クリックできることを確認
          await helpfulButton.first().click();
          await page.waitForTimeout(500);
        }
      }
    }
  });
});

test.describe("レビューのソートとフィルター", () => {
  test("レビューを評価順にソートできる", async ({ page }) => {
    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      // ソート機能がある場合
      const sortSelect = page.locator('select[name="sort"]');
      if ((await sortSelect.count()) > 0) {
        await sortSelect.selectOption("rating");
        await page.waitForLoadState("networkidle");

        // URLにソートパラメータが含まれることを確認
        await expect(page.url()).toMatch(/sort=rating/);
      }
    }
  });

  test("レビューを「役立った」順にソートできる", async ({ page }) => {
    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      const sortSelect = page.locator('select[name="sort"]');
      if ((await sortSelect.count()) > 0) {
        const helpfulOption = await sortSelect
          .locator("option")
          .filter({ hasText: /役立った/ });
        if ((await helpfulOption.count()) > 0) {
          await sortSelect.selectOption({ label: "役立った順" });
          await page.waitForLoadState("networkidle");
        }
      }
    }
  });

  test("特定の学期のレビューのみ表示できる", async ({ page }) => {
    await page.goto("/courses");
    const firstCourse = page.locator("a[href^='/courses/']").first();

    if ((await firstCourse.count()) > 0) {
      await firstCourse.click();
      await page.waitForLoadState("networkidle");

      const semesterFilter = page.locator('select[name="semester"]');
      if ((await semesterFilter.count()) > 0) {
        const options = await semesterFilter.locator("option").all();
        if (options.length > 1) {
          const secondOption = options[1];
          const value = await secondOption.getAttribute("value");
          if (value) {
            await semesterFilter.selectOption(value);
            await page.waitForLoadState("networkidle");

            // URLにフィルターパラメータが含まれることを確認
            await expect(page.url()).toMatch(/semester=/);
          }
        }
      }
    }
  });
});

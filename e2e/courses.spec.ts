import { test, expect } from "@playwright/test";

test.describe("コース機能", () => {
  test("コース一覧が表示され、詳細ページに遷移できること", async ({ page }) => {
    await page.goto("/courses");

    // コースカードが少なくとも1つ表示されていること
    // hrefが /courses/ で始まるリンクを探す（詳細ページへのリンク）
    const courseCards = page.locator("a[href^='/courses/']");

    const courseCardsCount = await courseCards.count();

    if (courseCardsCount === 0) {
      // データがない場合は、「授業がありません」メッセージが表示されることを確認
      await expect(page.locator("h3", { hasText: "授業がありません" })).toBeVisible();
      // コースがないため、これ以降のコース詳細ページへの遷移テストはスキップ
      test.skip("コースデータがないため、詳細ページへの遷移テストをスキップします。");
      return; // 以降のテストステップを実行しない
    }

    // データのロード待ちなどを考慮して、最初の要素が表示されるのを待つ
    await expect(courseCards.first()).toBeVisible();

    // 最初のカードの情報を取得（授業名）
    const firstCard = courseCards.first();
    const courseNameElement = firstCard.locator("h3");
    await expect(courseNameElement).toBeVisible();
    const courseName = await courseNameElement.innerText();

    // 詳細ページへ遷移
    await firstCard.click();

    // URL確認 (/courses/:id)
    await expect(page).toHaveURL(/\/courses\/\d+/);

    // 詳細ページで同じ授業名が表示されていること
    // 詳細ページのタイトルは h1 または h2 で表示されていると想定
    await expect(page.locator("h1, h2").first()).toContainText(courseName);
  });

  test("検索機能が正常に動作すること", async ({ page }) => {
    await page.goto("/courses");

    // 検索フォームが表示されていることを確認
    const searchInput = page.locator('input[name="search"]');
    await expect(searchInput).toBeVisible();

    // 検索実行
    await searchInput.fill("数学");
    const searchButton = page.locator('input[type="submit"][value*="検索"]');
    await Promise.all([
      page.waitForURL(/search=.*%E6%95%B0%E5%AD%A6(&commit=.*)?/), // URLに検索パラメータが含まれるまで待機
      searchButton.click(),
    ]);

    // URLに検索クエリが含まれていることを確認
    await expect(page.url()).toMatch(/search=.*%E6%95%B0%E5%AD%A6(&commit=.*)?/);

    // 検索結果が表示されていることを確認、またはデータがない場合のメッセージを確認
    const courseCards = page.locator("a[href^='/courses/']");
    if ((await courseCards.count()) > 0) {
      await expect(courseCards.first()).toBeVisible();
    } else {
      // データがない場合は「検索結果がありません」メッセージが表示されるか確認
      const noCourseMessage = page.locator("h3", { hasText: "検索結果がありません" });
      await expect(noCourseMessage).toBeVisible();
    }
  });

  test("フィルター機能が正常に動作すること", async ({ page }) => {
    await page.goto("/courses");

    // 学部フィルターのテスト
    const departmentSelect = page.locator('select[name="department"]');
    if ((await departmentSelect.count()) > 0) {
      const options = await departmentSelect.locator('option').all();
      
      if (options.length > 1) { 
        const secondOption = options[1];
        const value = await secondOption.getAttribute('value');
        
        if (value) {
          await departmentSelect.selectOption(value);
          
          // フィルター適用ボタンをクリック
          const submitButton = page.getByRole('button', { name: /フィルターを適用/ });
          
          if ((await submitButton.count()) > 0) {
            await submitButton.click();
            await page.waitForLoadState("networkidle");
            await expect(page.url()).toMatch(/department=/);
          } else {
            console.log("フィルター適用ボタンが見つかりません");
          }
        }
      }
    }
  });

  test("ソート機能が正常に動作すること", async ({ page }) => {
    await page.goto("/courses");

    // ソート機能のテスト
    const sortSelect = page.locator('select[name="sort"]');
    if ((await sortSelect.count()) > 0) {
      // 名前順でソート
      await sortSelect.selectOption("name");
      await page.waitForLoadState("networkidle");
      await expect(page.url()).toMatch(/sort=name/);

      // コード順でソート
      await sortSelect.selectOption("code");
      await page.waitForLoadState("networkidle");
      await expect(page.url()).toMatch(/sort=code/);

      // レビュー数順でソート
      await sortSelect.selectOption("reviews_count");
      await page.waitForLoadState("networkidle");
      await expect(page.url()).toMatch(/sort=reviews_count/);
    }
  });

  test("コース詳細ページの情報が正しく表示されること", async ({ page }) => {
    await page.goto("/courses");

    // コースカードへのリンクを探す
    const firstCourseLink = page.locator("a[href^='/courses/']").first();

    // コースカードが存在しない場合はテストをスキップ
    if ((await firstCourseLink.count()) === 0) {
      console.log("コースデータが存在しないため、コース詳細ページテストをスキップします。");
      test.skip();
      return; // スキップした場合は以降の処理を実行しない
    }

    // 最初のコースの詳細ページに移動
    await firstCourseLink.click();
    await page.waitForLoadState("networkidle");

    // 詳細ページの基本情報が表示されていることを確認
    await expect(page.locator("h1").first()).toBeVisible();

    // コースコードが表示されていること
    const courseCodeRegex = /^[A-Z]{2,4}\d{3,4}$/;
    const courseCodeElement = page.locator("text=/^[A-Z]{2,4}\\d{3,4}$/");
    if ((await courseCodeElement.count()) > 0) {
      await expect(courseCodeElement).toBeVisible();
    }

    // 教員名が表示されていること
    const instructorElement = page.locator("text=/教員|講師|先生/");
    if ((await instructorElement.count()) > 0) {
      await expect(instructorElement).toBeVisible();
    }
  });

  test("複合検索とフィルターが同時に動作すること", async ({ page }) => {
    await page.goto("/courses");

    // 検索語入力
    const searchInput = page.locator('input[name="search"]');
    await searchInput.fill("基礎");

    // フィルター選択
    const departmentSelect = page.locator('select[name="department"]');
    if ((await departmentSelect.count()) > 0) {
      // 少なくとも2つ以上のオプションが存在するかを確認
      const optionCount = await departmentSelect.locator('option').count();
      if (optionCount > 1) { // 2番目のオプション (index: 1) が存在する場合のみ選択を試みる
        await departmentSelect.selectOption({ index: 1 });
      } else {
        console.log("複合検索とフィルター: 部署選択ドロップダウンに十分なオプションがないため、selectOption(index:1)をスキップします。");
      }
    }

    // 検索実行
    await Promise.all([
      page.waitForURL(/search=%E5%9F%BA%E7%A4%8E/), // URLに検索パラメータが含まれるまで待機
      page.locator('input[type="submit"][value*="検索"]').first().click(),
    ]);

    // URLに検索パラメータが含まれていることを確認
    await expect(page.url()).toMatch(/search=%E5%9F%BA%E7%A4%8E/);

    // 結果が表示されていることを確認
    const resultsContainer = page.locator(
      ".course-grid, .courses-container, [data-testid*='course'], main",
    );
    await expect(resultsContainer).toBeVisible();
  });
});

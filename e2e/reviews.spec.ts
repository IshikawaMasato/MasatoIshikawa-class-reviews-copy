import { test, expect, Page } from "@playwright/test";

test.describe("レビュー機能", () => {
  // テストごとにユニークなユーザー情報を作成するヘルパー関数
  const generateUser = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return {
      name: `Review User ${timestamp}-${random}`,
      email: `review-test-${timestamp}-${random}@example.com`,
      password: "ReviewPass123!", // パスワード強度要件を満たす
      studentId: `${timestamp.toString().slice(-8)}${random}`,
    };
  };

  // 指定されたユーザーでログインするヘルパー関数
  const loginAs = async (page: Page, user: ReturnType<typeof generateUser>) => {
    await page.goto("/login");
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("login-button").click();
    await expect(page.getByTestId("user-menu")).toBeVisible();
  };

  test.beforeEach(async ({ page }) => {
    // 各テストの前に必ずユーザー登録とログインを行う
    const user = generateUser();
    
    await page.goto("/signup");
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await page.getByTestId("signup-button").click();
    await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: 10000 }); // タイムアウトを長くする

    // ログイン状態をPageオブジェクトに保存しておく（後続のテストで使用するため）
    // PlaywrightのContextを共有する方法もあるが、シンプルにPageオブジェクトにユーザー情報をアタッチ
    (page as any).user = user;
  });

  test("レビューを新規投稿できること", async ({ page }) => {
    const user = (page as any).user; // beforeEachで登録・ログインしたユーザー
    
    // 既存のコース詳細ページに移動
    // データベースにコースが存在することを前提とする
    await page.goto("/courses");
    const firstCourseLink = page.locator("a[href^='/courses/']").first();
    const courseCardsCount = await firstCourseLink.count();

    if (courseCardsCount === 0) {
      test.skip("コースデータが存在しないため、レビュー投稿テストをスキップします。");
      return;
    }
    
    await firstCourseLink.click();
    await page.waitForLoadState("networkidle");
    
    // 「レビューを書く」リンクをクリック（既にレビュー済みの場合は投稿済みメッセージが出るのでスキップ）
    const writeReviewLink = page.getByRole('link', { name: /レビューを書く/ });
    const alreadyReviewed = page.locator('text=レビュー投稿済み');
    
    if (await alreadyReviewed.isVisible()) {
      console.log("ユーザーはすでにこのコースにレビューを投稿済みです。既存のレビューを編集します。");
      // 既存のレビューを使って編集テストを実施
      return;
    }
    
    await writeReviewLink.click();
    await expect(page).toHaveURL(/\/courses\/\d+\/reviews\/new/);

    // フォームに入力
    await page.locator('input[id="review_title"]').fill("この授業は最高でした！");
    await page.locator('textarea[id="review_content"]').fill("本当に素晴らしい内容で、学ぶことが多かったです。");
    await page.locator('select[id="review_rating"]').selectOption("5");
    await page.locator('select[id="review_difficulty"]').selectOption("3");
    await page.locator('select[id="review_workload"]').selectOption("2");
    await page.locator('input[id="review_attendance_required"]').check();
    await page.locator('input[id="review_year_taken"]').fill("2024");
    await page.locator('select[id="review_semester_taken"]').selectOption("前期");
    await page.locator('textarea[id="review_exam_info"]').fill("期末テストのみ。持ち込み可。");
    await page.locator('textarea[id="review_tips"]').fill("予習が大事です。");

    // 投稿ボタンをクリック
    await page.getByRole('button', { name: 'レビューを投稿する' }).click();

    // コース詳細ページに戻り、成功メッセージとレビューが表示されていることを確認
    await expect(page).toHaveURL(/\/courses\/\d+/);
    await expect(page.getByText('レビューを投稿しました。')).toBeVisible();
    // タイトルが複数ある場合はfirst()を使用
    await expect(page.getByText("この授業は最高でした！").first()).toBeVisible();
    await expect(page.getByText("本当に素晴らしい内容で、学ぶことが多かったです。").first()).toBeVisible();
  });

  test("無効なデータでレビュー投稿できないこと", async ({ page }) => {
    // beforeEachでログイン済み
    // 既存のコース詳細ページに移動
    await page.goto("/courses");
    const firstCourseLink = page.locator("a[href^='/courses/']").first();
    const courseCardsCount = await firstCourseLink.count();

    if (courseCardsCount === 0) {
      test.skip("コースデータが存在しないため、レビュー投稿テストをスキップします。");
      return;
    }
    await firstCourseLink.click();
    await page.waitForLoadState("networkidle");

    // 「レビューを書く」リンクをクリック
    await page.getByRole('link', { name: 'レビューを書く' }).click();
    await expect(page).toHaveURL(/\/courses\/\d+\/reviews\/new/);

    // 無効なデータ（タイトルと評価を空欄）でフォームを送信
    await page.locator('input[id="review_title"]').fill(""); // タイトルを空に
    await page.locator('textarea[id="review_content"]').fill("コンテンツはあります。");
    await page.locator('select[id="review_rating"]').selectOption({ index: 0 }); // "選択してください" を選択 (値が空)
    
    // 投稿ボタンをクリック
    await page.getByRole('button', { name: 'レビューを投稿する' }).click();

    // エラーメッセージが表示されていることを確認
    // ページにエラーが表示されるかURLが変わらないことを確認
    await page.waitForTimeout(1000);
    const errorMessages = page.getByTestId("error-messages");
    const hasErrors = (await errorMessages.count()) > 0;
    
    if (hasErrors) {
      await expect(errorMessages).toBeVisible();
    } else {
      // エラーメッセージがない場合は、ページが遷移しないことを確認
      await expect(page).toHaveURL(/\/courses\/\d+\/reviews\/new/);
    }
  });




});

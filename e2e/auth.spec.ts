import { test, expect } from "@playwright/test";

test.describe("認証機能", () => {
  // テストごとにユニークなユーザー情報を作成
  const generateUser = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return {
      name: `Test User ${timestamp}-${random}`,
      email: `test${timestamp}-${random}@example.com`,
      // パスワード強度要件（英数字含む、記号推奨、一般的でない）を満たすパスワード
      // "test", "user", "password" などが含まれているとNG
      // 連続する文字（aaaなど）もNG
      password: "MySecretKey123!",
      studentId: `S${timestamp.toString().slice(-8)}${random}`,
    };
  };

  test("ユーザー登録が正常に完了し、ログイン状態になること", async ({
    page,
  }) => {
    const user = generateUser();

    // 1. トップページから新規登録ページへ移動
    await page.goto("/");
    await page.getByTestId("signup-link").click();
    await expect(page).toHaveURL(/\/signup/);

    // 2. フォームに入力
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);

    // 3. 送信（遷移を待つ）
    await Promise.all([
      page.waitForResponse(
        (resp) =>
          resp.url().endsWith("/users") &&
          [200, 201, 302, 422].includes(resp.status())
      ),
      page.getByTestId("signup-button").click(),
    ]);

    // 4. 登録完了後の検証
    // マイページ（ユーザー詳細）またはトップページにリダイレクトされることを想定
    // ここではログイン状態（ヘッダーにユーザーメニューがあるか）を確認
    await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("flash-notice")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText(user.name)).toBeVisible({ timeout: 5000 });
  });

  test("ログインとログアウトが正常に動作すること", async ({
    page,
    request,
  }) => {
    // ダイアログは常にOKする
    page.on("dialog", (dialog) => dialog.accept());

    // まずユーザーを作成しておく必要がある
    // API経由で作成するのが理想だが、ここではUI経由で作成するフローを再利用するか、
    // テストの独立性を保つためにこのテスト内でも登録から行う
    const user = generateUser();

    // --- 準備: ユーザー登録 ---
    await page.goto("/signup");
    // フォームが表示されるのを待ってから入力
    await expect(page.getByTestId("name-input")).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId("email-input")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByTestId("password-input")).toBeVisible({
      timeout: 5000,
    });
    await page.getByTestId("name-input").fill(user.name);
    await page.getByTestId("email-input").fill(user.email);
    // student_id は DB の一意制約があるため、必ずユニークな値を入力する
    await page.getByTestId("student-id-input").fill(user.studentId);
    await page.getByTestId("password-input").fill(user.password);
    await page.getByTestId("password-confirmation-input").fill(user.password);
    await Promise.all([
      page.waitForResponse(
        (resp) =>
          resp.url().endsWith("/users") &&
          [200, 201, 302, 422].includes(resp.status())
      ),
      page.getByTestId("signup-button").click(),
    ]);

    // 登録完了してログイン状態になるのを待つ
    await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: 10000 });

    // 一旦ログアウトする：UIからログアウトボタンをクリック
    // ログアウトボタンが存在する場合はそれを使用、なければAPI経由
    const logoutButton = page.getByTestId("logout-button");
    if (await logoutButton.isVisible()) {
      await logoutButton.click();
    } else {
      // CSRFトークンを取得してからログアウト
      await page.evaluate(async () => {
        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        await fetch("/logout", {
          method: "DELETE",
          credentials: "same-origin",
          headers: { 
            Accept: "text/html",
            "X-CSRF-Token": token || "",
          },
        });
      });
    }

    // ページを更新してログアウト状態を確認
    await page.goto("/");
    await expect(page.getByTestId("user-menu")).not.toBeVisible({
      timeout: 5000,
    });

    // --- 本番: ログインテスト ---
    await page.goto("/login");
    await expect(page).toHaveURL(/\/login/);

    await page.getByTestId("email-input").fill(user.email);
    await page.getByTestId("password-input").fill(user.password);
    await Promise.all([
      page.getByTestId("login-button").click(),
    ]);

    // ログイン成功の確認
    await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(user.name)).toBeVisible({ timeout: 5000 });
  });

  test("入力エラー時にバリデーションメッセージが表示されること", async ({
    page,
  }) => {
    await page.goto("/signup");

    // 空のまま送信
    await page.getByTestId("signup-button").click();

    // エラーメッセージの表示確認
    // HTML5のrequired属性がある場合、ブラウザのバリデーションが働くため、
    // Playwrightでそれを検証するか、novalidateで無効化してサーバーサイドの検証を見るか。
    // Railsのフォームで required: true が付いているのでブラウザバリデーションが先に動く可能性がある。
    // ここではサーバーサイドのエラーメッセージ (error-messages testid) が出ることを期待するなら
    // 何か入力して不正な状態にするか、required属性を無視するようなテストが必要。

    // 今回は required 属性がついているため、空送信テストはブラウザの挙動依存になる。
    // 代わりに「パスワード不一致」をテストする
    await page.getByTestId("name-input").fill("Test User");
    await page.getByTestId("email-input").fill("test@example.com");
    await page.getByTestId("password-input").fill("password123");
    await page.getByTestId("password-confirmation-input").fill("mismatch");

    await Promise.all([
      // サーバ側のバリデーションでエラーが出ると render :new (status 422) で画面は同一URLのままですが
      // 少し待ってから error-messages の存在を確認する
      page.waitForTimeout(500),
      page.getByTestId("signup-button").click(),
    ]);

    await expect(page.getByTestId("error-messages")).toBeVisible({
      timeout: 5000,
    });
    // エラーメッセージが表示されていることを確認（具体的な文言はロケールによるため部分一致）
    await expect(page.getByTestId("error-messages")).toContainText(
      "パスワード"
    );
  });
});

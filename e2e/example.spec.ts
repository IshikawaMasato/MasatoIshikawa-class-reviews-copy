import { test, expect } from "@playwright/test";

test("トップページが表示されること", async ({ page }) => {
  await page.goto("/");

  // タイトルに "授業レビューシステム" が含まれていることを確認
  await expect(page).toHaveTitle(/授業レビューシステム/);
});

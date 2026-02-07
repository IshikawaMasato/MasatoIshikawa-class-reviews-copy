require "application_system_test_case"

class ReviewsTest < ApplicationSystemTestCase
  setup do
    # レビュー投稿に使用するユーザー (courses(:two)にまだレビューしていない)
    @user_for_new_review = users(:two) 
    @course_for_new_review = courses(:two)

    # 既にレビュー済みのユーザーとコース (courses(:one)にレビュー済み)
    @reviewed_user = users(:one) 
    @reviewed_course = courses(:one) # このコースは@reviewed_userがレビュー済み

    @review_by_two = reviews(:two) # users(:two)によるcourses(:one)へのレビュー
  end

  test "creating a new review" do
    # ログイン
    visit login_path
    fill_in "メールアドレス", with: @user_for_new_review.email
    fill_in "パスワード", with: 'password123!'
    click_button "ログイン"
    assert_text "ログインしました"

    # 授業詳細ページへ移動
    visit course_path(@course_for_new_review)

    # レビュー投稿ページへ
    click_on "レビューを書く" # ここは link_to なので click_on でOK
    assert_selector "h1", text: @course_for_new_review.name
    assert_text "のレビューを投稿する"

    # フォームに入力
    fill_in "レビューのタイトル", with: "とても分かりやすい！"
    fill_in "レビュー内容", with: "鈴木先生の線形代数は、非常に丁寧な説明で理解が深まります。"
    select "4", from: "総合評価 (1-5)"
    select "3", from: "難易度 (1-5)"
    click_button "レビューを投稿する"
 # _form.html.erb に合わせた submit button

    # 授業詳細ページにリダイレクトされ、成功メッセージが表示される
    assert_text "レビューを投稿しました。"
    
    # 投稿したレビューが表示されていることを確認
    assert_selector "h4", text: "とても分かりやすい！"
    assert_text "鈴木先生の線形代数は、非常に丁寧な説明で理解が深まります。"
  end
  
  test "user cannot review the same course twice" do
    # ログイン済みのユーザーでログイン (courses(:one)にレビュー済み)
    visit login_path
    fill_in "メールアドレス", with: @reviewed_user.email
    fill_in "パスワード", with: 'password123!'
    click_button "ログイン"
    assert_text "ログインしました"

    # 授業詳細ページへ移動
    visit course_path(@reviewed_course) # @reviewed_user がレビュー済みのコース

    # 「レビュー投稿済み」と表示されていることを確認
    assert_text "レビュー投稿済み"
    assert_no_link "レビューを書く"
  end

  test "fail to create a review with invalid data" do
    # レビュー投稿に使用するユーザーでログイン
    visit login_path
    fill_in "メールアドレス", with: @user_for_new_review.email
    fill_in "パスワード", with: 'password123!'
    click_button "ログイン"
    assert_text "ログインしました" # ログイン成功メッセージの確認も追加

    visit new_course_review_path(@course_for_new_review)

    # エラーメッセージのコンテナが表示されることを確認
    assert_selector "[data-testid='error-messages']"


    # エラーメッセージが表示されることを確認
    assert_text "入力エラーがあります:"
    assert_text "Title can't be blank" 
    assert_text "Rating can't be blank"
  end
end

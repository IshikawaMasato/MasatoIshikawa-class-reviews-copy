# 🧪 テスト開発ルール

> **包括的品質保証**: RSpec + Playwright での効率的テスト戦略

## 🎯 テスト戦略の基本方針

### テストピラミッド
```
        🔺 E2E Tests (Playwright)
       🔺🔺 Integration Tests
    🔺🔺🔺 Unit Tests (RSpec)
```

### 品質目標
- **テストカバレッジ**: 80%以上
- **E2Eテスト**: 主要ユーザージャーニー100%カバー
- **実行時間**: 全テスト10分以内
- **信頼性**: フレーキーテスト0%

### テスト種別と責務
- **Unit Tests**: モデル・ヘルパー・サービスクラス
- **Integration Tests**: コントローラー・API
- **E2E Tests**: ユーザーシナリオ・ブラウザ操作

## 🔬 RSpec単体テストルール

### 1. テストファイル構成

#### 📁 ディレクトリ構造
```
spec/
├── rails_helper.rb
├── spec_helper.rb
├── factories/                  # FactoryBot
│   ├── users.rb
│   ├── courses.rb
│   ├── reviews.rb
│   └── review_reactions.rb
├── models/
│   ├── user_spec.rb
│   ├── course_spec.rb
│   ├── review_spec.rb
│   └── review_reaction_spec.rb
├── controllers/
│   ├── courses_controller_spec.rb
│   ├── reviews_controller_spec.rb
│   └── sessions_controller_spec.rb
├── helpers/
│   └── application_helper_spec.rb
├── requests/                   # APIテスト
│   ├── courses_spec.rb
│   └── reviews_spec.rb
└── system/                     # Railsシステムテスト
    ├── course_browsing_spec.rb
    └── review_posting_spec.rb
```

### 2. モデルテスト実装

#### ✅ 包括的なモデルテスト
```ruby
# spec/models/review_spec.rb
require 'rails_helper'

RSpec.describe Review, type: :model do
  describe 'バリデーション' do
    let(:user) { create(:user) }
    let(:course) { create(:course) }
    let(:review) { build(:review, user: user, course: course) }
    
    context '正常なケース' do
      it '有効なレビューが作成できる' do
        expect(review).to be_valid
      end
    end
    
    context '評価（rating）' do
      it '1-5の範囲内である必要がある' do
        expect(review).to validate_inclusion_of(:rating).in_range(1..5)
      end
      
      it '必須項目である' do
        review.rating = nil
        expect(review).to_not be_valid
        expect(review.errors[:rating]).to include("can't be blank")
      end
      
      it '範囲外の値は無効' do
        [0, 6, -1, 10].each do |invalid_rating|
          review.rating = invalid_rating
          expect(review).to_not be_valid
        end
      end
    end
    
    context 'タイトル（title）' do
      it '5文字以上100文字以下である必要がある' do
        expect(review).to validate_length_of(:title).is_at_least(5).is_at_most(100)
      end
      
      it '必須項目である' do
        review.title = nil
        expect(review).to_not be_valid
      end
      
      it '4文字以下は無効' do
        review.title = 'a' * 4
        expect(review).to_not be_valid
      end
      
      it '101文字以上は無効' do
        review.title = 'a' * 101
        expect(review).to_not be_valid
      end
    end
    
    context '重複制約' do
      it '同じユーザーが同じ授業に複数のレビューを投稿できない' do
        create(:review, user: user, course: course)
        duplicate_review = build(:review, user: user, course: course)
        
        expect(duplicate_review).to_not be_valid
        expect(duplicate_review.errors[:user_id]).to include('既にこの授業にレビューを投稿済みです')
      end
      
      it '異なるユーザーなら同じ授業にレビューを投稿できる' do
        create(:review, user: user, course: course)
        other_user = create(:user, email: 'other@example.com')
        other_review = build(:review, user: other_user, course: course)
        
        expect(other_review).to be_valid
      end
    end
  end
  
  describe 'アソシエーション' do
    it { should belong_to(:user) }
    it { should belong_to(:course) }
    it { should have_many(:review_reactions).dependent(:destroy) }
  end
  
  describe 'スコープ' do
    let!(:published_review) { create(:review, published: true) }
    let!(:unpublished_review) { create(:review, published: false) }
    let!(:high_rating_review) { create(:review, rating: 5) }
    let!(:low_rating_review) { create(:review, rating: 2) }
    
    describe '.published' do
      it '公開されたレビューのみを返す' do
        expect(Review.published).to include(published_review)
        expect(Review.published).to_not include(unpublished_review)
      end
    end
    
    describe '.by_rating' do
      it '指定した評価のレビューのみを返す' do
        expect(Review.by_rating(5)).to include(high_rating_review)
        expect(Review.by_rating(5)).to_not include(low_rating_review)
      end
    end
    
    describe '.recent' do
      it '作成日時の降順で返す' do
        expect(Review.recent.first.created_at).to be >= Review.recent.last.created_at
      end
    end
  end
  
  describe 'インスタンスメソッド' do
    let(:review) { create(:review, rating: 4) }
    
    describe '#rating_stars' do
      it '評価に応じた星マークを返す' do
        expect(review.rating_stars).to eq('★★★★☆')
      end
    end
    
    describe '#helpful_count' do
      it 'helpful反応の数を返す' do
        create_list(:review_reaction, 3, review: review, reaction_type: 'helpful')
        create(:review_reaction, review: review, reaction_type: 'not_helpful')
        
        expect(review.helpful_count).to eq(3)
      end
    end
    
    describe '#user_reaction' do
      let(:user) { create(:user) }
      
      context '反応がある場合' do
        before do
          create(:review_reaction, review: review, user: user, reaction_type: 'helpful')
        end
        
        it 'ユーザーの反応タイプを返す' do
          expect(review.user_reaction(user)).to eq('helpful')
        end
      end
      
      context '反応がない場合' do
        it 'nilを返す' do
          expect(review.user_reaction(user)).to be_nil
        end
      end
    end
  end
end
```

### 3. コントローラーテスト

#### ✅ RESTfulコントローラーテスト
```ruby
# spec/controllers/reviews_controller_spec.rb
require 'rails_helper'

RSpec.describe ReviewsController, type: :controller do
  let(:user) { create(:user) }
  let(:course) { create(:course) }
  let(:review) { create(:review, user: user, course: course) }
  
  before do
    sign_in(user)  # ヘルパーメソッドでログイン
  end
  
  describe 'GET #new' do
    context 'ログインしている場合' do
      it '正常にレスポンスが返る' do
        get :new, params: { course_id: course.id }
        expect(response).to have_http_status(:success)
      end
      
      it '@reviewが設定される' do
        get :new, params: { course_id: course.id }
        expect(assigns(:review)).to be_a_new(Review)
      end
      
      context '既にレビュー済みの場合' do
        before { create(:review, user: user, course: course) }
        
        it 'リダイレクトされる' do
          get :new, params: { course_id: course.id }
          expect(response).to redirect_to(course_path(course))
        end
        
        it 'エラーメッセージが表示される' do
          get :new, params: { course_id: course.id }
          expect(flash[:alert]).to include('既にこの授業にレビューを投稿済みです')
        end
      end
    end
    
    context 'ログインしていない場合' do
      before { sign_out }
      
      it 'ログインページにリダイレクトされる' do
        get :new, params: { course_id: course.id }
        expect(response).to redirect_to(login_path)
      end
    end
  end
  
  describe 'POST #create' do
    let(:valid_params) do
      {
        course_id: course.id,
        review: {
          rating: 4,
          title: 'とても良い授業でした',
          content: 'この授業は基礎からしっかり学べて、実践的な内容も多く含まれていて非常に有益でした。'
        }
      }
    end
    
    context '有効なパラメータの場合' do
      it 'レビューが作成される' do
        expect {
          post :create, params: valid_params
        }.to change(Review, :count).by(1)
      end
      
      it 'コースページにリダイレクトされる' do
        post :create, params: valid_params
        expect(response).to redirect_to(course_path(course))
      end
      
      it '成功メッセージが表示される' do
        post :create, params: valid_params
        expect(flash[:notice]).to include('レビューを投稿しました')
      end
      
      it 'ユーザーが正しく設定される' do
        post :create, params: valid_params
        expect(Review.last.user).to eq(user)
      end
    end
    
    context '無効なパラメータの場合' do
      let(:invalid_params) do
        valid_params.tap do |params|
          params[:review][:title] = ''  # 必須項目を空に
        end
      end
      
      it 'レビューが作成されない' do
        expect {
          post :create, params: invalid_params
        }.to_not change(Review, :count)
      end
      
      it 'newテンプレートがレンダリングされる' do
        post :create, params: invalid_params
        expect(response).to render_template(:new)
      end
      
      it 'エラーステータスが返される' do
        post :create, params: invalid_params
        expect(response).to have_http_status(:unprocessable_entity)
      end
    end
  end
  
  describe 'DELETE #destroy' do
    let!(:review) { create(:review, user: user, course: course) }
    
    context '自分のレビューの場合' do
      it 'レビューが削除される' do
        expect {
          delete :destroy, params: { id: review.id }
        }.to change(Review, :count).by(-1)
      end
      
      it 'コースページにリダイレクトされる' do
        delete :destroy, params: { id: review.id }
        expect(response).to redirect_to(course_path(course))
      end
    end
    
    context '他人のレビューの場合' do
      let(:other_user) { create(:user, email: 'other@example.com') }
      let!(:other_review) { create(:review, user: other_user, course: course) }
      
      it 'レビューが削除されない' do
        expect {
          delete :destroy, params: { id: other_review.id }
        }.to_not change(Review, :count)
      end
      
      it 'エラーメッセージが表示される' do
        delete :destroy, params: { id: other_review.id }
        expect(flash[:alert]).to include('権限がありません')
      end
    end
  end
end
```

### 4. FactoryBot設定

#### ✅ 効率的なテストデータ作成
```ruby
# spec/factories/users.rb
FactoryBot.define do
  factory :user do
    sequence(:email) { |n| "user#{n}@example.com" }
    password { 'password123' }
    password_confirmation { 'password123' }
    name { 'テストユーザー' }
    student_id { sequence(:student_id) { |n| "S#{sprintf('%04d', n)}" } }
    active { true }
    
    trait :inactive do
      active { false }
    end
    
    trait :with_reviews do
      after(:create) do |user|
        create_list(:review, 3, user: user)
      end
    end
  end
end

# spec/factories/courses.rb
FactoryBot.define do
  factory :course do
    sequence(:code) { |n| sprintf('%03d', n) }
    sequence(:name) { |n| "テスト授業#{n}" }
    instructor { 'テスト教員' }
    category { 'programming' }
    description { 'テスト用の授業説明です。' }
    published { true }
    
    trait :unpublished do
      published { false }
    end
    
    trait :with_reviews do
      after(:create) do |course|
        create_list(:review, 5, course: course)
      end
    end
    
    trait :programming do
      category { 'programming' }
      code { '500' }
      name { 'Java基礎' }
    end
    
    trait :business do
      category { 'business' }
      code { '600' }
      name { 'ビジネスマナー' }
    end
  end
end

# spec/factories/reviews.rb
FactoryBot.define do
  factory :review do
    association :user
    association :course
    rating { rand(1..5) }
    difficulty { rand(1..5) }
    workload { rand(1..5) }
    title { 'テストレビュータイトル' }
    content { 'これはテスト用のレビュー内容です。授業について詳しく書かれています。' }
    tips { 'テスト用のアドバイスです。' }
    attendance_required { [true, false].sample }
    published { true }
    
    trait :unpublished do
      published { false }
    end
    
    trait :high_rating do
      rating { 5 }
      title { '最高の授業でした！' }
      content { '非常に分かりやすく、実践的な内容で大変満足しています。' }
    end
    
    trait :low_rating do
      rating { 1 }
      title { '期待外れでした' }
      content { 'もう少し内容を改善してもらいたいです。' }
    end
  end
end
```

## 🌐 Playwright E2Eテストルール

### 1. E2Eテスト環境設定

#### 📋 Playwright設定
```javascript
// playwright.config.js
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html'],
    ['json', { outputFile: 'test-results/results.json' }]
  ],
  
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    }
  ],

  webServer: {
    command: 'bin/rails server -e test',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI
  }
});
```

### 2. Page Objectモデル

#### ✅ 再利用可能なページオブジェクト
```javascript
// tests/e2e/pages/CoursePage.js
export class CoursePage {
  constructor(page) {
    this.page = page;
    
    // セレクター定義
    this.courseTitle = '[data-testid="course-title"]';
    this.courseInstructor = '[data-testid="course-instructor"]';
    this.averageRating = '[data-testid="average-rating"]';
    this.reviewCount = '[data-testid="review-count"]';
    this.writeReviewButton = '[data-testid="write-review-button"]';
    this.reviewCards = '[data-testid="review-card"]';
    this.loginPrompt = '[data-testid="login-prompt"]';
  }
  
  async goto(courseId) {
    await this.page.goto(`/courses/${courseId}`);
  }
  
  async getCourseTitle() {
    return await this.page.textContent(this.courseTitle);
  }
  
  async getAverageRating() {
    return await this.page.textContent(this.averageRating);
  }
  
  async getReviewCount() {
    const text = await this.page.textContent(this.reviewCount);
    return parseInt(text.match(/\d+/)[0]);
  }
  
  async clickWriteReview() {
    await this.page.click(this.writeReviewButton);
  }
  
  async getReviewCards() {
    return await this.page.locator(this.reviewCards).all();
  }
  
  async isLoginPromptVisible() {
    return await this.page.isVisible(this.loginPrompt);
  }
}

// tests/e2e/pages/ReviewFormPage.js
export class ReviewFormPage {
  constructor(page) {
    this.page = page;
    
    this.ratingStars = '[data-testid="rating-star"]';
    this.difficultySelect = '[data-testid="difficulty-select"]';
    this.workloadSelect = '[data-testid="workload-select"]';
    this.titleInput = '[data-testid="title-input"]';
    this.contentTextarea = '[data-testid="content-textarea"]';
    this.tipsTextarea = '[data-testid="tips-textarea"]';
    this.attendanceCheckbox = '[data-testid="attendance-checkbox"]';
    this.previewButton = '[data-testid="preview-button"]';
    this.submitButton = '[data-testid="submit-button"]';
    this.cancelLink = '[data-testid="cancel-link"]';
  }
  
  async selectRating(rating) {
    await this.page.click(`${this.ratingStars}:nth-child(${rating})`);
  }
  
  async selectDifficulty(difficulty) {
    await this.page.selectOption(this.difficultySelect, difficulty.toString());
  }
  
  async selectWorkload(workload) {
    await this.page.selectOption(this.workloadSelect, workload.toString());
  }
  
  async fillTitle(title) {
    await this.page.fill(this.titleInput, title);
  }
  
  async fillContent(content) {
    await this.page.fill(this.contentTextarea, content);
  }
  
  async fillTips(tips) {
    await this.page.fill(this.tipsTextarea, tips);
  }
  
  async checkAttendanceRequired() {
    await this.page.check(this.attendanceCheckbox);
  }
  
  async clickPreview() {
    await this.page.click(this.previewButton);
  }
  
  async submitReview() {
    await this.page.click(this.submitButton);
  }
  
  async fillCompleteReview(reviewData) {
    await this.selectRating(reviewData.rating);
    await this.selectDifficulty(reviewData.difficulty);
    await this.selectWorkload(reviewData.workload);
    await this.fillTitle(reviewData.title);
    await this.fillContent(reviewData.content);
    
    if (reviewData.tips) {
      await this.fillTips(reviewData.tips);
    }
    
    if (reviewData.attendanceRequired) {
      await this.checkAttendanceRequired();
    }
  }
}
```

### 3. E2Eテストシナリオ

#### ✅ 認証フローテスト
```javascript
// tests/e2e/auth/authentication.spec.js
import { test, expect } from '@playwright/test';
import { AuthPage } from '../pages/AuthPage.js';

test.describe('ユーザー認証', () => {
  let authPage;
  
  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
  });
  
  test('新規ユーザー登録フロー', async ({ page }) => {
    const userData = {
      email: `test${Date.now()}@example.com`,
      password: 'password123',
      name: 'テストユーザー',
      studentId: 'S1234'
    };
    
    // 登録ページへ移動
    await authPage.gotoSignup();
    
    // フォーム入力
    await authPage.fillSignupForm(userData);
    await authPage.submitSignup();
    
    // 登録成功確認
    await expect(page).toHaveURL('/courses');
    await expect(page.locator('[data-testid="user-menu"]')).toContainText(userData.name);
    await expect(page.locator('[data-testid="flash-message"]')).toContainText('アカウントを作成しました');
  });
  
  test('ログインフロー', async ({ page }) => {
    // 事前にテストユーザー作成（テストヘルパー使用）
    const userData = await createTestUser();
    
    await authPage.gotoLogin();
    await authPage.fillLoginForm(userData.email, userData.password);
    await authPage.submitLogin();
    
    // ログイン成功確認
    await expect(page).toHaveURL('/courses');
    await expect(page.locator('[data-testid="user-menu"]')).toContainText(userData.name);
  });
  
  test('ログアウトフロー', async ({ page }) => {
    const userData = await createTestUser();
    await authPage.login(userData.email, userData.password);
    
    // ログアウト実行
    await authPage.logout();
    
    // ログアウト成功確認
    await expect(page.locator('[data-testid="login-link"]')).toBeVisible();
    await expect(page.locator('[data-testid="user-menu"]')).not.toBeVisible();
  });
  
  test('ログイン失敗ケース', async ({ page }) => {
    await authPage.gotoLogin();
    await authPage.fillLoginForm('nonexistent@example.com', 'wrongpassword');
    await authPage.submitLogin();
    
    // エラーメッセージ確認
    await expect(page.locator('[data-testid="error-message"]'))
      .toContainText('メールアドレスまたはパスワードが正しくありません');
    await expect(page).toHaveURL('/login');
  });
});
```

#### ✅ レビュー投稿フローテスト
```javascript
// tests/e2e/reviews/review_creation.spec.js
import { test, expect } from '@playwright/test';
import { CoursePage } from '../pages/CoursePage.js';
import { ReviewFormPage } from '../pages/ReviewFormPage.js';

test.describe('レビュー投稿機能', () => {
  let coursePage, reviewFormPage;
  let testUser, testCourse;
  
  test.beforeEach(async ({ page }) => {
    coursePage = new CoursePage(page);
    reviewFormPage = new ReviewFormPage(page);
    
    // テストデータ準備
    testUser = await createTestUser();
    testCourse = await createTestCourse();
    
    // ログイン
    await loginAs(page, testUser);
  });
  
  test('完全なレビュー投稿フロー', async ({ page }) => {
    const reviewData = {
      rating: 4,
      difficulty: 3,
      workload: 2,
      title: 'とても良い授業でした',
      content: 'この授業は基礎からしっかり学べて、実践的な内容も多く含まれていて非常に有益でした。教員の説明も分かりやすく、質問にも丁寧に答えてくれます。',
      tips: '予習をしっかりとすることをお勧めします。',
      attendanceRequired: true
    };
    
    // 授業詳細ページへ移動
    await coursePage.goto(testCourse.id);
    
    // レビュー投稿ボタンクリック
    await coursePage.clickWriteReview();
    await expect(page).toHaveURL(`/courses/${testCourse.id}/reviews/new`);
    
    // レビューフォーム入力
    await reviewFormPage.fillCompleteReview(reviewData);
    
    // プレビュー確認
    await reviewFormPage.clickPreview();
    await expect(page.locator('[data-testid="preview-title"]')).toContainText(reviewData.title);
    await expect(page.locator('[data-testid="preview-rating"]')).toContainText('★★★★☆');
    
    // レビュー投稿
    await reviewFormPage.submitReview();
    
    // 投稿成功確認
    await expect(page).toHaveURL(`/courses/${testCourse.id}`);
    await expect(page.locator('[data-testid="flash-message"]')).toContainText('レビューを投稿しました');
    
    // 投稿されたレビューが表示されることを確認
    const reviewCards = await coursePage.getReviewCards();
    expect(reviewCards.length).toBeGreaterThan(0);
    
    const firstReview = reviewCards[0];
    await expect(firstReview.locator('[data-testid="review-title"]')).toContainText(reviewData.title);
    await expect(firstReview.locator('[data-testid="review-rating"]')).toContainText('★★★★☆');
    await expect(firstReview.locator('[data-testid="review-author"]')).toContainText(testUser.name);
  });
  
  test('重複投稿制御', async ({ page }) => {
    // 事前にレビューを投稿
    await createTestReview(testUser, testCourse);
    
    await coursePage.goto(testCourse.id);
    
    // レビュー投稿ボタンが表示されないことを確認
    await expect(page.locator('[data-testid="write-review-button"]')).not.toBeVisible();
    
    // 代わりに投稿済みメッセージが表示されることを確認
    await expect(page.locator('[data-testid="already-reviewed"]')).toContainText('投稿済み');
  });
  
  test('バリデーションエラー', async ({ page }) => {
    await coursePage.goto(testCourse.id);
    await coursePage.clickWriteReview();
    
    // 必須項目を空のまま投稿
    await reviewFormPage.submitReview();
    
    // エラーメッセージ確認
    await expect(page.locator('[data-testid="error-messages"]')).toBeVisible();
    await expect(page.locator('[data-testid="rating-error"]')).toContainText('評価を選択してください');
    await expect(page.locator('[data-testid="title-error"]')).toContainText('タイトルを入力してください');
    
    // フォームが再表示されることを確認
    await expect(page).toHaveURL(`/courses/${testCourse.id}/reviews/new`);
  });
  
  test('未ログインユーザーのアクセス制御', async ({ page }) => {
    // ログアウト
    await page.goto('/logout');
    
    // 授業詳細ページへ移動
    await coursePage.goto(testCourse.id);
    
    // ログインプロンプトが表示されることを確認
    await expect(coursePage.isLoginPromptVisible()).resolves.toBe(true);
    
    // レビュー投稿ボタンが表示されないことを確認
    await expect(page.locator('[data-testid="write-review-button"]')).not.toBeVisible();
  });
});
```

## 🔧 テスト実行・CI/CD統合

### 1. テスト実行スクリプト

#### ✅ Rakefile設定
```ruby
# lib/tasks/test.rake
namespace :test do
  desc "Run all tests (RSpec + Playwright)"
  task :all do
    puts "🧪 Running RSpec tests..."
    system("bundle exec rspec") || abort
    
    puts "🌐 Running Playwright E2E tests..."
    system("npm run test:e2e") || abort
    
    puts "✅ All tests passed!"
  end
  
  desc "Run tests with coverage"
  task :coverage do
    ENV['COVERAGE'] = 'true'
    Rake::Task['test:all'].invoke
  end
  
  desc "Run quick tests (exclude slow E2E tests)"
  task :quick do
    puts "⚡ Running quick tests..."
    system("bundle exec rspec --tag ~slow") || abort
    system("npm run test:e2e -- --grep @quick") || abort
  end
end
```

### 2. GitHub Actions設定

#### ✅ CI/CDパイプライン
```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]

jobs:
  rspec:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Set up Ruby
      uses: ruby/setup-ruby@v1
      with:
        ruby-version: 3.3
        bundler-cache: true
    
    - name: Setup Database
      env:
        DATABASE_URL: postgres://postgres:postgres@localhost:5432/test
      run: |
        bin/rails db:create
        bin/rails db:migrate
    
    - name: Run RSpec
      env:
        DATABASE_URL: postgres://postgres:postgres@localhost:5432/test
        COVERAGE: true
      run: bundle exec rspec
    
    - name: Upload coverage reports
      uses: codecov/codecov-action@v3
      with:
        file: ./coverage/coverage.xml
        
  playwright:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Set up Ruby
      uses: ruby/setup-ruby@v1
      with:
        ruby-version: 3.3
        bundler-cache: true
    
    - name: Set up Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Install Playwright Browsers
      run: npx playwright install --with-deps
    
    - name: Setup test database
      env:
        RAILS_ENV: test
      run: |
        bin/rails db:create
        bin/rails db:migrate
        bin/rails db:seed
    
    - name: Run Playwright tests
      run: npm run test:e2e
      env:
        RAILS_ENV: test
    
    - name: Upload Playwright Report
      uses: actions/upload-artifact@v3
      if: always()
      with:
        name: playwright-report
        path: playwright-report/
        retention-days: 30
```

## 📋 テスト開発チェックリスト

### RSpec単体テスト
- [ ] モデルのバリデーションテスト
- [ ] アソシエーションテスト
- [ ] スコープテスト
- [ ] インスタンスメソッドテスト
- [ ] コントローラーのアクションテスト
- [ ] 認証・認可テスト

### Playwright E2Eテスト
- [ ] ユーザー登録・ログインフロー
- [ ] 主要機能のエンドツーエンドテスト
- [ ] エラーケースのテスト
- [ ] レスポンシブデザインテスト
- [ ] ブラウザ間互換性テスト

### テスト品質
- [ ] テストカバレッジ80%以上
- [ ] フレーキーテストの排除
- [ ] テスト実行時間10分以内
- [ ] 適切なテストデータの使用

---

**最終更新**: 2024年10月27日  
**対象環境**: RSpec + Playwright  
**次回レビュー**: Week 6完了時

> 🧪 包括的なテスト戦略で、高品質なシステムを確実に構築しましょう！
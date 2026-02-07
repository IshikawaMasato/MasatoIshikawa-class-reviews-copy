# 🎨 コードスタイルルール

> **統一されたコード品質**: Ruby/Rails/JavaScript/CSS の統一スタイルガイド

## 🎯 コードスタイルの基本方針

### 目標
1. **可読性**: 誰でも理解しやすいコード
2. **一貫性**: プロジェクト全体での統一性
3. **保守性**: 変更・拡張しやすいコード
4. **効率性**: 開発速度の向上

### 適用範囲
- **Ruby/Rails**: バックエンドロジック
- **JavaScript/Stimulus**: フロントエンド動作
- **ERB**: HTMLテンプレート
- **CSS/TailwindCSS**: スタイリング

## 💎 Ruby/Railsスタイルルール

### 1. 基本的なコーディング規約

#### ✅ インデントとフォーマット
```ruby
# ✅ 良い例：2スペースインデント
class ReviewsController < ApplicationController
  before_action :authenticate_user!
  before_action :set_course
  
  def create
    @review = @course.reviews.build(review_params)
    @review.user = current_user
    
    if @review.save
      redirect_to course_path(@course), notice: 'レビューを投稿しました。'
    else
      render :new, status: :unprocessable_entity
    end
  end
  
  private
  
  def review_params
    params.require(:review).permit(:rating, :title, :content)
  end
end

# ❌ 悪い例：不適切なインデント
class ReviewsController<ApplicationController
before_action :authenticate_user!
def create
@review=@course.reviews.build(review_params)
if @review.save
redirect_to course_path(@course),notice: 'レビューを投稿しました。'
end
end
end
```

#### ✅ 命名規則
```ruby
# ✅ 良い例：明確で説明的な命名
class Course < ApplicationRecord
  def average_rating
    return 0 if reviews.empty?
    reviews.average(:rating).round(1)
  end
  
  def high_rating_reviews
    reviews.where('rating >= ?', 4)
  end
  
  def calculate_difficulty_distribution
    reviews.group(:difficulty).count
  end
end

# ❌ 悪い例：不明確な命名
class Course < ApplicationRecord
  def avg_r
    return 0 if r.empty?
    r.average(:rating).round(1)
  end
  
  def hr
    reviews.where('rating >= ?', 4)
  end
  
  def calc_diff_dist
    reviews.group(:difficulty).count
  end
end
```

### 2. メソッド設計

#### ✅ 適切なメソッド分割
```ruby
# ✅ 良い例：単一責任の原則
class Review < ApplicationRecord
  def rating_stars
    '★' * rating + '☆' * (5 - rating)
  end
  
  def helpful_percentage
    return 0 if review_reactions.empty?
    (helpful_count.to_f / review_reactions.count * 100).round(1)
  end
  
  def display_difficulty
    return '未設定' unless difficulty
    %w[- とても易しい 易しい 普通 難しい とても難しい][difficulty]
  end
  
  private
  
  def helpful_count
    review_reactions.where(reaction_type: 'helpful').count
  end
end

# ❌ 悪い例：長すぎるメソッド
class Review < ApplicationRecord
  def display_info
    stars = '★' * rating + '☆' * (5 - rating)
    helpful = review_reactions.where(reaction_type: 'helpful').count
    total = review_reactions.count
    percentage = total > 0 ? (helpful.to_f / total * 100).round(1) : 0
    difficulty_text = difficulty ? %w[- とても易しい 易しい 普通 難しい とても難しい][difficulty] : '未設定'
    
    "#{stars} - 役立った: #{percentage}% - 難易度: #{difficulty_text}"
  end
end
```

### 3. クラス設計

#### ✅ 適切なクラス構造
```ruby
# ✅ 良い例：関心事の分離
class User < ApplicationRecord
  has_secure_password
  
  has_many :reviews, dependent: :destroy
  has_many :review_reactions, dependent: :destroy
  has_many :reviewed_courses, through: :reviews, source: :course
  
  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :name, presence: true
  
  scope :active, -> { where(active: true) }
  scope :recent, -> { order(created_at: :desc) }
  
  def reviewed?(course)
    reviews.exists?(course: course)
  end
  
  def review_for(course)
    reviews.find_by(course: course)
  end
  
  def total_reviews_count
    reviews.published.count
  end
  
  def average_rating_given
    return 0 if reviews.empty?
    reviews.average(:rating).round(1)
  end
end
```

### 4. RuboCop設定

#### ✅ .rubocop.yml設定
```yaml
# .rubocop.yml
require:
  - rubocop-rails
  - rubocop-rspec

AllCops:
  TargetRubyVersion: 3.3
  NewCops: enable
  Exclude:
    - 'vendor/**/*'
    - 'db/schema.rb'
    - 'db/migrate/*'
    - 'bin/*'
    - 'config/boot.rb'
    - 'config/environment.rb'
    - 'config/initializers/*'

# 文字列リテラル
Style/StringLiterals:
  EnforcedStyle: single_quotes

# ハッシュ記法
Style/HashSyntax:
  EnforcedStyle: ruby19

# メソッドの長さ
Metrics/MethodLength:
  Max: 20
  Exclude:
    - 'spec/**/*'

# クラスの長さ
Metrics/ClassLength:
  Max: 150

# 行の長さ
Layout/LineLength:
  Max: 120

# ドキュメント
Style/Documentation:
  Enabled: false

# Rails特有の設定
Rails/Output:
  Exclude:
    - 'lib/tasks/*'

Rails/FilePath:
  EnforcedStyle: arguments
```

## 🟨 JavaScript/Stimulusスタイルルール

### 1. Stimulusコントローラー

#### ✅ 適切なStimulusコントローラー
```javascript
// ✅ 良い例：明確な構造とコメント
// app/javascript/controllers/rating_controller.js
import { Controller } from "@hotwired/stimulus"

/**
 * 星評価選択機能を提供するコントローラー
 * data-controller="rating" で使用
 */
export default class extends Controller {
  static targets = ["input", "display"]
  static values = { 
    rating: Number,
    readonly: Boolean 
  }
  
  /**
   * コントローラー初期化時の処理
   */
  connect() {
    this.updateDisplay()
  }
  
  /**
   * 星をクリックした時の処理
   * @param {Event} event - クリックイベント
   */
  select(event) {
    if (this.readonlyValue) return
    
    const selectedRating = parseInt(event.currentTarget.dataset.rating)
    this.ratingValue = selectedRating
    this.inputTarget.value = selectedRating
    this.updateDisplay()
  }
  
  /**
   * 星の表示を更新
   * @private
   */
  updateDisplay() {
    const stars = this.displayTarget.querySelectorAll('[data-rating]')
    
    stars.forEach((star, index) => {
      const starRating = parseInt(star.dataset.rating)
      const isActive = starRating <= this.ratingValue
      
      star.classList.toggle('text-yellow-400', isActive)
      star.classList.toggle('text-gray-300', !isActive)
    })
  }
  
  /**
   * rating値が変更された時の処理
   */
  ratingValueChanged() {
    this.updateDisplay()
  }
}

// ❌ 悪い例：不明確な構造
export default class extends Controller {
  static targets = ["i", "d"]
  
  connect() {
    this.u()
  }
  
  s(e) {
    const r = parseInt(e.currentTarget.dataset.rating)
    this.ratingValue = r
    this.iTarget.value = r
    this.u()
  }
  
  u() {
    // 何をしているか不明
    const s = this.dTarget.querySelectorAll('[data-rating]')
    s.forEach((star, index) => {
      // 処理内容が分からない
    })
  }
}
```

### 2. JavaScript一般規則

#### ✅ ES6+モダン記法
```javascript
// ✅ 良い例：モダンなJavaScript
class SearchController extends Controller {
  static targets = ["input", "results", "loading"]
  static values = { 
    url: String,
    debounceDelay: { type: Number, default: 300 }
  }
  
  initialize() {
    this.debounceTimer = null
    this.abortController = null
  }
  
  disconnect() {
    this.clearTimer()
    this.abortRequest()
  }
  
  async search() {
    this.clearTimer()
    this.debounceTimer = setTimeout(() => {
      this.performSearch()
    }, this.debounceDelayValue)
  }
  
  async performSearch() {
    const query = this.inputTarget.value.trim()
    
    if (query.length < 2) {
      this.clearResults()
      return
    }
    
    try {
      this.showLoading()
      this.abortRequest()
      
      this.abortController = new AbortController()
      const response = await fetch(`${this.urlValue}?q=${encodeURIComponent(query)}`, {
        signal: this.abortController.signal,
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      this.displayResults(data)
      
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Search error:', error)
        this.displayError('検索中にエラーが発生しました')
      }
    } finally {
      this.hideLoading()
    }
  }
  
  displayResults(data) {
    this.resultsTarget.innerHTML = data.html
  }
  
  displayError(message) {
    this.resultsTarget.innerHTML = `<div class="error">${message}</div>`
  }
  
  clearResults() {
    this.resultsTarget.innerHTML = ''
  }
  
  showLoading() {
    this.loadingTarget.classList.remove('hidden')
  }
  
  hideLoading() {
    this.loadingTarget.classList.add('hidden')
  }
  
  clearTimer() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
  }
  
  abortRequest() {
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
  }
}
```

### 3. ESLint設定

#### ✅ .eslintrc.js設定
```javascript
// .eslintrc.js
module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true
  },
  extends: [
    'eslint:recommended'
  ],
  parserOptions: {
    ecmaVersion: 2021,
    sourceType: 'module'
  },
  rules: {
    // インデント
    'indent': ['error', 2],
    
    // クォート
    'quotes': ['error', 'single'],
    
    // セミコロン
    'semi': ['error', 'never'],
    
    // 未使用変数
    'no-unused-vars': ['error', { 'argsIgnorePattern': '^_' }],
    
    // コンソール
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    
    // 等価演算子
    'eqeqeq': ['error', 'always'],
    
    // 行末スペース
    'no-trailing-spaces': 'error',
    
    // オブジェクトのカンマ
    'comma-dangle': ['error', 'never'],
    
    // 関数の空行
    'padded-blocks': ['error', 'never'],
    
    // アロー関数
    'arrow-spacing': 'error',
    'prefer-arrow-callback': 'error'
  }
}
```

## 🎨 ERB/HTMLスタイルルール

### 1. テンプレート構造

#### ✅ 適切なERBテンプレート
```erb
<!-- ✅ 良い例：整理されたテンプレート -->
<div class="review-card bg-white rounded-lg shadow-md p-6 mb-4" 
     data-testid="review-card">
  <!-- レビューヘッダー -->
  <header class="review-header flex justify-between items-start mb-4">
    <div class="reviewer-info">
      <h3 class="text-lg font-semibold text-gray-900 mb-1">
        <%= review.title %>
      </h3>
      <div class="flex items-center space-x-2 text-sm text-gray-600">
        <span data-testid="reviewer-name">
          <%= review.user.name %>
        </span>
        <span>・</span>
        <time datetime="<%= review.created_at.iso8601 %>"
              data-testid="review-date">
          <%= time_ago_in_words(review.created_at) %>前
        </time>
      </div>
    </div>
    
    <div class="rating-display" data-testid="review-rating">
      <%= render 'shared/rating_stars', rating: review.rating %>
    </div>
  </header>
  
  <!-- レビュー内容 -->
  <main class="review-content">
    <div class="mb-4">
      <p class="text-gray-800 leading-relaxed whitespace-pre-wrap">
        <%= simple_format(review.content) %>
      </p>
    </div>
    
    <% if review.tips.present? %>
      <div class="tips bg-blue-50 p-3 rounded border-l-4 border-blue-400 mb-4">
        <h4 class="text-sm font-medium text-blue-800 mb-1">💡 アドバイス</h4>
        <p class="text-sm text-blue-700">
          <%= simple_format(review.tips) %>
        </p>
      </div>
    <% end %>
  </main>
  
  <!-- レビュー詳細情報 -->
  <footer class="review-footer border-t pt-4 mt-4">
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
      <div class="detail-item">
        <span class="text-gray-500">難易度:</span>
        <span class="font-medium" data-testid="difficulty">
          <%= review.difficulty_label %>
        </span>
      </div>
      
      <div class="detail-item">
        <span class="text-gray-500">課題量:</span>
        <span class="font-medium" data-testid="workload">
          <%= review.workload_label %>
        </span>
      </div>
      
      <div class="detail-item">
        <span class="text-gray-500">出席:</span>
        <span class="font-medium" data-testid="attendance">
          <%= review.attendance_required? ? '重要' : '任意' %>
        </span>
      </div>
      
      <div class="detail-item">
        <div class="reaction-buttons flex space-x-2">
          <%= render 'reviews/reaction_buttons', review: review %>
        </div>
      </div>
    </div>
  </footer>
</div>

<!-- ❌ 悪い例：構造が不明確 -->
<div class="review">
<h3><%= review.title %></h3>
<span><%= review.user.name %></span>
<span><%= review.created_at %></span>
<div><%= review.rating %></div>
<p><%= review.content %></p>
<% if review.tips %>
<div><%= review.tips %></div>
<% end %>
<span><%= review.difficulty %></span>
<span><%= review.workload %></span>
</div>
```

### 2. パーシャルの分割

#### ✅ 適切なパーシャル分割
```erb
<!-- app/views/courses/show.html.erb -->
<div class="course-detail-page">
  <%= render 'course_header', course: @course %>
  <%= render 'course_statistics', course: @course %>
  <%= render 'course_reviews', course: @course, reviews: @reviews %>
  <%= render 'review_form', course: @course, review: @review if can_review? %>
</div>

<!-- app/views/courses/_course_header.html.erb -->
<header class="course-header bg-white rounded-lg shadow p-6 mb-6">
  <div class="flex flex-col md:flex-row md:items-center md:justify-between">
    <div class="course-info mb-4 md:mb-0">
      <h1 class="text-3xl font-bold text-gray-900 mb-2" data-testid="course-title">
        <%= course.name %>
      </h1>
      <div class="flex flex-wrap items-center gap-4 text-gray-600">
        <span class="instructor" data-testid="course-instructor">
          👨‍🏫 <%= course.instructor %>
        </span>
        <span class="category" data-testid="course-category">
          🏷️ <%= course.category_display_name %>
        </span>
        <span class="code" data-testid="course-code">
          📋 <%= course.code %>
        </span>
      </div>
    </div>
    
    <div class="course-actions">
      <% if can_review?(course) %>
        <%= link_to "レビューを書く", 
                    new_course_review_path(course), 
                    class: "btn btn-primary",
                    data: { testid: "write-review-button" } %>
      <% end %>
    </div>
  </div>
  
  <% if course.description.present? %>
    <div class="course-description mt-4 pt-4 border-t">
      <p class="text-gray-700 leading-relaxed">
        <%= simple_format(course.description) %>
      </p>
    </div>
  <% end %>
</header>
```

## 🎨 CSS/TailwindCSSスタイルルール

### 1. TailwindCSS使用方針

#### ✅ 適切なTailwindCSSクラス構成
```erb
<!-- ✅ 良い例：論理的なクラス順序 -->
<div class="
  <!-- Layout -->
  flex flex-col
  <!-- Spacing -->
  p-6 mb-4
  <!-- Sizing -->
  w-full max-w-md
  <!-- Colors -->
  bg-white text-gray-900
  <!-- Border -->
  border border-gray-200 rounded-lg
  <!-- Effects -->
  shadow-md hover:shadow-lg
  <!-- Transitions -->
  transition-shadow duration-200
  <!-- Responsive -->
  md:p-8 lg:max-w-lg
" data-testid="course-card">
  
<!-- ❌ 悪い例：無秩序なクラス -->
<div class="text-gray-900 hover:shadow-lg mb-4 transition-shadow bg-white w-full border-gray-200 shadow-md p-6 border flex rounded-lg max-w-md flex-col duration-200 md:p-8 lg:max-w-lg">
```

### 2. カスタムCSS最小化

#### ✅ Tailwind優先、必要時のみカスタムCSS
```css
/* app/assets/stylesheets/application.tailwind.css */

/* ✅ 良い例：Tailwindで表現困難な場合のみカスタムCSS */
@layer components {
  .btn {
    @apply px-4 py-2 rounded font-medium transition-colors duration-200;
  }
  
  .btn-primary {
    @apply bg-blue-600 text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500;
  }
  
  .btn-secondary {
    @apply bg-gray-600 text-white hover:bg-gray-700 focus:ring-2 focus:ring-gray-500;
  }
  
  /* 複雑なアニメーション */
  .rating-star {
    @apply text-2xl cursor-pointer transition-colors duration-150;
  }
  
  .rating-star:hover ~ .rating-star {
    @apply text-gray-300;
  }
}

@layer utilities {
  /* プロジェクト固有のユーティリティ */
  .text-balance {
    text-wrap: balance;
  }
}

/* ❌ 悪い例：Tailwindで可能なのにカスタムCSS */
.custom-button {
  padding: 1rem 2rem;
  background-color: #3b82f6;
  color: white;
  border-radius: 0.5rem;
}

.custom-card {
  background: white;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  border-radius: 0.5rem;
  padding: 1.5rem;
}
```

## 📋 コード品質チェックリスト

### Ruby/Rails
- [ ] RuboCopの違反がない
- [ ] メソッドが20行以内
- [ ] クラスが150行以内
- [ ] 適切な命名規則
- [ ] 単一責任の原則

### JavaScript/Stimulus
- [ ] ESLintの違反がない
- [ ] 適切なコメント
- [ ] エラーハンドリング
- [ ] モダンなES6+記法
- [ ] 適切な非同期処理

### ERB/HTML
- [ ] セマンティックなHTML
- [ ] 適切なdata-testid属性
- [ ] アクセシビリティ対応
- [ ] パーシャルの適切な分割
- [ ] TailwindCSSクラスの論理的順序

### CSS/TailwindCSS
- [ ] カスタムCSSの最小化
- [ ] レスポンシブデザイン対応
- [ ] 一貫したデザインシステム
- [ ] パフォーマンス考慮

## 🔧 開発環境設定

### VS Code設定
```json
// .vscode/settings.json
{
  "ruby.rubocop.executePath": "bundle exec",
  "ruby.format": "rubocop",
  "eslint.enable": true,
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true,
    "source.fixAll.rubocop": true
  },
  "emmet.includeLanguages": {
    "erb": "html"
  },
  "tailwindCSS.includeLanguages": {
    "erb": "html"
  }
}
```

### Git pre-commit hooks
```bash
# .git/hooks/pre-commit
#!/bin/sh
echo "Running code style checks..."

# RuboCop check
bundle exec rubocop --config .rubocop.yml
if [ $? -ne 0 ]; then
  echo "❌ RuboCop errors found. Please fix and try again."
  exit 1
fi

# ESLint check
npm run lint:js
if [ $? -ne 0 ]; then
  echo "❌ ESLint errors found. Please fix and try again."
  exit 1
fi

echo "✅ All code style checks passed!"
```

---

**最終更新**: 2024年10月27日  
**適用言語**: Ruby/Rails/JavaScript/CSS  
**次回レビュー**: Week 6完了時

> 🎨 統一されたコードスタイルで、読みやすく保守しやすいコードを書きましょう！
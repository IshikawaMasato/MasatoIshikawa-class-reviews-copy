# ⚡ パフォーマンスルール

> **高速で効率的なシステム**: データベース最適化、フロントエンド高速化、スケーラビリティ確保

## 🎯 パフォーマンスの基本方針

### パフォーマンス目標
- **ページ読み込み**: 初回3秒以内、リピート1秒以内
- **API レスポンス**: 200ms以内
- **データベースクエリ**: 100ms以内
- **同時接続**: 100ユーザー対応

### 測定指標
- **Core Web Vitals**: LCP, FID, CLS
- **Time to Interactive (TTI)**: 5秒以内
- **First Contentful Paint (FCP)**: 2秒以内
- **データベース**: クエリ時間、N+1クエリ数

## 🗄️ データベースパフォーマンス最適化

### 1. N+1クエリ対策

#### ✅ Eager Loading の適切な使用
```ruby
# app/controllers/courses_controller.rb
class CoursesController < ApplicationController
  def index
    # ❌ 悪い例：N+1クエリが発生
    # @courses = Course.all
    # @courses.each { |course| course.reviews.count }  # N+1発生
    
    # ✅ 良い例：includes で事前読み込み
    @courses = Course.includes(:reviews)
                    .page(params[:page])
                    .per(20)
    
    # さらに良い例：counter_cache使用
    @courses = Course.page(params[:page]).per(20)
    # reviews_count カラムを使用（counter_cache設定済み）
  end
  
  def show
    # ✅ 複数の関連データを効率的に読み込み
    @course = Course.includes(
      reviews: [:user, :review_reactions],
      :reviews_with_stats
    ).find(params[:id])
    
    # レビューページング（N+1回避）
    @reviews = @course.reviews
                     .includes(:user, :review_reactions)
                     .published
                     .order(created_at: :desc)
                     .page(params[:page])
                     .per(10)
  end
end

# app/models/course.rb
class Course < ApplicationRecord
  has_many :reviews, dependent: :destroy, counter_cache: true
  has_many :reviewers, through: :reviews, source: :user
  
  # 統計データのキャッシュ
  def average_rating_cached
    Rails.cache.fetch("course_#{id}_avg_rating", expires_in: 1.hour) do
      reviews.average(:rating)&.round(1) || 0
    end
  end
  
  def rating_distribution_cached
    Rails.cache.fetch("course_#{id}_rating_dist", expires_in: 1.hour) do
      reviews.group(:rating).count
    end
  end
  
  # 効率的な統計クエリ
  def self.with_statistics
    joins(:reviews)
      .select('courses.*')
      .select('AVG(reviews.rating) as avg_rating')
      .select('COUNT(reviews.id) as review_count')
      .select('MAX(reviews.created_at) as latest_review_at')
      .group('courses.id')
      .having('COUNT(reviews.id) > 0')
  end
end
```

#### ✅ Counter Cache の活用
```ruby
# マイグレーション
class AddCounterCacheToModels < ActiveRecord::Migration[8.0]
  def change
    add_column :courses, :reviews_count, :integer, default: 0, null: false
    add_column :reviews, :review_reactions_count, :integer, default: 0, null: false
    
    # 既存データのカウンター更新
    Course.reset_counters(:reviews)
    Review.reset_counters(:review_reactions)
    
    # インデックス追加
    add_index :courses, :reviews_count
    add_index :reviews, :review_reactions_count
  end
end

# app/models/review.rb
class Review < ApplicationRecord
  belongs_to :course, counter_cache: true
  has_many :review_reactions, dependent: :destroy, counter_cache: true
  
  # キャッシュ無効化
  after_update :invalidate_course_cache
  after_destroy :invalidate_course_cache
  
  private
  
  def invalidate_course_cache
    Rails.cache.delete("course_#{course_id}_avg_rating")
    Rails.cache.delete("course_#{course_id}_rating_dist")
  end
end
```

### 2. データベースインデックス最適化

#### ✅ 効果的なインデックス設計
```ruby
# db/migrate/20241027_add_performance_indexes.rb
class AddPerformanceIndexes < ActiveRecord::Migration[8.0]
  def change
    # 検索用複合インデックス
    add_index :courses, [:category, :published], name: 'idx_courses_category_published'
    add_index :courses, [:name, :instructor], name: 'idx_courses_name_instructor'
    
    # レビュー検索用
    add_index :reviews, [:course_id, :published, :created_at], name: 'idx_reviews_course_published_created'
    add_index :reviews, [:user_id, :created_at], name: 'idx_reviews_user_created'
    add_index :reviews, [:rating, :published], name: 'idx_reviews_rating_published'
    
    # 部分インデックス（PostgreSQL）
    add_index :reviews, :course_id, where: "published = true", name: 'idx_reviews_course_published_only'
    add_index :users, :email, where: "active = true", name: 'idx_users_email_active_only'
    
    # 全文検索用（PostgreSQL）
    enable_extension 'pg_trgm'
    add_index :courses, :name, using: :gin, opclass: :gin_trgm_ops, name: 'idx_courses_name_gin'
    add_index :courses, :instructor, using: :gin, opclass: :gin_trgm_ops, name: 'idx_courses_instructor_gin'
  end
end
```

#### ✅ クエリ最適化パターン
```ruby
# app/models/concerns/optimized_queries.rb
module OptimizedQueries
  extend ActiveSupport::Concern
  
  class_methods do
    # バッチ処理での効率的な更新
    def bulk_update_ratings
      connection.execute(<<~SQL)
        UPDATE courses 
        SET average_rating = subquery.avg_rating,
            updated_at = NOW()
        FROM (
          SELECT course_id, AVG(rating) as avg_rating
          FROM reviews 
          WHERE published = true
          GROUP BY course_id
        ) AS subquery
        WHERE courses.id = subquery.course_id
      SQL
    end
    
    # ウィンドウ関数を使った効率的なランキング
    def top_rated_by_category
      connection.select_all(<<~SQL)
        SELECT *, 
               ROW_NUMBER() OVER (PARTITION BY category ORDER BY average_rating DESC) as rank
        FROM courses 
        WHERE reviews_count >= 5
      SQL
    end
  end
end

# app/models/course.rb
class Course < ApplicationRecord
  include OptimizedQueries
  
  # 効率的な検索スコープ
  scope :search_optimized, ->(query, category = nil) do
    scope = all
    
    if query.present?
      # 全文検索（PostgreSQL）
      scope = scope.where("name % ? OR instructor % ?", query, query)
                  .order("similarity(name, ?) + similarity(instructor, ?) DESC", query, query)
    end
    
    scope = scope.where(category: category) if category.present?
    scope
  end
  
  # メモ化を使った高速化
  def expensive_calculation
    @expensive_calculation ||= begin
      # 重い計算処理
      complex_statistical_analysis
    end
  end
end
```

### 3. クエリ監視・分析

#### ✅ パフォーマンス監視システム
```ruby
# config/initializers/query_monitoring.rb
if Rails.env.development? || Rails.env.test?
  ActiveSupport::Notifications.subscribe "sql.active_record" do |name, start, finish, id, payload|
    duration = (finish - start) * 1000
    
    if duration > 100  # 100ms以上のクエリを警告
      Rails.logger.warn "SLOW QUERY (#{duration.round(2)}ms): #{payload[:sql]}"
    end
    
    # N+1クエリの検出
    if payload[:sql].match?(/SELECT.*FROM.*WHERE.*IN \(.*\)/)
      Rails.logger.warn "POTENTIAL N+1 QUERY: #{payload[:sql]}"
    end
  end
end

# app/services/performance_analyzer.rb
class PerformanceAnalyzer
  def self.analyze_slow_queries
    slow_queries = []
    
    ActiveSupport::Notifications.subscribe "sql.active_record" do |name, start, finish, id, payload|
      duration = (finish - start) * 1000
      
      if duration > 100
        slow_queries << {
          sql: payload[:sql],
          duration: duration,
          location: caller_locations(1, 1).first.to_s
        }
      end
    end
    
    slow_queries
  end
  
  def self.generate_performance_report
    {
      slow_queries: analyze_slow_queries,
      cache_hit_rate: Rails.cache.stats[:cache_hits] / Rails.cache.stats[:cache_requests].to_f,
      memory_usage: GC.stat[:heap_live_slots] * GC::INTERNAL_CONSTANTS[:RVALUE_SIZE]
    }
  end
end
```

## 🎨 フロントエンドパフォーマンス最適化

### 1. JavaScript最適化

#### ✅ 効率的なStimulusコントローラー
```javascript
// app/javascript/controllers/optimized_search_controller.js
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["input", "results", "loading"]
  static values = { 
    url: String,
    debounceDelay: { type: Number, default: 300 },
    minQueryLength: { type: Number, default: 2 }
  }
  
  initialize() {
    this.debounceTimer = null
    this.abortController = null
    this.cache = new Map()
    this.requestInProgress = false
  }
  
  connect() {
    // IntersectionObserver for lazy loading
    this.setupIntersectionObserver()
    
    // Pre-cache popular searches
    this.preCachePopularSearches()
  }
  
  disconnect() {
    this.clearTimer()
    this.abortRequest()
    this.observer?.disconnect()
  }
  
  search() {
    this.clearTimer()
    this.debounceTimer = setTimeout(() => {
      this.performSearch()
    }, this.debounceDelayValue)
  }
  
  async performSearch() {
    const query = this.inputTarget.value.trim().toLowerCase()
    
    if (query.length < this.minQueryLengthValue) {
      this.clearResults()
      return
    }
    
    // キャッシュチェック
    if (this.cache.has(query)) {
      this.displayResults(this.cache.get(query))
      return
    }
    
    if (this.requestInProgress) {
      this.abortRequest()
    }
    
    try {
      this.showLoading()
      this.requestInProgress = true
      
      this.abortController = new AbortController()
      const response = await fetch(`${this.urlValue}?q=${encodeURIComponent(query)}`, {
        signal: this.abortController.signal,
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      
      const data = await response.json()
      
      // 結果をキャッシュ（最大100件まで）
      if (this.cache.size >= 100) {
        const firstKey = this.cache.keys().next().value
        this.cache.delete(firstKey)
      }
      this.cache.set(query, data)
      
      this.displayResults(data)
      
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Search error:', error)
        this.displayError('検索中にエラーが発生しました')
      }
    } finally {
      this.hideLoading()
      this.requestInProgress = false
    }
  }
  
  displayResults(data) {
    // Virtual scrolling for large result sets
    if (data.results.length > 50) {
      this.renderVirtualScrolling(data.results)
    } else {
      this.resultsTarget.innerHTML = data.html
    }
  }
  
  renderVirtualScrolling(results) {
    // 仮想スクロールの実装（大量データ用）
    const container = this.resultsTarget
    const itemHeight = 100 // 各アイテムの高さ
    const visibleItems = Math.ceil(container.clientHeight / itemHeight) + 2
    
    container.style.height = `${results.length * itemHeight}px`
    
    const renderVisibleItems = () => {
      const scrollTop = container.scrollTop
      const startIndex = Math.floor(scrollTop / itemHeight)
      const endIndex = Math.min(startIndex + visibleItems, results.length)
      
      // 表示アイテムのレンダリング
      const fragment = document.createDocumentFragment()
      for (let i = startIndex; i < endIndex; i++) {
        const item = this.createResultItem(results[i], i * itemHeight)
        fragment.appendChild(item)
      }
      
      container.innerHTML = ''
      container.appendChild(fragment)
    }
    
    container.addEventListener('scroll', this.throttle(renderVisibleItems, 16))
    renderVisibleItems()
  }
  
  throttle(func, delay) {
    let timeoutId
    let lastExecTime = 0
    return function (...args) {
      const currentTime = Date.now()
      
      if (currentTime - lastExecTime > delay) {
        func.apply(this, args)
        lastExecTime = currentTime
      } else {
        clearTimeout(timeoutId)
        timeoutId = setTimeout(() => {
          func.apply(this, args)
          lastExecTime = Date.now()
        }, delay - (currentTime - lastExecTime))
      }
    }
  }
  
  setupIntersectionObserver() {
    this.observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          this.loadMoreResults()
        }
      })
    }, { threshold: 0.1 })
  }
  
  preCachePopularSearches() {
    const popularQueries = ['Java', 'Python', 'Web', 'データベース']
    popularQueries.forEach(query => {
      setTimeout(() => this.cacheQuery(query), Math.random() * 5000)
    })
  }
}
```

### 2. CSS/TailwindCSS最適化

#### ✅ 効率的なスタイリング
```css
/* app/assets/stylesheets/application.tailwind.css */

/* Critical CSS - Above the fold content */
@layer base {
  html {
    scroll-behavior: smooth;
  }
  
  body {
    font-feature-settings: "kern" 1, "liga" 1;
    text-rendering: optimizeLegibility;
  }
}

@layer components {
  /* コンポーネントの再利用可能なスタイル */
  .btn {
    @apply inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md transition-colors duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2;
  }
  
  .btn-primary {
    @apply bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500;
  }
  
  .card {
    @apply bg-white rounded-lg shadow-md overflow-hidden transition-shadow duration-200 hover:shadow-lg;
  }
  
  /* パフォーマンス重視のアニメーション */
  .fade-in {
    animation: fadeIn 0.3s ease-in-out;
  }
  
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
}

@layer utilities {
  /* GPU加速を使ったアニメーション */
  .will-change-transform {
    will-change: transform;
  }
  
  .gpu-accelerated {
    transform: translateZ(0);
    backface-visibility: hidden;
  }
  
  /* レイアウトシフト防止 */
  .aspect-ratio-16-9 {
    aspect-ratio: 16 / 9;
  }
}

/* 非同期読み込み用のプレースホルダー */
.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: loading 1.5s infinite;
}

@keyframes loading {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

### 3. 画像・アセット最適化

#### ✅ 効率的なアセット管理
```ruby
# config/initializers/assets.rb
Rails.application.config.assets.configure do |env|
  # 画像の自動最適化
  env.register_transformer 'image/jpeg', 'image/webp', ImageOptim::WebP
  env.register_transformer 'image/png', 'image/webp', ImageOptim::WebP
end

# app/helpers/image_helper.rb
module ImageHelper
  def optimized_image_tag(source, options = {})
    # WebP対応ブラウザには WebP、非対応には元の形式
    picture_tag do
      content_tag(:source, nil, srcset: webp_url(source), type: 'image/webp') +
      image_tag(source, options)
    end
  end
  
  def lazy_image_tag(source, options = {})
    options[:loading] = 'lazy'
    options[:decoding] = 'async'
    options[:class] = [options[:class], 'lazy-image'].compact.join(' ')
    
    image_tag(source, options)
  end
  
  private
  
  def webp_url(source)
    source.gsub(/\.(jpe?g|png)$/i, '.webp')
  end
end
```

## 🚀 キャッシング戦略

### 1. Railsキャッシング

#### ✅ 多層キャッシング戦略
```ruby
# config/environments/production.rb
Rails.application.configure do
  # Redis をキャッシュストアとして使用
  config.cache_store = :redis_cache_store, { 
    url: ENV['REDIS_URL'],
    expires_in: 1.hour,
    namespace: 'review_system'
  }
  
  # HTTP キャッシング
  config.static_cache_control = "public, max-age=#{1.year.to_i}"
end

# app/models/course.rb
class Course < ApplicationRecord
  # フラグメントキャッシング用
  def cache_key_with_version
    "#{cache_key}-#{updated_at.to_i}-#{reviews_count}"
  end
  
  # 統計データのキャッシング
  def cached_statistics
    Rails.cache.fetch("course_stats_#{id}", expires_in: 1.hour) do
      {
        average_rating: reviews.average(:rating)&.round(1) || 0,
        rating_distribution: reviews.group(:rating).count,
        difficulty_average: reviews.average(:difficulty)&.round(1) || 0,
        total_helpful_reactions: reviews.joins(:review_reactions)
                                        .where(review_reactions: { reaction_type: 'helpful' })
                                        .count
      }
    end
  end
  
  # ロシアンドール（入れ子）キャッシング
  def cache_dependencies
    [self, reviews.maximum(:updated_at)]
  end
end

# app/controllers/courses_controller.rb
class CoursesController < ApplicationController
  # HTTPキャッシング
  before_action :set_cache_headers, only: [:index, :show]
  
  def index
    # ページキャッシング
    cache_key = "courses_index_#{params[:page]}_#{params[:category]}_#{params[:q]}"
    
    @courses = Rails.cache.fetch(cache_key, expires_in: 30.minutes) do
      Course.includes(:reviews)
            .search_by_params(search_params)
            .page(params[:page])
            .per(20)
            .to_a  # 配列に変換してキャッシュ
    end
  end
  
  def show
    @course = Course.includes(reviews: [:user, :review_reactions]).find(params[:id])
    
    # 条件付きGET（ETag使用）
    fresh_when(@course, public: true)
  end
  
  private
  
  def set_cache_headers
    response.headers['Cache-Control'] = 'public, max-age=300'  # 5分間キャッシュ
    response.headers['Vary'] = 'Accept-Encoding'
  end
end
```

#### ✅ ビューキャッシング
```erb
<!-- app/views/courses/index.html.erb -->
<div class="courses-grid">
  <% cache @courses do %>
    <% @courses.each do |course| %>
      <%= render 'course_card', course: course %>
    <% end %>
  <% end %>
</div>

<!-- app/views/courses/_course_card.html.erb -->
<% cache [course, course.cache_dependencies] do %>
  <div class="course-card" data-testid="course-card">
    <h3><%= course.name %></h3>
    <p>担当: <%= course.instructor %></p>
    
    <% cache "course_stats_#{course.id}_#{course.updated_at.to_i}" do %>
      <div class="course-stats">
        <span class="rating">
          <%= course.cached_statistics[:average_rating] %>
        </span>
        <span class="review-count">
          (<%= course.reviews_count %>件)
        </span>
      </div>
    <% end %>
  </div>
<% end %>
```

### 2. CDN・ブラウザキャッシング

#### ✅ アセットキャッシング最適化
```ruby
# config/initializers/asset_caching.rb
Rails.application.configure do
  # アセットのフィンガープリンティング
  config.assets.digest = true
  
  # 長期キャッシュ設定
  config.public_file_server.headers = {
    'Cache-Control' => 'public, max-age=31536000',  # 1年
    'Expires' => 1.year.from_now.to_formatted_s(:rfc822)
  }
end

# config/routes.rb
Rails.application.routes.draw do
  # アセットのキャッシング設定
  match '/assets/*path', to: 'assets#show', via: :get, 
        constraints: { format: /(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot)/ },
        defaults: { 'Cache-Control' => 'public, max-age=31536000' }
end
```

## 📊 パフォーマンス監視・分析

### 1. パフォーマンスメトリクス収集

#### ✅ 包括的な監視システム
```ruby
# app/services/performance_monitor.rb
class PerformanceMonitor
  include Singleton
  
  def initialize
    @metrics = {}
    @slow_queries = []
    @memory_usage = []
  end
  
  def record_request(controller, action, duration, db_time)
    key = "#{controller}##{action}"
    @metrics[key] ||= { count: 0, total_time: 0, db_time: 0 }
    @metrics[key][:count] += 1
    @metrics[key][:total_time] += duration
    @metrics[key][:db_time] += db_time
    
    # 遅いリクエストの記録
    if duration > 1000  # 1秒以上
      @slow_queries << {
        endpoint: key,
        duration: duration,
        db_time: db_time,
        timestamp: Time.current
      }
    end
  end
  
  def record_memory_usage
    @memory_usage << {
      rss: `ps -o rss= -p #{Process.pid}`.to_i,
      heap_size: GC.stat[:heap_live_slots],
      timestamp: Time.current
    }
    
    # 古いデータを削除（最新1時間分のみ保持）
    cutoff = 1.hour.ago
    @memory_usage.reject! { |usage| usage[:timestamp] < cutoff }
  end
  
  def generate_report
    {
      request_metrics: calculate_averages,
      slow_queries: @slow_queries.last(10),
      memory_trend: @memory_usage.last(60),  # 最新60件
      recommendations: generate_recommendations
    }
  end
  
  private
  
  def calculate_averages
    @metrics.transform_values do |data|
      {
        count: data[:count],
        avg_response_time: (data[:total_time] / data[:count]).round(2),
        avg_db_time: (data[:db_time] / data[:count]).round(2),
        db_percentage: ((data[:db_time] / data[:total_time]) * 100).round(1)
      }
    end
  end
  
  def generate_recommendations
    recommendations = []
    
    # 遅いエンドポイントの特定
    slow_endpoints = calculate_averages.select { |_, data| data[:avg_response_time] > 500 }
    unless slow_endpoints.empty?
      recommendations << "以下のエンドポイントが遅いです: #{slow_endpoints.keys.join(', ')}"
    end
    
    # N+1クエリの可能性
    high_db_percentage = calculate_averages.select { |_, data| data[:db_percentage] > 50 }
    unless high_db_percentage.empty?
      recommendations << "N+1クエリの可能性: #{high_db_percentage.keys.join(', ')}"
    end
    
    recommendations
  end
end

# config/initializers/performance_monitoring.rb
Rails.application.configure do
  config.after_initialize do
    ActiveSupport::Notifications.subscribe "process_action.action_controller" do |name, start, finish, id, payload|
      duration = (finish - start) * 1000
      db_time = payload[:db_runtime] || 0
      
      PerformanceMonitor.instance.record_request(
        payload[:controller],
        payload[:action],
        duration,
        db_time
      )
    end
    
    # メモリ使用量の定期記録
    Thread.new do
      loop do
        PerformanceMonitor.instance.record_memory_usage
        sleep 60  # 1分間隔
      end
    end
  end
end
```

### 2. リアルユーザーモニタリング（RUM）

#### ✅ フロントエンド性能測定
```javascript
// app/javascript/performance_monitor.js
class PerformanceMonitor {
  constructor() {
    this.metrics = {
      navigation: {},
      resources: [],
      vitals: {}
    }
    
    this.init()
  }
  
  init() {
    // Navigation Timing API
    this.measureNavigationTiming()
    
    // Core Web Vitals
    this.measureCoreWebVitals()
    
    // Resource Timing
    this.measureResourceTiming()
    
    // Custom metrics
    this.measureCustomMetrics()
  }
  
  measureNavigationTiming() {
    if ('performance' in window && 'timing' in performance) {
      const timing = performance.timing
      
      this.metrics.navigation = {
        dns: timing.domainLookupEnd - timing.domainLookupStart,
        tcp: timing.connectEnd - timing.connectStart,
        ttfb: timing.responseStart - timing.navigationStart,
        domLoad: timing.domContentLoadedEventEnd - timing.navigationStart,
        windowLoad: timing.loadEventEnd - timing.navigationStart
      }
    }
  }
  
  measureCoreWebVitals() {
    // Largest Contentful Paint (LCP)
    new PerformanceObserver((entryList) => {
      const entries = entryList.getEntries()
      const lastEntry = entries[entries.length - 1]
      this.metrics.vitals.lcp = lastEntry.startTime
    }).observe({ entryTypes: ['largest-contentful-paint'] })
    
    // First Input Delay (FID)
    new PerformanceObserver((entryList) => {
      const firstInput = entryList.getEntries()[0]
      this.metrics.vitals.fid = firstInput.processingStart - firstInput.startTime
    }).observe({ entryTypes: ['first-input'] })
    
    // Cumulative Layout Shift (CLS)
    let clsScore = 0
    new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        if (!entry.hadRecentInput) {
          clsScore += entry.value
        }
      }
      this.metrics.vitals.cls = clsScore
    }).observe({ entryTypes: ['layout-shift'] })
  }
  
  measureResourceTiming() {
    const resources = performance.getEntriesByType('resource')
    
    this.metrics.resources = resources.map(resource => ({
      name: resource.name,
      duration: resource.duration,
      transferSize: resource.transferSize,
      type: this.getResourceType(resource.name)
    }))
  }
  
  measureCustomMetrics() {
    // Time to Interactive (TTI) の近似値
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'time-to-interactive') {
          this.metrics.vitals.tti = entry.startTime
        }
      }
    })
    
    observer.observe({ entryTypes: ['measure'] })
    
    // カスタムマーカー
    performance.mark('app-interactive')
    
    // 5秒後にTTIを計算
    setTimeout(() => {
      performance.measure('time-to-interactive', 'navigationStart', 'app-interactive')
    }, 5000)
  }
  
  getResourceType(url) {
    if (url.includes('.js')) return 'script'
    if (url.includes('.css')) return 'stylesheet'
    if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) return 'image'
    if (url.includes('/api/')) return 'api'
    return 'other'
  }
  
  sendMetrics() {
    // 5秒後にメトリクスを送信（ページロード完了後）
    setTimeout(() => {
      fetch('/api/performance-metrics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content
        },
        body: JSON.stringify({
          url: window.location.pathname,
          userAgent: navigator.userAgent,
          metrics: this.metrics
        })
      }).catch(console.error)
    }, 5000)
  }
}

// アプリケーション起動時に監視開始
document.addEventListener('DOMContentLoaded', () => {
  const monitor = new PerformanceMonitor()
  monitor.sendMetrics()
})
```

## 📋 パフォーマンスチェックリスト

### データベース最適化
- [ ] N+1クエリの解消
- [ ] 適切なインデックス設定
- [ ] Counter cache の活用
- [ ] クエリ実行時間の監視
- [ ] 効率的なページネーション

### キャッシング
- [ ] アプリケーションレベルキャッシング
- [ ] ビューフラグメントキャッシング
- [ ] HTTPキャッシング設定
- [ ] CDN活用準備
- [ ] キャッシュ無効化戦略

### フロントエンド最適化
- [ ] JavaScript最適化
- [ ] CSS最適化
- [ ] 画像最適化
- [ ] 遅延読み込み実装
- [ ] Core Web Vitals対応

### 監視・分析
- [ ] パフォーマンス監視システム
- [ ] リアルユーザーモニタリング
- [ ] エラー追跡システム
- [ ] 定期的なパフォーマンステスト

---

**最終更新**: 2024年10月27日  
**パフォーマンス目標**: レスポンス時間200ms以内  
**次回レビュー**: Week 7完了時

> ⚡ 継続的なパフォーマンス最適化で、高速で快適なユーザー体験を提供しましょう！
# 🗄️ データベース開発ルール

> **効率的なDB開発**: マイグレーション管理、N+1対策、データ整合性確保のためのルール集

## 🎯 データベース開発の基本方針

### 設計原則
1. **データ整合性**: 外部キー制約・一意制約の適切な設定
2. **パフォーマンス**: インデックス設計・N+1クエリ対策
3. **保守性**: マイグレーションの安全な管理
4. **拡張性**: 将来の機能追加を考慮した設計

### 対象モデル（授業レビューシステム）
- **User**: 学生アカウント管理
- **Course**: 授業情報（353科目）
- **Review**: 口コミ・評価（1ユーザー1授業1レビュー）
- **ReviewReaction**: レビューへの反応（helpful/not_helpful）

## 📋 マイグレーション管理ルール

### 1. マイグレーション作成ルール

#### ✅ 適切なマイグレーション作成
```bash
# 新しいモデル作成
bin/rails generate model User email:string password_digest:string name:string student_id:string

# 既存テーブルへのカラム追加
bin/rails generate migration AddCategoryToSyllabuses category:string category_code:integer

# インデックス追加
bin/rails generate migration AddIndexToUsersEmail
```

#### 📝 マイグレーション命名規則
```ruby
# ✅ 良い例
20241027_create_users.rb
20241027_add_category_to_syllabuses.rb
20241027_add_index_to_users_email.rb

# ❌ 悪い例
20241027_user_table.rb
20241027_fix.rb
20241027_temp.rb
```

### 2. マイグレーション実装ルール

#### ✅ 安全なマイグレーション
```ruby
class CreateUsers < ActiveRecord::Migration[8.0]
  def change
    create_table :users do |t|
      t.string :email, null: false
      t.string :password_digest, null: false
      t.string :name, null: false
      t.string :student_id
      t.boolean :active, default: true
      t.timestamps
    end
    
    # インデックスも同時に作成
    add_index :users, :email, unique: true
    add_index :users, :student_id, unique: true
  end
end
```

#### ⚠️ 注意すべきマイグレーション操作
```ruby
# ✅ 安全：新しいカラムはNULL許可 or デフォルト値設定
add_column :syllabuses, :category, :string
add_column :syllabuses, :active, :boolean, default: true

# ❌ 危険：既存データがある場合のNOT NULL制約
add_column :syllabuses, :required_field, :string, null: false

# ✅ 安全：段階的な制約追加
# Step 1: カラム追加（NULL許可）
add_column :syllabuses, :required_field, :string
# Step 2: データ投入（別のマイグレーション）
# Step 3: NOT NULL制約追加（別のマイグレーション）
```

### 3. データ投入マイグレーション

#### ✅ 大量データの効率的投入
```ruby
class ImportSyllabusData < ActiveRecord::Migration[8.0]
  def up
    # バッチ処理で効率的にデータ投入
    data_file = Rails.root.join('db', 'data', 'syllabuses.json')
    data = JSON.parse(File.read(data_file))
    
    data.each_slice(100) do |batch|
      syllabuses = batch.map do |item|
        {
          code: item['id'],
          name: item['name'],
          category: determine_category(item['id']),
          created_at: Time.current,
          updated_at: Time.current
        }
      end
      
      Syllabus.insert_all(syllabuses)
    end
  end
  
  def down
    Syllabus.delete_all
  end
  
  private
  
  def determine_category(code)
    case code.to_i / 100
    when 5 then 'programming'
    when 6 then 'business'
    when 7 then 'certification'
    when 8 then 'design'
    when 9 then 'advanced'
    else 'other'
    end
  end
end
```

## 🔗 モデル設計ルール

### 1. アソシエーション設計

#### ✅ 適切なアソシエーション設定
```ruby
# app/models/user.rb
class User < ApplicationRecord
  has_secure_password
  
  has_many :reviews, dependent: :destroy
  has_many :review_reactions, dependent: :destroy
  has_many :reviewed_courses, through: :reviews, source: :course
  
  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :name, presence: true
end

# app/models/course.rb
class Course < ApplicationRecord
  has_many :reviews, dependent: :destroy
  has_many :reviewers, through: :reviews, source: :user
  
  validates :code, presence: true, uniqueness: true
  validates :name, presence: true
  validates :instructor, presence: true
  
  # 統計メソッド
  def average_rating
    reviews.average(:rating)&.round(1) || 0
  end
  
  def review_count
    reviews.count
  end
end

# app/models/review.rb
class Review < ApplicationRecord
  belongs_to :user
  belongs_to :course
  has_many :review_reactions, dependent: :destroy
  
  validates :rating, presence: true, inclusion: { in: 1..5 }
  validates :title, presence: true, length: { minimum: 5, maximum: 100 }
  validates :content, presence: true, length: { minimum: 10, maximum: 2000 }
  validates :user_id, uniqueness: { scope: :course_id, message: "既にこの授業にレビューを投稿済みです" }
  
  scope :published, -> { where(published: true) }
  scope :by_rating, ->(rating) { where(rating: rating) }
  scope :recent, -> { order(created_at: :desc) }
end

# app/models/review_reaction.rb
class ReviewReaction < ApplicationRecord
  belongs_to :user
  belongs_to :review
  
  validates :reaction_type, inclusion: { in: %w[helpful not_helpful] }
  validates :user_id, uniqueness: { scope: :review_id, message: "既にこのレビューに反応済みです" }
end
```

### 2. データベース制約設計

#### ✅ 重要な制約設定
```ruby
# マイグレーションでの制約設定
class CreateReviews < ActiveRecord::Migration[8.0]
  def change
    create_table :reviews do |t|
      t.references :user, null: false, foreign_key: true
      t.references :course, null: false, foreign_key: true
      t.integer :rating, null: false
      t.integer :difficulty
      t.integer :workload
      t.string :title, null: false
      t.text :content, null: false
      t.boolean :published, default: true
      t.timestamps
    end
    
    # 複合ユニーク制約：1ユーザー1授業1レビュー
    add_index :reviews, [:user_id, :course_id], unique: true
    
    # 検索用インデックス
    add_index :reviews, :course_id
    add_index :reviews, :rating
    add_index :reviews, :published
    add_index :reviews, :created_at
    
    # チェック制約（PostgreSQL使用時）
    # add_check_constraint :reviews, "rating >= 1 AND rating <= 5", name: "rating_range"
  end
end
```

## ⚡ パフォーマンス最適化ルール

### 1. N+1クエリ対策

#### ❌ N+1クエリが発生するコード
```ruby
# 悪い例：N+1クエリ発生
@courses = Course.all
@courses.each do |course|
  puts course.reviews.count  # 各courseに対してクエリ実行
  puts course.average_rating # 各courseに対してクエリ実行
end
```

#### ✅ N+1クエリを回避するコード
```ruby
# 良い例：事前にロード
@courses = Course.includes(:reviews).all
@courses.each do |course|
  puts course.reviews.size  # メモリから取得
  puts course.reviews.average(:rating) # メモリから計算
end

# より良い例：集計クエリを使用
@courses = Course.joins(:reviews)
               .select('courses.*, AVG(reviews.rating) as avg_rating, COUNT(reviews.id) as review_count')
               .group('courses.id')
```

#### 🔍 N+1クエリの検出
```ruby
# Gemfile（development環境）
gem 'bullet'

# config/environments/development.rb
config.after_initialize do
  Bullet.enable = true
  Bullet.alert = true
  Bullet.bullet_logger = true
  Bullet.console = true
  Bullet.rails_logger = true
end
```

### 2. データベースインデックス戦略

#### ✅ 適切なインデックス設計
```ruby
# 単一カラムインデックス
add_index :users, :email, unique: true
add_index :courses, :code, unique: true
add_index :reviews, :rating

# 複合インデックス（検索条件に応じて）
add_index :reviews, [:course_id, :published, :created_at]
add_index :reviews, [:user_id, :created_at]

# 部分インデックス（PostgreSQL）
add_index :reviews, :course_id, where: "published = true"
```

#### 📊 インデックスの効果測定
```ruby
# app/models/concerns/query_analyzer.rb
module QueryAnalyzer
  extend ActiveSupport::Concern
  
  def self.analyze_query(description, &block)
    start_time = Time.current
    result = block.call
    end_time = Time.current
    
    Rails.logger.info "#{description}: #{(end_time - start_time) * 1000}ms"
    result
  end
end

# 使用例
QueryAnalyzer.analyze_query("Course search with reviews") do
  Course.includes(:reviews).where("reviews.rating >= ?", 4)
end
```

### 3. クエリ最適化パターン

#### ✅ 効率的なクエリパターン
```ruby
# app/models/course.rb
class Course < ApplicationRecord
  # カウンターキャッシュの活用
  has_many :reviews, counter_cache: true
  
  # スコープでクエリの再利用
  scope :with_high_rating, -> { joins(:reviews).where('reviews.rating >= 4') }
  scope :popular, -> { where('reviews_count > 5') }
  scope :by_category, ->(category) { where(category: category) }
  
  # 集計メソッドの最適化
  def self.with_statistics
    joins(:reviews)
      .select('courses.*, AVG(reviews.rating) as avg_rating, COUNT(reviews.id) as review_count')
      .group('courses.id')
      .having('COUNT(reviews.id) > 0')
  end
end

# app/controllers/courses_controller.rb
class CoursesController < ApplicationController
  def index
    @courses = Course.with_statistics
                    .includes(:reviews)
                    .page(params[:page])
                    .per(20)
  end
end
```

## 🧪 データベーステストルール

### 1. モデルテスト

#### ✅ 包括的なモデルテスト
```ruby
# test/models/review_test.rb
require 'test_helper'

class ReviewTest < ActiveSupport::TestCase
  def setup
    @user = users(:student_one)
    @course = courses(:java_basics)
    @review = Review.new(
      user: @user,
      course: @course,
      rating: 4,
      title: "とても良い授業",
      content: "基礎からしっかり学べました。"
    )
  end
  
  test "valid review should be saved" do
    assert @review.valid?
    assert @review.save
  end
  
  test "should not save review without rating" do
    @review.rating = nil
    assert_not @review.valid?
    assert_includes @review.errors[:rating], "can't be blank"
  end
  
  test "rating should be between 1 and 5" do
    [0, 6].each do |invalid_rating|
      @review.rating = invalid_rating
      assert_not @review.valid?
    end
    
    (1..5).each do |valid_rating|
      @review.rating = valid_rating
      assert @review.valid?
    end
  end
  
  test "should not allow duplicate reviews from same user for same course" do
    @review.save!
    
    duplicate_review = Review.new(
      user: @user,
      course: @course,
      rating: 3,
      title: "別のレビュー",
      content: "重複レビューのテスト"
    )
    
    assert_not duplicate_review.valid?
    assert_includes duplicate_review.errors[:user_id], "既にこの授業にレビューを投稿済みです"
  end
end
```

### 2. データベース制約テスト

#### ✅ 制約のテスト
```ruby
# test/models/constraints_test.rb
require 'test_helper'

class ConstraintsTest < ActiveSupport::TestCase
  test "should enforce unique email constraint" do
    user1 = User.create!(email: "test@example.com", password: "password", name: "User 1")
    user2 = User.new(email: "test@example.com", password: "password", name: "User 2")
    
    assert_not user2.valid?
    assert_raises(ActiveRecord::RecordInvalid) { user2.save! }
  end
  
  test "should enforce foreign key constraints" do
    assert_raises(ActiveRecord::InvalidForeignKey) do
      Review.create!(
        user_id: 99999,  # 存在しないuser_id
        course_id: courses(:java_basics).id,
        rating: 4,
        title: "Test",
        content: "Test content"
      )
    end
  end
end
```

## 🔧 データベース運用ルール

### 1. 本番環境での注意事項

#### ⚠️ 本番環境マイグレーション
```bash
# 本番環境でのマイグレーション実行前チェック
# 1. ステージング環境でのテスト
bin/rails db:migrate RAILS_ENV=staging

# 2. ダウンタイムの確認
# 大きなテーブル変更の場合は、メンテナンス時間を設ける

# 3. バックアップの取得
pg_dump production_db > backup_$(date +%Y%m%d_%H%M%S).sql

# 4. 本番実行
bin/rails db:migrate RAILS_ENV=production
```

### 2. データベース監視

#### 📊 パフォーマンス監視
```ruby
# config/initializers/database_monitoring.rb
if Rails.env.production?
  ActiveSupport::Notifications.subscribe "sql.active_record" do |name, start, finish, id, payload|
    duration = (finish - start) * 1000
    
    if duration > 100  # 100ms以上のクエリをログ出力
      Rails.logger.warn "Slow Query (#{duration.round(2)}ms): #{payload[:sql]}"
    end
  end
end
```

### 3. 定期メンテナンス

#### 🧹 データベースメンテナンスタスク
```ruby
# lib/tasks/db_maintenance.rake
namespace :db do
  desc "Database maintenance tasks"
  task maintenance: :environment do
    # 統計情報の更新
    ActiveRecord::Base.connection.execute("ANALYZE;") if Rails.env.production?
    
    # 不要なデータの削除（例：古いセッションデータ）
    # ActiveRecord::SessionStore::Session.where("updated_at < ?", 30.days.ago).delete_all
    
    puts "Database maintenance completed"
  end
end
```

## 📋 データベース開発チェックリスト

### マイグレーション作成時
- [ ] 適切な命名規則に従っている
- [ ] 外部キー制約が設定されている
- [ ] 必要なインデックスが設定されている
- [ ] データ型が適切に選択されている
- [ ] NULL制約が適切に設定されている

### モデル実装時
- [ ] バリデーションが包括的に設定されている
- [ ] アソシエーションが正しく設定されている
- [ ] 業務ロジックが適切に実装されている
- [ ] スコープが再利用可能に設計されている

### パフォーマンス確認時
- [ ] N+1クエリが発生していない
- [ ] 適切なインデックスが使用されている
- [ ] クエリの実行時間が許容範囲内
- [ ] メモリ使用量が適切

### テスト実装時
- [ ] モデルのバリデーションテスト
- [ ] アソシエーションのテスト
- [ ] 制約のテスト
- [ ] 業務ロジックのテスト

---

**最終更新**: 2024年10月27日  
**適用対象**: 授業レビューシステム全体  
**次回レビュー**: Week 4完了時

> 🗄️ これらのルールに従って、堅牢で高性能なデータベースシステムを構築しましょう！
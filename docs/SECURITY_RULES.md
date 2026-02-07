# 🔒 セキュリティルール

> **堅牢なセキュリティ**: Railsアプリケーションの包括的セキュリティ対策

## 🎯 セキュリティの基本方針

### セキュリティ目標
1. **機密性**: ユーザーデータの保護
2. **完全性**: データの改ざん防止
3. **可用性**: サービスの安定提供
4. **追跡可能性**: セキュリティインシデントの検出・追跡

### 脅威モデル
- **認証・認可の脆弱性**: 不正アクセス
- **インジェクション攻撃**: SQL/XSS/CSRF
- **データ漏洩**: 個人情報の流出
- **セッション攻撃**: セッションハイジャック

## 🔐 認証・認可セキュリティ

### 1. パスワードセキュリティ

#### ✅ 強力なパスワード要件
```ruby
# app/models/user.rb
class User < ApplicationRecord
  has_secure_password
  
  validates :password, length: { minimum: 8 }, on: :create
  validates :password, confirmation: true, on: :create
  validate :password_strength, on: :create
  
  private
  
  def password_strength
    return unless password.present?
    
    errors.add(:password, 'は英数字を含む必要があります') unless password.match?(/\A(?=.*[a-zA-Z])(?=.*\d)/)
    errors.add(:password, 'に記号を含めることを推奨します') unless password.match?(/[!@#$%^&*(),.?":{}|<>]/)
    errors.add(:password, 'に連続する文字は使用できません') if password.match?(/(.)\1{2,}/)
    
    # よくあるパスワードをチェック
    common_passwords = %w[password 123456 qwerty admin user guest]
    if common_passwords.any? { |common| password.downcase.include?(common) }
      errors.add(:password, 'は一般的すぎるパスワードです')
    end
  end
end
```

#### ✅ セキュアなセッション管理
```ruby
# app/controllers/application_controller.rb
class ApplicationController < ActionController::Base
  protect_from_forgery with: :exception
  
  before_action :authenticate_user_if_required
  before_action :current_user
  after_action :update_last_activity
  
  private
  
  def current_user
    return @current_user if defined?(@current_user)
    
    @current_user = nil
    if session[:user_id].present? && session_valid?
      @current_user = User.find_by(id: session[:user_id], active: true)
      reset_session if @current_user.nil?
    end
    @current_user
  end
  helper_method :current_user
  
  def logged_in?
    current_user.present?
  end
  helper_method :logged_in?
  
  def authenticate_user!
    unless logged_in?
      store_location
      redirect_to login_path, alert: 'ログインが必要です。'
    end
  end
  
  def session_valid?
    # セッションタイムアウトチェック（2時間）
    last_activity = session[:last_activity_at]&.to_time
    return false if last_activity.nil?
    return false if last_activity < 2.hours.ago
    
    # セッション固定攻撃対策
    expected_token = session[:csrf_token]
    return false if expected_token != request.headers['X-CSRF-Token']
    
    true
  end
  
  def update_last_activity
    session[:last_activity_at] = Time.current if logged_in?
  end
  
  def store_location
    session[:forwarding_url] = request.original_url if request.get?
  end
  
  def redirect_back_or(default)
    redirect_to(session.delete(:forwarding_url) || default)
  end
  
  def reset_session_security
    reset_session
    session[:csrf_token] = SecureRandom.hex(32)
  end
end

# app/controllers/sessions_controller.rb
class SessionsController < ApplicationController
  before_action :rate_limit_login, only: [:create]
  
  def create
    user = User.find_by(email: params[:session][:email].downcase)
    
    if user&.authenticate(params[:session][:password]) && user.active?
      # セッション固定攻撃対策
      reset_session
      
      session[:user_id] = user.id
      session[:last_activity_at] = Time.current
      session[:csrf_token] = SecureRandom.hex(32)
      
      # ログイン成功ログ
      Rails.logger.info "User login: #{user.email} from #{request.remote_ip}"
      
      redirect_back_or(root_path)
    else
      # ログイン失敗ログ
      Rails.logger.warn "Failed login attempt: #{params[:session][:email]} from #{request.remote_ip}"
      
      flash.now[:alert] = 'メールアドレスまたはパスワードが正しくありません。'
      render :new, status: :unprocessable_entity
    end
  end
  
  def destroy
    Rails.logger.info "User logout: #{current_user&.email} from #{request.remote_ip}"
    reset_session
    redirect_to root_path, notice: 'ログアウトしました。'
  end
  
  private
  
  def rate_limit_login
    # レート制限（IP単位で5分間に5回まで）
    cache_key = "login_attempts:#{request.remote_ip}"
    attempts = Rails.cache.read(cache_key) || 0
    
    if attempts >= 5
      Rails.logger.warn "Rate limit exceeded for login: #{request.remote_ip}"
      render json: { error: 'ログイン試行回数が上限に達しました。しばらく待ってから再試行してください。' }, 
             status: :too_many_requests
      return
    end
    
    Rails.cache.write(cache_key, attempts + 1, expires_in: 5.minutes)
  end
end
```

### 2. 認可制御

#### ✅ 適切な認可チェック
```ruby
# app/controllers/reviews_controller.rb
class ReviewsController < ApplicationController
  before_action :authenticate_user!
  before_action :set_course
  before_action :set_review, only: [:show, :edit, :update, :destroy]
  before_action :ensure_review_owner, only: [:edit, :update, :destroy]
  before_action :prevent_duplicate_review, only: [:new, :create]
  
  def show
    # 公開されたレビューのみ表示
    head :not_found unless @review.published? || @review.user == current_user
  end
  
  def edit
    # レビューオーナーのみ編集可能（before_actionで制御済み）
  end
  
  def update
    # Mass Assignment攻撃対策
    if @review.update(review_params)
      redirect_to course_path(@course), notice: 'レビューを更新しました。'
    else
      render :edit, status: :unprocessable_entity
    end
  end
  
  def destroy
    # ソフトデリート（物理削除しない）
    @review.update(published: false, deleted_at: Time.current)
    redirect_to course_path(@course), notice: 'レビューを削除しました。'
  end
  
  private
  
  def ensure_review_owner
    unless @review.user == current_user
      Rails.logger.warn "Unauthorized access attempt: User #{current_user.id} tried to access review #{@review.id}"
      head :forbidden
    end
  end
  
  def review_params
    # Strong Parameters: 許可されたパラメータのみ受け入れ
    params.require(:review).permit(:rating, :difficulty, :workload, :title, :content, :tips, :attendance_required)
  end
  
  def prevent_duplicate_review
    if current_user.reviewed?(@course)
      redirect_to course_path(@course), alert: '既にこの授業にレビューを投稿済みです。'
    end
  end
end
```

## 🛡️ インジェクション攻撃対策

### 1. SQLインジェクション対策

#### ✅ パラメータ化クエリの使用
```ruby
# app/models/course.rb
class Course < ApplicationRecord
  # ✅ 良い例：ActiveRecordのwhereメソッドでパラメータ化
  def self.search_by_name(query)
    return all if query.blank?
    where('name ILIKE ?', "%#{sanitize_sql_like(query)}%")
  end
  
  def self.search_by_instructor(instructor)
    return all if instructor.blank?
    where('instructor ILIKE ?', "%#{sanitize_sql_like(instructor)}%")
  end
  
  def self.by_category_and_rating(category, min_rating)
    scope = all
    scope = scope.where(category: category) if category.present?
    scope = scope.joins(:reviews).where('reviews.rating >= ?', min_rating) if min_rating.present?
    scope
  end
  
  # ❌ 危険例：生のSQL（使用禁止）
  # def self.dangerous_search(query)
  #   where("name LIKE '%#{query}%'")  # SQLインジェクション脆弱性
  # end
end

# app/controllers/courses_controller.rb
class CoursesController < ApplicationController
  def index
    # ✅ 良い例：入力値の検証とサニタイゼーション
    @courses = Course.published
    
    if search_params[:q].present?
      # 検索クエリの長さ制限
      query = search_params[:q].strip[0, 100]
      @courses = @courses.search_by_name(query)
    end
    
    if search_params[:category].present?
      # 許可されたカテゴリのみ
      allowed_categories = %w[programming business certification design advanced]
      category = search_params[:category]
      @courses = @courses.where(category: category) if allowed_categories.include?(category)
    end
    
    @courses = @courses.page(params[:page]).per(20)
  end
  
  private
  
  def search_params
    params.permit(:q, :category, :instructor, :sort)
  end
end
```

### 2. XSS (Cross-Site Scripting) 対策

#### ✅ 適切な出力エスケープ
```erb
<!-- ✅ 良い例：自動エスケープ（Rails標準） -->
<div class="review-content">
  <h3><%= review.title %></h3>
  <p><%= simple_format(review.content) %></p>
  
  <!-- ユーザー入力をHTMLに含める場合は必ずエスケープ -->
  <div data-user-name="<%= html_escape(review.user.name) %>">
    投稿者: <%= review.user.name %>
  </div>
</div>

<!-- ✅ 安全なHTMLの場合のみraw使用 -->
<div class="description">
  <%= raw sanitized_description(course.description) %>
</div>

<!-- ❌ 危険例：rawの不適切な使用 -->
<!-- <%= raw review.content %> -->
```

```ruby
# app/helpers/application_helper.rb
module ApplicationHelper
  def sanitized_description(content)
    return '' if content.blank?
    
    # 許可されたHTMLタグのみ
    sanitize(content, tags: %w[p br strong em ul ol li], attributes: [])
  end
  
  def safe_markdown(content)
    return '' if content.blank?
    
    # Markdownの安全な変換
    markdown = Redcarpet::Markdown.new(
      Redcarpet::Render::HTML.new(filter_html: true, no_styles: true, safe_links_only: true),
      autolink: true, no_intra_emphasis: true, strikethrough: true
    )
    
    sanitize(markdown.render(content))
  end
end
```

### 3. CSRF (Cross-Site Request Forgery) 対策

#### ✅ CSRFトークンの適切な使用
```ruby
# app/controllers/application_controller.rb
class ApplicationController < ActionController::Base
  # CSRF保護を有効化
  protect_from_forgery with: :exception
  
  # AJAX リクエスト用のCSRFトークン検証
  before_action :verify_authenticity_token
  
  private
  
  def verify_authenticity_token
    super
  rescue ActionController::InvalidAuthenticityToken
    Rails.logger.warn "CSRF token verification failed: #{request.remote_ip}"
    head :forbidden
  end
end
```

```erb
<!-- フォームでのCSRFトークン（自動挿入） -->
<%= form_with model: [@course, @review], local: true do |f| %>
  <!-- CSRFトークンは自動的に挿入される -->
  <%= f.text_field :title %>
  <%= f.text_area :content %>
  <%= f.submit "投稿" %>
<% end %>
```

```javascript
// JavaScriptでのCSRF対策
// app/javascript/application.js
document.addEventListener('DOMContentLoaded', function() {
  // メタタグからCSRFトークンを取得
  const csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content')
  
  // fetch APIでのCSRFトークン送信
  fetch('/api/reviews', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken
    },
    body: JSON.stringify(data)
  })
})
```

## 🔍 データ保護・プライバシー

### 1. 個人情報保護

#### ✅ 適切なデータ暗号化
```ruby
# config/application.rb
class Application < Rails::Application
  # データベース暗号化
  config.active_record.encryption.primary_key = Rails.application.credentials.encryption_primary_key
  config.active_record.encryption.deterministic_key = Rails.application.credentials.encryption_deterministic_key
  config.active_record.encryption.key_derivation_salt = Rails.application.credentials.encryption_key_derivation_salt
end

# app/models/user.rb
class User < ApplicationRecord
  # 個人情報の暗号化
  encrypts :email, deterministic: true  # 検索可能な暗号化
  encrypts :name
  encrypts :student_id, deterministic: true
  
  # ログ出力時の個人情報マスキング
  def to_s
    "User##{id}"
  end
  
  def inspect
    "#<User id: #{id}, email: [FILTERED]>"
  end
end

# config/initializers/filter_parameter_logging.rb
Rails.application.config.filter_parameters += [
  :password, :password_confirmation, :current_password,
  :email, :name, :student_id, :phone, :address
]
```

### 2. ログ・監査機能

#### ✅ セキュリティログの実装
```ruby
# app/models/concerns/auditable.rb
module Auditable
  extend ActiveSupport::Concern
  
  included do
    after_create :log_creation
    after_update :log_update
    after_destroy :log_destruction
  end
  
  private
  
  def log_creation
    SecurityLog.create(
      action: 'create',
      resource_type: self.class.name,
      resource_id: id,
      user_id: Current.user&.id,
      ip_address: Current.ip_address,
      details: changes
    )
  end
  
  def log_update
    SecurityLog.create(
      action: 'update',
      resource_type: self.class.name,
      resource_id: id,
      user_id: Current.user&.id,
      ip_address: Current.ip_address,
      details: changes
    )
  end
  
  def log_destruction
    SecurityLog.create(
      action: 'destroy',
      resource_type: self.class.name,
      resource_id: id,
      user_id: Current.user&.id,
      ip_address: Current.ip_address
    )
  end
end

# app/models/security_log.rb
class SecurityLog < ApplicationRecord
  belongs_to :user, optional: true
  
  validates :action, presence: true
  validates :resource_type, presence: true
  validates :ip_address, presence: true
  
  scope :recent, -> { order(created_at: :desc) }
  scope :for_user, ->(user) { where(user: user) }
  scope :for_action, ->(action) { where(action: action) }
  
  def self.suspicious_activity
    where(action: ['failed_login', 'unauthorized_access', 'rate_limit_exceeded'])
      .where('created_at > ?', 1.hour.ago)
  end
end
```

## 🌐 HTTPセキュリティ

### 1. セキュリティヘッダー

#### ✅ セキュリティヘッダーの設定
```ruby
# config/application.rb
class Application < Rails::Application
  # セキュリティヘッダーの設定
  config.force_ssl = Rails.env.production?
  
  # HSTS (HTTP Strict Transport Security)
  config.ssl_options = {
    hsts: {
      expires: 1.year,
      subdomains: true,
      preload: true
    }
  }
end

# app/controllers/application_controller.rb
class ApplicationController < ActionController::Base
  before_action :set_security_headers
  
  private
  
  def set_security_headers
    # X-Content-Type-Options
    response.headers['X-Content-Type-Options'] = 'nosniff'
    
    # X-Frame-Options
    response.headers['X-Frame-Options'] = 'DENY'
    
    # X-XSS-Protection
    response.headers['X-XSS-Protection'] = '1; mode=block'
    
    # Referrer Policy
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    
    # Content Security Policy
    response.headers['Content-Security-Policy'] = content_security_policy
  end
  
  def content_security_policy
    policy = []
    policy << "default-src 'self'"
    policy << "script-src 'self' 'unsafe-inline'"  # Stimulusのため
    policy << "style-src 'self' 'unsafe-inline'"   # TailwindCSSのため
    policy << "img-src 'self' data: https:"
    policy << "font-src 'self'"
    policy << "connect-src 'self'"
    policy << "frame-ancestors 'none'"
    policy.join('; ')
  end
end
```

### 2. SSL/TLS設定

#### ✅ 本番環境でのSSL強制
```ruby
# config/environments/production.rb
Rails.application.configure do
  # SSL強制
  config.force_ssl = true
  
  # セキュアクッキー
  config.session_store :cookie_store, 
                       key: '_app_session',
                       secure: true,
                       httponly: true,
                       same_site: :strict
end

# config/initializers/session_store.rb
Rails.application.config.session_store :cookie_store,
  key: '_review_system_session',
  secure: Rails.env.production?,
  httponly: true,
  same_site: :strict,
  expire_after: 2.hours
```

## 🚨 セキュリティ監視・インシデント対応

### 1. 異常検知

#### ✅ セキュリティ監視システム
```ruby
# app/services/security_monitor.rb
class SecurityMonitor
  def self.check_suspicious_activity
    # 短時間での大量ログイン試行
    failed_logins = SecurityLog.where(action: 'failed_login')
                              .where('created_at > ?', 10.minutes.ago)
                              .group(:ip_address)
                              .having('COUNT(*) > 10')
    
    failed_logins.each do |ip, count|
      alert_security_team("Suspicious login attempts from #{ip}: #{count} attempts")
    end
    
    # 異常なレビュー投稿パターン
    bulk_reviews = Review.where('created_at > ?', 1.hour.ago)
                        .group(:user_id)
                        .having('COUNT(*) > 5')
    
    bulk_reviews.each do |user_id, count|
      alert_security_team("Bulk review posting detected: User #{user_id}, #{count} reviews")
    end
  end
  
  def self.alert_security_team(message)
    Rails.logger.error "[SECURITY ALERT] #{message}"
    
    # 本番環境では適切な通知システムに送信
    if Rails.env.production?
      # Slack通知、メール通知等
      SecurityNotifier.alert(message)
    end
  end
end

# app/jobs/security_monitoring_job.rb
class SecurityMonitoringJob < ApplicationJob
  queue_as :default
  
  def perform
    SecurityMonitor.check_suspicious_activity
  end
end
```

### 2. セキュリティテスト

#### ✅ セキュリティ関連のテスト
```ruby
# spec/security/authentication_security_spec.rb
require 'rails_helper'

RSpec.describe 'Authentication Security', type: :request do
  describe 'password security' do
    it 'rejects weak passwords' do
      weak_passwords = ['123456', 'password', 'qwerty', 'abc123']
      
      weak_passwords.each do |weak_password|
        post '/users', params: {
          user: {
            email: 'test@example.com',
            password: weak_password,
            password_confirmation: weak_password,
            name: 'Test User'
          }
        }
        
        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.body).to include('パスワード')
      end
    end
  end
  
  describe 'session security' do
    let(:user) { create(:user) }
    
    it 'invalidates session after timeout' do
      # セッション作成
      post '/login', params: {
        session: { email: user.email, password: 'password123' }
      }
      
      # セッションタイムアウトをシミュレート
      travel 3.hours do
        get '/courses'
        expect(response).to redirect_to(login_path)
      end
    end
    
    it 'prevents session fixation' do
      # 攻撃者がセッションIDを設定
      get '/login'
      original_session_id = session.id
      
      # ログイン
      post '/login', params: {
        session: { email: user.email, password: 'password123' }
      }
      
      # セッションIDが変更されることを確認
      expect(session.id).not_to eq(original_session_id)
    end
  end
  
  describe 'CSRF protection' do
    let(:user) { create(:user) }
    let(:course) { create(:course) }
    
    before { sign_in(user) }
    
    it 'blocks requests without CSRF token' do
      # CSRFトークンなしでPOSTリクエスト
      post "/courses/#{course.id}/reviews", params: {
        review: { rating: 5, title: 'Test', content: 'Test content' }
      }, headers: { 'X-CSRF-Token' => 'invalid' }
      
      expect(response).to have_http_status(:forbidden)
    end
  end
end

# spec/security/sql_injection_spec.rb
require 'rails_helper'

RSpec.describe 'SQL Injection Protection', type: :request do
  describe 'search functionality' do
    it 'prevents SQL injection in search queries' do
      malicious_queries = [
        "'; DROP TABLE users; --",
        "' OR '1'='1",
        "' UNION SELECT * FROM users --"
      ]
      
      malicious_queries.each do |query|
        get '/courses', params: { q: query }
        
        expect(response).to have_http_status(:success)
        # データベースが破損していないことを確認
        expect(User.count).to be > 0
        expect(Course.count).to be > 0
      end
    end
  end
end
```

## 📋 セキュリティチェックリスト

### 認証・認可
- [ ] 強力なパスワード要件
- [ ] セッションタイムアウト設定
- [ ] セッション固定攻撃対策
- [ ] レート制限実装
- [ ] 適切な認可チェック

### インジェクション対策
- [ ] SQLインジェクション対策
- [ ] XSS対策（出力エスケープ）
- [ ] CSRF保護
- [ ] コマンドインジェクション対策

### データ保護
- [ ] 個人情報暗号化
- [ ] ログのサニタイゼーション
- [ ] セキュアなデータ削除
- [ ] アクセスログ記録

### インフラ・通信
- [ ] SSL/TLS強制
- [ ] セキュリティヘッダー設定
- [ ] セキュアクッキー設定
- [ ] ファイアウォール設定

### 監視・対応
- [ ] セキュリティログ記録
- [ ] 異常検知システム
- [ ] インシデント対応手順
- [ ] 定期的なセキュリティテスト

---

**最終更新**: 2024年10月27日  
**セキュリティレベル**: 本番運用対応  
**次回レビュー**: Week 8完了時

> 🔒 包括的なセキュリティ対策で、安全で信頼できるシステムを構築しましょう！
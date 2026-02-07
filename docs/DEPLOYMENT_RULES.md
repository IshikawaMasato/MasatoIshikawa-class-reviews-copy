# 🚀 デプロイ・運用ルール

> **安全で確実なデプロイ**: 本番環境への安全なデプロイと継続的運用管理

## 🎯 デプロイの基本方針

### デプロイ目標
- **ゼロダウンタイムデプロイ**: サービス停止なし
- **ロールバック可能**: 問題発生時の迅速な復旧
- **自動化**: 手動作業の最小化
- **監視**: デプロイ後の継続的監視

### 環境構成
- **Development**: ローカル開発環境
- **Test**: CI/CDテスト環境
- **Staging**: 本番同等のテスト環境
- **Production**: 本番環境

## 🏗️ 環境構築・設定

### 1. 環境変数管理

#### ✅ Rails Credentials活用
```bash
# 本番環境用credentials編集
EDITOR=nano rails credentials:edit --environment production

# 例: config/credentials/production.yml.enc
secret_key_base: xxx
database:
  username: xxx
  password: xxx
  host: xxx
smtp:
  username: xxx
  password: xxx
external_services:
  redis_url: xxx
```

#### ✅ 環境別設定ファイル
```ruby
# config/environments/production.rb
Rails.application.configure do
  # 基本設定
  config.cache_classes = true
  config.eager_load = true
  config.consider_all_requests_local = false
  config.public_file_server.enabled = ENV['RAILS_SERVE_STATIC_FILES'].present?
  
  # アセット設定
  config.assets.compile = false
  config.assets.digest = true
  
  # ログ設定
  config.log_level = :info
  config.log_tags = [:request_id]
  
  # キャッシュ設定
  config.cache_store = :redis_cache_store, {
    url: Rails.application.credentials.external_services[:redis_url],
    namespace: 'review_system_prod'
  }
  
  # セッション設定
  config.session_store :redis_session_store, {
    redis: {
      url: Rails.application.credentials.external_services[:redis_url],
      namespace: 'review_system_sessions'
    },
    key: '_review_system_session',
    expire_after: 2.hours,
    secure: true,
    httponly: true,
    same_site: :strict
  }
  
  # SSL強制
  config.force_ssl = true
  
  # 例外通知
  config.consider_all_requests_local = false
  config.action_controller.perform_caching = true
  
  # メール設定
  config.action_mailer.delivery_method = :smtp
  config.action_mailer.smtp_settings = {
    address: 'smtp.gmail.com',
    port: 587,
    domain: 'example.com',
    user_name: Rails.application.credentials.smtp[:username],
    password: Rails.application.credentials.smtp[:password],
    authentication: 'plain',
    enable_starttls_auto: true
  }
end

# config/environments/staging.rb
Rails.application.configure do
  # 本番環境と同じ設定をベースに
  config.load_defaults 8.0
  
  # ステージング固有の設定
  config.consider_all_requests_local = true  # デバッグ用
  config.log_level = :debug
  
  # 外部サービスは別インスタンス使用
  config.cache_store = :redis_cache_store, {
    url: Rails.application.credentials.external_services[:redis_url_staging],
    namespace: 'review_system_staging'
  }
end
```

### 2. データベース設定

#### ✅ 本番データベース設定
```yaml
# config/database.yml
production:
  adapter: postgresql
  encoding: unicode
  database: <%= Rails.application.credentials.database[:name] %>
  username: <%= Rails.application.credentials.database[:username] %>
  password: <%= Rails.application.credentials.database[:password] %>
  host: <%= Rails.application.credentials.database[:host] %>
  port: 5432
  pool: <%= ENV.fetch("RAILS_MAX_THREADS") { 20 } %>
  timeout: 5000
  # 接続プール設定
  checkout_timeout: 5
  reaping_frequency: 10
  # SSL設定
  sslmode: require

staging:
  adapter: postgresql
  encoding: unicode
  database: review_system_staging
  username: <%= Rails.application.credentials.database_staging[:username] %>
  password: <%= Rails.application.credentials.database_staging[:password] %>
  host: <%= Rails.application.credentials.database_staging[:host] %>
  port: 5432
  pool: 10
```

#### ✅ マイグレーション管理
```ruby
# lib/tasks/deployment.rake
namespace :deployment do
  desc "Safe database migration for production"
  task :migrate_safe => :environment do
    puts "🔍 Checking for pending migrations..."
    
    if ActiveRecord::Base.connection.migration_context.needs_migration?
      puts "⚠️  Found pending migrations:"
      ActiveRecord::Base.connection.migration_context.migrations.each do |migration|
        puts "  - #{migration.filename}"
      end
      
      print "Continue with migration? (y/N): "
      answer = STDIN.gets.chomp.downcase
      
      if answer == 'y'
        puts "🚀 Running migrations..."
        Rake::Task['db:migrate'].invoke
        puts "✅ Migrations completed successfully"
      else
        puts "❌ Migration cancelled"
        exit 1
      end
    else
      puts "✅ No pending migrations"
    end
  end
  
  desc "Rollback last migration safely"
  task :rollback_safe => :environment do
    puts "⚠️  This will rollback the last migration"
    print "Continue? (y/N): "
    answer = STDIN.gets.chomp.downcase
    
    if answer == 'y'
      Rake::Task['db:rollback'].invoke
      puts "✅ Rollback completed"
    else
      puts "❌ Rollback cancelled"
    end
  end
end
```

## 🔄 CI/CDパイプライン

### 1. GitHub Actions設定

#### ✅ 包括的なCI/CDパイプライン
```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

env:
  RUBY_VERSION: 3.3
  NODE_VERSION: 18
  POSTGRES_PASSWORD: postgres

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: ${{ env.POSTGRES_PASSWORD }}
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
      
      - name: Set up Ruby
        uses: ruby/setup-ruby@v1
        with:
          ruby-version: ${{ env.RUBY_VERSION }}
          bundler-cache: true
      
      - name: Set up Node.js
        uses: actions/setup-node@v3
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
      
      - name: Install JavaScript dependencies
        run: npm ci
      
      - name: Setup test database
        env:
          DATABASE_URL: postgres://postgres:${{ env.POSTGRES_PASSWORD }}@localhost:5432/test
          RAILS_ENV: test
        run: |
          bin/rails db:create
          bin/rails db:migrate
      
      - name: Run RuboCop
        run: bundle exec rubocop
      
      - name: Run RSpec tests
        env:
          DATABASE_URL: postgres://postgres:${{ env.POSTGRES_PASSWORD }}@localhost:5432/test
          RAILS_ENV: test
          COVERAGE: true
        run: |
          bundle exec rspec
      
      - name: Run ESLint
        run: npm run lint:js
      
      - name: Install Playwright
        run: npx playwright install --with-deps
      
      - name: Run E2E tests
        env:
          DATABASE_URL: postgres://postgres:${{ env.POSTGRES_PASSWORD }}@localhost:5432/test
          RAILS_ENV: test
        run: |
          bin/rails server -d -e test
          npm run test:e2e
      
      - name: Upload test artifacts
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: test-results
          path: |
            coverage/
            playwright-report/
            tmp/screenshots/

  security-scan:
    runs-on: ubuntu-latest
    needs: test
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
      
      - name: Set up Ruby
        uses: ruby/setup-ruby@v1
        with:
          ruby-version: ${{ env.RUBY_VERSION }}
          bundler-cache: true
      
      - name: Run Brakeman security scan
        run: |
          bundle exec brakeman --format json --output brakeman-report.json
          bundle exec brakeman --format table
      
      - name: Run bundle audit
        run: |
          bundle exec bundle audit --update
          bundle exec bundle audit

  deploy-staging:
    runs-on: ubuntu-latest
    needs: [test, security-scan]
    if: github.ref == 'refs/heads/develop'
    
    environment:
      name: staging
      url: https://staging.review-system.example.com
    
    steps:
      - name: Deploy to staging
        uses: ./.github/actions/deploy
        with:
          environment: staging
          deploy-key: ${{ secrets.STAGING_DEPLOY_KEY }}
          server-host: ${{ secrets.STAGING_HOST }}

  deploy-production:
    runs-on: ubuntu-latest
    needs: [test, security-scan]
    if: github.ref == 'refs/heads/main'
    
    environment:
      name: production
      url: https://review-system.example.com
    
    steps:
      - name: Deploy to production
        uses: ./.github/actions/deploy
        with:
          environment: production
          deploy-key: ${{ secrets.PRODUCTION_DEPLOY_KEY }}
          server-host: ${{ secrets.PRODUCTION_HOST }}
      
      - name: Notify deployment
        uses: ./.github/actions/notify-deployment
        with:
          slack-webhook: ${{ secrets.SLACK_WEBHOOK }}
          status: success
```

### 2. カスタムデプロイアクション

#### ✅ 再利用可能なデプロイアクション
```yaml
# .github/actions/deploy/action.yml
name: 'Deploy Application'
description: 'Deploy Rails application to server'

inputs:
  environment:
    description: 'Target environment (staging/production)'
    required: true
  deploy-key:
    description: 'SSH private key for deployment'
    required: true
  server-host:
    description: 'Server hostname'
    required: true

runs:
  using: 'composite'
  steps:
    - name: Setup SSH
      shell: bash
      run: |
        mkdir -p ~/.ssh
        echo "${{ inputs.deploy-key }}" > ~/.ssh/deploy_key
        chmod 600 ~/.ssh/deploy_key
        ssh-keyscan -H ${{ inputs.server-host }} >> ~/.ssh/known_hosts
    
    - name: Deploy application
      shell: bash
      run: |
        ssh -i ~/.ssh/deploy_key deploy@${{ inputs.server-host }} << 'EOF'
          cd /var/www/review-system
          
          # バックアップ作成
          sudo -u postgres pg_dump review_system_${{ inputs.environment }} > backup_$(date +%Y%m%d_%H%M%S).sql
          
          # コード更新
          git fetch origin
          git checkout ${{ github.sha }}
          
          # 依存関係更新
          bundle install --deployment --without development test
          npm ci --production
          
          # アセットコンパイル
          RAILS_ENV=${{ inputs.environment }} bundle exec rails assets:precompile
          
          # データベースマイグレーション
          RAILS_ENV=${{ inputs.environment }} bundle exec rails deployment:migrate_safe
          
          # サーバー再起動
          sudo systemctl restart review-system-${{ inputs.environment }}
          
          # ヘルスチェック
          sleep 10
          curl -f http://localhost:3000/health || exit 1
          
          echo "✅ Deployment completed successfully"
        EOF
    
    - name: Cleanup
      shell: bash
      if: always()
      run: rm -f ~/.ssh/deploy_key
```

## 🖥️ サーバー環境設定

### 1. Nginx設定

#### ✅ 本番用Nginx設定
```nginx
# /etc/nginx/sites-available/review-system
upstream review_system {
    server localhost:3000;
    # ロードバランシング用（複数サーバー時）
    # server localhost:3001;
    # server localhost:3002;
}

server {
    listen 80;
    server_name review-system.example.com;
    
    # HTTPからHTTPSへリダイレクト
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name review-system.example.com;
    
    # SSL証明書設定
    ssl_certificate /etc/letsencrypt/live/review-system.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/review-system.example.com/privkey.pem;
    
    # SSL設定
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # セキュリティヘッダー
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    
    # アプリケーションルート
    root /var/www/review-system/public;
    
    # ログ設定
    access_log /var/log/nginx/review-system.access.log;
    error_log /var/log/nginx/review-system.error.log;
    
    # アセットファイルの配信
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header X-Content-Type-Options nosniff;
        
        # Gzip圧縮
        gzip on;
        gzip_vary on;
        gzip_types text/css application/javascript image/svg+xml;
    }
    
    # アプリケーションへのプロキシ
    location / {
        try_files $uri @app;
    }
    
    location @app {
        proxy_pass http://review_system;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        
        # タイムアウト設定
        proxy_connect_timeout 5s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # バッファ設定
        proxy_buffer_size 4k;
        proxy_buffers 8 4k;
        proxy_busy_buffers_size 8k;
    }
    
    # ヘルスチェックエンドポイント
    location /health {
        access_log off;
        proxy_pass http://review_system;
        proxy_set_header Host $host;
    }
    
    # ログの除外
    location = /favicon.ico {
        access_log off;
        log_not_found off;
    }
    
    location = /robots.txt {
        access_log off;
        log_not_found off;
    }
}
```

### 2. Systemd設定

#### ✅ アプリケーションサービス設定
```ini
# /etc/systemd/system/review-system.service
[Unit]
Description=Review System Rails Application
After=network.target postgresql.service redis.service
Requires=postgresql.service redis.service

[Service]
Type=simple
User=deploy
Group=deploy
WorkingDirectory=/var/www/review-system
Environment=RAILS_ENV=production
Environment=RAILS_LOG_TO_STDOUT=1
Environment=PORT=3000

# アプリケーション起動コマンド
ExecStart=/home/deploy/.rbenv/shims/bundle exec puma -C config/puma.rb
ExecReload=/bin/kill -USR1 $MAINPID
ExecStop=/bin/kill -TERM $MAINPID

# プロセス管理
PIDFile=/var/www/review-system/tmp/pids/puma.pid
Restart=always
RestartSec=10
StartLimitInterval=5min
StartLimitBurst=3

# セキュリティ設定
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/var/www/review-system

# リソース制限
MemoryLimit=1G
CPUQuota=200%

# ログ設定
StandardOutput=journal
StandardError=journal
SyslogIdentifier=review-system

[Install]
WantedBy=multi-user.target
```

### 3. バックアップ・復旧システム

#### ✅ 自動バックアップスクリプト
```bash
#!/bin/bash
# /usr/local/bin/backup-review-system.sh

set -euo pipefail

# 設定
BACKUP_DIR="/var/backups/review-system"
DB_NAME="review_system_production"
DB_USER="postgres"
APP_DIR="/var/www/review-system"
RETENTION_DAYS=30

# バックアップディレクトリ作成
mkdir -p "$BACKUP_DIR"

# タイムスタンプ
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "🔄 Starting backup at $(date)"

# データベースバックアップ
echo "📊 Backing up database..."
sudo -u postgres pg_dump "$DB_NAME" | gzip > "$BACKUP_DIR/db_${TIMESTAMP}.sql.gz"

# アプリケーションファイルバックアップ
echo "📁 Backing up application files..."
tar -czf "$BACKUP_DIR/app_${TIMESTAMP}.tar.gz" \
    -C "$(dirname "$APP_DIR")" \
    --exclude='tmp/cache' \
    --exclude='log' \
    --exclude='node_modules' \
    --exclude='.git' \
    "$(basename "$APP_DIR")"

# 古いバックアップの削除
echo "🧹 Cleaning up old backups..."
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +$RETENTION_DAYS -delete

# バックアップサイズ確認
BACKUP_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
echo "✅ Backup completed. Total size: $BACKUP_SIZE"

# S3にアップロード（オプション）
if command -v aws &> /dev/null; then
    echo "☁️  Uploading to S3..."
    aws s3 cp "$BACKUP_DIR/db_${TIMESTAMP}.sql.gz" "s3://review-system-backups/database/"
    aws s3 cp "$BACKUP_DIR/app_${TIMESTAMP}.tar.gz" "s3://review-system-backups/application/"
fi

echo "🎉 Backup process completed at $(date)"
```

```bash
# Crontab設定
# crontab -e
# 毎日午前2時にバックアップ実行
0 2 * * * /usr/local/bin/backup-review-system.sh >> /var/log/backup-review-system.log 2>&1

# 毎週日曜日午前3時にログローテーション
0 3 * * 0 /usr/sbin/logrotate /etc/logrotate.d/review-system
```

## 📊 監視・ログ管理

### 1. アプリケーション監視

#### ✅ ヘルスチェック機能
```ruby
# app/controllers/health_controller.rb
class HealthController < ApplicationController
  def show
    health_status = {
      status: 'ok',
      timestamp: Time.current.iso8601,
      version: Rails.application.config.version,
      environment: Rails.env,
      checks: perform_health_checks
    }
    
    overall_status = health_status[:checks].all? { |_, status| status[:status] == 'ok' }
    
    status_code = overall_status ? :ok : :service_unavailable
    
    render json: health_status, status: status_code
  end
  
  private
  
  def perform_health_checks
    {
      database: check_database,
      redis: check_redis,
      disk_space: check_disk_space,
      memory: check_memory
    }
  end
  
  def check_database
    ActiveRecord::Base.connection.execute('SELECT 1')
    { status: 'ok', response_time: measure_time { User.count } }
  rescue => e
    { status: 'error', error: e.message }
  end
  
  def check_redis
    Rails.cache.write('health_check', 'ok', expires_in: 1.minute)
    Rails.cache.read('health_check')
    { status: 'ok' }
  rescue => e
    { status: 'error', error: e.message }
  end
  
  def check_disk_space
    disk_usage = `df -h / | tail -1 | awk '{print $5}' | sed 's/%//'`.to_i
    
    if disk_usage > 90
      { status: 'error', usage: "#{disk_usage}%" }
    elsif disk_usage > 80
      { status: 'warning', usage: "#{disk_usage}%" }
    else
      { status: 'ok', usage: "#{disk_usage}%" }
    end
  end
  
  def check_memory
    memory_info = `free -m | grep Mem`
    total, used = memory_info.split[1, 2].map(&:to_i)
    usage_percent = (used.to_f / total * 100).round(1)
    
    if usage_percent > 90
      { status: 'error', usage: "#{usage_percent}%" }
    elsif usage_percent > 80
      { status: 'warning', usage: "#{usage_percent}%" }
    else
      { status: 'ok', usage: "#{usage_percent}%" }
    end
  end
  
  def measure_time
    start_time = Time.current
    yield
    ((Time.current - start_time) * 1000).round(2)
  end
end
```

### 2. ログ管理

#### ✅ 構造化ログ設定
```ruby
# config/initializers/logging.rb
Rails.application.configure do
  # JSON形式ログ（本番環境）
  if Rails.env.production?
    config.logger = ActiveSupport::Logger.new(STDOUT)
    config.log_formatter = JsonLogFormatter.new
  end
  
  # セキュリティログ
  config.after_initialize do
    Rails.logger.extend(SecurityLogger)
  end
end

# lib/json_log_formatter.rb
class JsonLogFormatter < Logger::Formatter
  def call(severity, time, progname, msg)
    log_entry = {
      timestamp: time.iso8601,
      level: severity,
      message: msg,
      pid: Process.pid,
      thread: Thread.current.object_id,
      hostname: Socket.gethostname
    }
    
    # 構造化データの追加
    if msg.is_a?(Hash)
      log_entry.merge!(msg)
    end
    
    "#{log_entry.to_json}\n"
  end
end

# lib/security_logger.rb
module SecurityLogger
  def security_event(event_type, details = {})
    security_log = {
      event_type: event_type,
      user_id: Current.user&.id,
      ip_address: Current.ip_address,
      user_agent: Current.user_agent,
      details: details,
      severity: 'SECURITY'
    }
    
    warn(security_log)
  end
end
```

### 3. エラー追跡

#### ✅ 例外監視システム
```ruby
# config/initializers/error_tracking.rb
if Rails.env.production?
  Rails.application.config.middleware.use ExceptionNotifier::Rack,
    email: {
      email_prefix: '[Review System ERROR] ',
      sender_address: %{"Review System" <no-reply@review-system.example.com>},
      exception_recipients: %w{admin@review-system.example.com}
    },
    slack: {
      webhook_url: Rails.application.credentials.slack_webhook_url,
      channel: '#alerts',
      username: 'Review System Bot'
    }
end

# app/controllers/application_controller.rb
class ApplicationController < ActionController::Base
  rescue_from StandardError, with: :handle_exception if Rails.env.production?
  
  private
  
  def handle_exception(exception)
    # ログ記録
    Rails.logger.error({
      exception: exception.class.name,
      message: exception.message,
      backtrace: exception.backtrace.first(10),
      user_id: current_user&.id,
      request_id: request.uuid,
      url: request.url,
      params: params.except(:password, :password_confirmation)
    })
    
    # ユーザーにはエラーページを表示
    render 'shared/error', status: :internal_server_error
  end
end
```

## 📋 デプロイチェックリスト

### デプロイ前確認
- [ ] 全テストが通過
- [ ] セキュリティスキャン完了
- [ ] データベースマイグレーション確認
- [ ] 環境変数・設定確認
- [ ] バックアップ作成

### デプロイ実行
- [ ] ステージング環境での動作確認
- [ ] 本番環境へのデプロイ
- [ ] ヘルスチェック実行
- [ ] ログ監視開始
- [ ] パフォーマンス確認

### デプロイ後確認
- [ ] 主要機能の動作確認
- [ ] エラーログ監視
- [ ] レスポンス時間確認
- [ ] セキュリティチェック
- [ ] 利用者への通知

### 緊急時対応
- [ ] ロールバック手順確認
- [ ] 監視アラート設定
- [ ] エスカレーション手順
- [ ] 連絡体制確認

---

**最終更新**: 2024年10月27日  
**対象環境**: Production/Staging  
**次回レビュー**: 初回デプロイ後

> 🚀 安全で確実なデプロイプロセスで、高品質なサービスを継続的に提供しましょう！
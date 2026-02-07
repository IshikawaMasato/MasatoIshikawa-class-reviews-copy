class User < ApplicationRecord
  has_secure_password

  # アソシエーション
  has_many :reviews, dependent: :destroy
  has_many :review_reactions, dependent: :destroy
  has_many :reviewed_courses, through: :reviews, source: :course

  # バリデーション
  validates :email, presence: true,
                   uniqueness: { case_sensitive: false },
                   format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :name, presence: true, length: { minimum: 1, maximum: 50 }
  validates :student_id, uniqueness: true, allow_blank: true,
                        format: { with: /\A[A-Za-z0-9]+\z/, message: "は英数字のみ使用できます" },
                        length: { minimum: 4, maximum: 20 }
  validates :password, length: { minimum: 8 }, on: :create
  validates :password, confirmation: true, on: :create
  validate :password_strength, on: :create

  # スコープ
  scope :active, -> { where(active: true) }
  scope :recent, -> { order(created_at: :desc) }
  scope :by_email, ->(email) { where("email ILIKE ?", "%#{email}%") if email.present? }

  # コールバック
  before_save :downcase_email

  # インスタンスメソッド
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
    reviews.average(:rating)&.round(1) || 0
  end

  def helpful_reactions_received
    review_reactions.joins(:review)
                   .where(review_reactions: { reaction_type: "helpful" })
                   .where(reviews: { user_id: id })
                   .count
  end

  def display_name
    name.presence || "ユーザー#{id}"
  end

  # セキュリティ・プライバシー用
  def to_s
    "User##{id}"
  end

  def inspect
    "#<User id: #{id}, email: [FILTERED], name: [FILTERED]>"
  end

  private

  def downcase_email
    self.email = email.downcase if email.present?
  end

  def password_strength
    return unless password.present?

    errors.add(:password, "は英数字を含む必要があります") unless password.match?(/\A(?=.*[a-zA-Z])(?=.*\d)/)
    errors.add(:password, "に記号を含めることを推奨します") unless password.match?(/[!@#$%^&*(),.?":{}|<>]/)
    errors.add(:password, "に連続する文字は使用できません") if password.match?(/(.)\1{2,}/)

    # よくあるパスワードをチェック
    common_passwords = %w[password 123456 qwerty admin user guest test]
    if common_passwords.any? { |common| password.downcase.include?(common) }
      errors.add(:password, "は一般的すぎるパスワードです")
    end
  end
end

class Course < ApplicationRecord
  # アソシエーション
  has_many :reviews, dependent: :destroy
  has_many :review_reactions, through: :reviews
  has_many :reviewers, through: :reviews, source: :user

  # バリデーション
  validates :code, presence: true, uniqueness: { case_sensitive: false }
  validates :name, presence: true, length: { minimum: 1, maximum: 200 }
  validates :instructor, presence: true, length: { minimum: 1, maximum: 100 }
  validates :department, length: { maximum: 100 }, allow_blank: true
  validates :semester, inclusion: { in: %w[前期 後期 通年 集中 その他] }, allow_blank: true
  validates :year, numericality: { greater_than: 2000, less_than_or_equal_to: -> { Date.current.year + 5 } }, allow_blank: true
  validates :credits, numericality: { greater_than: 0, less_than_or_equal_to: 10 }, allow_blank: true
  validates :description, length: { maximum: 2000 }, allow_blank: true

  # スコープ
  scope :by_department, ->(dept) { where(department: dept) if dept.present? }
  scope :by_semester, ->(sem) { where(semester: sem) if sem.present? }
  scope :by_year, ->(year) { where(year: year) if year.present? }
  scope :by_instructor, ->(instructor) { where("instructor ILIKE ?", "%#{instructor}%") if instructor.present? }
  scope :search_by_name, ->(name) { where("name ILIKE ?", "%#{name}%") if name.present? }
  scope :search_by_code, ->(code) { where("code ILIKE ?", "%#{code}%") if code.present? }
  scope :with_reviews, -> { joins(:reviews).distinct }
  scope :popular, -> { joins(:reviews).group("courses.id").order("COUNT(reviews.id) DESC") }

  # コールバック
  before_save :normalize_code

  # インスタンスメソッド
  def average_rating
    return 0 if reviews.published.empty?
    reviews.published.average(:rating)&.round(1) || 0
  end

  def average_difficulty
    return 0 if reviews.published.empty?
    reviews.published.where.not(difficulty: nil).average(:difficulty)&.round(1) || 0
  end

  def average_workload
    return 0 if reviews.published.empty?
    reviews.published.where.not(workload: nil).average(:workload)&.round(1) || 0
  end

  def reviews_count
    reviews.published.count
  end

  def rating_distribution
    return {} if reviews.published.empty?
    reviews.published.group(:rating).count
  end

  def recent_reviews(limit = 5)
    reviews.published.includes(:user).order(created_at: :desc).limit(limit)
  end

  def display_semester_year
    if semester.present? && year.present?
      "#{year}年#{semester}"
    elsif year.present?
      "#{year}年"
    elsif semester.present?
      semester
    else
      "未設定"
    end
  end

  def full_name
    "#{code} #{name}"
  end

  def has_review_by?(user)
    return false unless user
    reviews.exists?(user: user)
  end

  private

  def normalize_code
    self.code = code.upcase.strip if code.present?
  end
end

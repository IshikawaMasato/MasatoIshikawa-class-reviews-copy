class Review < ApplicationRecord
  # アソシエーション
  belongs_to :user
  belongs_to :course
  has_many :review_reactions, dependent: :destroy
  has_many :helpful_reactions, -> { where(reaction_type: "helpful") }, class_name: "ReviewReaction"
  has_many :not_helpful_reactions, -> { where(reaction_type: "not_helpful") }, class_name: "ReviewReaction"

  # バリデーション
  validates :rating, presence: true, inclusion: { in: 1..5 }
  validates :difficulty, inclusion: { in: 1..5 }, allow_blank: true
  validates :workload, inclusion: { in: 1..5 }, allow_blank: true
  validates :title, presence: true, length: { minimum: 1, maximum: 100 }
  validates :content, presence: true, length: { minimum: 10, maximum: 2000 }
  validates :exam_info, length: { maximum: 1000 }, allow_blank: true
  validates :tips, length: { maximum: 1000 }, allow_blank: true
  validates :semester_taken, inclusion: { in: %w[前期 後期 通年 集中 その他] }, allow_blank: true
  validates :year_taken, numericality: { greater_than: 2000, less_than_or_equal_to: -> { Date.current.year } }, allow_blank: true
  validates :user_id, uniqueness: { scope: :course_id, message: "は既にこの授業をレビュー済みです" }

  # スコープ
  scope :published, -> { where(published: true) }
  scope :recent, -> { order(created_at: :desc) }
  scope :by_rating, ->(rating) { where(rating: rating) if rating.present? }
  scope :by_semester, ->(semester) { where(semester_taken: semester) if semester.present? }
  scope :by_year, ->(year) { where(year_taken: year) if year.present? }
  scope :with_attendance_required, -> { where(attendance_required: true) }
  scope :helpful, -> { joins(:helpful_reactions).group("reviews.id").order("COUNT(review_reactions.id) DESC") }

  # バリデーション
  validate :reasonable_rating_combination

  # インスタンスメソッド
  def helpful_count
    helpful_reactions.count
  end

  def not_helpful_count
    not_helpful_reactions.count
  end

  def helpfulness_score
    helpful = helpful_count
    not_helpful = not_helpful_count
    total = helpful + not_helpful

    return 0 if total == 0
    (helpful.to_f / total * 100).round(1)
  end

  def reaction_by_user(user)
    return nil unless user
    review_reactions.find_by(user: user)
  end

  def has_reaction_by?(user, reaction_type)
    return false unless user
    review_reactions.exists?(user: user, reaction_type: reaction_type)
  end

  def display_semester_taken
    if semester_taken.present? && year_taken.present?
      "#{year_taken}年#{semester_taken}"
    elsif year_taken.present?
      "#{year_taken}年"
    elsif semester_taken.present?
      semester_taken
    else
      "未記入"
    end
  end

  def anonymized_reviewer_name
    "レビュアー#{user_id}"
  end

  def rating_stars
    "★" * rating + "☆" * (5 - rating)
  end

  def difficulty_label
    case difficulty
    when 1 then "とても易しい"
    when 2 then "易しい"
    when 3 then "普通"
    when 4 then "難しい"
    when 5 then "とても難しい"
    else "未評価"
    end
  end

  def workload_label
    case workload
    when 1 then "とても軽い"
    when 2 then "軽い"
    when 3 then "普通"
    when 4 then "重い"
    when 5 then "とても重い"
    else "未評価"
    end
  end

  def attendance_status
    case attendance_required
    when true then "出席必須"
    when false then "出席不要"
    else "不明"
    end
  end

  private

  def reasonable_rating_combination
    return unless rating.present? && difficulty.present?

    # 極端に矛盾する組み合わせをチェック
    if rating >= 4 && difficulty >= 4
      # 高評価かつ高難易度は問題なし
    elsif rating <= 2 && difficulty <= 2
      # 低評価かつ低難易度も問題なし
    elsif rating >= 4 && difficulty == 1
      # 高評価だがとても簡単 - 警告のみ
    elsif rating <= 2 && difficulty == 5
      # 低評価でとても難しい - 警告のみ
    end
  end
end

class ReviewReaction < ApplicationRecord
  # アソシエーション
  belongs_to :user
  belongs_to :review

  # バリデーション
  validates :reaction_type, presence: true, inclusion: { in: %w[helpful not_helpful] }
  validates :user_id, uniqueness: { scope: :review_id, message: "は既にこのレビューに反応済みです" }

  # バリデーション - 自分のレビューには反応できない
  validate :cannot_react_to_own_review

  # スコープ
  scope :helpful, -> { where(reaction_type: "helpful") }
  scope :not_helpful, -> { where(reaction_type: "not_helpful") }
  scope :recent, -> { order(created_at: :desc) }
  scope :by_user, ->(user) { where(user: user) if user.present? }
  scope :by_review, ->(review) { where(review: review) if review.present? }

  # クラスメソッド
  def self.reaction_types
    %w[helpful not_helpful]
  end

  def self.toggle_reaction(user, review, reaction_type)
    return false unless user && review && reaction_types.include?(reaction_type)
    return false if user == review.user # 自分のレビューには反応不可

    transaction do
      # 既存の反応を削除
      existing = find_by(user: user, review: review)

      if existing
        if existing.reaction_type == reaction_type
          # 同じ反応の場合は削除（取り消し）
          existing.destroy
          return { action: :removed, reaction_type: reaction_type }
        else
          # 異なる反応の場合は更新
          existing.update!(reaction_type: reaction_type)
          return { action: :updated, reaction_type: reaction_type, previous_type: existing.reaction_type_was }
        end
      else
        # 新規作成
        create!(user: user, review: review, reaction_type: reaction_type)
        return { action: :created, reaction_type: reaction_type }
      end
    end
  rescue ActiveRecord::RecordInvalid => e
    { error: e.message }
  end

  # インスタンスメソッド
  def helpful?
    reaction_type == "helpful"
  end

  def not_helpful?
    reaction_type == "not_helpful"
  end

  def display_type
    case reaction_type
    when "helpful" then "👍 役立った"
    when "not_helpful" then "👎 役立たなかった"
    else reaction_type
    end
  end

  def can_be_modified_by?(current_user)
    user == current_user
  end

  private

  def cannot_react_to_own_review
    return unless user && review

    if user == review.user
      errors.add(:user, "自分の投稿したレビューには反応できません")
    end
  end
end

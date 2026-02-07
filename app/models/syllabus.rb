class Syllabus < ApplicationRecord
  # 将来的にCourseモデルに変更予定
  # 現在はSyllabusとして仮実装

  validates :name, presence: true
  validates :code, presence: true, uniqueness: true
  validates :instructor, presence: true

  # カテゴリ分類メソッド
  def self.determine_category(code)
    case code.to_i / 100
    when 5
      "programming"
    when 6
      "business"
    when 7
      "certification"
    when 8
      "design"
    when 9
      "advanced"
    else
      "other"
    end
  end

  def category_display_name
    case category
    when "programming"
      "プログラミング・IT技術"
    when "business"
      "ビジネス・Office"
    when "certification"
      "資格対策・選択科目"
    when "design"
      "デザイン・CG・建築"
    when "advanced"
      "高度な開発・ゲーム"
    else
      "その他"
    end
  end

  # 検索機能
  scope :search_by_name, ->(query) { where("name ILIKE ?", "%#{query}%") if query.present? }
  scope :by_category, ->(category) { where(category: category) if category.present? }
  scope :by_instructor, ->(instructor) { where("instructor ILIKE ?", "%#{instructor}%") if instructor.present? }
end

class CoursesController < ApplicationController
  before_action :set_course, only: [ :show ]

  def index
    @courses = Course.includes(:reviews, :reviewers)

    # 検索機能 - qとsearchの両方をサポート
    search_param = params[:q].presence || params[:search].presence
    if search_param.present? && search_param.strip.length > 0
      search_term = "%#{search_param.strip}%"
      @courses = @courses.where(
        "name LIKE ? OR instructor LIKE ? OR code LIKE ?",
        search_term, search_term, search_term
      )
    end

    # フィルター機能
    @courses = @courses.by_department(params[:department]) if params[:department].present?
    @courses = @courses.by_semester(params[:semester]) if params[:semester].present?
    @courses = @courses.by_year(params[:year]) if params[:year].present?

    # ソート機能
    case params[:sort]
    when "rating"
      @courses = @courses.joins(:reviews).group("courses.id").order("AVG(reviews.rating) DESC NULLS LAST")
    when "reviews_count"
      @courses = @courses.left_joins(:reviews).group("courses.id").order("COUNT(reviews.id) DESC")
    when "name"
      @courses = @courses.order(:name)
    when "code"
      @courses = @courses.order(:code)
    else
      @courses = @courses.order(:code)
    end

    # ページネーション（後でKaminariを導入予定）
    @courses = @courses.limit(20).offset((params[:page]&.to_i || 1 - 1) * 20)

    # フィルター用のオプション
    @departments = Course.distinct.pluck(:department).compact.sort
    @semesters = Course.distinct.pluck(:semester).compact.sort
    @years = Course.distinct.pluck(:year).compact.sort.reverse
  end

  def show
    @reviews = @course.reviews.published.includes(:user, :review_reactions)
                     .order(created_at: :desc)
                     .limit(10)
    @average_rating = @course.average_rating
    @average_difficulty = @course.average_difficulty
    @average_workload = @course.average_workload
    @reviews_count = @course.reviews_count
    @rating_distribution = @course.rating_distribution

    # ユーザーが既にレビューを投稿しているかチェック
    @user_has_reviewed = current_user && @course.has_review_by?(current_user)
  end

  private

  def set_course
    @course = Course.find(params[:id])
  rescue ActiveRecord::RecordNotFound
    redirect_to courses_path, alert: "授業が見つかりませんでした。"
  end
end

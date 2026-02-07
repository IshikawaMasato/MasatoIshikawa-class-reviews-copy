class ReviewsController < ApplicationController
  before_action :authenticate_user!, except: [:show]
  before_action :set_course, only: [:new, :create]
  before_action :set_review, only: [:show, :edit, :update, :destroy]
  before_action :correct_user, only: [:edit, :update, :destroy]

  # GET /reviews/:id
  def show
    # @review は set_review で設定
  end

  # GET /courses/:course_id/reviews/new
  def new
    @review = @course.reviews.new
  end

  # POST /courses/:course_id/reviews
  def create
    @review = @course.reviews.new(review_params)
    @review.user = current_user
    if @review.save
      redirect_to @course, notice: 'レビューを投稿しました。'
    else
      Rails.logger.debug "Review validation errors: #{@review.errors.full_messages}" # デバッグログは後で削除
      respond_to do |format|
        format.html { render :new, status: :unprocessable_entity } # Fallback for non-Turbo requests
        format.turbo_stream do
          render turbo_stream: turbo_stream.replace('review_form', partial: 'form', locals: { review: @review, course: @course }), status: :unprocessable_entity
        end
      end
    end
  end

  # GET /reviews/:id/edit
  def edit
    # @review は set_review で設定
  end

  # PATCH/PUT /reviews/:id
  def update
    if @review.update(review_params)
      redirect_to @review.course, notice: 'レビューを更新しました。'
    else
      render :edit, status: :unprocessable_entity
    end
  end

  # DELETE /reviews/:id
  def destroy
    @review.destroy
    redirect_to @review.course, notice: 'レビューを削除しました。', status: :see_other
  end

  private

  def set_course
    @course = Course.find(params[:course_id])
  end

  def set_review
    @review = Review.find(params[:id])
  end

  def review_params
    params.require(:review).permit(
      :rating, :difficulty, :workload, :title, :content,
      :exam_info, :tips, :semester_taken, :year_taken, :attendance_required
    )
  end

  def correct_user
    redirect_to root_path, alert: '権限がありません。' unless @review.user == current_user
  end
end

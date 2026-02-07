class ReviewReactionsController < ApplicationController
  before_action :authenticate_user!
  before_action :set_review

  # POST /reviews/:review_id/reactions
  def create
    # 既存のリアクションがあれば削除
    existing_reaction = @review.review_reactions.find_by(user: current_user)
    existing_reaction&.destroy

    # 新しいリアクションを作成
    @reaction = @review.review_reactions.build(reaction_params)
    @reaction.user = current_user

    respond_to do |format|
      if @reaction.save
        format.html { redirect_to @review.course, notice: 'リアクションを登録しました。' }
        format.json { render json: { helpful_count: @review.helpful_count, not_helpful_count: @review.not_helpful_count }, status: :created }
        format.turbo_stream
      else
        format.html { redirect_to @review.course, alert: 'リアクションの登録に失敗しました。' }
        format.json { render json: @reaction.errors, status: :unprocessable_entity }
      end
    end
  end

  # DELETE /reviews/:review_id/reactions/:id
  def destroy
    @reaction = @review.review_reactions.find_by(id: params[:id], user: current_user)
    
    if @reaction
      @reaction.destroy
      respond_to do |format|
        format.html { redirect_to @review.course, notice: 'リアクションを削除しました。' }
        format.json { render json: { helpful_count: @review.helpful_count, not_helpful_count: @review.not_helpful_count }, status: :ok }
        format.turbo_stream
      end
    else
      respond_to do |format|
        format.html { redirect_to @review.course, alert: 'リアクションが見つかりません。' }
        format.json { head :not_found }
      end
    end
  end

  private

  def set_review
    @review = Review.find(params[:review_id])
  end

  def reaction_params
    params.require(:review_reaction).permit(:reaction_type)
  end
end

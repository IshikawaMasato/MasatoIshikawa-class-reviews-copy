class UsersController < ApplicationController
  before_action :authenticate_user!, except: [ :new, :create, :show ]
  before_action :set_user, only: [ :show, :edit, :update ]
  before_action :correct_user, only: [ :edit, :update ]

  def show
    @reviews = @user.reviews.published.includes(:course).order(created_at: :desc).limit(10)
  end

  def new
    @user = User.new
    redirect_to root_path if logged_in?
  end

  def create
    @user = User.new(user_params)

    if @user.save
      log_in(@user)
      redirect_to root_path, notice: "アカウントを作成しました。"
    else
      render :new, status: :unprocessable_entity
    end
  end

  def edit
    # 認証済み・権限チェック済み
  end

  def update
    if @user.update(user_params)
      redirect_to @user, notice: "プロフィールを更新しました。"
    else
      render :edit, status: :unprocessable_entity
    end
  end

  private

  def set_user
    @user = User.find(params[:id])
  end

  def user_params
    params.require(:user).permit(:email, :name, :student_id, :password, :password_confirmation)
  end

  def correct_user
    redirect_to root_path, alert: "権限がありません。" unless @user == current_user
  end

  def log_in(user)
    session[:user_id] = user.id
  end
end

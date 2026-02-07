class ApplicationController < ActionController::Base
  protect_from_forgery with: :exception

  before_action :current_user

  rescue_from ActiveRecord::RecordNotFound, with: :record_not_found

  private

  def record_not_found
    redirect_to root_path, alert: "お探しのページは見つかりませんでした。"
  end

  def current_user
    @current_user ||= User.find(session[:user_id]) if session[:user_id].present?
  end
  helper_method :current_user

  def logged_in?
    current_user.present?
  end
  helper_method :logged_in?

  def authenticate_user!
    unless logged_in?
      store_location
      redirect_to login_path, alert: "ログインが必要です。"
    end
  end

  def store_location
    session[:forwarding_url] = request.original_url if request.get? || request.head?
  end

  def redirect_back_or(default)
    redirect_to(session.delete(:forwarding_url) || default)
  end
end

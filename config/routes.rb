Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # Render dynamic PWA files from app/views/pwa/* (remember to link manifest in application.html.erb)
  # get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  # get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  # Defines the root path route ("/")
  root "courses#index"

  # 授業関連
  resources :courses, only: [ :index, :show ]
  resources :syllabuses, only: [ :index, :show ]

  # ユーザー認証
  get "/signup", to: "users#new"
  get "/login", to: "sessions#new"
  post "/login", to: "sessions#create"
  delete "/logout", to: "sessions#destroy"

  # ユーザー管理
  resources :users, only: [ :show, :new, :create, :edit, :update ]

  # レビュー機能
  resources :courses do
    resources :reviews, except: [:index]
  end
  resources :reviews, only: [:show, :edit, :update, :destroy] do
    resources :reactions, controller: 'review_reactions', only: [:create, :destroy]
  end
end

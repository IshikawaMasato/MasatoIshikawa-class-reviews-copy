class CreateReviewReactions < ActiveRecord::Migration[8.0]
  def change
    create_table :review_reactions do |t|
      t.references :user, null: false, foreign_key: true
      t.references :review, null: false, foreign_key: true
      t.string :reaction_type, null: false

      t.timestamps
    end

    add_index :review_reactions, [ :user_id, :review_id ], unique: true, name: 'index_review_reactions_on_user_and_review'
    add_index :review_reactions, :reaction_type
    add_index :review_reactions, [ :review_id, :reaction_type ]
  end
end

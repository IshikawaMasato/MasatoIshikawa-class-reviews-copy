class CreateUsers < ActiveRecord::Migration[8.0]
  def change
    create_table :users do |t|
      t.string :email, null: false
      t.string :password_digest, null: false
      t.string :name, null: false
      t.string :student_id
      t.boolean :active, default: true, null: false

      t.timestamps
    end

    # インデックス
    add_index :users, :email, unique: true
    add_index :users, :student_id, unique: true
    add_index :users, :active
  end
end

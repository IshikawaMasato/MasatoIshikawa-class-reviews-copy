class CreateCourses < ActiveRecord::Migration[8.0]
  def change
    create_table :courses do |t|
      t.string :code, null: false
      t.string :name, null: false
      t.string :instructor, null: false
      t.string :department
      t.string :semester
      t.integer :year
      t.integer :credits
      t.text :description

      t.timestamps
    end

    add_index :courses, :code, unique: true
    add_index :courses, :name
    add_index :courses, :instructor
    add_index :courses, :department
    add_index :courses, [ :semester, :year ]
  end
end

class CreateAgreements < ActiveRecord::Migration[7.1]
  def change
    create_table :agreements do |t|
      t.references :user, null: false, foreign_key: true, index: { unique: true }
      t.boolean :terms_conditions, null: false, default: false
      t.boolean :privacy, null: false, default: false

      t.timestamps
    end
  end
end

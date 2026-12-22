class Agreement < ApplicationRecord
  AGREEMENT_FIELDS = %i[terms_conditions privacy].freeze

  belongs_to :user

  def complete?
    terms_conditions && privacy
  end

  def accept(attrs)
    AGREEMENT_FIELDS.each do |field|
      next unless attrs.key?(field)

      self[field] = self[field] || ActiveModel::Type::Boolean.new.cast(attrs[field])
    end
    save
  end
end

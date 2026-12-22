class User < ApplicationRecord
  # Include default devise modules. Others available are:
  # :confirmable, :lockable, :timeoutable, :trackable and :omniauthable
  devise :database_authenticatable, :registerable,
         :recoverable, :rememberable, :validatable

  MINIMUM_AGE = 13
  GENDERS = %w[Male Female Other].freeze

  has_many :boards
  has_many :images
  has_many :statistics, through: :boards
  has_many :contacts
  has_one :agreement, dependent: :destroy
  has_one_attached :photo

  validates :first_name, :last_name, :date_of_birth, presence: true
  validate :old_enough, if: -> { date_of_birth.present? }
  validates :email, format: { with: /\A.*@.*\.com\z/, message: "must be a valid .com address" }
  validates :gender, presence: true, inclusion: { in: GENDERS, message: "%{value} is not a valid gender" }

  BACKGROUND_COLORS = %w[white lightgray].freeze
  SLIDE_INTERVALS = [3, 5, 10].freeze

  validates :background_color, inclusion: { in: BACKGROUND_COLORS }
  validates :slide_interval, inclusion: { in: SLIDE_INTERVALS }

  def agreements_accepted?
    agreement&.complete? || false
  end

  def full_name
    "#{first_name} #{last_name}".strip
  end

  private

  def old_enough
    return if date_of_birth <= MINIMUM_AGE.years.ago.to_date

    errors.add(:date_of_birth, "means you must be at least #{MINIMUM_AGE} years old to register")
  end
end

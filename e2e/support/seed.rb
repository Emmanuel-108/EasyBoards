Image.verify_remote_image = false

ASSET_HOST = "http://127.0.0.1:#{ENV.fetch("E2E_PORT", 3001)}"

[VlookupBoardImage, Statistic, Board, Image, Contact, Agreement, User].each(&:delete_all)

def create_user(email, first_name)
  User.create!(
    email: email, password: "password123", first_name: first_name, last_name: "Tester",
    date_of_birth: Date.new(1990, 1, 1), gender: "Other"
  )
end

user = create_user("e2e@example.com", "Eve")
user.create_agreement!(terms_conditions: true, privacy: true)
create_user("no-agreements@example.com", "Nora")

images = [
  user.images.create!(name: "Sunrise image", url: "#{ASSET_HOST}/apple-touch-icon.png"),
  user.images.create!(name: "Evening image", url: "#{ASSET_HOST}/apple-touch-icon-precomposed.png")
]

sunrise = user.boards.create!(name: "Sunrise", description: "Morning mood board")
images.each_with_index { |image, i| sunrise.vlookup_board_images.create!(image: image, position: i + 1) }

old = user.boards.create!(name: "Old Board", description: "Kept for the archive", archived: true)
old.vlookup_board_images.create!(image: images.first, position: 1)

bob = create_user("bob@example.com", "Bob")
bob.create_agreement!(terms_conditions: true, privacy: true)
bob_image = bob.images.create!(name: "Bob image", url: "#{ASSET_HOST}/apple-touch-icon-precomposed.png")
bob_board = bob.boards.create!(name: "Bob Trip", description: "Bob's board")
bob_board.vlookup_board_images.create!(image: bob_image, position: 1)
bob_archived = bob.boards.create!(name: "Bob Archived", description: "Bob's old board", archived: true)

broken = create_user("broken@example.com", "Brian")
broken.create_agreement!(terms_conditions: true, privacy: true)
corrupt = broken.boards.create!(name: "Corrupt Board", description: "Two images, one without a position")
2.times do |i|
  image = broken.images.create!(name: "Broken image #{i}", url: "#{ASSET_HOST}/broken-#{i}.png")
  corrupt.vlookup_board_images.create!(image: image)
end
corrupt.vlookup_board_images.first.update_column(:position, nil)

legacy = create_user("legacy@example.com", "Lee")
legacy.create_agreement!(terms_conditions: true, privacy: true)
legacy_board = legacy.boards.create!(name: "Legacy Board", description: "Will lose its description")
legacy_board.update_column(:description, "")

ids = {
  legacy: { boardId: legacy_board.id },
  eve: { boardId: sunrise.id, imageId: images.first.id },
  bob: { boardId: bob_board.id, archivedBoardId: bob_archived.id, imageId: bob_image.id }
}
auth_dir = File.expand_path("../.auth", __dir__)
FileUtils.mkdir_p(auth_dir)
File.write(File.join(auth_dir, "seed.json"), JSON.generate(ids))

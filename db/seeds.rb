puts "Cleaning database..."
Statistic.destroy_all
Image.verify_remote_image = false
Image.destroy_all
Board.destroy_all
User.destroy_all

puts "Creating admin user..."

admin = User.create!(
  email: "admin@email.com",
  password: "admin123",
  password_confirmation: "admin123",
  first_name: "Admin",
  last_name: "User",
  date_of_birth: Date.new(1990, 1, 1),
  gender: "Male"
)

puts "Admin user created: #{admin.email}"

puts "Creating test user..."

test_user = User.create!(
  email: "test@email.com",
  password: "123123",
  password_confirmation: "123123",
  first_name: "Test",
  last_name: "User",
  date_of_birth: Date.new(1990, 1, 1),
  gender: "Male"
)

puts "Test user created: #{test_user.email}"

puts "Creating boards..."

image_names = {
  "Morning Focus"      => "Focus",
  "Morning Workout"    => "Workout",
  "Breakfast Planning" => "Breakfast",
  "Email Triage"       => "Inbox",
  "Daily Standup"      => "Standup",
  "Study Session"      => "Study",
  "Coding Session"     => "Coding",
  "Code Review"        => "Review",
  "Lunch Break"        => "Lunch",
  "Afternoon Walk"     => "Walk",
  "Test Writing"       => "Testing",
  "Bug Fixing"         => "Bugs",
  "Design Work"        => "Design",
  "Documentation"      => "Docs",
  "Reading Time"       => "Reading",
  "Side Project"       => "Project",
  "Evening Focus"      => "Evening",
  "Dinner Time"        => "Dinner",
  "Evening Review"     => "Stats",
  "Journaling"         => "Journal",
  "Night Review"       => "Night"
}

board_data_admin = [
  { board: { name: "Morning Focus",      description: "Deep work session for the morning" },
    image_url: "https://images.unsplash.com/photo-1528372444006-1bfc81acab02" },
  { board: { name: "Morning Workout",    description: "Get moving with a run or workout" },
    image_url: "https://images.unsplash.com/photo-1552674605-db6ffd4facb5" },
  { board: { name: "Breakfast Planning", description: "Plan the day over breakfast" },
    image_url: "https://images.unsplash.com/photo-1504754524776-8f4f37790ca0" },
  { board: { name: "Email Triage",       description: "Clear and prioritize the inbox" },
    image_url: "https://images.unsplash.com/photo-1678227547309-f25998d4fc86" },
  { board: { name: "Daily Standup",      description: "Sync with the team on progress and blockers" },
    image_url: "https://images.unsplash.com/photo-1517048676732-d65bc937f952" },
  { board: { name: "Study Session",      description: "Learning Rails and Playwright" },
    image_url: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8" },
  { board: { name: "Coding Session",     description: "Code your application" },
    image_url: "https://images.unsplash.com/photo-1542831371-29b0f74f9713" },
  { board: { name: "Code Review",        description: "Review pull requests and give feedback" },
    image_url: "https://images.unsplash.com/photo-1629904853893-c2c8981a1dc5" },
  { board: { name: "Lunch Break",        description: "Recharge with a healthy meal" },
    image_url: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd" },
  { board: { name: "Afternoon Walk",     description: "Fresh air and a short walk outside" },
    image_url: "https://images.unsplash.com/photo-1487956382158-bb926046304a" },
  { board: { name: "Test Writing",       description: "Write Playwright end-to-end tests" },
    image_url: "https://images.unsplash.com/photo-1754548930574-6a995e5eb5a7" },
  { board: { name: "Bug Fixing",         description: "Track down and fix failing tests" },
    image_url: "https://images.unsplash.com/photo-1623479322729-28b25c16b011" },
  { board: { name: "Design Work",        description: "Sketch and refine the UI" },
    image_url: "https://images.unsplash.com/photo-1522542550221-31fd19575a2d" },
  { board: { name: "Documentation",      description: "Write and update project docs" },
    image_url: "https://images.unsplash.com/photo-1505682634904-d7c8d95cdc50" },
  { board: { name: "Reading Time",       description: "Read technical articles and books" },
    image_url: "https://images.unsplash.com/photo-1574376407492-c3cf78231def" },
  { board: { name: "Side Project",       description: "Explore a new idea" },
    image_url: "https://images.unsplash.com/photo-1531379410502-63bfe8cdaf6f" },
  { board: { name: "Evening Focus",      description: "Deep work session for the evening" },
    image_url: "https://images.unsplash.com/photo-1619608135352-868e8313e121" },
  { board: { name: "Dinner Time",        description: "Cook and share dinner" },
    image_url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f" },
  { board: { name: "Evening Review",     description: "Review tasks and statistics" },
    image_url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71" },
  { board: { name: "Journaling",         description: "Reflect on the day in writing" },
    image_url: "https://images.unsplash.com/photo-1579017308347-e53e0d2fc5e9" },
  { board: { name: "Night Review",       description: "Review tasks and statistics" },
    image_url: "https://images.unsplash.com/photo-1628498188904-036f5e25e93e" }
]

puts "#{admin.full_name} boards created: #{board_data_admin.size}"

boards_admin = board_data_admin.map do |entry|
  board = admin.boards.create!(entry[:board])
  cover = admin.images.create!(
    url: "#{entry[:image_url]}?w=500&h=500",
    name: "#{image_names.fetch(board.name)} image"
  )
  board.vlookup_board_images.create!(image: cover)
  board
end

puts "Admin images created: #{admin.images.count}"

board_data_test = [
  { board: { name: "Morning Focus",      description: "Deep work session for the morning" },
    image_url: "https://images.unsplash.com/photo-1787112824729-f9328fe55661" },
  { board: { name: "Morning Workout",    description: "Get moving with a run or workout" },
    image_url: "https://images.unsplash.com/photo-1486218119243-13883505764c" },
  { board: { name: "Breakfast Planning", description: "Plan the day over breakfast" },
    image_url: "https://images.unsplash.com/photo-1528699633788-424224dc89b5" },
  { board: { name: "Email Triage",       description: "Clear and prioritize the inbox" },
    image_url: "https://images.unsplash.com/photo-1615840287456-01c4cf540c55" },
  { board: { name: "Daily Standup",      description: "Sync with the team on progress and blockers" },
    image_url: "https://images.unsplash.com/photo-1522071820081-009f0129c71c" },
  { board: { name: "Study Session",      description: "Learning Rails and Playwright" },
    image_url: "https://images.unsplash.com/photo-1600195077077-7c815f540a3d" },
  { board: { name: "Coding Session",     description: "Code your application" },
    image_url: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4" },
  { board: { name: "Code Review",        description: "Review pull requests and give feedback" },
    image_url: "https://images.unsplash.com/photo-1461749280684-dccba630e2f6" },
  { board: { name: "Lunch Break",        description: "Recharge with a healthy meal" },
    image_url: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c" },
  { board: { name: "Afternoon Walk",     description: "Fresh air and a short walk outside" },
    image_url: "https://images.unsplash.com/photo-1634133805072-6515b3f9b07f" },
  { board: { name: "Test Writing",       description: "Write Playwright end-to-end tests" },
    image_url: "https://images.unsplash.com/photo-1753715613831-9e48eac86813" },
  { board: { name: "Bug Fixing",         description: "Track down and fix failing tests" },
    image_url: "https://images.unsplash.com/photo-1638482856830-16b0e15fcf2c" },
  { board: { name: "Design Work",        description: "Sketch and refine the UI" },
    image_url: "https://images.unsplash.com/photo-1600132806608-231446b2e7af" },
  { board: { name: "Documentation",      description: "Write and update project docs" },
    image_url: "https://images.unsplash.com/photo-1586943759341-be5595944989" },
  { board: { name: "Reading Time",       description: "Read technical articles and books" },
    image_url: "https://images.unsplash.com/photo-1608499500238-1536c6dd482f" },
  { board: { name: "Side Project",       description: "Explore a new idea" },
    image_url: "https://images.unsplash.com/photo-1507668077129-56e32842fceb" },
  { board: { name: "Evening Focus",      description: "Deep work session for the evening" },
    image_url: "https://images.unsplash.com/photo-1523380262778-076eb862d38f" },
  { board: { name: "Dinner Time",        description: "Cook and share dinner" },
    image_url: "https://images.unsplash.com/photo-1653233797467-1a528819fd4f" },
  { board: { name: "Evening Review",     description: "Review tasks and statistics" },
    image_url: "https://images.unsplash.com/photo-1591696205602-2f950c417cb9" },
  { board: { name: "Journaling",         description: "Reflect on the day in writing" },
    image_url: "https://images.unsplash.com/photo-1455390582262-044cdead277a" },
  { board: { name: "Night Review",       description: "Review tasks and statistics" },
    image_url: "https://images.unsplash.com/photo-1488866022504-f2584929ca5f" }
]

puts "#{test_user.full_name} boards created: #{board_data_test.size}"

boards_test = board_data_test.map do |entry|
  board = test_user.boards.create!(entry[:board])
  cover = test_user.images.create!(
    url: "#{entry[:image_url]}?w=500&h=500",
    name: "#{image_names.fetch(board.name)} image"
  )
  board.vlookup_board_images.create!(image: cover)
  board
end

puts "Test images created: #{test_user.images.count}"

puts "Creating statistics..."

boards_admin.each do |board|
  Statistic.create!(
    board: board,
    board_name: board.name,
    board_num_images: board.images.count
  )
end

puts "Admin statistics created: #{admin.statistics.count}"

boards_test.each do |board|
  Statistic.create!(
    board: board,
    board_name: board.name,
    board_num_images: board.images.count
  )
end

puts "Test statistics created: #{test_user.statistics.count}"

puts "Seeding completed successfully ✅"

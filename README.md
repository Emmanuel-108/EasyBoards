# EasyBoards

EasyBoards is a web app for building mood boards. Create boards, fill them with images, follow them as a slideshow, and track how each board is used. Each user has a private account, and the app includes a contact form for sending messages to the site admin.

Built with Ruby on Rails 7.1, PostgreSQL, Hotwire (Turbo + Stimulus), Bootstrap 5.3, and Devise.

---

## Features

### Accounts
- Sign up, log in, log out, and password recovery (Devise).
- Sign up asks for first name, last name, date of birth, gender, email, and password. You must be at least 13 years old (matching the Terms), checked on every save of the account.
- The header and footer stay fixed on every page; only the content between them scrolls.
- Each user only sees and edits their own boards, images, and contacts.
- "Remember me" on the login form keeps you signed in for two weeks (Devise rememberable); logging out clears it.
- After logging in, a user must accept the Terms and Conditions and the Privacy Statement before using the rest of the app (see **Privacy & Agreements** below).

### Boards
- Create, edit, and delete boards, each with a name, a description, and a cover image.
- Archive boards and restore them later from the archived list.
- Add images to a board by dragging them onto it, or reorder them within a board.
- Images are added by URL and can be reused across boards.
- Image URLs are checked before saving (sidebar and cover image alike): they must be http(s) links, can't end in a non-image extension, and the server behind the link must answer with an image `Content-Type`. Links that fail, or that can't be checked (site down, blocking requests, private/local addresses), are rejected with a message explaining why. Seeds skip the check.
- On save, the app tries asking the site for a 1200px-wide version (`?w=1200`, keeping the picture's shape). It keeps that link only if the site really serves a clearly smaller image; sites that ignore or reject the parameter, or whose original is smaller than that, keep the original link. `rails images:resize_urls` applies the same rule to images already saved.

### Slideshow
- Open a board to view its images as a full-screen slideshow.
- Navigate manually with the arrows and indicators, or start auto-play.
- The slide interval follows your Settings (3, 5, or 10 seconds).

### Statistics
- Each board keeps a statistics record (name, number of images, and related metrics).
- The statistics page lists all your boards in a table (number, name, number of images, creation date, status). Click a column heading to sort, and again to reverse the order; board names link to the board.

### Profile
- Update your first name, last name, email, and profile photo.
- Click the avatar (or "Change photo") to pick a new picture, with a preview before saving.

### Settings
- **Background Color:** White (default) or Light gray. The page previews the choice as you toggle it, and it's saved only when you press **Apply**.
- **Images Display Rate:** 3s (default), 5s, or 10s between slides.
- Settings are saved to your account, so they follow you across devices. After Apply you're taken to your boards.

### Contact Us
- Send a message to the site admin. Your name and email come from your account and can't be edited on the form.
- Add an optional phone number and write your message (at least 40 characters).
- Messages are saved to the database. In development the email opens in your browser.

### Privacy & Agreements
- Shows the Terms and Conditions and, below it, a Privacy Statement section.
- Two toggles: "I Agree with Terms and Conditions of Use" and "I have read the Privacy Statement". Both start unselected.
- **Save Selections** stores your choices. Once a toggle is saved as accepted, it can't be turned off again, and once both are accepted the toggles and the Save button lock.
- A logged-in user who hasn't accepted both is redirected here from every other page (except logging out) until they do.

### Tutorial
- A slider with six slides, each a screenshot with a short description: reviewing boards, adding and dragging images, organizing a board, running a board, reviewing archived boards, and analyzing stats.
- Move with the arrows, the dots, a swipe on touch screens, or the keyboard's left and right arrow keys (they work as soon as the page loads, no click needed).
- It is public (shown to visitors at the home URL), and follows the light or dark theme.

### Responsive layout
- The layout adapts to desktop, iPad, and iPhone widths, and text shrinks smoothly (16px down to 14px) as the window narrows.
- Below 768px the navbar collapses into a menu; below 992px the image list stacks above the boards, and the boards go from 3 columns to 2, then 1 on phones.
- The footer shrinks its padding and text with the window, and its copyright is always two lines.
- On touch devices form fields stay at 16px so iOS Safari doesn't zoom the page when one is focused.
- All of these rules live in `app/assets/stylesheets/components/_responsive.scss`.

### Error pages
- Every 4xx and 5xx response (400, 401, 403, 404, 405, 406, 409, 410, 422, 429, 500, 502, 503) is rendered by `ErrorsController` as a themed page with a message and buttons to go back or home. Requests for JSON get a JSON body (`{ error, message, status }`), and other formats get an empty body with the right status.
- A failed `save!`/`update!` is a 422 rather than a 500, and a missing required parameter is a 400.
- The static pages in `public/` (404, 422, 500) are only a fallback for proxies and direct visits.

### Navigation
- Navbar with My Boards, Tutorials, Contact Us, and an avatar menu for Settings, My Profile, Privacy & Agreements, and Log out.
- "Global Boards" and "More Images" are planned features and show a "Coming soon!" message for now.

---

## Requirements

- Ruby **3.3.5** (see `.ruby-version` and the `Gemfile`)
- Bundler
- PostgreSQL (running locally or reachable through a connection URL)
- A modern browser

Node.js is **not** required to run the app. JavaScript is served through the importmap, with no build step. Node 18 or newer is only needed for the end-to-end tests (see **Tests**).

---

## Running locally

```bash
# 1. Clone the repository
git clone <your-repo-url> easyboards
cd easyboards

# 2. Install gems
bundle install

# 3. Create, migrate, and seed the database
rails db:create db:migrate db:seed

# 4. Start the server (Puma on port 3000)
rails s
```

Open <http://localhost:3000>.

### Seed accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@email.com` | `admin123` |
| Test user | `test@email.com` | `123123` |

The seeds also create sample boards, images, and statistics for the admin account.

### Database configuration

Development and test databases are named `easyboards_development` and `easyboards_test`. Connect with your local PostgreSQL user, or set the standard Rails variables if your setup needs them.

For production, the database password is read from `EASYBOARDS_DATABASE_PASSWORD`.

### Tests

Run the suite with `rails test` (Minitest 5, pinned in the Gemfile), or a single file with `rails test test/models/image_test.rb`. No network access or fixtures are needed.

What the suite covers today (102 tests):

- **Images** (`test/models/image_test.rb`, 13 tests): the link checks run on save. Only http(s) links are accepted, non-image extensions are rejected, and the server must answer with an image. Links that can't be checked are rejected, private and local addresses are refused, and a user can't repeat a URL or name (another user can). The `?w=1200` resize is applied only when the site really serves a clearly smaller picture, and is skipped when the request fails or would only enlarge. All downloads are stubbed, so these tests never touch the network.
- **Boards** (`test/models/board_test.rb`, 3 tests): board names are unique per user, ignoring case, but can be reused by other users, and an existing board can be edited without tripping the rule.
- **Data isolation** (`test/integration/data_integrity_test.rb`, 6 tests): with two users, each only sees their own boards, images, archive and statistics. Another user's boards and images can't be viewed, edited, archived, deleted, reordered, or attached as a cover (every attempt is a 404 and leaves the data unchanged), and a visitor is sent to the login page.
- **Model validations and data rules** (same file, 38 tests): each model's declared rules, tested one by one. Users: presence, `.com` email format, email uniqueness ignoring case, password length (6 to 128), gender, background color and slide interval inclusion, minimum age of 13, and the defaults. Contacts: presence, email format, 40-character minimum, and details copied from the account. Agreements: accepted stays accepted, one per user. Boards and images: presence, uniqueness per user ignoring case (checked only when the value changes), image link scheme and extension, and ownership. Statistics and board images: required parents and consecutive positions. Plus what deleting a board or an image removes and keeps.
- **Board deletion** (same file, 1 test): deleting a board that has statistics removes both and returns to the boards list.
- **Database scenarios** (`test/models/database_scenarios_test.rb`, 26 tests): the database itself, with validations bypassed. Foreign keys and unique indexes exist and refuse orphan, duplicate and NULL rows; defaults and timestamps apply; failed transactions roll back and savepoints keep earlier work; destroying a board removes its join rows and statistic but keeps its images; images come back ordered by position; unicode, emoji, quotes and SQL-looking text round-trip unchanged; unknown ids raise not-found; the seeds run on an empty database and can run twice.
- **Password reset** (`test/integration/password_reset_test.rb`, 6 tests): a registered email gets the instructions with a token link, an unknown or empty email gets an error and no mail, the emailed token changes the password, and a bad token, a mismatched confirmation or a short password are refused.
- **Error pages** (`test/integration/error_pages_test.rb`, 9 tests): an unknown path is a themed 404 (not a redirect to login), and the same 404 comes back as JSON, or as an empty body for other formats. Every supported status code (400 to 503) renders with the right status, a board that isn't yours is a 404, and a missing required parameter is a 400. A failed `save!` maps to 422, an unexpected exception renders the themed 500, and unsupported codes aren't routable.

#### End-to-end tests (Playwright)

Browser tests live in `e2e/` and drive the real app in Chromium and WebKit (iPhone and iPad emulation).

```bash
cd e2e
npm install
npx playwright install chromium webkit   # first time only
npm test                                 # headless
npm run test:headed                      # watch the browser
npm run test:ui                          # Playwright's interactive runner
npm run report                           # open the last HTML report
```

`npm test` starts the app itself in the `test` environment on port 3001, using its own `easyboards_e2e` database (created, loaded, and seeded with `e2e/support/seed.rb` on every run), so it never touches your development data. Set `E2E_PORT` or `E2E_DATABASE_URL` to change the port or database.

What it covers (190 test runs):

- **Tutorial** (`tutorial.spec.js`, 5 tests): the public slider shows six slides with images and descriptions, and the arrows, the keyboard arrow keys, and the dots all move between slides.
- **Authentication** (`auth.spec.js`, 5 tests): protected pages redirect to login, a member logs in and out, a wrong password is rejected, and a user who hasn't accepted the agreements is held at the agreements page.
- **Boards** (`boards.spec.js`, 20 tests): the boards and archive lists; creating, updating and deleting a board; adding and deleting images in the sidebar; dragging an image onto a board (and the refusal when it is already there); re-ordering a board's images by dragging; archiving and unarchiving with their confirmations; and the statistics page (its columns, the link to an active board, and no link for an archived one).
- **Carousel** (`carousel.spec.js`, 15 tests): opening the slideshow on the clicked image, the buttons and arrow keys, auto-play with the button and the space key (and stopping it either way), full screen with the button and the E key, removing and re-ordering images from the carousel with the board view updating at once and the order saved, and closing with the x button or Escape.
- **Contact Us** (`contact.spec.js`, 5 tests): reached from the navbar, name and email set from the member and read-only, a message needs 40 characters, and a valid message is sent.
- **Settings** (`settings.spec.js`, 6 tests): the background color previews at once but is only kept when applied (also in a new session), and the 3, 5 and 10 second display rates are saved and used by the carousel.
- **My Profile** (`profile.spec.js`, 5 tests): updating first name, last name and email (and logging in with the new email), uploading a photo, changing it, and keeping it when only other fields change.
- **Data isolation** (`data-integrity.spec.js`, 6 tests): with two members, each only sees their own boards, images, archive and statistics. Another member's boards and images can't be viewed, edited, archived, deleted, reordered or used as a cover (every attempt is a 404), the other member's data is then checked from their own session and is unchanged, and a visitor is sent to the login page.
- **Model validations through the forms** (`data-integrity.spec.js`, 18 tests): the sign up form (required fields, minimum age of 13, `.com` email, unique email, password length and confirmation), the board form (required name, description and cover, unique name ignoring case, editing without renaming), the add image form (web link, image link, unique link and name, a valid image is listed) and the profile form (required first name, `.com` email, unique email).
- **Database scenarios** (`database.spec.js`, 16 tests): data persists for a brand new session; deleting a board keeps its images and other boards; deleting an image removes it from every board; a shared image can be removed from one board only; duplicates are refused; reorders are stored, set the cover and ignore unknown ids; archive and restore persist; special characters, SQL-looking text and markup are stored and shown as plain text; long descriptions are kept whole; unknown ids are 404s and hostile sort parameters fall back; the statistics counts follow the stored images.
- **UI experience** (`ui-experience.spec.js`, 52 tests): a visitor on the tutorial pages through all six slides with the arrows, indicators and keyboard (with wrap-around); sign up accepts and rejects each field (required fields, `.com` email, unique email, password length and confirmation, minimum age) and continues to the agreements and the boards; the Forgot your password flow (confirmation, unknown or empty email, invalid reset link, and the full reset: the emailed link sets a new password that works while the old one stops, bad passwords are refused, and a link works only once); and login (right and wrong credentials, return to the requested page, logout); and the footer social links opening in a new tab.
- **Error pages** (`errors.spec.js`, 9 tests): unknown pages render the themed 404 (HTML for browsers, JSON for API requests) with a way back for logged-in members. A change the server rejects renders the themed 422, both from clicking Archive on a board that is no longer valid and as JSON, and leaves the board unchanged. An unexpected failure renders the themed 500 with "Try again" and "Back to my boards", doesn't take the rest of the app down, and doesn't affect other members.
- **Responsive layout** (`responsive.spec.js`, 9 tests, run on desktop, iPhone 13 and iPad Mini): no horizontal scrolling on six pages, the expected number of board columns, the navbar menu on phones, and a two-line footer.

### Email in development

Outgoing emails (password resets and Contact Us messages) are not sent in development. The `letter_opener` gem opens each one in a new browser tab and saves a copy under `tmp/letter_opener/`. To try a password reset, open <http://localhost:3000/users/password/new>, enter a seeded email, and submit. Restart the server after the first `bundle install` so the gem loads.

### Useful commands

```bash
rails c                              # Rails console
rails test                           # Run the test suite
bin/rails test:system                # Browser (Capybara/Selenium) tests
rails db:migrate                     # Apply pending migrations
rails db:rollback                    # Undo the last migration
rails db:reset                       # Drop, create, migrate, and seed the database
```

---

## Configuration

| Variable | Purpose | Default |
|----------|---------|---------|
| `CONTACT_ADMIN_EMAIL` | Address that receives Contact Us messages | `admin@email.com` |
| `RAILS_MAX_THREADS` | Database connection pool and Puma threads | `5` |
| `PORT` | Port the server listens on | `3000` |
| `RAILS_LOG_LEVEL` | Log level in production | `info` |
| `EASYBOARDS_DATABASE_PASSWORD` | Database password in production | — |
| `RAILS_MASTER_KEY` | Decrypts credentials in production | — |

Mailer host settings are in `config/environments/development.rb` and `production.rb`. Update the production host before deploying.

---

## Running online

The app can run on any host that supports Rails 7.1, Ruby 3.3, and PostgreSQL. A typical production setup needs to:

1. Set `RAILS_MASTER_KEY`, `EASYBOARDS_DATABASE_PASSWORD`, and your database connection settings.
2. Set the production domain in `config/environments/production.rb`.
3. Precompile assets with `RAILS_ENV=production bin/rails assets:precompile`.
4. Run migrations with `RAILS_ENV=production bin/rails db:migrate`.
5. Start the app with `bin/rails server` (or your Puma process manager).

Before going live, configure email delivery.

---

## Project layout

```
app/
  controllers/   Boards, BoardImages, Images, Profiles, Contacts, Settings, Agreements, Statistics, Pages, Errors
  models/        User, Board, Image, Statistic, Contact, Agreement, VlookupBoardImage
  javascript/    Stimulus controllers (carousel, board forms, drag and drop, settings, agreements, ...)
  mailers/       ContactMailer
  views/         ERB templates, shared navbar and footer
  assets/        SCSS, split into config/, components/, and pages/
config/          Routes, environments, importmap
db/              Migrations, schema, seeds
```

---

## Stylesheets

SCSS is organized into three folders under `app/assets/stylesheets/`:

- `config/` holds colors, fonts, and Bootstrap variable overrides.
- `components/` holds one file per UI piece (buttons, forms, carousel, settings, error page, and so on), imported by `components/_index.scss`. `_responsive.scss` is imported last so its breakpoint rules can override the others.
- `pages/` holds page-specific styles, imported by `pages/_index.scss`.

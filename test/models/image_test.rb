require "test_helper"
require "minitest/mock"

class ImageTest < ActiveSupport::TestCase
  setup do
    @user = User.new(email: "img@x.com", password: "123123", first_name: "A", last_name: "B",
                     date_of_birth: "2000-01-01", gender: "Other")
    @user.save!
  end

  def image(url) = @user.images.new(url: url, name: "pic")

  def with_checker(result, downloads: nil, &block)
    fake = ->(url, **) { downloads ? downloads.fetch(url) : nil }
    ImageUrlChecker.stub(:download, fake) { ImageUrlChecker.stub(:call, result, &block) }
  end

  test "accepts a link the server says is an image" do
    with_checker(ImageUrlChecker::Result.new(true)) do
      assert image("https://cdn.example.com/photo-123").valid?
      assert image("https://cdn.example.com/a.PNG?w=400").valid?
    end
  end

  test "rejects a link that is not an image" do
    with_checker(ImageUrlChecker::Result.new(false, :not_image)) do
      i = image("https://example.com/article")
      assert_not i.valid?
      assert_match(/doesn't point to an image/, i.errors[:url].first)
    end
  end

  test "rejects a link that can't be checked" do
    with_checker(ImageUrlChecker::Result.new(false, :unreachable)) do
      i = image("https://example.com/a.png")
      assert_not i.valid?
      assert_match(/couldn't be checked/, i.errors[:url].first)
    end
  end

  test "rejects non-http schemes and non-image extensions without a network call" do
    never = ->(_) { flunk "should not reach the network" }
    ImageUrlChecker.stub(:download, nil) do
      ImageUrlChecker.stub(:call, never) do
        %w[javascript:alert(1) ftp://x.com/a.png data:image/png;base64,AAAA not-a-url].each do |url|
          assert_not image(url).valid?, "#{url} should be rejected"
        end
        assert_match(/ends in "\.html"/, image("https://example.com/p.html").tap(&:valid?).errors[:url].first)
      end
    end
  end

  test "does not re-check the link when only the name changes" do
    saved = with_checker(ImageUrlChecker::Result.new(true)) { image("https://cdn.example.com/a.jpg").tap(&:save!) }
    never = ->(_) { flunk "should not reach the network" }
    ImageUrlChecker.stub(:download, ->(*) { flunk "should not reach the network" }) do
      ImageUrlChecker.stub(:call, never) { assert saved.update(name: "renamed") }
    end
  end

  test "ImageUrlChecker refuses private and local addresses" do
    %w[http://localhost/a.png http://127.0.0.1/a.png http://10.0.0.5/a.png http://169.254.169.254/a.png http://[::1]/a.png].each do |url|
      assert_not ImageUrlChecker.call(url).ok?, "#{url} should be refused"
    end
  end

  test "rejects a repeated url or name for the same user, ignoring case" do
    with_checker(ImageUrlChecker::Result.new(true)) do
      image("https://cdn.example.com/a.jpg").save!

      dup_url = @user.images.new(url: "https://CDN.example.com/a.jpg", name: "other")
      assert_not dup_url.valid?
      assert_match(/already one of your images/, dup_url.errors[:url].first)

      dup_name = @user.images.new(url: "https://cdn.example.com/b.jpg", name: "PIC")
      assert_not dup_name.valid?
      assert_match(/already used/, dup_name.errors[:name].first)
    end
  end

  test "another user may reuse a url and name" do
    other = User.create!(email: "other@x.com", password: "123123", first_name: "C", last_name: "D",
                         date_of_birth: "2000-01-01", gender: "Other")
    with_checker(ImageUrlChecker::Result.new(true)) do
      image("https://cdn.example.com/a.jpg").save!
      assert other.images.new(url: "https://cdn.example.com/a.jpg", name: "pic").valid?
    end
  end

  def download(size, type: "image/jpeg") = ImageUrlChecker::Download.new(type, size, false)

  def with_downloads(answers, &block)
    fake = ->(url, **) { answers.fetch(url) }
    ImageUrlChecker.stub(:download, fake, &block)
  end

  test "ImageResizer uses w=1200 when the site serves a clearly smaller picture" do
    url = "https://cdn.example.com/a.jpg?q=80&w=3000&h=900"
    resized = "https://cdn.example.com/a.jpg?q=80&w=1200"
    with_downloads(url => download(4_000_000), resized => download(150_000)) do
      assert_equal resized, ImageResizer.call(url)
    end
  end

  test "ImageResizer keeps the link when the site ignores the width or would only enlarge" do
    url = "https://cdn.example.com/a.jpg"
    with_downloads(url => download(300_000), "#{url}?w=1200" => download(300_000)) do
      assert_equal url, ImageResizer.call(url)
    end
    with_downloads(url => download(40_000), "#{url}?w=1200" => download(137_000)) do
      assert_equal url, ImageResizer.call(url)
    end
  end

  test "ImageResizer keeps the link when the resized request fails or isn't an image" do
    url = "https://cdn.example.com/a.jpg"
    with_downloads(url => download(300_000), "#{url}?w=1200" => nil) do
      assert_equal url, ImageResizer.call(url)
    end
    with_downloads(url => download(300_000), "#{url}?w=1200" => download(10, type: "text/html")) do
      assert_equal url, ImageResizer.call(url)
    end
  end

  test "ImageResizer doesn't touch the network for non-image or non-http links" do
    never = ->(*) { flunk "should not download" }
    ImageUrlChecker.stub(:download, never) do
      ["https://example.com/page.html", "ftp://x.com/a.png", "not a url"].each do |url|
        assert_equal url, ImageResizer.call(url)
      end
    end
  end

  test "the url is resized on save, before the checks run" do
    url = "https://cdn.example.com/photo-9?w=3000&h=3000"
    resized = "https://cdn.example.com/photo-9?w=1200"
    with_checker(ImageUrlChecker::Result.new(true), downloads: { url => download(4_000_000), resized => download(150_000) }) do
      img = image(url)
      assert img.valid?
      assert_equal resized, img.url
    end
  end
end

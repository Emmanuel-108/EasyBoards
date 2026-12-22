namespace :images do
  desc "Ask for the standard width (?w=1200) on saved image URLs, where the site honors it (see ImageResizer)"
  task resize_urls: :environment do
    changed = 0
    Image.find_each do |image|
      resized = ImageResizer.call(image.url)
      next if resized == image.url

      # update_column: skip validations, so no duplicate rule or second network check.
      image.update_column(:url, resized)
      changed += 1
    end
    puts "Updated #{changed} of #{Image.count} images."
  end
end

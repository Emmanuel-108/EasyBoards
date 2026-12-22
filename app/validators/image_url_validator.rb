class ImageUrlValidator < ActiveModel::EachValidator
  IMAGE_EXTENSIONS = %w[.jpg .jpeg .png .gif .webp .avif .svg .bmp .ico .tif .tiff].freeze

  def validate_each(record, attribute, value)
    return if value.blank?

    uri = parse(value)
    if uri.nil?
      record.errors.add(attribute, "must be a web link starting with http:// or https://")
    elsif (ext = File.extname(uri.path.to_s).downcase).present? && !IMAGE_EXTENSIONS.include?(ext)
      record.errors.add(attribute, "must be a link to an image, but it ends in \"#{ext}\" (try .jpg, .png, .webp or .gif)")
    elsif check_remote?(record, attribute)
      result = ImageUrlChecker.call(value)
      record.errors.add(attribute, message_for(result.reason)) unless result.ok?
    end
  end

  private

  def parse(value)
    uri = URI.parse(value.to_s.strip)
    uri if uri.is_a?(URI::HTTP) && uri.host.present?
  rescue URI::InvalidURIError
    nil
  end

  def check_remote?(record, attribute)
    record.errors[attribute].empty? && options.fetch(:remote, true) && record.class.try(:verify_remote_image) && record.will_save_change_to_attribute?(attribute)
  end

  def message_for(reason)
    case reason
    when :not_image
      "doesn't point to an image. The link opens something else (such as a web page); right-click the picture and copy its image address"
    else
      "couldn't be checked. The site didn't answer with an image (it may be down, blocking requests, or not public); try another link"
    end
  end
end

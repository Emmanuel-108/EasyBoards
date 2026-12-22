class ImageResizer
  WIDTH = 1200
  MIN_SAVING = 0.9

  def self.call(url) = new(url).call

  def initialize(url)
    @url = url.to_s.strip
  end

  def call
    candidate = with_width
    return @url if candidate.nil? || candidate == @url

    original = ImageUrlChecker.download(@url)
    return @url unless original&.image?

    resized = ImageUrlChecker.download(candidate)
    return @url unless resized&.image?

    resized.size < original.size * MIN_SAVING ? candidate : @url
  end

  def with_width
    uri = URI.parse(@url)
    return unless uri.is_a?(URI::HTTP) && uri.host.present?

    ext = File.extname(uri.path.to_s).downcase
    return if ext.present? && !ImageUrlValidator::IMAGE_EXTENSIONS.include?(ext)

    params = URI.decode_www_form(uri.query.to_s).reject { |key, _| %w[w h].include?(key) }
    uri.query = URI.encode_www_form(params << ["w", WIDTH])
    uri.to_s
  rescue URI::InvalidURIError
    nil
  end
end

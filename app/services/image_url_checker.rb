require "net/http"
require "resolv"
require "ipaddr"

class ImageUrlChecker
  Result = Struct.new(:ok, :reason) do
    def ok? = ok
  end

  Download = Struct.new(:content_type, :size, :truncated) do
    def image? = content_type.to_s.start_with?("image/")
  end

  DOWNLOAD_LIMIT = 4.megabytes
  DOWNLOAD_DEADLINE = 8

  OPEN_TIMEOUT = 3
  READ_TIMEOUT = 3
  MAX_REDIRECTS = 3

  BLOCKED_RANGES = %w[
    0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12
    192.0.0.0/24 192.168.0.0/16 198.18.0.0/15 224.0.0.0/4 240.0.0.0/4
    ::/128 ::1/128 fc00::/7 fe80::/10 ff00::/8
  ].map { |range| IPAddr.new(range) }.freeze

  def self.call(url) = new(url).call
  def self.download(url, max_bytes: DOWNLOAD_LIMIT) = new(url).download(max_bytes)

  def initialize(url)
    @url = url
  end

  def call
    uri = URI.parse(@url)
    (MAX_REDIRECTS + 1).times do
      response = fetch_headers(uri)
      case response
      when Net::HTTPRedirection
        uri = URI.join(uri, response["location"].to_s)
        return Result.new(false, :unreachable) unless uri.is_a?(URI::HTTP)
      when Net::HTTPSuccess
        return image?(response) ? Result.new(true) : Result.new(false, :not_image)
      else
        return Result.new(false, :unreachable)
      end
    end
    Result.new(false, :unreachable)
  rescue URI::InvalidURIError, SocketError, SystemCallError, Timeout::Error,
         OpenSSL::SSL::SSLError, Resolv::ResolvError, IOError, Net::HTTPBadResponse,
         Net::ProtocolError, UnsafeAddress
    Result.new(false, :unreachable)
  end

  def download(max_bytes)
    uri = URI.parse(@url)
    deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + DOWNLOAD_DEADLINE
    (MAX_REDIRECTS + 1).times do
      location = result = nil
      build_http(uri, safe_address(uri.host)).start do |conn|
        conn.request(build_request(Net::HTTP::Get, uri)) do |response|
          if response.is_a?(Net::HTTPRedirection)
            location = response["location"].to_s
          elsif response.is_a?(Net::HTTPSuccess)
            result = read_body(response, max_bytes, deadline)
          end
        end
      end
      return result if result
      return nil unless location

      uri = URI.join(uri, location)
      return nil unless uri.is_a?(URI::HTTP)
    end
    nil
  rescue URI::InvalidURIError, SocketError, SystemCallError, Timeout::Error,
         OpenSSL::SSL::SSLError, Resolv::ResolvError, IOError, Net::HTTPBadResponse,
         Net::ProtocolError, UnsafeAddress
    nil
  end

  class UnsafeAddress < StandardError; end

  private

  def fetch_headers(uri)
    address = safe_address(uri.host)
    response = request(Net::HTTP::Head, uri, address)
    return response if response.is_a?(Net::HTTPRedirection)
    return response if response.is_a?(Net::HTTPSuccess) && image?(response)

    request(Net::HTTP::Get, uri, address)
  end

  def request(verb, uri, address)
    http = build_http(uri, address)
    http.start { |conn| conn.request(build_request(verb, uri)) { |res| return res } }
  end

  def build_http(uri, address)
    http = Net::HTTP.new(uri.host, uri.port)
    http.ipaddr = address
    http.use_ssl = uri.scheme == "https"
    http.open_timeout = OPEN_TIMEOUT
    http.read_timeout = READ_TIMEOUT
    http
  end

  def build_request(verb, uri)
    verb.new(uri.request_uri, "User-Agent" => "EasyBoards image check", "Accept" => "image/*")
  end

  def read_body(response, max_bytes, deadline)
    size = 0
    truncated = false
    response.read_body do |chunk|
      size += chunk.bytesize
      raise Timeout::Error if Process.clock_gettime(Process::CLOCK_MONOTONIC) > deadline

      if size >= max_bytes
        truncated = true
        break
      end
    end
    Download.new(response["content-type"].to_s.split(";").first.to_s.strip.downcase, size, truncated)
  end

  def safe_address(host)
    addresses = Resolv.getaddresses(host)
    raise UnsafeAddress if addresses.empty?

    addresses.each do |addr|
      ip = IPAddr.new(addr)
      ip = ip.native if ip.ipv4_mapped?
      raise UnsafeAddress if BLOCKED_RANGES.any? { |range| range.include?(ip) }
    end
    addresses.first
  end

  def image?(response)
    response["content-type"].to_s.split(";").first.to_s.strip.downcase.start_with?("image/")
  end
end

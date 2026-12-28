require 'json'
def show(v)
  case v
  when nil then 'n'
  when true then 't'
  when false then 'f'
  when Integer then "i#{v}"
  when Float then "d#{[v].pack('G').unpack1('H*')}"
  when String then "s#{v.unpack1('H*')}"
  when Hash then 'o'
  else 'a'
  end
end
STDIN.each_line do |line|
  v = JSON.parse([line.strip[1..]].pack('H*').force_encoding('UTF-8'))
  puts v.is_a?(Hash) && v.key?('role') ? show(v['role']) : '-'
rescue StandardError
  puts '!'
end

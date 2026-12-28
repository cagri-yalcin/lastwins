<?php
function show($v) {
  if ($v === null) return 'n';
  if (is_bool($v)) return $v ? 't' : 'f';
  if (is_int($v)) return "i$v";
  if (is_float($v)) return 'd' . bin2hex(pack('E', $v));
  if (is_string($v)) return 's' . bin2hex($v);
  return is_object($v) ? 'o' : 'a';
}
while (($line = fgets(STDIN)) !== false) {
  $v = json_decode(hex2bin(substr(trim($line), 1)));
  if (json_last_error()) echo "!\n";
  else echo is_object($v) && property_exists($v, 'role') ? show($v->role) : '-', "\n";
}

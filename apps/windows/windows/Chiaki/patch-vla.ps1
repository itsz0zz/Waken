# MSVC has no variable length arrays (C99 VLAs), which chiaki-ng uses in a few places (its control connection,
# linking, and Remote Play over the Internet: holepunch, rudp). This writes a copy of each file with every
# `type name[size];` whose size is only known at run time turned into a stack allocation of the same size, and
# `sizeof(name)` in its block into that size, so the submodule stays untouched.
param(
  [Parameter(Mandatory)][string]$Source,
  [Parameter(Mandatory)][string]$OutDir
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$text = [System.IO.File]::ReadAllText($Source)

# A local declaration: indented, a type (maybe `struct x`), a name and a size, alone on its line.
$declaration = [regex]'(?m)^([ \t]+)((?:struct[ \t]+)?\w+)[ \t]+(\w+)\[([^\]\r\n]+)\];'

# Variable when the size names something in lower case once its sizeof(...) are left out (constants are in capitals).
function Test-Variable([string]$size) {
  $rest = $size
  do { $before = $rest; $rest = [regex]::Replace($rest, 'sizeof\s*\([^()]*\)', '') } while ($rest -ne $before)
  return $rest -cmatch '\b[a-z_][a-z0-9_]*\b'
}

# Where the block holding $start ends: the brace that closes it.
function Find-BlockEnd([string]$s, [int]$start) {
  $depth = 0
  for ($i = $start; $i -lt $s.Length; $i++) {
    if ($s[$i] -eq '{') { $depth++ }
    elseif ($s[$i] -eq '}') { if ($depth -eq 0) { return $i }; $depth-- }
  }
  return $s.Length
}

$count = 0
$position = 0
while ($true) {
  $match = $declaration.Match($text, $position)
  if (-not $match.Success) { break }
  $indent, $type, $name, $size = $match.Groups[1].Value, $match.Groups[2].Value, $match.Groups[3].Value, $match.Groups[4].Value
  if ($type -in @('return', 'else', 'goto', 'case') -or -not (Test-Variable $size)) {
    $position = $match.Index + $match.Length
    continue
  }
  $bytes = "${name}_vla_size"
  $replacement = "${indent}size_t $bytes = sizeof($type) * ($size); $type *$name = ($type *)_alloca($bytes);"
  $after = $match.Index + $match.Length
  $end = Find-BlockEnd $text $after
  $block = [regex]::Replace($text.Substring($after, $end - $after), "sizeof\s*\(\s*$name\s*\)", $bytes)
  $text = $text.Substring(0, $match.Index) + $replacement + $block + $text.Substring($end)
  $position = $match.Index + $replacement.Length
  $count++
}
if ($count -eq 0) { throw "patch-vla: no variable length array left in $Source, update Chiaki.vcxproj" }

$out = Join-Path $OutDir ([System.IO.Path]::GetFileName($Source))
$content = "#include <malloc.h>`n#line 1 `"$($Source -replace '\\', '/')`"`n" + $text
# Rewrite only on change, so the incremental build does not recompile every time.
if (-not (Test-Path $out) -or [System.IO.File]::ReadAllText($out) -ne $content) {
  [System.IO.File]::WriteAllText($out, $content, (New-Object System.Text.UTF8Encoding $false))
}

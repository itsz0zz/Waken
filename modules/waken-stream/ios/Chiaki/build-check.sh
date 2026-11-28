#!/bin/sh
# Compiles Waken's libchiaki (home network and Internet streaming) with the host's clang and the pods' flags, to check
# it before the apps build it.
#   sh modules/waken-stream/ios/Chiaki/build-check.sh [target]   (default: arm64-apple-macos14.0; iOS: arm64-apple-ios16.0)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
v="$here/../vendor"
c="$v/chiaki-ng"
target=${1:-arm64-apple-macos14.0}
case "$target" in
  *ios*simulator*) sdk=iphonesimulator ;;
  *ios*) sdk=iphoneos ;;
  *) sdk=macosx ;;
esac
sysroot=$(xcrun --sdk "$sdk" --show-sdk-path)
out=${OUT:-$(mktemp -d)}
# Keep in step with WakenStream.podspec and WakenStreamMac.podspec.
flags="-target $target -isysroot $sysroot -O1 -w -Werror=implicit-function-declaration
  -DCHIAKI_LIB_ENABLE_MBEDTLS -DPB_C99_STATIC_ASSERT -DCHIAKI_VERSION_MAJOR=1 -DCHIAKI_VERSION_MINOR=10 -DCHIAKI_VERSION_PATCH=1
  -DHAVE_CONFIG_H -DBUILDING_LIBCURL -DCURL_STATICLIB -DMINIUPNP_STATICLIB -DMINIUPNPC_SET_SOCKET_TIMEOUT -DMINIUPNPC_GET_SRC_ADDR
  -iquote $here/net -iquote $c/third-party/curl/lib -iquote $v/miniupnp/miniupnpc/include
  -I$here/include -I$here/generated -I$c/lib/include -I$c/lib/src -I$c/third-party/nanopb -I$c/third-party/jerasure/include
  -I$c/third-party/gf-complete/include -I$v/mbedtls/include -I$c/third-party/curl/include"
for f in $(sh "$here/sources.sh"); do
  clang $flags -c "$f" -o "$out/$(echo "$f" | tr '/' '_').o" || { echo "ÉCHEC : $f"; exit 1; }
done
echo "libchiaki : $(ls "$out" | wc -l | tr -d ' ') fichiers compilés pour $target"

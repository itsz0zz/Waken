#!/bin/sh
# The C files of Waken's libchiaki, relative to the repository: chiaki's core, its Remote Play over the Internet
# (holepunch, rudp, aia) with curl (chiaki's own submodule), json-c and miniupnpc (submodules in vendor/) and a few
# libevent calls on poll() (event_shim.c), its protocol messages (nanopb), its error correction (jerasure,
# gf-complete) and mbedtls for the crypto.
here=$(cd "$(dirname "$0")" && pwd)
v="$here/../vendor"
c="$v/chiaki-ng"
for f in "$c"/lib/src/*.c; do
  case "$(basename "$f")" in
    aia_openssl.c|ffmpegdecoder.c|pidecoder.c|opusdecoder.c|opusencoder.c) ;;
    *) echo "$f" ;;
  esac
done
for f in holepunch.c rudp.c rudpsendbuffer.c; do echo "$c/lib/src/remote/$f"; done
echo "$here/event_shim.c"
echo "$here/psn_connect.c"
echo "$here/generated/takion.pb.c"
for f in pb_common.c pb_encode.c pb_decode.c; do echo "$c/third-party/nanopb/$f"; done
for f in galois.c jerasure.c reed_sol.c cauchy.c liberation.c; do echo "$c/third-party/jerasure/src/$f"; done
for f in gf.c gf_wgen.c gf_w4.c gf_w8.c gf_w16.c gf_w32.c gf_w64.c gf_w128.c gf_rand.c gf_general.c gf_cpu.c; do echo "$c/third-party/gf-complete/src/$f"; done
for f in "$v"/mbedtls/library/*.c; do echo "$f"; done
for f in "$c"/third-party/curl/lib/*.c "$c"/third-party/curl/lib/vauth/*.c "$c"/third-party/curl/lib/vtls/*.c "$c"/third-party/curl/lib/vquic/*.c; do echo "$f"; done
for f in arraylist debug json_c_version json_object json_patch json_pointer json_tokener json_util json_visit linkhash printbuf random_seed strerror_override; do echo "$v/json-c/$f.c"; done
for f in addr_is_reserved connecthostport igd_desc_parse minisoap minissdpc miniupnpc miniwget minixml portlistingparse receivedata upnpcommands upnpdev upnperrors upnpreplyparse; do echo "$v/miniupnp/miniupnpc/src/$f.c"; done

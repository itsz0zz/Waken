Pod::Spec.new do |s|
  s.name           = 'WakenStreamMac'
  s.version        = '0.1.0'
  s.summary        = 'Waken game streaming for the Mac app: the iPhone stream bridge (moonlight-common-c) in a React Native macOS view'
  s.license        = 'AGPL-3.0'  # GPLv3 (moonlight-common-c) with AGPLv3 (chiaki)
  s.author         = 'Monarch'
  s.homepage       = 'https://wakenplay.fr'
  s.platforms      = { :osx => '14.0' }
  s.source         = { git: '' }
  s.static_framework = true

  # React Native macOS (the view manager) and OpenSSL (moonlight-common-c's crypto).
  s.dependency 'React-Core'
  s.dependency 'OpenSSL-Universal'

  # The same bridge as the iPhone (ios/Bridge), the Mac view in macos/. moonlight-common-c is the git submodule
  # in ios/vendor (see the iPhone podspec, WakenStream.podspec, for why its headers stay out of source_files).
  s.source_files = [
    'macos/**/*.{h,m}',
    'ios/Bridge/**/*.{h,m,c}',
    'ios/vendor/moonlight-common-c/src/**/*.c',
    'ios/vendor/moonlight-common-c/nanors/rs.c',
    'ios/vendor/moonlight-common-c/nanors/deps/obl/oblas_common.c',
    'ios/vendor/moonlight-common-c/nanors/deps/obl/oblas_lite.c',
    'ios/vendor/moonlight-common-c/enet/*.c',
    # chiaki (PlayStation Remote Play, AGPLv3): its core, its Remote Play over the Internet (holepunch through Sony's
    # servers, with curl from chiaki's own submodule, json-c and miniupnpc in vendor/, libevent's few calls on poll()
    # in Chiaki/event_shim.c), its protocol messages (nanopb, generated once in Chiaki/generated), its error
    # correction (jerasure, gf-complete) and mbedtls for the crypto. Chiaki/build-check.sh compiles the same list.
    'ios/Chiaki/*.c',
    'ios/Chiaki/generated/*.c',
    'ios/vendor/chiaki-ng/lib/src/*.c',
    'ios/vendor/chiaki-ng/lib/src/remote/{holepunch,rudp,rudpsendbuffer}.c',
    'ios/vendor/chiaki-ng/third-party/nanopb/pb_{common,encode,decode}.c',
    'ios/vendor/chiaki-ng/third-party/jerasure/src/{galois,jerasure,reed_sol,cauchy,liberation}.c',
    'ios/vendor/chiaki-ng/third-party/gf-complete/src/{gf,gf_wgen,gf_w4,gf_w8,gf_w16,gf_w32,gf_w64,gf_w128,gf_rand,gf_general,gf_cpu}.c',
    'ios/vendor/mbedtls/library/*.c',
    'ios/vendor/chiaki-ng/third-party/curl/lib/*.c',
    'ios/vendor/chiaki-ng/third-party/curl/lib/{vauth,vtls,vquic}/*.c',
    'ios/vendor/json-c/{arraylist,debug,json_c_version,json_object,json_patch,json_pointer,json_tokener,json_util,json_visit,linkhash,printbuf,random_seed,strerror_override}.c',
    'ios/vendor/miniupnp/miniupnpc/src/{addr_is_reserved,connecthostport,igd_desc_parse,minisoap,minissdpc,miniupnpc,miniwget,minixml,portlistingparse,receivedata,upnpcommands,upnpdev,upnperrors,upnpreplyparse}.c',
  ]
  s.preserve_paths = ['ios/vendor/moonlight-common-c/**/*.h', 'ios/vendor/chiaki-ng/**/*.h', 'ios/vendor/mbedtls/**/*.h', 'ios/vendor/json-c/**/*.h', 'ios/vendor/miniupnp/miniupnpc/**/*.h', 'ios/Chiaki/**/*.h']
  s.exclude_files = ['ios/vendor/moonlight-common-c/enet/win32.c', 'ios/vendor/chiaki-ng/lib/src/aia_openssl.c', 'ios/vendor/chiaki-ng/lib/src/ffmpegdecoder.c', 'ios/vendor/chiaki-ng/lib/src/pidecoder.c', 'ios/vendor/chiaki-ng/lib/src/opusdecoder.c', 'ios/vendor/chiaki-ng/lib/src/opusencoder.c']
  s.public_header_files = ['ios/Bridge/MLStreamSession.h', 'macos/WakenMacStreamView.h']
  s.frameworks = 'VideoToolbox', 'AVFoundation', 'AudioToolbox', 'CoreMedia', 'CoreVideo', 'GameController', 'CoreHaptics', 'Security', 'SystemConfiguration', 'CoreServices', 'IOKit', 'Carbon'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'HEADER_SEARCH_PATHS' => '"$(PODS_TARGET_SRCROOT)/ios/vendor/moonlight-common-c/src" "$(PODS_TARGET_SRCROOT)/ios/vendor/moonlight-common-c/enet/include" "$(PODS_TARGET_SRCROOT)/ios/vendor/moonlight-common-c/nanors" "$(PODS_TARGET_SRCROOT)/ios/vendor/moonlight-common-c/nanors/deps/obl" "$(PODS_TARGET_SRCROOT)/ios/Bridge" "$(PODS_TARGET_SRCROOT)/ios/Chiaki/include" "$(PODS_TARGET_SRCROOT)/ios/Chiaki/generated" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/lib/include" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/third-party/nanopb" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/third-party/jerasure/include" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/third-party/gf-complete/include" "$(PODS_TARGET_SRCROOT)/ios/vendor/mbedtls/include" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/third-party/curl/include"',
    # Quoted includes only (-iquote): curl's, json-c's and miniupnpc's private headers and generated configs, kept away
    # from the system's <...> headers. No header maps: Xcode searches them first, and the Pods project's one holds
    # every pod's headers flat (on a case-insensitive disk, json-c's "config.h" would be Yoga's Config.h). The
    # bridge's own headers are found through HEADER_SEARCH_PATHS instead.
    'USE_HEADERMAP' => 'NO',
    'USER_HEADER_SEARCH_PATHS' => '"$(PODS_TARGET_SRCROOT)/ios/Chiaki/net" "$(PODS_TARGET_SRCROOT)/ios/vendor/chiaki-ng/third-party/curl/lib" "$(PODS_TARGET_SRCROOT)/ios/vendor/miniupnp/miniupnpc/include"',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) HAS_SOCKLEN_T=1 HAS_FCNTL=1 HAS_IOCTL=1 HAS_POLL=1 HAS_GETADDRINFO=1 HAS_GETNAMEINFO=1 HAS_INET_PTON=1 HAS_INET_NTOP=1 HAS_MSGHDR_FLAGS=1 NDEBUG=1 CHIAKI_LIB_ENABLE_MBEDTLS=1 PB_C99_STATIC_ASSERT=1 CHIAKI_VERSION_MAJOR=1 CHIAKI_VERSION_MINOR=10 CHIAKI_VERSION_PATCH=1 HAVE_CONFIG_H=1 BUILDING_LIBCURL=1 CURL_STATICLIB=1 MINIUPNP_STATICLIB=1 MINIUPNPC_SET_SOCKET_TIMEOUT=1 MINIUPNPC_GET_SRC_ADDR=1',
  }
end

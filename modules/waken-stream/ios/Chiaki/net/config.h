/* json-c 0.17 (vendor/json-c) for Waken: what its CMake writes for macOS / iOS, or for MSVC on Windows. Found by
 * json-c's own `#include "config.h"`: this folder is only on the quoted-include path (-iquote). */
#ifndef WAKEN_JSONC_CONFIG_H
#define WAKEN_JSONC_CONFIG_H

#define HAVE_FCNTL_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIMITS_H 1
#define HAVE_LOCALE_H 1
#define HAVE_MEMORY_H 1
#define HAVE_STDARG_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_DECL_INFINITY 1
#define HAVE_DECL_ISINF 1
#define HAVE_DECL_ISNAN 1
#define HAVE_DECL_NAN 1
#define HAVE_OPEN 1
#define HAVE_REALLOC 1
#define HAVE_SETLOCALE 1
#define HAVE_SNPRINTF 1
#define HAVE_STRDUP 1
#define HAVE_STRERROR 1
#define HAVE_VPRINTF 1
#define HAVE_VSNPRINTF 1
#define HAVE_STRTOLL 1
#define HAVE_STRTOULL 1
#define STDC_HEADERS 1

#ifdef _WIN32
/* json-c tests WIN32 (io.h for read, open, close; Windows' own random seed), which MSVC leaves out: only _WIN32. */
#ifndef WIN32
#define WIN32 1
#endif
#define HAVE_DECL__FINITE 1
#define HAVE_DECL__ISNAN 1
/* No HAVE_STRNCASECMP: without it json-c maps strncasecmp to MSVC's _strnicmp. */
#else
#define HAVE_DLFCN_H 1
#define HAVE_STRINGS_H 1
#define HAVE_SYSLOG_H 1
#define HAVE_SYS_CDEFS_H 1
#define HAVE_SYS_PARAM_H 1
#define HAVE_SYS_RESOURCE_H 1
#define HAVE_UNISTD_H 1
#define HAVE_XLOCALE_H 1
#define HAVE_ARC4RANDOM 1
#define HAVE_ATOMIC_BUILTINS 1
#define HAVE_STRCASECMP 1
#define HAVE_STRNCASECMP 1
#define HAVE_USELOCALE 1
#define HAVE_VASPRINTF 1
#define HAVE_VSYSLOG 1
#define HAVE_GETRUSAGE 1
#define HAVE___THREAD 1
#define SPEC___THREAD __thread
#endif

#define JSON_C_HAVE_INTTYPES_H 1

#define PACKAGE "json-c"
#define PACKAGE_BUGREPORT "json-c@googlegroups.com"
#define PACKAGE_NAME "json-c"
#define PACKAGE_STRING "json-c 0.17.0"
#define PACKAGE_TARNAME "json-c"
#define PACKAGE_URL "https://github.com/json-c/json-c"
#define PACKAGE_VERSION "0.17.0"
#define VERSION "0.17.0"

#define SIZEOF_INT 4
#define SIZEOF_INT64_T 8
#define SIZEOF_LONG_LONG 8
#if defined(_WIN32)
#define SIZEOF_LONG 4
/* json-c's own SSIZE_T on Windows: the size of a pointer. */
#ifdef _WIN64
#define SIZEOF_SSIZE_T 8
#else
#define SIZEOF_SSIZE_T 4
#endif
#else
#define SIZEOF_LONG 8
#define SIZEOF_SSIZE_T 8
#endif
#define SIZEOF_SIZE_T 8

#endif

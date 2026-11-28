// SPDX-License-Identifier: LicenseRef-AGPL-3.0-only-OpenSSL
// Remote Play over the Internet for Waken's apps (iPhone, Mac, Windows): chiaki-ng's own sequence
// (gui/src/streamsession.cpp, ConnectPsnConnection) in one call, so the three bridges do the same thing.
#ifndef WAKEN_PSN_H
#define WAKEN_PSN_H

#ifdef _WIN32
#include <winsock2.h>
#include <ws2tcpip.h>
#else
#include <netinet/in.h>
#endif
#include <chiaki/remote/holepunch.h>

#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

/**
 * Wakes the console through Sony's servers and punches the control hole: UPnP on this network, a Remote Play session
 * on PSN, our offer, the session started for the console, the control socket. Blocks (seconds to a minute): call it
 * off the main thread, after chiaki_session_init with this holepunch session and before chiaki_session_start.
 * duid_hex: the console's id on the account (64 hex digits), as Sony's device list gives it; for a PS4, the account's
 * main PS4 (WAKEN_PSN_PS4_MAIN_DUID).
 */
ChiakiErrorCode waken_psn_connect(ChiakiHolepunchSession session, const char *duid_hex, bool ps5, ChiakiLog *log);

/** What waken_psn_connect's error means for the player, in French. */
const char *waken_psn_error_message(ChiakiErrorCode err);

/** chiaki-ng's id for "the account's main PS4": Sony lists PS5s only, a PS4 is reached as the primary one. */
#define WAKEN_PSN_PS4_MAIN_DUID "4141414141414141414141414141414141414141414141414141414141414141"

#ifdef __cplusplus
}
#endif

#endif

// SPDX-License-Identifier: LicenseRef-AGPL-3.0-only-OpenSSL
// chiaki's holepunch.c waits on its candidate sockets with a few libevent calls. Waken does not build libevent: this is
// that much of its API on poll(), implemented in Chiaki/event_shim.c. Same meaning as libevent for what chiaki does:
// a base, read events (EV_PERSIST), event_base_loopexit with or without a timeout, event_base_dispatch.
#ifndef WAKEN_EVENT2_EVENT_H
#define WAKEN_EVENT2_EVENT_H

#include <stdint.h>
#ifdef _WIN32
#include <winsock2.h>
typedef intptr_t evutil_socket_t;
#else
#include <sys/time.h>
typedef int evutil_socket_t;
#endif

#ifdef __cplusplus
extern "C" {
#endif

#define EV_TIMEOUT 0x01
#define EV_READ 0x02
#define EV_WRITE 0x04
#define EV_PERSIST 0x10

struct event_base;
struct event;
typedef void (*event_callback_fn)(evutil_socket_t fd, short events, void *arg);

struct event_base *event_base_new(void);
void event_base_free(struct event_base *base);
struct event *event_new(struct event_base *base, evutil_socket_t fd, short events, event_callback_fn cb, void *arg);
void event_free(struct event *ev);
int event_add(struct event *ev, const struct timeval *timeout);
int event_del(struct event *ev);
int event_base_loopexit(struct event_base *base, const struct timeval *timeout);
int event_base_dispatch(struct event_base *base);

#ifdef __cplusplus
}
#endif

#endif

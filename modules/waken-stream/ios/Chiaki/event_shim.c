// SPDX-License-Identifier: LicenseRef-AGPL-3.0-only-OpenSSL
// The libevent calls of chiaki's holepunch.c, on poll() (see include/event2/event.h).
#include <event2/event.h>

#include <stdbool.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <winsock2.h>
#include <windows.h>
#define waken_poll WSAPoll
typedef WSAPOLLFD waken_pollfd;
#else
#include <errno.h>
#include <poll.h>
#include <time.h>
#define waken_poll poll
typedef struct pollfd waken_pollfd;
#endif

struct event
{
	struct event_base *base;
	evutil_socket_t fd;
	short events;
	event_callback_fn cb;
	void *arg;
	bool added;
};

struct event_base
{
	struct event **events;
	size_t count;
	size_t capacity;
	bool exit_now;
	bool has_deadline;
	uint64_t deadline_ms;
};

static uint64_t now_ms(void)
{
#ifdef _WIN32
	return GetTickCount64();
#else
	struct timespec ts;
	clock_gettime(CLOCK_MONOTONIC, &ts);
	return (uint64_t)ts.tv_sec * 1000 + (uint64_t)ts.tv_nsec / 1000000;
#endif
}

struct event_base *event_base_new(void)
{
	return calloc(1, sizeof(struct event_base));
}

void event_base_free(struct event_base *base)
{
	if(!base)
		return;
	for(size_t i = 0; i < base->count; i++)
		base->events[i]->base = NULL;
	free(base->events);
	free(base);
}

struct event *event_new(struct event_base *base, evutil_socket_t fd, short events, event_callback_fn cb, void *arg)
{
	if(!base || !cb)
		return NULL;
	struct event *ev = calloc(1, sizeof(struct event));
	if(!ev)
		return NULL;
	ev->base = base;
	ev->fd = fd;
	ev->events = events;
	ev->cb = cb;
	ev->arg = arg;
	return ev;
}

int event_add(struct event *ev, const struct timeval *timeout)
{
	(void)timeout; // chiaki adds its sockets without one
	if(!ev || !ev->base)
		return -1;
	if(ev->added)
		return 0;
	struct event_base *base = ev->base;
	if(base->count == base->capacity)
	{
		size_t capacity = base->capacity ? base->capacity * 2 : 8;
		struct event **events = realloc(base->events, capacity * sizeof(struct event *));
		if(!events)
			return -1;
		base->events = events;
		base->capacity = capacity;
	}
	base->events[base->count++] = ev;
	ev->added = true;
	return 0;
}

int event_del(struct event *ev)
{
	if(!ev || !ev->added || !ev->base)
		return 0;
	struct event_base *base = ev->base;
	for(size_t i = 0; i < base->count; i++)
	{
		if(base->events[i] == ev)
		{
			memmove(&base->events[i], &base->events[i + 1], (base->count - i - 1) * sizeof(struct event *));
			base->count--;
			break;
		}
	}
	ev->added = false;
	return 0;
}

void event_free(struct event *ev)
{
	if(!ev)
		return;
	event_del(ev);
	free(ev);
}

int event_base_loopexit(struct event_base *base, const struct timeval *timeout)
{
	if(!base)
		return -1;
	if(!timeout)
	{
		base->exit_now = true;
		return 0;
	}
	base->has_deadline = true;
	base->deadline_ms = now_ms() + (uint64_t)timeout->tv_sec * 1000 + (uint64_t)(timeout->tv_usec + 999) / 1000;
	return 0;
}

// Runs until a callback asks to stop (loopexit without a timeout), the deadline passes, or no event is left; as
// libevent, it returns 0 then, 1 when there was nothing to wait on, -1 on error.
int event_base_dispatch(struct event_base *base)
{
	if(!base)
		return -1;
	int result = 0;
	waken_pollfd *fds = NULL;
	while(true)
	{
		if(base->exit_now)
			break;
		if(base->count == 0)
		{
			result = 1;
			break;
		}
		int wait = -1;
		if(base->has_deadline)
		{
			uint64_t now = now_ms();
			if(now >= base->deadline_ms)
				break;
			wait = (int)(base->deadline_ms - now);
		}
		size_t count = base->count;
		waken_pollfd *grown = realloc(fds, count * sizeof(waken_pollfd));
		if(!grown)
		{
			result = -1;
			break;
		}
		fds = grown;
		for(size_t i = 0; i < count; i++)
		{
			memset(&fds[i], 0, sizeof(waken_pollfd));
			fds[i].fd = (base->events[i]->fd);
			fds[i].events = (short)(((base->events[i]->events & EV_READ) ? POLLIN : 0) | ((base->events[i]->events & EV_WRITE) ? POLLOUT : 0));
		}
		int ready = waken_poll(fds, (unsigned long)count, wait);
		if(ready < 0)
		{
#ifndef _WIN32
			if(errno == EINTR)
				continue;
#endif
			result = -1;
			break;
		}
		if(ready == 0)
			continue; // the deadline check above ends the loop
		// Callbacks may free events: take the list as it was polled.
		struct event **polled = malloc(count * sizeof(struct event *));
		if(!polled)
		{
			result = -1;
			break;
		}
		memcpy(polled, base->events, count * sizeof(struct event *));
		for(size_t i = 0; i < count; i++)
		{
			short revents = fds[i].revents;
			if(!revents)
				continue;
			short what = 0;
			if(revents & (POLLIN | POLLERR | POLLHUP))
				what |= EV_READ;
			if(revents & POLLOUT)
				what |= EV_WRITE;
			what &= polled[i]->events;
			if(!what)
				continue;
			struct event *ev = polled[i];
			if(!(ev->events & EV_PERSIST))
				event_del(ev);
			ev->cb(ev->fd, what, ev->arg);
		}
		free(polled);
	}
	free(fds);
	base->exit_now = false;
	base->has_deadline = false;
	return result;
}

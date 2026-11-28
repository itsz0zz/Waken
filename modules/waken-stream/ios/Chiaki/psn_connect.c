// SPDX-License-Identifier: LicenseRef-AGPL-3.0-only-OpenSSL
// See include/waken_psn.h.
#include <waken_psn.h>

#include <string.h>

static int hex_value(char c)
{
	if(c >= '0' && c <= '9')
		return c - '0';
	if(c >= 'a' && c <= 'f')
		return c - 'a' + 10;
	if(c >= 'A' && c <= 'F')
		return c - 'A' + 10;
	return -1;
}

ChiakiErrorCode waken_psn_connect(ChiakiHolepunchSession session, const char *duid_hex, bool ps5, ChiakiLog *log)
{
	if(!session || !duid_hex)
		return CHIAKI_ERR_INVALID_DATA;
	uint8_t duid[32];
	size_t length = strlen(duid_hex);
	if(length != 2 * sizeof(duid))
	{
		CHIAKI_LOGE(log, "Waken PSN: the console id must be %zu hex digits, got %zu", 2 * sizeof(duid), length);
		return CHIAKI_ERR_INVALID_DATA;
	}
	for(size_t i = 0; i < sizeof(duid); i++)
	{
		int high = hex_value(duid_hex[2 * i]), low = hex_value(duid_hex[2 * i + 1]);
		if(high < 0 || low < 0)
			return CHIAKI_ERR_INVALID_DATA;
		duid[i] = (uint8_t)(high << 4 | low);
	}

	ChiakiErrorCode err = chiaki_holepunch_upnp_discover(session);
	if(err != CHIAKI_ERR_SUCCESS)
	{
		CHIAKI_LOGE(log, "Waken PSN: UPnP discovery failed");
		return err;
	}
	err = chiaki_holepunch_session_create(session);
	if(err != CHIAKI_ERR_SUCCESS)
	{
		CHIAKI_LOGE(log, "Waken PSN: creating the PSN session failed");
		return err;
	}
	err = holepunch_session_create_offer(session);
	if(err != CHIAKI_ERR_SUCCESS)
	{
		CHIAKI_LOGE(log, "Waken PSN: creating the offer for the control connection failed");
		return err;
	}
	err = chiaki_holepunch_session_start(session, duid, ps5 ? CHIAKI_HOLEPUNCH_CONSOLE_TYPE_PS5 : CHIAKI_HOLEPUNCH_CONSOLE_TYPE_PS4);
	if(err != CHIAKI_ERR_SUCCESS)
	{
		CHIAKI_LOGE(log, "Waken PSN: starting the session on the console failed");
		return err;
	}
	err = chiaki_holepunch_session_punch_hole(session, CHIAKI_HOLEPUNCH_PORT_TYPE_CTRL);
	if(err != CHIAKI_ERR_SUCCESS)
	{
		CHIAKI_LOGE(log, "Waken PSN: punching the control hole failed");
		return err;
	}
	CHIAKI_LOGI(log, "Waken PSN: control connection ready");
	return CHIAKI_ERR_SUCCESS;
}

const char *waken_psn_error_message(ChiakiErrorCode err)
{
	switch(err)
	{
		case CHIAKI_ERR_SUCCESS:
			return "";
		case CHIAKI_ERR_HOST_DOWN:
			return "La console n'a pas répondu à Sony : elle doit être allumée ou en mode repos, connectée à Internet, avec « Rester connecté à Internet » en mode repos.";
		case CHIAKI_ERR_HOST_UNREACH:
			return "Sony a joint la console, mais pas de chemin direct jusqu'à elle : un des deux réseaux bloque la connexion (NAT strict).";
		case CHIAKI_ERR_HTTP_NONOK:
			return "Sony a refusé la connexion : reconnecte ton compte PlayStation Network dans Waken.";
		case CHIAKI_ERR_NETWORK:
		case CHIAKI_ERR_TIMEOUT:
			return "Les serveurs de Sony ne répondent pas : vérifie la connexion Internet de cet appareil.";
		case CHIAKI_ERR_CANCELED:
			return "Connexion annulée.";
		case CHIAKI_ERR_INVALID_DATA:
			return "Console mal identifiée : ouvre-la à nouveau dans la liste des consoles de ton compte.";
		default:
			return "Connexion par Internet impossible.";
	}
}

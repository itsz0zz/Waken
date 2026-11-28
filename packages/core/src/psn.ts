import { HttpError, fetchWithTimeout } from './http';

/**
 * PlayStation Network sign-in, as the official Remote Play app does it (chiaki-ng's way): the user signs in on
 * Sony's own page, Sony sends the browser to its redirect address with a one-time code, and that code becomes the
 * account id a PS5 is linked with. The password never goes through Waken.
 */
const CLIENT_ID = 'ba495a24-818c-472b-b12d-ff231c1b5745';
const CLIENT_SECRET = 'mvaiZkRsAsI1IBkY';
const SCOPE = 'psn:clientapp referenceDataService:countryConfig.read pushNotification:webSocket.desktop.connect sessionManager:remotePlaySession.system.update';
const REDIRECT = 'https://remoteplay.dl.playstation.net/remoteplay/redirect';
const TOKEN_URL = 'https://auth.api.sonyentertainmentnetwork.com/2.0/oauth/token';

export const PSN_LOGIN_URL =
  'https://auth.api.sonyentertainmentnetwork.com/2.0/oauth/authorize?service_entity=urn:service-entity:psn&response_type=code' +
  `&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT)}&scope=${encodeURIComponent(SCOPE)}` +
  '&request_locale=fr_FR&ui=pr&service_logo=ps&layout_type=popup&smcid=remoteplay&prompt=always&PlatformPrivacyWs1=minimal';

export interface PsnAccount {
  /** The account id, 8 bytes little endian in base64: what a console is linked with. */
  accountId: string;
  /** For Remote Play over the Internet (Sony's servers): renews the access token. */
  refreshToken?: string;
  /** Sony's access token (about an hour), and when it ends (ms since 1970). */
  accessToken?: string;
  expiresAt?: number;
}

/** Fresh tokens from Sony's token endpoint. */
export interface PsnTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

/** A console of the PSN account, as Sony lists it for Remote Play (chiaki-ng's chiaki_holepunch_list_devices). */
export interface PsnConsole {
  /** Its id on the account, hex: what Remote Play over the Internet reaches it by. */
  duid: string;
  name: string;
  ps5: boolean;
  /** Remote Play is on in its settings (Paramètres, Système, Lecture à distance). */
  remotePlay: boolean;
}

/** The one-time code in the address Sony sent the browser to (or the code itself, pasted alone). */
export function psnCodeFrom(pasted: string): string | null {
  const text = pasted.trim();
  const match = /[?&]code=([^&#\s]+)/.exec(text);
  if (match) return decodeURIComponent(match[1]!);
  return /^[A-Za-z0-9_-]{4,}$/.test(text) ? text : null;
}

/** The account id as chiaki wants it: the user id's 8 bytes, little endian, in base64. */
export function accountIdFromUserId(userId: string): string {
  let value = BigInt(userId);
  const bytes: number[] = [];
  for (let i = 0; i < 8; i++) {
    bytes.push(Number(value & 0xffn));
    value >>= 8n;
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    out += alphabet[a >> 2]! + alphabet[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    out += b === undefined ? '=' : alphabet[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    out += c === undefined ? '=' : alphabet[c & 63]!;
  }
  return out;
}

const basic = () => {
  const raw = `${CLIENT_ID}:${CLIENT_SECRET}`;
  // btoa exists in React Native and in tests.
  return `Basic ${btoa(raw)}`;
};

async function requestTokens(body: string, refused: string, now: number): Promise<PsnTokens> {
  const token = await fetchWithTimeout(TOKEN_URL, { method: 'POST', headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' }, body }, 15_000);
  if (!token.ok) throw new HttpError(token.status, refused);
  const tokens = (await token.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!tokens.access_token) throw new Error('Sony n’a pas donné de jeton.');
  const seconds = typeof tokens.expires_in === 'number' && tokens.expires_in > 0 ? tokens.expires_in : 3600;
  return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresAt: now + seconds * 1000 };
}

/** Exchanges the code from Sony's redirect for the account id and its tokens. */
export async function psnAccountFromCode(code: string, now = Date.now()): Promise<PsnAccount> {
  const body = `grant_type=authorization_code&code=${encodeURIComponent(code)}&scope=${encodeURIComponent(SCOPE)}&redirect_uri=${encodeURIComponent(REDIRECT)}`;
  const tokens = await requestTokens(body, 'Sony a refusé le code : reconnecte-toi, il ne sert qu’une fois et expire vite.', now);
  const info = await fetchWithTimeout(`${TOKEN_URL}/${encodeURIComponent(tokens.accessToken)}`, { headers: { Authorization: basic() } }, 15_000);
  if (!info.ok) throw new HttpError(info.status, 'Compte PSN illisible.');
  const { user_id: userId } = (await info.json()) as { user_id?: string };
  if (!userId || !/^\d+$/.test(userId)) throw new Error('Compte PSN illisible.');
  return { accountId: accountIdFromUserId(userId), ...tokens };
}

/** A new access token from the refresh token, as chiaki-ng's PSNToken::RefreshPsnToken. Sony may renew both. */
export async function psnRefresh(refreshToken: string, now = Date.now()): Promise<PsnTokens> {
  const body = `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}&scope=${encodeURIComponent(SCOPE)}&redirect_uri=${encodeURIComponent(REDIRECT)}`;
  const tokens = await requestTokens(body, 'Sony a refusé de renouveler la connexion : reconnecte ton compte PlayStation Network.', now);
  return { ...tokens, refreshToken: tokens.refreshToken ?? refreshToken };
}

/** The account's access token, renewed a minute before it ends (as chiaki-ng). null: signed in before Waken kept tokens. */
export async function psnAccessToken(account: PsnAccount, now = Date.now()): Promise<{ token: string; renewed?: PsnTokens } | null> {
  if (account.accessToken && account.expiresAt && account.expiresAt - 60_000 > now) return { token: account.accessToken };
  if (!account.refreshToken) return null;
  const renewed = await psnRefresh(account.refreshToken, now);
  return { token: renewed.accessToken, renewed };
}

/** Sony's list of the account's consoles for Remote Play: the address chiaki-ng v1.10.1 reads (holepunch.c). */
export const PSN_DEVICES_URL = 'https://web.np.playstation.com/api/cloudAssistedNavigation/v2/users/me/clients?platform=PS5&includeFields=device&limit=10&offset=0';

/** The consoles Sony's answer names; entries it cannot read are left out. */
export function psnConsolesFrom(body: unknown): PsnConsole[] {
  const clients = (body as { clients?: unknown } | null)?.clients;
  if (!Array.isArray(clients)) throw new Error('Réponse de Sony illisible (liste des consoles).');
  const out: PsnConsole[] = [];
  for (const client of clients as Array<Record<string, unknown>>) {
    const duid = typeof client?.duid === 'string' ? client.duid.trim().toLowerCase() : '';
    const device = (client?.device ?? {}) as Record<string, unknown>;
    if (!/^[0-9a-f]{64}$/.test(duid) || typeof device.name !== 'string') continue;
    const features = Array.isArray(device.enabledFeatures) ? device.enabledFeatures : [];
    out.push({ duid, name: device.name, ps5: true, remotePlay: features.includes('remotePlay') });
  }
  return out;
}

/**
 * The PS5s of the account (Sony lists those only: a PS4 is reached over the Internet as the account's main PS4, see
 * PSN_PS4_MAIN_DUID). Needs an access token from psnAccessToken.
 */
export async function psnConsoles(accessToken: string): Promise<PsnConsole[]> {
  const res = await fetchWithTimeout(PSN_DEVICES_URL, { headers: { Authorization: `Bearer ${accessToken}`, 'Accept-Language': 'jp' } }, 15_000);
  if (res.status === 401 || res.status === 403) throw new HttpError(res.status, 'Sony a refusé la liste des consoles : reconnecte ton compte PlayStation Network.');
  if (!res.ok) throw new HttpError(res.status, `Sony ne donne pas la liste des consoles (erreur ${res.status}).`);
  return psnConsolesFrom(await res.json());
}

/** chiaki-ng's id for the account's main PS4 (32 bytes of 0x41): Sony wakes and joins that one. */
export const PSN_PS4_MAIN_DUID = '41'.repeat(32);

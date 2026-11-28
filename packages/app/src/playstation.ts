import { platform } from './platform';
import { psnAccessToken, psnConsoles, type Device, type PlayStationLink, type PsnConsole } from '@waken/core';
import { useWaken } from './store';

/** A console answering on this network. */
export interface FoundConsole {
  host: string;
  name: string;
  id: string;
  ps5: boolean;
  /** ready: on; standby: rest mode, can be woken. */
  state: 'ready' | 'standby' | 'unknown';
  systemVersion?: string;
  app?: string;
}

/** What each app gives (iPhone and Mac: MLPlayStation over chiaki). */
export interface PlayStationApi {
  discover(seconds: number): Promise<FoundConsole[]>;
  register(host: string, ps5: boolean, accountId: string, pin: string): Promise<Omit<PlayStationLink, 'host'>>;
  wake(host: string, registKey: string, ps5: boolean): Promise<void>;
}

/** The same API from the native modules' plain answers. */
export function playstationFrom(native: {
  discover(seconds: number): Promise<Record<string, unknown>[]>;
  registerConsole(host: string, ps5: boolean, accountId: string, pin: string): Promise<Record<string, unknown>>;
  wake(host: string, registKey: string, ps5: boolean): Promise<void>;
}): PlayStationApi {
  return {
    discover: async (seconds) =>
      (await native.discover(seconds)).map((c) => ({
        host: String(c.host),
        name: String(c.name || 'PlayStation'),
        id: String(c.id ?? ''),
        ps5: c.ps5 === true,
        state: c.state === 'ready' || c.state === 'standby' ? c.state : 'unknown',
        systemVersion: c.systemVersion ? String(c.systemVersion) : undefined,
        app: c.app ? String(c.app) : undefined,
      })),
    register: async (host, ps5, accountId, pin) => {
      const r = await native.registerConsole(host, ps5, accountId, pin);
      return {
        ps5: r.ps5 === true,
        registKey: String(r.registKey),
        rpKey: String(r.rpKey),
        rpKeyType: Number(r.rpKeyType ?? 0),
        mac: String(r.mac ?? ''),
        nickname: String(r.nickname || 'PlayStation'),
      };
    },
    wake: (host, registKey, ps5) => native.wake(host, registKey, ps5),
  };
}

/** A console linked with this app: a machine of the list, woken and streamed through chiaki. */
export function consoleDevice(host: string, link: Omit<PlayStationLink, 'host'>): Device {
  return {
    id: `ps-${link.mac || host}`,
    name: link.nickname,
    kind: 'playstation',
    detail: link.ps5 ? 'PS5' : 'PS4',
    wake: { type: 'playstation' },
    playstation: { ...link, host },
  };
}

/**
 * A console of the PSN account, added without being on its network: no address nor keys, played over the Internet
 * only. chiaki links it through PSN each time it connects (no code), the way chiaki-ng's remote play does.
 */
export function accountConsoleDevice(console: PsnConsole): Device {
  return {
    id: `ps-${console.duid}`,
    name: console.name,
    kind: 'playstation',
    detail: console.ps5 ? 'PS5' : 'PS4',
    wake: { type: 'playstation' },
    playstation: { host: '', ps5: console.ps5, registKey: '', rpKey: '', rpKeyType: 0, mac: '', nickname: console.name, duid: console.duid },
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A PSN access token for Remote Play over the Internet, renewed and kept when it is about to end. null: no account,
 * or one signed in before Waken kept Sony's tokens (sign in again).
 */
export async function freshPsnToken(): Promise<string | null> {
  const account = useWaken.getState().settings.psn;
  if (!account) return null;
  const fresh = await psnAccessToken(account);
  if (!fresh) return null;
  if (fresh.renewed) useWaken.getState().updateSettings({ psn: { ...account, ...fresh.renewed } });
  return fresh.token;
}

/** The PS5s of the PSN account (Sony's list). Throws when Sony refuses; null without tokens. */
export async function accountConsoles(): Promise<PsnConsole[] | null> {
  const token = await freshPsnToken();
  return token ? psnConsoles(token) : null;
}

/**
 * Gives the linked consoles their id on the account: Sony's list names them as the console does (its nickname), the
 * match chiaki-ng makes. Returns the devices that changed.
 */
export function withAccountIds(devices: Device[], consoles: PsnConsole[]): Device[] {
  const changed: Device[] = [];
  for (const device of devices) {
    const link = device.playstation;
    if (!link || !link.ps5) continue;
    const match = consoles.find((c) => c.ps5 && c.name === link.nickname);
    if (match && match.duid !== link.duid) changed.push({ ...device, playstation: { ...link, duid: match.duid } });
  }
  return changed;
}

/**
 * Wakes a linked console and says how to reach it. On its network: woken here, then waited for until it says it is
 * on (up to a minute and a half: a PS5 takes about twenty seconds), 'local'. Away from it, for a console with its id
 * on the account: 'remote', Sony's servers wake it when the stream starts.
 */
export async function wakeConsole(device: Device, onState?: (state: FoundConsole['state'] | 'absent') => void, signal?: AbortSignal): Promise<'local' | 'remote'> {
  const api = platform().playstation;
  const link = device.playstation;
  if (!api || !link) throw new Error('Cette app ne sait pas encore réveiller une PlayStation.');
  // Added from the account, never linked on its network: only Sony's servers know how to reach and wake it.
  if (!link.host || !link.registKey) {
    if (link.duid) return 'remote';
    throw new Error(`${device.name} n’est pas liée : ajoute-la depuis PlayStation, Consoles de ton compte.`);
  }
  const state = async () => (await api.discover(1.5)).find((c) => c.host === link.host || (link.mac && c.id.toLowerCase().endsWith(link.mac.toLowerCase())));
  let found = await state();
  onState?.(found?.state ?? 'absent');
  if (found?.state === 'ready') return 'local';
  if (!found && link.duid) return 'remote';
  await api.wake(link.host, link.registKey, link.ps5);
  const until = Date.now() + 90_000;
  while (Date.now() < until) {
    if (signal?.aborted) throw new Error('Annulé');
    await sleep(2000);
    found = await state();
    onState?.(found?.state ?? 'absent');
    if (found?.state === 'ready') return 'local';
  }
  throw new Error(
    link.duid
      ? `${device.name} ne répond pas : elle doit être en mode repos (pas éteinte).`
      : `${device.name} ne répond pas : elle doit être en mode repos (pas éteinte), sur ce réseau. Pour la joindre d’ailleurs, ouvre-la dans PlayStation, Consoles de ton compte.`,
  );
}

/** The native view's state as the shared screens know it. A console asking its sign-in code ends the stream for now. */
export function playStationState(native: { state: string; message?: string }): import('./platform').StreamState {
  switch (native.state) {
    case 'streaming':
    case 'stopped':
    case 'connecting':
      return { state: native.state };
    case 'pin':
      return { state: 'error', message: 'La console demande son code de connexion : retire-le (Paramètres, Utilisateurs et comptes, Connexion) pour l’instant.' };
    default:
      return { state: 'error', message: native.message ?? 'Erreur de stream' };
  }
}

/** The view's flattened props, shared by the iPhone and Mac wrappers. */
export function playStationNativeProps(p: import('./platform').PlayStationViewProps) {
  return {
    link: { ...p.link } as Record<string, unknown>,
    videoHeight: Math.min(p.settings.height, 1080),
    fps: p.settings.fps >= 60 ? 60 : 30,
    bitrateKbps: p.settings.bitrate,
    hevc: p.settings.codec !== 'h264',
    muted: p.muted ?? false,
    onStateChange: (e: { nativeEvent: { state: string; message?: string } }) => p.onStateChange(playStationState(e.nativeEvent)),
    onStats: (e: { nativeEvent: import('./platform').StreamStats }) => p.onStats(e.nativeEvent),
  };
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PSN_DEVICES_URL, accountIdFromUserId, psnAccessToken, psnCodeFrom, psnConsoles, psnConsolesFrom } from '../src';

describe('PSN', () => {
  it('turns a user id into the account id chiaki links with', () => {
    // 1234567890123456789 = 0x112210F47DE98115, little endian.
    expect(accountIdFromUserId('1234567890123456789')).toBe(Buffer.from([0x15, 0x81, 0xe9, 0x7d, 0xf4, 0x10, 0x22, 0x11]).toString('base64'));
    expect(Buffer.from(accountIdFromUserId('42'), 'base64')).toHaveLength(8);
  });

  it('finds the code in the address Sony sent the browser to', () => {
    expect(psnCodeFrom('https://remoteplay.dl.playstation.net/remoteplay/redirect?code=AbC123&cid=x')).toBe('AbC123');
    expect(psnCodeFrom('  v3.AbCdEf  '.replace('.', ''))).toBe('v3AbCdEf');
    expect(psnCodeFrom('https://example.com/nothing')).toBeNull();
  });

  const duid = '00000007004100800123456789abcdef0123456789abcdef0123456789abcdef'.slice(0, 64);

  it('reads the consoles of the account from Sony\'s list', () => {
    const consoles = psnConsolesFrom({
      clients: [
        { duid: duid.toUpperCase(), device: { name: 'PS5 de Léo', enabledFeatures: ['remotePlay', 'other'] } },
        { duid, device: { name: 'Salon', enabledFeatures: [] } },
        { duid: 'trop-court', device: { name: 'Illisible' } },
        { device: { name: 'Sans id' } },
      ],
    });
    expect(consoles).toEqual([
      { duid, name: 'PS5 de Léo', ps5: true, remotePlay: true },
      { duid, name: 'Salon', ps5: true, remotePlay: false },
    ]);
    expect(() => psnConsolesFrom({})).toThrow();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('asks Sony for the list with the access token', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ clients: [{ duid, device: { name: 'PS5', enabledFeatures: ['remotePlay'] } }] })));
    vi.stubGlobal('fetch', fetch);
    expect(await psnConsoles('jeton')).toHaveLength(1);
    expect(fetch).toHaveBeenCalledWith(PSN_DEVICES_URL, expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer jeton' }) }));
  });

  it('keeps a valid access token and renews one about to end', async () => {
    const now = 1_000_000;
    expect(await psnAccessToken({ accountId: 'a', accessToken: 'ok', expiresAt: now + 10 * 60_000 }, now)).toEqual({ token: 'ok' });
    expect(await psnAccessToken({ accountId: 'a', accessToken: 'vieux', expiresAt: now + 30_000 }, now)).toBeNull();
    const fetch = vi.fn(async () => new Response(JSON.stringify({ access_token: 'neuf', expires_in: 3600 })));
    vi.stubGlobal('fetch', fetch);
    const fresh = await psnAccessToken({ accountId: 'a', refreshToken: 'r', accessToken: 'vieux', expiresAt: now }, now);
    expect(fresh).toEqual({ token: 'neuf', renewed: { accessToken: 'neuf', refreshToken: 'r', expiresAt: now + 3_600_000 } });
    expect(String((fetch.mock.calls[0] as unknown[])[1] && ((fetch.mock.calls[0] as unknown[])[1] as RequestInit).body)).toContain('grant_type=refresh_token&refresh_token=r');
  });
});

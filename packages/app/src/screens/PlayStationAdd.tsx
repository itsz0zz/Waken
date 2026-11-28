import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Text, View } from 'react-native';
import { Check, Gamepad2, Globe, Plus, RefreshCw, Search, UserRound } from 'lucide-react-native';
import { PSN_LOGIN_URL, PSN_PS4_MAIN_DUID, psnAccountFromCode, psnCodeFrom, type PsnConsole } from '@waken/core';
import { Card, colors, Display, Field, IconBubble, PillButton, type } from '@waken/ui';
import { useNav } from '../nav';
import { platform } from '../platform';
import { accountConsoleDevice, accountConsoles, consoleDevice, withAccountIds, type FoundConsole } from '../playstation';
import { useWaken } from '../store';
import { BackHeader } from './parts';
import { Screen } from './Screen';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Linking a PS5 or PS4, once: the PlayStation Network account (signed in on Sony's own page), the console on this
 * network, then the 8-digit code it shows in Settings, System, Remote Play, Link device. The account's consoles
 * (Sony's list) show under the account: a linked one is then played from anywhere, through Sony's servers.
 */
export function PlayStationAddScreen() {
  const nav = useNav();
  const api = platform().playstation;
  const account = useWaken((s) => s.settings.psn);
  const update = useWaken((s) => s.updateSettings);
  const upsert = useWaken((s) => s.upsertDevice);
  const devices = useWaken((s) => s.devices);
  const remoteReady = !!account?.refreshToken;

  const [pasted, setPasted] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [consoles, setConsoles] = useState<FoundConsole[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [chosen, setChosen] = useState<{ host: string; ps5: boolean } | null>(null);
  const [manual, setManual] = useState('');
  const [manualPs5, setManualPs5] = useState(true);
  const [pin, setPin] = useState('');
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ofAccount, setOfAccount] = useState<PsnConsole[] | null>(null);
  const [listing, setListing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const list = async () => {
    setListing(true);
    setListError(null);
    try {
      const found = (await accountConsoles()) ?? [];
      setOfAccount(found);
      // A console linked here and named the same on the account: playable from anywhere from now on.
      for (const changed of withAccountIds(useWaken.getState().devices, found)) upsert(changed);
    } catch (e) {
      setListError(message(e));
    } finally {
      setListing(false);
    }
  };
  useEffect(() => {
    if (remoteReady && api) void list();
  }, [remoteReady]);

  if (!api) {
    return (
      <Screen ground="sky" maxWidth={600}>
        <BackHeader title="PlayStation" />
        <Card style={{ marginTop: 22 }}>
          <Text style={[type.body, { color: colors.ink2 }]}>Cette version de l'app ne gère pas encore la PlayStation.</Text>
        </Card>
      </Screen>
    );
  }

  const signIn = async () => {
    const code = psnCodeFrom(pasted);
    if (!code) return setError("Colle l'adresse complète de la page où Sony t'a envoyé après la connexion.");
    setSigningIn(true);
    setError(null);
    try {
      update({ psn: await psnAccountFromCode(code) });
      setPasted('');
    } catch (e) {
      setError(message(e));
    } finally {
      setSigningIn(false);
    }
  };

  const search = async () => {
    setSearching(true);
    setError(null);
    try {
      const found = await api.discover(3);
      setConsoles(found);
      if (found.length === 1) setChosen({ host: found[0]!.host, ps5: found[0]!.ps5 });
    } catch (e) {
      setError(message(e));
    } finally {
      setSearching(false);
    }
  };

  const link = async () => {
    const target = chosen ?? (manual.trim() ? { host: manual.trim(), ps5: manualPs5 } : null);
    if (!target || !account) return;
    setLinking(true);
    setError(null);
    try {
      const linked = await api.register(target.host, target.ps5, account.accountId, pin);
      const fresh = consoleDevice(target.host, linked);
      const device = withAccountIds([fresh], ofAccount ?? [])[0] ?? fresh;
      // Added from the account before: the same console, now with its address and keys (woken on its network too).
      const added = devices.find((d) => d.playstation?.duid && d.playstation.duid === device.playstation?.duid);
      upsert(added ? { ...device, id: added.id } : device);
      nav.machines();
    } catch (e) {
      setError(message(e));
    } finally {
      setLinking(false);
    }
  };

  return (
    <Screen ground="sky" maxWidth={600}>
      <BackHeader title="PlayStation" />
      <Display size={64} style={{ marginTop: 18 }}>
        Ta PS5
      </Display>

      <Card lifted style={{ marginTop: 22, gap: 12 }}>
        <Step n={1} icon={UserRound} title="Compte PlayStation Network" done={!!account} />
        {account ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={[type.caption, { flex: 1, color: colors.ink2 }]}>Connecté. Les consoles se lient avec ce compte.</Text>
            <PillButton label="Changer" size="sm" variant="white" onPress={() => update({ psn: undefined })} />
          </View>
        ) : (
          <>
            <Text style={[type.caption, { color: colors.ink2 }]}>
              Connecte-toi sur la page de Sony (ton mot de passe reste chez Sony). Une fois connecté, la page affiche une adresse
              « remoteplay.dl.playstation.net/… » : copie-la et colle-la ici.
            </Text>
            <PillButton label="Se connecter à PlayStation Network" onPress={() => void Linking.openURL(PSN_LOGIN_URL)} />
            <Field label="Adresse de la page après la connexion" value={pasted} onChangeText={setPasted} placeholder="https://remoteplay.dl.playstation.net/remoteplay/redirect?code=…" />
            <PillButton label="Valider" size="sm" loading={signingIn} disabled={!pasted.trim() || signingIn} onPress={() => void signIn()} />
          </>
        )}
      </Card>

      {account ? (
        <Card lifted style={{ marginTop: 16, gap: 12 }}>
          <Step icon={Globe} title="Consoles de ton compte" done={false} />
          {remoteReady ? (
            <>
              <Text style={[type.caption, { color: colors.ink2 }]}>
                Celles que Sony connaît pour la lecture à distance. Ajoute la tienne : elle se réveille et se joue de partout, par
                Internet, sans être sur son réseau ni taper de code.
              </Text>
              <PillButton label="Actualiser" icon={RefreshCw} size="sm" variant="white" loading={listing} disabled={listing} onPress={() => void list()} />
              {ofAccount?.map((c) => {
                const linked = devices.find((d) => d.playstation?.duid === c.duid);
                const status = !c.remotePlay
                  ? 'lecture à distance désactivée sur la console'
                  : linked
                    ? 'ajoutée : jouable de partout'
                    : 'pas encore ajoutée';
                return (
                  <View key={c.duid} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <IconBubble icon={linked && c.remotePlay ? Check : Gamepad2} color={linked && c.remotePlay ? colors.online : colors.violet} />
                    <Text style={[type.caption, { flex: 1, color: colors.ink }]}>
                      {c.name} · {c.ps5 ? 'PS5' : 'PS4'} · {status}
                    </Text>
                    {c.remotePlay && !linked ? (
                      <PillButton
                        label="Ajouter"
                        icon={Plus}
                        size="sm"
                        variant="ink"
                        onPress={() => {
                          upsert(accountConsoleDevice(c));
                          nav.machines();
                        }}
                      />
                    ) : null}
                  </View>
                );
              })}
              {ofAccount && ofAccount.length === 0 ? <Text style={[type.caption, { color: colors.ink2 }]}>Sony ne connaît aucune PS5 sur ce compte.</Text> : null}
              {devices
                .filter((d) => d.playstation && !d.playstation.ps5)
                .map((d) => {
                  const on = d.playstation!.duid === PSN_PS4_MAIN_DUID;
                  return (
                    <View key={d.id} style={{ gap: 8 }}>
                      <Text style={[type.caption, { color: colors.ink2 }]}>
                        {d.name} (PS4) : Sony ne liste pas les PS4, il joint celle définie comme console principale du compte.
                      </Text>
                      <PillButton
                        label={on ? 'Jouable de partout' : 'C’est ma PS4 principale'}
                        icon={on ? Check : Globe}
                        size="sm"
                        variant={on ? 'ink' : 'white'}
                        onPress={() => upsert({ ...d, playstation: { ...d.playstation!, duid: on ? undefined : PSN_PS4_MAIN_DUID } })}
                      />
                    </View>
                  );
                })}
              {listError ? <Text style={[type.caption, { color: colors.danger }]}>{listError}</Text> : null}
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={[type.caption, { flex: 1, color: colors.ink2 }]}>
                Reconnecte ton compte pour voir ses consoles et jouer hors de chez toi.
              </Text>
              <PillButton label="Reconnecter" size="sm" variant="white" onPress={() => update({ psn: undefined })} />
            </View>
          )}
        </Card>
      ) : null}

      <Card lifted style={{ marginTop: 16, gap: 12, opacity: account ? 1 : 0.5 }}>
        <Step n={2} icon={Search} title="La console" done={!!chosen} />
        <Text style={[type.caption, { color: colors.ink2 }]}>Ou, quand tu es chez elle : allumée ou en mode repos, sur le même réseau que cet appareil. Liée ainsi, elle se réveille aussi sans passer par Sony.</Text>
        <PillButton label="Chercher" icon={Search} size="sm" variant="white" loading={searching} disabled={!account || searching} onPress={() => void search()} />
        {searching ? <ActivityIndicator color={colors.ink} /> : null}
        {consoles?.map((c) => {
          const on = chosen?.host === c.host;
          return (
            <PillButton
              key={c.host}
              label={`${c.name} · ${c.ps5 ? 'PS5' : 'PS4'} · ${c.state === 'ready' ? 'allumée' : c.state === 'standby' ? 'en repos' : c.host}`}
              size="sm"
              variant={on ? 'ink' : 'white'}
              icon={on ? Check : Gamepad2}
              onPress={() => setChosen({ host: c.host, ps5: c.ps5 })}
            />
          );
        })}
        {consoles && consoles.length === 0 ? <Text style={[type.caption, { color: colors.ink2 }]}>Aucune console trouvée sur ce réseau.</Text> : null}
        {/* Always there: the search can miss a console (another network, a blocked broadcast). */}
        <Text style={[type.caption, { color: colors.ink2 }]}>
          Ou tape son adresse : sur la console, Paramètres, Réseau, Afficher l’état de la connexion (adresse IP).
        </Text>
        <Field
          label="Adresse de la console"
          value={manual}
          onChangeText={(t) => {
            setManual(t);
            if (t.trim()) setChosen(null);
          }}
          placeholder="192.168.1.20"
          keyboardType="numbers-and-punctuation"
        />
        {manual.trim() ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <PillButton label="PS5" size="sm" variant={manualPs5 ? 'ink' : 'white'} onPress={() => setManualPs5(true)} />
            <PillButton label="PS4" size="sm" variant={manualPs5 ? 'white' : 'ink'} onPress={() => setManualPs5(false)} />
          </View>
        ) : null}
      </Card>

      <Card lifted style={{ marginTop: 16, gap: 12, opacity: chosen || manual.trim() ? 1 : 0.5 }}>
        <Step n={3} icon={Gamepad2} title="Le code de liaison" done={false} />
        <Text style={[type.caption, { color: colors.ink2 }]}>
          Sur la console : Paramètres, Système, Lecture à distance. Active d’abord « Activer la lecture à distance » : l’option
          « Associer un appareil » apparaît alors, avec un code à 8 chiffres.
        </Text>
        <Field label="Code à 8 chiffres" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" placeholder="12345678" />
        <PillButton label="Lier la console" loading={linking} disabled={!account || !(chosen || manual.trim()) || pin.length !== 8 || linking} onPress={() => void link()} />
      </Card>

      {error ? <Text style={[type.body, { color: colors.danger, marginTop: 16 }]}>{error}</Text> : null}
    </Screen>
  );
}

function Step({ n, icon, title, done }: { n?: number; icon: typeof Search; title: string; done: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconBubble icon={done ? Check : icon} color={done ? colors.online : colors.violet} />
      <Text style={[type.label, { color: colors.ink }]}>
        {n ? `${n}. ${title}` : title}
      </Text>
    </View>
  );
}

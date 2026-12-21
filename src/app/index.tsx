import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { router, Stack, useFocusEffect } from 'expo-router';
import { ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { aggiornaSessione, caricaEsercizi, caricaSessioni, salvaTuttiEsercizi, SessioneAttiva, spostaInLista } from '../archivio';
import { SceltaDolore } from '../componenti/Dolore';
import { sottotitolo } from '../formato';
import { sistemaAttiva } from '../sessione';
import { giornoLocale, inPausa, volteOggi } from '../storico';
import { Dolore, Esercizio } from '../tipi';
import { colori, ImmagineEsercizio } from '../ui';
import { TastoMuto } from '../componenti/TastoMuto';

export default function Home() {
  const [esercizi, setEsercizi] = useState<Esercizio[]>([]);
  const [attiva, setAttiva] = useState<SessioneAttiva | null>(null);
  const [volte, setVolte] = useState<Record<string, number>>({});
  const insets = useSafeAreaInsets();
  // Esercizio finito mentre eri fuori (es. tutore ad app chiusa): la Home chiede il dolore.
  // Solo se è in primo piano: con il Timer aperto sopra, la domanda la fa il Timer.
  const [chiedi, setChiedi] = useState<{ id: string; nome: string } | null>(null);
  const [dolore, setDolore] = useState<Dolore | undefined>(undefined);
  const inPrimoPiano = useRef(false);

  const ricarica = useCallback(() => {
    caricaEsercizi().then(async (e) => {
      setEsercizi(e);
      const { attiva: a, chiusa } = await sistemaAttiva(e, Date.now());
      setAttiva(a);
      setVolte(volteOggi(await caricaSessioni(), giornoLocale(new Date()))); // dopo sistemaAttiva: include la sessione appena chiusa
      if (chiusa && inPrimoPiano.current) {
        setDolore(undefined);
        setChiedi(chiusa);
      }
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      inPrimoPiano.current = true;
      ricarica();
      return () => {
        inPrimoPiano.current = false;
      };
    }, [ricarica]),
  );

  async function scegliDolore(d: Dolore) {
    setDolore(d);
    if (chiedi) await aggiornaSessione(chiedi.id, { dolore: d });
    setChiedi(null);
  }

  // Esercizio finito mentre l'app è aperta su un'altra schermata: chiude la sessione e toglie il banner.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(ricarica);
    return () => sub.remove();
  }, [ricarica]);

  const inCorso = attiva && esercizi.find((e) => e.id === attiva.esercizioId);
  const apriTimer = (id: string) => router.push({ pathname: '/timer/[id]', params: { id } });
  const oggi = giornoLocale(new Date());
  const attivi = esercizi.filter((e) => !inPausa(e, oggi));
  const inPausaOggi = esercizi.filter((e) => inPausa(e, oggi));

  // Riordino: tieni premuto un riquadro e trascinalo. Usa gli eventi di tocco della griglia (arrivano anche
  // mentre il dito si sposta), senza librerie di gesti: sono escluse dalla build Android (percorsi lunghi su Windows).
  // trascina: dito rispetto alla griglia + misure per disegnare il riquadro sollevato.
  const [trascina, setTrascina] = useState<{ id: string; x: number; y: number; w: number; h: number } | null>(null);
  const [ordine, setOrdine] = useState<string[] | null>(null); // ordine provvisorio mentre trascini
  const griglia = useRef<ComponentRef<typeof View>>(null);
  const altezza = useRef(0); // altezza di un riquadro (dal primo)
  const corso = useRef<{ id: string | null; ordine: string[]; x: number; y: number; w: number; h: number }>({ id: null, ordine: [], x: 0, y: 0, w: 0, h: 0 });

  function inizia(id: string, e: GestureResponderEvent) {
    const { pageX, pageY } = e.nativeEvent;
    griglia.current?.measureInWindow((x: number, y: number, w: number) => {
      const h = altezza.current;
      corso.current = { id, ordine: attivi.map((a) => a.id), x, y, w, h };
      setOrdine(corso.current.ordine);
      setTrascina({ id, x: pageX - x, y: pageY - y, w, h });
    });
  }

  function muovi(e: GestureResponderEvent) {
    const c = corso.current;
    if (!c.id) return;
    const x = e.nativeEvent.pageX - c.x;
    const y = e.nativeEvent.pageY - c.y;
    const dove = Math.min(c.ordine.length - 1, Math.max(0, Math.floor(y / (c.h + 12))) * 2 + (x > c.w / 2 ? 1 : 0));
    const da = c.ordine.indexOf(c.id);
    if (dove !== da) {
      c.ordine = spostaInLista(c.ordine, da, dove);
      setOrdine(c.ordine);
    }
    setTrascina({ id: c.id, x, y, w: c.w, h: c.h });
  }

  async function finisci() {
    const { id, ordine: o } = corso.current;
    if (!id) return;
    corso.current = { ...corso.current, id: null, ordine: [] };
    setTrascina(null);
    setOrdine(null);
    // Gli esercizi in pausa restano in fondo, nel loro ordine.
    const nuovo = [...o.flatMap((i) => esercizi.filter((e) => e.id === i)), ...esercizi.filter((e) => !o.includes(e.id))];
    if (nuovo.some((e, i) => e.id !== esercizi[i]?.id)) {
      setEsercizi(nuovo);
      await salvaTuttiEsercizi(nuovo);
    }
  }

  const visibili = ordine ? ordine.flatMap((i) => attivi.filter((e) => e.id === i)) : attivi;
  const trascinato = trascina && esercizi.find((e) => e.id === trascina.id);

  const contenuto = (item: Esercizio, pausa = false) => (
    <>
      <ImmagineEsercizio immagine={item.immagine} size={96} />
      <Text style={s.nome} numberOfLines={2}>{item.nome}</Text>
      <Text style={s.sotto}>{pausa ? 'In pausa' : sottotitolo(item.ripetizioni, item.tenutaSecondi, item.riposoSecondi)}</Text>
    </>
  );

  const card = (item: Esercizio, pausa = false, primo = false) => (
    <Pressable
      key={item.id}
      style={({ pressed }) => [s.card, pausa && s.cardPausa, pressed && { opacity: 0.7 }, trascina?.id === item.id && { opacity: 0.15 }]}
      onPress={() => apriTimer(item.id)}
      onLongPress={pausa ? undefined : (e) => inizia(item.id, e)}
      delayLongPress={350}
      onLayout={primo ? (e) => (altezza.current = e.nativeEvent.layout.height) : undefined}
    >
      {contenuto(item, pausa)}
      {!!volte[item.id] && <Text style={s.volte}>×{volte[item.id]}</Text>}
      <Pressable
        style={s.modifica}
        onPress={() => router.push({ pathname: '/esercizio/[id]', params: { id: item.id } })}
        hitSlop={10}
        accessibilityLabel={`Modifica ${item.nome}`}
      >
        <MaterialCommunityIcons name="pencil" size={22} color={colori.tenue} />
      </Pressable>
    </Pressable>
  );

  return (
    <View style={s.schermo}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 20 }}>
              <TastoMuto />
              <Pressable onPress={() => router.push('/storico')} hitSlop={12} accessibilityLabel="Storico">
                <MaterialCommunityIcons name="history" size={28} color={colori.accento} />
              </Pressable>
              <Pressable onPress={() => router.push('/impostazioni')} hitSlop={12} accessibilityLabel="Impostazioni">
                <MaterialCommunityIcons name="cog-outline" size={28} color={colori.accento} />
              </Pressable>
            </View>
          ),
        }}
      />
      {inCorso && (
        <Pressable style={s.banner} onPress={() => apriTimer(inCorso.id)}>
          <Text style={s.bannerTesto}>Esercizio in corso: {inCorso.nome} — tocca per tornare</Text>
        </Pressable>
      )}
      <ScrollView scrollEnabled={!trascina} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 110 }}>
        {attivi.length === 0 && (
          <Text style={s.vuoto}>{inPausaOggi.length ? 'Tutti gli esercizi sono in pausa' : 'Nessun esercizio. Aggiungine uno con +'}</Text>
        )}
        {/* Un solo contenitore che va a capo (non righe separate): spostando un riquadro in un'altra riga
            React lo ricreerebbe, e Android smetterebbe di mandare i tocchi del dito che lo tiene. */}
        <View ref={griglia} style={s.griglia} onTouchStart={finisci} onTouchMove={muovi} onTouchEnd={finisci} onTouchCancel={finisci}>
          {visibili.map((e, i) => card(e, false, i === 0))}
          {trascinato && trascina && (
            <View
              pointerEvents="none"
              style={[s.card, s.sollevato, { width: trascina.w * 0.48, left: trascina.x - trascina.w * 0.24, top: trascina.y - trascina.h / 2 }]}
            >
              {contenuto(trascinato)}
            </View>
          )}
        </View>
        {inPausaOggi.length > 0 && (
          <View>
            <Text style={s.sezione}>In pausa</Text>
            <View style={s.griglia}>{inPausaOggi.map((e) => card(e, true))}</View>
          </View>
        )}
      </ScrollView>
      <Modal visible={!!chiedi} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setChiedi(null)}>
        <View style={s.velo}>
          <View style={s.finestra}>
            <Text style={s.domanda}>{chiedi?.nome} finito</Text>
            <Text style={s.domandaSotto}>Come va il dito?</Text>
            <SceltaDolore valore={dolore} onScegli={scegliDolore} />
            <Pressable onPress={() => setChiedi(null)} hitSlop={10} style={{ marginTop: 16 }}>
              <Text style={s.salta}>Salta</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Pressable
        style={[s.fab, { bottom: insets.bottom + 20 }]}
        onPress={() => router.push({ pathname: '/esercizio/[id]', params: { id: 'nuovo' } })}
        accessibilityLabel="Nuovo esercizio"
      >
        <MaterialCommunityIcons name="plus" size={32} color="#fff" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  schermo: { flex: 1, backgroundColor: colori.sfondo },
  banner: { backgroundColor: colori.primario, padding: 14 },
  bannerTesto: { color: '#fff', fontSize: 16, fontWeight: '600' },
  card: { width: '48%', alignItems: 'center', backgroundColor: colori.card, borderRadius: 18, paddingVertical: 20, paddingHorizontal: 12 },
  nome: { fontSize: 18, fontWeight: '600', color: colori.testo, marginTop: 12, textAlign: 'center' },
  sotto: { fontSize: 15, color: colori.tenue, marginTop: 4 },
  modifica: { position: 'absolute', top: 10, right: 10, padding: 4 },
  volte: { position: 'absolute', top: 12, left: 14, fontSize: 15, fontWeight: '700', color: colori.accento },
  vuoto: { textAlign: 'center', color: colori.tenue, fontSize: 16, marginTop: 40 },
  velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  finestra: { backgroundColor: colori.barra, borderRadius: 18, padding: 20, alignItems: 'center' },
  domanda: { fontSize: 20, fontWeight: '700', color: colori.accento },
  domandaSotto: { fontSize: 17, color: colori.testo, marginTop: 6 },
  salta: { fontSize: 16, color: colori.tenue },
  sezione: { fontSize: 17, fontWeight: '700', color: colori.tenue, marginTop: 12, marginBottom: 12 },
  griglia: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 12 },
  cardPausa: { opacity: 0.5 },
  sollevato: { position: 'absolute', flex: 0, elevation: 12, borderWidth: 2, borderColor: colori.accento, transform: [{ scale: 1.05 }] },
  fab: { position: 'absolute', right: 20, width: 64, height: 64, borderRadius: 32, backgroundColor: colori.primario, alignItems: 'center', justifyContent: 'center', elevation: 4 },
});

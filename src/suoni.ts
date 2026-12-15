import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { caricaMuto, salvaMuto } from './archivio';
import type { Evento } from './timer';

const sorgenti = {
  via: require('../assets/suoni/via.wav'), // due note che salgono: tieni
  riposo: require('../assets/suoni/riposo.wav'), // due note che scendono: molla
  fine: require('../assets/suoni/fine.wav'),
};
type Tipo = keyof typeof sorgenti;
const player: Partial<Record<Tipo, AudioPlayer>> = {};

function prendi(tipo: Tipo): AudioPlayer {
  if (player[tipo]) return player[tipo];
  const p = createAudioPlayer(sorgenti[tipo]);
  // Android perde il primo play di un player rimasto caricato e fermo (il primo bip dopo l'avvio era muto):
  // lo si fa suonare subito a volume 0, così ogni bip vero arriva su un player già partito, come quelli che funzionano.
  // Il volume lo rimette suona(): se anche questo play va perso, la fine non arriva mai e il player resterebbe muto.
  p.volume = 0;
  p.play();
  return (player[tipo] = p);
}

// Da chiamare all'apertura del timer: caricare il file al primo beep lo fa arrivare in ritardo.
export function precaricaSuoni(): void {
  for (const t of Object.keys(sorgenti) as Tipo[]) prendi(t);
}

let muto = false;
let toccato = false; // un tocco sul tasto prima del caricamento vince sul valore salvato
// Caricato all'import (prima che la Home disegni il tasto, che lo aspetta).
export const mutoCaricato: Promise<void> = caricaMuto()
  .then((v) => {
    if (!toccato) muto = v;
  })
  .catch((e) => console.warn('Muto non caricato', e));

// All'avvio: senza modalità impostata Android dà il focus audio all'app e i bip mettono in pausa video/musica.
// playsInSilentMode va detto esplicitamente: omesso, expo-audio su Android non suona nulla col telefono in silenzioso/vibrazione.
export async function inizializzaSuoni(): Promise<void> {
  await setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: true });
}

export const eMuto = (): boolean => muto;

export async function impostaMuto(v: boolean): Promise<void> {
  toccato = true;
  muto = v;
  await salvaMuto(v);
}

// Senza riposo, dopo una tenuta ne parte subito un'altra: si torna a tenere, quindi "via".
export function suonoPer(ev: Evento, riposoMs: number): Tipo {
  if (ev === 'cambio') return riposoMs > 0 ? 'riposo' : 'via';
  return ev;
}

export function suona(tipo: Tipo): void {
  if (muto) return;
  const p = prendi(tipo);
  // ponytail: niente riavvolgimento automatico a fine suono: il player Android resta in "play" e ripartirebbe in loop.
  p.volume = 1;
  p.seekTo(0);
  p.play();
}

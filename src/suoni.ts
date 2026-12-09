import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { caricaMuto, salvaMuto } from './archivio';

const sorgenti = {
  cambio: require('../assets/suoni/cambio.wav'),
  fine: require('../assets/suoni/fine.wav'),
};
type Tipo = keyof typeof sorgenti;
const player: Partial<Record<Tipo, AudioPlayer>> = {};

function prendi(tipo: Tipo): AudioPlayer {
  return (player[tipo] ??= createAudioPlayer(sorgenti[tipo]));
}

// Da chiamare all'apertura del timer: caricare il file al primo beep lo fa arrivare in ritardo.
export function precaricaSuoni(): void {
  prendi('cambio');
  prendi('fine');
}

let muto = false;

// All'avvio: senza modalità impostata Android dà il focus audio all'app e i bip mettono in pausa video/musica.
export async function inizializzaSuoni(): Promise<void> {
  await setAudioModeAsync({ interruptionMode: 'mixWithOthers' });
  muto = await caricaMuto();
}

export const eMuto = (): boolean => muto;

export async function impostaMuto(v: boolean): Promise<void> {
  muto = v;
  await salvaMuto(v);
}

export function suona(tipo: Tipo): void {
  if (muto) return;
  const p = prendi(tipo);
  // ponytail: niente riavvolgimento automatico a fine suono: il player Android resta in "play" e ripartirebbe in loop.
  p.seekTo(0);
  p.play();
}

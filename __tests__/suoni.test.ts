jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-file-system', () => ({}));
const mockPlay = jest.fn();
type MockPlayer = { volume: number; seekTo: jest.Mock; play: jest.Mock };
const mockPlayer: MockPlayer[] = [];
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => {
    const p: MockPlayer = {
      volume: 1,
      seekTo: jest.fn(),
      play: mockPlay,
    };
    mockPlayer.push(p);
    return p;
  }),
  setAudioModeAsync: jest.fn(async () => {}),
}));
jest.mock('../assets/suoni/cambio.wav', () => 1, { virtual: true });
jest.mock('../assets/suoni/fine.wav', () => 2, { virtual: true });

import { setAudioModeAsync } from 'expo-audio';
import { caricaMuto } from '../src/archivio';
import { impostaMuto, inizializzaSuoni, precaricaSuoni, suona } from '../src/suoni';

// Android perde il primo play di un player rimasto caricato e fermo: lo si fa partire subito, muto.
// Anche quel play può andare perso (nessuna fine segnalata): il bip vero deve suonare lo stesso a volume pieno.
test('il precaricamento fa suonare ogni player una volta a volume 0, e i bip veri suonano a volume 1', () => {
  mockPlay.mockClear();
  precaricaSuoni();
  expect(mockPlayer).toHaveLength(2);
  expect(mockPlay).toHaveBeenCalledTimes(2);
  for (const p of mockPlayer) expect(p.volume).toBe(0);
  suona('cambio');
  suona('fine');
  for (const p of mockPlayer) expect(p.volume).toBe(1);
});

// Senza playsInSilentMode esplicito expo-audio su Android non suona nulla col telefono in silenzioso o vibrazione.
test('i bip si mescolano con l\'audio delle altre app e suonano anche col telefono in silenzioso', async () => {
  await inizializzaSuoni();
  expect(setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({ interruptionMode: 'mixWithOthers', playsInSilentMode: true }));
});

test('col muto i bip non suonano', async () => {
  await impostaMuto(true);
  mockPlay.mockClear();
  suona('cambio');
  expect(mockPlay).not.toHaveBeenCalled();
  await impostaMuto(false);
  suona('cambio');
  expect(mockPlay).toHaveBeenCalled();
});

test('il muto resta salvato', async () => {
  await impostaMuto(true);
  expect(await caricaMuto()).toBe(true);
  await impostaMuto(false);
  expect(await caricaMuto()).toBe(false);
});

test('al riavvio il muto salvato è già pronto per il tasto, senza aspettare inizializzaSuoni', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  await AsyncStorage.setItem('muto', 'true');
  let s: typeof import('../src/suoni') | undefined;
  jest.isolateModules(() => {
    s = require('../src/suoni');
  });
  await s!.mutoCaricato;
  expect(s!.eMuto()).toBe(true);
});

test('un tocco sul tasto prima del caricamento non viene sovrascritto', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  await AsyncStorage.setItem('muto', 'true');
  let s: typeof import('../src/suoni') | undefined;
  jest.isolateModules(() => {
    s = require('../src/suoni');
  });
  await s!.impostaMuto(false);
  await s!.mutoCaricato;
  expect(s!.eMuto()).toBe(false);
});

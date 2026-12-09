jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-file-system', () => ({}));
const mockPlay = jest.fn();
type MockFine = (ev: { didJustFinish: boolean }) => void;
type MockPlayer = { volume: number; fine?: MockFine; seekTo: jest.Mock; play: jest.Mock; addListener: jest.Mock };
const mockPlayer: MockPlayer[] = [];
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => {
    const p: MockPlayer = {
      volume: 1,
      seekTo: jest.fn(),
      play: mockPlay,
      addListener: jest.fn((_: string, f: MockFine) => ((p.fine = f), { remove: jest.fn() })),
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
test('il precaricamento fa suonare ogni player una volta a volume 0, poi lo riporta a 1', () => {
  mockPlay.mockClear();
  precaricaSuoni();
  expect(mockPlayer).toHaveLength(2);
  expect(mockPlay).toHaveBeenCalledTimes(2);
  for (const p of mockPlayer) {
    expect(p.volume).toBe(0);
    p.fine!({ didJustFinish: false });
    expect(p.volume).toBe(0);
    p.fine!({ didJustFinish: true });
    expect(p.volume).toBe(1);
  }
});

test('i bip si mescolano con l\'audio delle altre app', async () => {
  await inizializzaSuoni();
  expect(setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({ interruptionMode: 'mixWithOthers' }));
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

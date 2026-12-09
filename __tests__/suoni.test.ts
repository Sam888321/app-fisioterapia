jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-file-system', () => ({}));
const mockPlay = jest.fn();
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(), play: mockPlay })),
  setAudioModeAsync: jest.fn(async () => {}),
}));
jest.mock('../assets/suoni/cambio.wav', () => 1, { virtual: true });
jest.mock('../assets/suoni/fine.wav', () => 2, { virtual: true });

import { setAudioModeAsync } from 'expo-audio';
import { caricaMuto } from '../src/archivio';
import { impostaMuto, inizializzaSuoni, suona } from '../src/suoni';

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

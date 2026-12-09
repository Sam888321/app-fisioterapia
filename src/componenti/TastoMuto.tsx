import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import { eMuto, impostaMuto, mutoCaricato } from '../suoni';
import { colori } from '../ui';

// Spegne i bip dell'app (non la notifica di fine). Stato condiviso tra Home e Timer: si rilegge al ritorno sulla schermata.
export function TastoMuto() {
  const [muto, setMuto] = useState(eMuto);
  useFocusEffect(useCallback(() => void mutoCaricato.then(() => setMuto(eMuto())), []));
  const cambia = () => {
    setMuto(!muto);
    impostaMuto(!muto);
  };
  return (
    <Pressable onPress={cambia} hitSlop={12} accessibilityLabel={muto ? 'Attiva suoni' : 'Disattiva suoni'}>
      <MaterialCommunityIcons name={muto ? 'volume-off' : 'volume-high'} size={28} color={colori.accento} />
    </Pressable>
  );
}

# App Fisioterapia

App Android personale di Samu (non FOR J): timer programmabile per gli esercizi di fisioterapia del dito (N ripetizioni × T secondi di tenuta), con suoni, notifica di fine ad app chiusa e storico. Leggi anche `AGENTS.md` (regole Expo del template: SDK cambia spesso, consultare i docs versionati).

## Contesto vivo (ultimo aggiornamento 2026-12-21)

**Repo:** GitHub personale di Samu, `https://github.com/Sam888321/app-fisioterapia` (remote `origin`), branch `main`. Commit senza alcuna attribuzione a Claude (niente `Co-Authored-By`). **Identità git:** il `git config` globale del PC è quello di lavoro (FOR J, GitLab); questo repo ha nome/email personali impostati in locale (`git config user.name/user.email`) — non toglierli e non committare con l'identità globale. Storia riscritta il 2026-11-24 per togliere l'email di lavoro dai commit, prima del primo push.

**Stack:** Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6, expo-router (route in `src/app/`). Moduli: expo-notifications, expo-audio, expo-image-picker, expo-file-system, expo-keep-awake, AsyncStorage, @expo/vector-icons. Test con jest + jest-expo.

**Struttura:**
```
src/app/            schermate (expo-router): _layout, index (Home), esercizio/[id], timer/[id], storico, andamento, impostazioni
src/componenti/     Calendario, Barre, Striscia (vista Giorno), Dolore (4 faccine), TastoMuto (header Home e Timer)
src/tipi.ts         tipi di dominio + validaEsercizio (Sessione con copia dei parametri, fine, restanteMs, obiettivo, dolore)
src/timer.ts        macchina a stati del timer (pura, basata su timestamp)
src/sessione.ts     chiusura sessione (completata/interrotta, una volta sola), scarto (Annulla), sistemaAttiva
src/storico.ts      pura: normalizza (sessioni vecchie), indice per giorno, volteOggi (×N in Home), pause (inPausa/mettiInPausa/riprendi), riquadri, colori giorno, serie
src/andamento.ts    pura: periodi e dati di Barre/Striscia
src/riepilogo.ts    pura: testo da condividere
src/backup.ts       pura: crea/valida il file di backup
src/archivio.ts     AsyncStorage: esercizi, sessioni, sessione attiva, anticipo beep, seed, copia foto, sostituisciDati
src/notifiche.ts    permesso, canale, notifica programmata di fine esercizio
src/suoni.ts        suoni via/riposo/fine (suonoPer: evento timer → suono), modalità audio mixWithOthers, muto (salvato), riscaldamento dei player
src/icone.ts        icone predefinite (MaterialCommunityIcons)
scripts/genera-suoni.mjs  genera assets/suoni/*.wav (le note si regolano lì)
__tests__/          test jest della logica pura
docs/superpowers/   spec e piano (NON tracciati, in .gitignore)
```
`android/` è generata (CNG, in .gitignore): non modificarla a mano, si configura da `app.json`.

**Comandi:**
- `npm test` — test; `npx tsc --noEmit` — typecheck.
- **Prove sul telefono di Samu (deciso con Samu il 2026-12-09; BlueStacks quando lui dice che non ha il telefono a portata):** S24 Ultra collegato via cavo, debug USB attivo (id adb `RFCX812W04V`). Se `adb devices` non lo mostra: telefono sbloccato, staccare e riattaccare il cavo, dare Consenti. Se adb si blocca, `taskkill //F //IM adb.exe` e riavviarlo. Installare l'APK con `adb -s RFCX812W04V install -r <apk>` (tiene i dati). Log: `adb logcat`, `adb shell dumpsys audio` (eventi dei player e storico della suoneria). Expo Go è installato anche sul telefono: anteprima senza build con `adb -s RFCX812W04V reverse tcp:8081 tcp:8081` + `exp://127.0.0.1:8081`. Il telefono va sbloccato da Samu, i tocchi via adb sono possibili solo a schermo acceso.
- **Anteprima veloce senza build (BlueStacks + Expo Go 58, alternativa se il telefono non è collegato):** `adb connect 127.0.0.1:5555` (adb in `%LOCALAPPDATA%\Android\Sdk\platform-tools`), poi `npx expo start --android`. Screenshot: `adb -s 127.0.0.1:5555 exec-out screencap -p > shot.png`. In Expo Go il canale notifiche fallisce (limite di Expo Go, nell'APK funziona) e BlueStacks non ha barra gesti, quindi edge-to-edge e notifiche si verificano solo sul telefono.
- **Se Expo Go non riceve il bundle** (il PC ha più IP di rete): `adb -s 127.0.0.1:5555 reverse tcp:8081 tcp:8081` e apri `exp://127.0.0.1:8081` in Expo Go (`am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081?__expo_disable_fab=1" host.exp.exponent`).
- `npx expo start` — dev server. I moduli nativi (notifiche) richiedono una dev build: `npx expo run:android` con telefono collegato (Android SDK in `%LOCALAPPDATA%\Android\Sdk`).

**Build APK (locale, niente EAS):**
```bash
npx expo prebuild --platform android      # rigenera android/ da app.json (dopo modifiche a plugin/permessi)
echo "cmake.dir=C:/Users/samue/AppData/Local/Android/Sdk/cmake/3.31.6" >> android/local.properties   # da rifare dopo OGNI prebuild (lo cancella)
cd android && JAVA_HOME="/c/Program Files/Java/jdk-21" ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk (firmata con la debug keystore: ok per sideload)
# copia di comodo: Fisioterapia-<versione>.apk nella root (*.apk è git-ignorato)
```
Gotcha:
- `JAVA_HOME` di sistema punta a jdk-20, usare jdk-21.
- **Percorsi > 260 caratteri:** le librerie native (C++) generano percorsi lunghissimi. Serve `LongPathsEnabled=1` nel registro (attivato da Samu il 2026-11-20) **e** CMake 3.31.6 (ninja 1.12, gestisce i percorsi lunghi) tramite `cmake.dir` in `android/local.properties`. La CMake 3.22.1 di default dell'SDK fallisce.
- `react-native.config.js` esclude da Android worklets/reanimated/gesture-handler (dipendenze transitive non usate).
- Prima build ~17 min. Se cambia solo JS (niente prebuild) la build incrementale dura 2-5 min; un prebuild fa ricompilare il C++ (~13 min), quindi farlo solo se cambiano plugin/permessi/icone in app.json. Nessun emulatore installato: si prova sul telefono (`adb install -r <apk>` o copiando l'APK).

**Scelte non ovvie:**
- Notifica di fine con `delivery: 'alarmClock'` + permessi `USE_EXACT_ALARM`/`SCHEDULE_EXACT_ALARM`: Android non la rimanda (tutore da 1 ora). Va tolto `USE_EXACT_ALARM` se mai si pubblica sul Play Store.
- Beep in anticipo sullo scatto (`anticipoBeep` in AsyncStorage, default 110 ms, regolabile da Impostazioni): l'audio Android arriva in ritardo. In Expo Go serviva ~500 ms (modalità sviluppo); nell'APK sul Samsung di Samu 110 ms è perfetto.
- Audio: `setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: true })` all'avvio, i bip non prendono il focus audio (musica/video non si fermano). Senza, expo-audio su Android chiede il focus transitorio e mette in pausa le altre app. **`playsInSilentMode: true` va passato esplicitamente:** omesso, expo-audio su Android non suona nulla con la suoneria in silenzioso o vibrazione (`play()` esce senza avviare la traccia). Era il bug della 1.5.0/1.5.1 ("nessun bip"), corretto nella 1.5.2; prima della 1.5.0 la modalità non si impostava e valeva il default giusto.
- **Primo bip muto (risolto in 1.5.0):** un player expo-audio caricato e rimasto fermo perde il primo `play()` (Android non avvia mai la traccia; visto con `adb shell dumpsys media.audio_flinger` → `removeTrack_l` con Server 0 / Flushed 6615, e `dumpsys audio` senza `started`). Per questo `prendi()` fa suonare ogni player una volta a volume 0 appena creato e `suona()` rimette il volume a 1 a ogni bip. Non togliere. Non far dipendere il volume dalla fine del suono di riscaldamento: se quel play va perso la fine non arriva e il player resterebbe muto.
- Il muto (`muto` in AsyncStorage) spegne solo i bip dell'app, non la notifica di fine (col timer aperto è già silenziosa). Non è nel backup.
- Il timer si calcola da timestamp (`src/timer.ts`); la sessione attiva è salvata, e Home/Timer chiudono quella scaduta ad app chiusa (`src/sessione.ts`).

**Stato (2026-12-21):** versione 1.7.0 committata (non pushata), sul telefono di Samu e approvata: in Home ogni riquadro mostra **×N** in alto a sinistra = sessioni di oggi dell'esercizio, completate + interrotte (Termina e salva), mai le annullate; nulla con 0. Samu ha chiesto esplicitamente di **non** mostrare il minimo/obiettivo ("su 6"): lo demoralizza. 106 test. Se adb dice `unauthorized`, Samu deve ridare Consenti sul telefono (capita dopo giorni senza collegarlo).

**Stato precedente (2026-12-15):** versione 1.6.0 su GitHub (pushata) e sul telefono di Samu, collaudata e approvata: suoni diversi per inizio riposo (bip più grave, 587 Hz × 180 ms a volume pieno, `riposo.wav`) e ripresa (il bip singolo di prima, 880 Hz, `via.wav`, anche dopo la preparazione e negli esercizi senza riposo); `cambio.wav` tolto. Scelti da Samu ascoltando varianti copiate sul telefono (`adb push` in Download, più veloce che ricompilare): le note salenti/scendenti e il doppio bip non gli piacevano, preferisce bip singoli. 105 test.

**Stato precedente (2026-12-09):** versione 1.5.2 su GitHub (pushata) e sul telefono di Samu, collaudata e approvata da Samu: APK `Fisioterapia-1.5.2.apk` installata sul telefono di Samu via adb e verificata col telefono in silenzioso (bip sentiti, `dumpsys audio` con `started`). La 1.5.0 e la 1.5.1 non suonavano con la suoneria in silenzioso/vibrazione (vedi Scelte non ovvie, `playsInSilentMode`). Contenuto della 1.5.x: i bip non fermano più musica/video (mixWithOthers), tasto muto in Home e nel Timer, corretto il primo bip muto dopo un avvio a freddo. 104 test.

**Stato precedente (2026-12-02):** APK 1.4.1 sul telefono di Samu e su GitHub (pushata; riordino collaudato, niente scorrimento automatico durante il trascinamento: accettato da Samu): corregge il riordino della 1.4.0 (si bloccava spostando un riquadro in un'altra riga e lasciava la pagina senza scorrimento: con le righe separate React ricreava il riquadro tenuto e Android smetteva di mandare i tocchi; ora la griglia è un solo contenitore con flexWrap, non tornare alle righe). La 1.4.0: la 1.3.1 + riordino degli esercizi in Home (tieni premuto e trascina; eventi di tocco grezzi della griglia, niente librerie di gesti; l'ordine è quello di salvataggio) + eliminazione di una sessione dal cestino nella vista Giorno (con conferma). 98 test. La 1.3.1: la 1.3.0 + domanda sul dolore sempre presente a fine esercizio (Timer e Home ricevono lo stesso id di sessione; la Home chiede il dolore per le sessioni che chiude, solo se è in primo piano). La 1.3.0: la 1.2.0 + pausa degli esercizi (periodi `pause` in `Esercizio`, interruttore nella Modifica, "Metti in pausa tutto" nelle Impostazioni; giorni in pausa grigi, serie non interrotta; 96 test). La 1.2.0 conteneva: Termina e salva / Annulla che scarta, dolore a 4 livelli (modificabile dalla vista Giorno), Storico con calendario colorato + serie + riquadri, Andamento (Giorno/Settimana/Mese), riepilogo condivisibile, backup su file (senza foto), selettore mese/anno. 89 test. Revisione finale fatta (opus): corretti indice per giorno, minimo giornaliero salvato nella sessione, niente import con esercizio in corso. Rimandati (minori, dalla revisione): striscia Giorno sfasata di 1h nei giorni del cambio ora; Termina e salva dopo una pausa lunga registra la fine al momento del tocco; validazione backup incompleta per file modificati a mano; riquadro di un esercizio eliminato apre l'Andamento del primo esercizio. Prova utile su BlueStacks: importare un backup di prova (Impostazioni → Importa) per avere grafici pieni in Expo Go.

**Stato precedente (2026-11-20):** v1 completa, 58 test, riposo configurabile tra le ripetizioni (fase `riposo` in `src/timer.ts`, campo `riposoSecondi`, assente = 0), revisione finale fatta e correzioni applicate, APK 1.1.2 generato (tema scuro, griglia, insets, icona, tastiera, anteprima foto, riposo, Impostazioni con anticipo beep). Collaudato sul telefono il 2026-11-20: notifica del tutore (1 ora, app chiusa, schermo spento) arrivata. Collaudo completo: + sopra la barra gesti ok, anticipo beep 110 ms perfetto nell'APK. Rimandati (minori): avviso "senza notifica" non ricompare rientrando nel timer; se la scrittura dello storico fallisce non si ritenta.

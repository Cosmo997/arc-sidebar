# Shortcut preferiti e ricerca rapida: design

## Intento
Muoversi nella sidebar da tastiera, come in Arc: aprire un preferito con Ctrl+numero e trovare qualsiasi pinned o tab aperta scrivendone il nome, senza usare il mouse.

## Obiettivi
- **Ctrl+1…9**: apre l'N-esimo preferito (ordine della cartella "Preferiti Arc"). Stesso comportamento del clic: va alla tab collegata se è aperta, altrimenti apre e collega. Se non c'è un N-esimo preferito, non succede niente. Funziona anche a pannello chiuso.
- **Ricerca rapida stile Spotlight**: una scorciatoia apre una piccola finestra al centro della finestra corrente, con il campo di ricerca già attivo.
  - Mentre scrivi, la lista mostra i risultati da Preferiti, Pinned (tutta la barra dei preferiti) e tab aperte della finestra da cui l'hai aperta. Confronto senza maiuscole su titolo e URL.
  - Le frecce su e giù spostano la selezione, il primo risultato è già selezionato.
  - Invio: se il risultato è una tab ci va, se è un bookmark usa la stessa logica del clic. Poi la finestra di ricerca si chiude.
  - Esc, oppure un clic fuori (la finestra perde il focus), chiude senza fare nulla.
- **Cmd+S apre e chiude il pannello**: stesso effetto del clic sull'icona dell'estensione.

## Non-obiettivi
- Ricerca nel web o nella cronologia quando non ci sono risultati.
- Lato del pannello e larghezza minima: li decide il browser. Il lato si cambia in Impostazioni → Aspetto; la larghezza minima va eventualmente chiesta a BrowserOS.
- Campo di ricerca dentro il pannello laterale.
- Togliere l'intestazione del pannello (titolo "Arc Sidebar", pulsante pin, X di chiusura): la disegna il browser, non l'estensione, e nessuna API la nasconde. Da aggiungere alla richiesta a BrowserOS.

## Anti-obiettivi
- La ricerca non modifica mai bookmark o collegamenti, salvo quello che già fa l'apertura di un bookmark.
- Nessun accesso alla rete, come il resto dell'estensione.

## Vincoli
- Chromium consente al massimo 4 scorciatoie predefinite per estensione. I comandi da 1 a 9 esistono tutti, ma la combinazione predefinita è solo su alcuni; il resto si assegna in `chrome://extensions/shortcuts`.
- Su Mac si usa il vero Ctrl (`MacCtrl`), perché Cmd+numero è già del browser.
- Nessun permesso nuovo: bastano `commands` nel manifest (non è un permesso) e `tabs`/`bookmarks`, già presenti.

## Approcci
1. **Campo di ricerca nel pannello laterale**: niente finestre in più, ma Chromium potrebbe lasciare la tastiera sulla pagina.
2. **Riquadro sotto l'icona dell'estensione**: il focus è sicuro, ma il clic sull'icona non aprirebbe più il pannello.
3. **Finestra separata stile Spotlight** (scelta dall'utente): focus sicuro, si chiude da sola dopo Invio, ricorda il command bar di Arc. Il compromesso è che si apre un po' più lentamente ed è una finestra vera, con la sua barra del titolo.

## Decisioni mie (correggibili)
- Scorciatoie predefinite (4 posti): Cmd+S per il pannello, Ctrl+Space per la ricerca (Mac: MacCtrl+Space), Ctrl+1 e Ctrl+2. Ctrl+3…9 si assegnano a mano.
- Cmd+S: prima prova con il comando standard `_execute_action`, che con `openPanelOnActionClick` già attivo dovrebbe aprire e chiudere il pannello. Se chiude soltanto o non scavalca il "Salva pagina" del browser, ripiego: comando proprio che apre con `sidePanel.open` e chiude chiedendo al pannello aperto di fare `window.close()`. Cmd+S sostituisce "Salva pagina con nome" del browser. Se Ctrl+Space va in conflitto con il cambio della lingua di macOS, si passa ad Alt+Space.
- Ordine dei risultati: prima le tab aperte, poi i Preferiti, poi i Pinned. Se un bookmark è già aperto in una tab collegata, compare una volta sola, come bookmark con il pallino "aperto".
- Dimensione della finestra: circa 560×380, al centro della finestra del browser da cui è stata aperta.
- La logica di filtro e ordinamento va in `extension/lib/` con test, come `links.js` e `tree.js`.

## Lasciato a chi costruisce
Stile della finestra di ricerca (deve seguire il tema chiaro/scuro come il pannello), struttura dei messaggi tra finestra e background, e come si tiene la finestra in primo piano.

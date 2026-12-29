# Credit Scope

Overlay crediti sempre in sovraimpressione per Cloudroom, in stile **Ambra CRT**. Risponde a una domanda sola: **quanto mi resta e quando finisce?**

## Cosa mostra

- **Pillola compatta (skin Scope, predefinita)**: crediti disponibili, sparkline della traccia, burn orario, ETA di esaurimento e orario stimato di zero. Clicca per aprire il pannello oscilloscopio.
- **Pannello Scope**: numero grande, traccia degli ultimi campioni con proiezione tratteggiata fino a zero, griglia ORA/BURN, MEDIA 7G, FINESTRA, piano usato, extra e reset. Con **Pannello compatto** attivo (default) sorgenti e thread caldi stanno dietro il toggle **Dettagli**; si possono mostrare sempre spegnendolo nello studio.
- **Skin Serbatoio**: tassello compatto e pannello con il serbatoio extra a 15 tacche, ETA, burn, media 7g, thread attivi, prossimo reset e storico crediti.
- **Skin Sentinella**: striscia da 30px agganciabile in alto o in basso, con modalità fantasma dopo N secondi. Clicca per il popover con i dettagli; su desktop resta sopra le altre finestre.
- **Stati**: LED verde (ok), ambra (sotto la soglia di attenzione), rosso lampeggiante (sotto la soglia critica o crediti esauriti).
- **Studio** nel pannello laterale **Credit Scope**: panoramica, anteprima compatta ed espansa della skin attiva, scelta skin, overlay on/off, mobile, aggancio e ghost della Sentinella, soglie allerta, blocco e reset posizione, copia report.

Tutto è locale: il plugin legge i dati dall'SDK di Cloudroom, campiona ogni 15 secondi e li tiene nella KV del plugin (max 1500 campioni, 6 ore). Nessuna chiamata a pagamento.

## CLI

```bash
room-cli scope status          # report crediti a testo
room-cli scope status --json   # snapshot completo per scripting
room-cli scope skin            # legge la skin
room-cli scope skin tank       # scope | tank | sentinel
room-cli scope dock top        # free | top | bottom (Sentinella)
room-cli scope ghost 10        # secondi prima dell'opacità ridotta (0 = mai)
room-cli scope lock on         # blocca la posizione dell'overlay
room-cli scope on              # accende l'overlay
room-cli scope off             # spegne l'overlay
```

## Build

```bash
npm install
npm run typecheck
npm test
room-cli plugin build .
room-cli plugin install . --yes
room-cli plugin reload scope
```

Richiede Cloudroom con SDK plugin `>= 0.6.67`.

## Note

- La posizione dell'overlay libero è salvata in `localStorage` per plugin id (`scope-position-*`); il pulsante **Reimposta posizione** la azzera. Con **Blocca posizione** attivo l'overlay non si trascina più.
- `Scope` e `Serbatoio` si trascinano liberamente; da agganciate, le skin restano visibili sopra Cloudroom anche quando il pannello laterale è chiuso.
- La Sentinella agganciata in alto/basso si centra sul bordo; in modalità Libero si trascina come le altre.
- L'overlay è mostrato anche su schermi touch di default: si può spegnere con **Mostra sul telefono** nello studio.
- Rispetta `prefers-reduced-motion`: niente lampeggi, sweep o animazioni di tratto.
- I toast nativi di Cloudroom `Restored`/`Archived` vengono nascosti mentre l'overlay è attivo, così non lo coprono.

# Credit Scope — panoramica

Credit Scope è il plugin Cloudroom che tiene i crediti sempre in vista: un overlay in stile Ambra CRT con tre skin selezionabili e uno studio nel pannello laterale.

## Confini con gli altri plugin

- **Credit Scope**: overlay crediti sempre sopra l'app, tre skin (Scope, Serbatoio, Sentinella), studio dedicato, campionamento locale.
- **Cockpit**: NOC completo con thread, host, storage, limiti provider, allarmi e tema Ambra CRT. Credit Scope non duplica il pannello NOC e non dipende da Cockpit.
- **Black Box**: registro eventi dei thread.
- **Arsenal**: inventario di plugin e provider.
- **Recon**: ricognizione repository e workspace.

## Registrazioni

- **Nav panel** `scope` (`path: "scope"`, icona `Activity`): studio Credit Scope.
- **Overlay** `credit-scope` (`experimental_appOverlay`): pillola/tassello/striscia + pannello espanso.
- **RPC** `scope_get` e `scope_set`.
- **Realtime** `scope:snapshot` e `scope:config`.
- **Background service** `scope-sampler`: primo tick dopo 600 ms, poi ogni 15 s; pubblica lo snapshot aggiornato.
- **Storage KV** `samples_v1` (max 1500 campioni, retention 6h, intervallo minimo 15s tra campioni) e `extra_total_ref` (riferimento per il totale extra quando l'API non lo riporta più a piano esaurito).
- **CLI** `room-cli scope status [--json]`, `skin`, `dock`, `ghost`, `lock`, `on`, `off`.

## Flusso dati

Il server raccoglie in parallelo, con timeout brevi e fallback `null`:
`cloudroom.usage()`, `cloudroom.status()`, `threads.listRunning()`, `threads.count()`.
Ogni fonte mancante diventa un warning nello snapshot e nel report, mai un crash.

- `available` = piano rimanente + crediti extra.
- `buildCreditRadar(samples, available, now)` calcola il burn orario sull'ultima fase di consumo continua (taglia a ricariche/reset), ETA di esaurimento (solo con burn > 0,5/h), trend (`burning`, `steady`, `exhausted`, `unknown`), finestra e campioni.
- `computeLevel` mappa disponibilità ed ETA in `ok`, `warn`, `critical`, `unknown` usando le soglie configurabili (default 2 ore / 15 minuti).
- `parseHistory` legge le categorie degli ultimi 7 giorni e calcola la quota di ogni sorgente; `avg7dPerHour` è la media 7g usata per il rapporto `ratioToAvg`.
- I thread caldi arrivano da `status.burning`; i nomi dei thread e i conteggi live arrivano dal client con `experimental_useSidebarThreads`.

## Skin

- **Scope** (predefinita): pillola 286px con numero, sparkline e proiezione; pannello oscilloscopio con traccia, proiezione a zero, statistiche, piano, extra, sorgenti.
- **Serbatoio**: tassello 150px con serbatoio a 15 tacche e pannello dedicato.
- **Sentinella**: striscia 30px con tacche a 12 segmenti, dock alto/basso o libero, ghost temporizzato e popover.

## File

- `server.ts` — backend: impostazioni, RPC, sampler, realtime, CLI.
- `app.tsx` — overlay e studio; CSS Ambra CRT delle skin.
- `shared/ui.tsx` — Hacker UI Kit condiviso (copia di `ui-kit/hacker-ui.tsx`).
- `shared/format.ts` — tipi, radar, livelli, formattatori, parser storico e report.
- `shared/viewport.ts` — rilevamento viewport mobile.
- `test/format.test.ts` — test unitari con `node --test`.

## Test

```bash
npm run typecheck
npm test
```

import type { Accoppiamento } from "./svizzero";

type GiocatoreEliminazione = {
  id: string;
  elo: number | null;
  ritirato: boolean;
};

type PartitaEliminazione = {
  turno: number;
  scacchiera: number;
  bianco_id: string | null;
  nero_id: string | null;
  risultato: string | null;
};

export function turniEliminazione(numeroGiocatori: number) {
  if (numeroGiocatori < 2) return 0;
  return Math.ceil(Math.log2(numeroGiocatori));
}

function ordineTesteDiSerie(dimensione: number): number[] {
  let ordine = [1, 2];

  while (ordine.length < dimensione) {
    const prossimo = ordine.length * 2;
    const nuovo: number[] = [];

    for (const testa of ordine) {
      nuovo.push(testa);
      nuovo.push(prossimo + 1 - testa);
    }

    ordine = nuovo;
  }

  return ordine;
}

function vincitore(partita: PartitaEliminazione): string | null {
  if (partita.risultato === "bye") return partita.bianco_id;
  if (partita.risultato === "1-0" || partita.risultato === "1-0F") {
    return partita.bianco_id;
  }
  if (partita.risultato === "0-1" || partita.risultato === "0-1F") {
    return partita.nero_id;
  }
  return null;
}

export function generaAccoppiamentiEliminazione(
  giocatori: GiocatoreEliminazione[],
  partite: PartitaEliminazione[],
  turno: number
): Accoppiamento[] {
  const attivi = giocatori
    .filter((g) => !g.ritirato)
    .sort((a, b) => (b.elo ?? 0) - (a.elo ?? 0));

  if (attivi.length < 2) return [];

  if (turno === 1) {
    const dimensione = 2 ** Math.ceil(Math.log2(attivi.length));
    const ordine = ordineTesteDiSerie(dimensione);
    const accoppiamenti: Accoppiamento[] = [];

    for (let i = 0; i < dimensione; i += 2) {
      const primo = attivi[ordine[i] - 1] ?? null;
      const secondo = attivi[ordine[i + 1] - 1] ?? null;

      if (!primo && !secondo) continue;

      if (!primo || !secondo) {
        const giocatore = (primo ?? secondo)!;
        accoppiamenti.push({
          bianco_id: giocatore.id,
          nero_id: null,
          risultato: "bye",
        });
        continue;
      }

      accoppiamenti.push({
        bianco_id: primo.id,
        nero_id: secondo.id,
        risultato: null,
      });
    }

    return accoppiamenti;
  }

  const partitePrecedenti = partite
    .filter((p) => p.turno === turno - 1)
    .sort((a, b) => a.scacchiera - b.scacchiera);

  const vincitori = partitePrecedenti
    .map((partita) => vincitore(partita))
    .filter((id): id is string => Boolean(id));

  const accoppiamenti: Accoppiamento[] = [];

  for (let i = 0; i < vincitori.length; i += 2) {
    const bianco = vincitori[i];
    const nero = vincitori[i + 1] ?? null;

    if (!nero) {
      accoppiamenti.push({
        bianco_id: bianco,
        nero_id: null,
        risultato: "bye",
      });
      continue;
    }

    accoppiamenti.push({
      bianco_id: bianco,
      nero_id: nero,
      risultato: null,
    });
  }

  return accoppiamenti;
}
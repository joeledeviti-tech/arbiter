export type GiocatoreBase = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  titolo?: string | null;
  categoria?: string | null;
  club?: string | null;
  ritirato: boolean;
};

export type PartitaBase = {
  turno: number;
  bianco_id: string | null;
  nero_id: string | null;
  risultato: string | null;
};

export type RigaClassifica = {
  giocatore: GiocatoreBase;
  punti: number;
  buchholz: number;
  vittorie: number;
  bianchi: number;
  neri: number;
  byeRicevuti: number;
  avversari: string[];
};

export function puntiRisultato(risultato: string | null) {
  switch (risultato) {
    case "1-0":
    case "1-0F":
      return { bianco: 1, nero: 0 };
    case "0-1":
    case "0-1F":
      return { bianco: 0, nero: 1 };
    case "1/2-1/2":
      return { bianco: 0.5, nero: 0.5 };
    case "bye":
      return { bianco: 1, nero: 0 };
    default:
      return { bianco: 0, nero: 0 };
  }
}

export function calcolaClassifica(
  giocatori: GiocatoreBase[],
  partite: PartitaBase[]
): RigaClassifica[] {
  const righe = new Map<string, RigaClassifica>();

  for (const giocatore of giocatori) {
    righe.set(giocatore.id, {
      giocatore,
      punti: 0,
      buchholz: 0,
      vittorie: 0,
      bianchi: 0,
      neri: 0,
      byeRicevuti: 0,
      avversari: [],
    });
  }

  for (const partita of partite) {
    if (!partita.risultato) continue;
    const punti = puntiRisultato(partita.risultato);

    if (partita.bianco_id && righe.has(partita.bianco_id)) {
      const riga = righe.get(partita.bianco_id)!;
      riga.punti += punti.bianco;
      if (partita.risultato === "bye") {
        riga.byeRicevuti += 1;
      } else {
        riga.bianchi += 1;
        if (partita.nero_id) riga.avversari.push(partita.nero_id);
        if (punti.bianco === 1) riga.vittorie += 1;
      }
    }

    if (partita.nero_id && righe.has(partita.nero_id)) {
      const riga = righe.get(partita.nero_id)!;
      riga.punti += punti.nero;
      riga.neri += 1;
      if (partita.bianco_id) riga.avversari.push(partita.bianco_id);
      if (punti.nero === 1) riga.vittorie += 1;
    }
  }

  for (const riga of righe.values()) {
    riga.buchholz = riga.avversari.reduce((totale, avversarioId) => {
      return totale + (righe.get(avversarioId)?.punti ?? 0);
    }, 0);
  }

  return [...righe.values()].sort((a, b) => {
    if (b.punti !== a.punti) return b.punti - a.punti;
    if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    if (b.vittorie !== a.vittorie) return b.vittorie - a.vittorie;
    return (b.giocatore.elo ?? 0) - (a.giocatore.elo ?? 0);
  });
}
export type Accoppiamento = {
  bianco_id: string;
  nero_id: string | null;
  risultato: string | null;
};

export function generaAccoppiamentiSvizzero(
  giocatori: GiocatoreBase[],
  partite: PartitaBase[],
  turno: number
): Accoppiamento[] {
  const attivi = giocatori.filter((g) => !g.ritirato);
  const classifica = calcolaClassifica(attivi, partite);

  const ordinati =
    turno === 1
      ? [...attivi].sort((a, b) => (b.elo ?? 0) - (a.elo ?? 0))
      : classifica.map((riga) => riga.giocatore);

  const info = new Map(
    classifica.map((riga) => [riga.giocatore.id, riga])
  );

  const daAccoppiare = [...ordinati];
  const accoppiamenti: Accoppiamento[] = [];

  if (daAccoppiare.length % 2 === 1) {
    let indiceBye = daAccoppiare.length - 1;
    for (let i = daAccoppiare.length - 1; i >= 0; i--) {
      if ((info.get(daAccoppiare[i].id)?.byeRicevuti ?? 0) === 0) {
        indiceBye = i;
        break;
      }
    }
    const [bye] = daAccoppiare.splice(indiceBye, 1);
    accoppiamenti.push({
      bianco_id: bye.id,
      nero_id: null,
      risultato: "bye",
    });
  }

  if (turno === 1) {
    const meta = daAccoppiare.length / 2;
    for (let i = 0; i < meta; i++) {
      const primo = daAccoppiare[i];
      const secondo = daAccoppiare[i + meta];
      accoppiamenti.push(
        i % 2 === 0
          ? { bianco_id: primo.id, nero_id: secondo.id, risultato: null }
          : { bianco_id: secondo.id, nero_id: primo.id, risultato: null }
      );
    }
    return accoppiamenti;
  }

  while (daAccoppiare.length > 0) {
    const primo = daAccoppiare.shift()!;
    const infoPrimo = info.get(primo.id);

    let indiceAvversario = daAccoppiare.findIndex(
      (candidato) => !infoPrimo?.avversari.includes(candidato.id)
    );
    if (indiceAvversario === -1) indiceAvversario = 0;

    const [secondo] = daAccoppiare.splice(indiceAvversario, 1);
    const infoSecondo = info.get(secondo.id);

    const bilanciamentoPrimo =
      (infoPrimo?.bianchi ?? 0) - (infoPrimo?.neri ?? 0);
    const bilanciamentoSecondo =
      (infoSecondo?.bianchi ?? 0) - (infoSecondo?.neri ?? 0);

    if (bilanciamentoPrimo <= bilanciamentoSecondo) {
      accoppiamenti.push({
        bianco_id: primo.id,
        nero_id: secondo.id,
        risultato: null,
      });
    } else {
      accoppiamenti.push({
        bianco_id: secondo.id,
        nero_id: primo.id,
        risultato: null,
      });
    }
  }

  return accoppiamenti;
}
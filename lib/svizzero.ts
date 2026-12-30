export type GiocatoreBase = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  titolo?: string | null;
  categoria?: string | null;
  club?: string | null;
  ritirato: boolean;
  punti_bye?: number;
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
  colori: string[];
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
      punti: giocatore.punti_bye ?? 0,
      buchholz: 0,
      vittorie: 0,
      bianchi: 0,
      neri: 0,
      byeRicevuti: 0,
      avversari: [],
      colori: [],
    });
  }

  const ordinate = [...partite].sort((a, b) => a.turno - b.turno);
  for (const partita of ordinate) {
    if (!partita.risultato) continue;
    const punti = puntiRisultato(partita.risultato);

    if (partita.bianco_id && righe.has(partita.bianco_id)) {
      const riga = righe.get(partita.bianco_id)!;
      riga.punti += punti.bianco;
      if (partita.risultato === "bye") {
        riga.byeRicevuti += 1;
      } else {
        riga.bianchi += 1;
        riga.colori.push("B");
        if (partita.nero_id) riga.avversari.push(partita.nero_id);
        if (punti.bianco === 1) riga.vittorie += 1;
      }
    }

    if (partita.nero_id && righe.has(partita.nero_id)) {
      const riga = righe.get(partita.nero_id)!;
      riga.punti += punti.nero;
      riga.neri += 1;
      riga.colori.push("N");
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

// Sistema svizzero stile Dutch FIDE:
// - gruppi di punteggio, chi scende di gruppo (floater) il meno possibile
// - nessuna rivincita, se esiste una soluzione senza
// - preferenza di colore: chi ha avuto più Neri gioca Bianco,
//   mai tre volte lo stesso colore di fila se si può evitare
// - bye al giocatore più basso in classifica che non lo ha ancora avuto
export function generaAccoppiamentiSvizzero(
  giocatori: GiocatoreBase[],
  partite: PartitaBase[],
  turno: number
): Accoppiamento[] {
  const attivi = giocatori.filter((g) => !g.ritirato);
  const classifica = calcolaClassifica(attivi, partite);
  const info = new Map(classifica.map((riga) => [riga.giocatore.id, riga]));

  const ordinati =
    turno === 1
      ? [...attivi].sort((a, b) => (b.elo ?? 0) - (a.elo ?? 0))
      : classifica.map((riga) => riga.giocatore);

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
    accoppiamenti.push({ bianco_id: bye.id, nero_id: null, risultato: "bye" });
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

  const preferenzaColore = (id: string) => {
    const riga = info.get(id);
    if (!riga) return 0;
    // positivo: vuole Bianco, negativo: vuole Nero
    let preferenza = riga.neri - riga.bianchi;
    const ultimi = riga.colori.slice(-2);
    if (ultimi.length === 2 && ultimi[0] === ultimi[1]) {
      preferenza += ultimi[0] === "N" ? 3 : -3;
    }
    return preferenza;
  };

  const costoCoppia = (a: GiocatoreBase, b: GiocatoreBase) => {
    const infoA = info.get(a.id);
    const infoB = info.get(b.id);
    if (!infoA || !infoB) return 0;
    let costo = 0;
    // rivincita: quasi proibita
    if (infoA.avversari.includes(b.id)) costo += 100000;
    // differenza di punteggio: i gruppi restano separati il più possibile
    costo += Math.abs(infoA.punti - infoB.punti) * 1000;
    // colori: penalizza chi non riceve il colore che gli spetta
    const prefA = preferenzaColore(a.id);
    const prefB = preferenzaColore(b.id);
    if (prefA > 0 && prefB > 0) costo += Math.min(prefA, prefB) * 10;
    if (prefA < 0 && prefB < 0) costo += Math.min(-prefA, -prefB) * 10;
    // distanza in classifica: preferisce avversari vicini
    const indiceA = ordinati.findIndex((g) => g.id === a.id);
    const indiceB = ordinati.findIndex((g) => g.id === b.id);
    costo += Math.abs(indiceA - indiceB);
    return costo;
  };

  // Ricerca con backtracking della combinazione a costo minimo.
  // Con molti giocatori limita la ricerca ai candidati più vicini.
  const cerca = (
    rimasti: GiocatoreBase[]
  ): { coppie: [GiocatoreBase, GiocatoreBase][]; costo: number } => {
    if (rimasti.length === 0) return { coppie: [], costo: 0 };
    const primo = rimasti[0];
    const altri = rimasti.slice(1);
    const candidati = altri
      .map((candidato, indice) => ({
        candidato,
        indice,
        costo: costoCoppia(primo, candidato),
      }))
      .sort((a, b) => a.costo - b.costo)
      .slice(0, rimasti.length > 24 ? 6 : altri.length);

    let migliore: { coppie: [GiocatoreBase, GiocatoreBase][]; costo: number } | null =
      null;
    for (const { candidato, indice, costo } of candidati) {
      const restanti = altri.filter((_, i) => i !== indice);
      const sotto = cerca(restanti);
      const totale = costo + sotto.costo;
      if (!migliore || totale < migliore.costo) {
        migliore = { coppie: [[primo, candidato], ...sotto.coppie], costo: totale };
        if (totale === 0) break;
      }
    }
    return migliore!;
  };

  const { coppie } = cerca(daAccoppiare);

  for (const [a, b] of coppie) {
    const prefA = preferenzaColore(a.id);
    const prefB = preferenzaColore(b.id);
    if (prefA >= prefB) {
      accoppiamenti.push({ bianco_id: a.id, nero_id: b.id, risultato: null });
    } else {
      accoppiamenti.push({ bianco_id: b.id, nero_id: a.id, risultato: null });
    }
  }

  return accoppiamenti;
}

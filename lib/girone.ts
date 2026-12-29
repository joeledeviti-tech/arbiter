import type { Accoppiamento, GiocatoreBase } from "./svizzero";

export function turniGirone(numeroGiocatori: number) {
  if (numeroGiocatori < 2) return 0;
  return numeroGiocatori % 2 === 0
    ? numeroGiocatori - 1
    : numeroGiocatori;
}

export function generaAccoppiamentiGirone(
  giocatori: GiocatoreBase[],
  turno: number
): Accoppiamento[] {
  const attivi = giocatori
    .filter((g) => !g.ritirato)
    .sort((a, b) => (b.elo ?? 0) - (a.elo ?? 0));

  if (attivi.length < 2) return [];

  const lista: (GiocatoreBase | null)[] = [...attivi];
  if (lista.length % 2 === 1) {
    lista.push(null);
  }

  const numero = lista.length;
  const turniTotali = numero - 1;
  const turnoGirone = ((turno - 1) % turniTotali) + 1;
  const andata = Math.ceil(turno / turniTotali) % 2 === 1;

  const fissi = lista[0];
  const rotanti = lista.slice(1);

  for (let i = 1; i < turnoGirone; i++) {
    rotanti.unshift(rotanti.pop()!);
  }

  const ordine = [fissi, ...rotanti];
  const accoppiamenti: Accoppiamento[] = [];

  for (let i = 0; i < numero / 2; i++) {
    const primo = ordine[i];
    const secondo = ordine[numero - 1 - i];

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

    const invertiColori = (turnoGirone + i) % 2 === 0;
    const bianco = invertiColori ? secondo : primo;
    const nero = invertiColori ? primo : secondo;

    accoppiamenti.push({
      bianco_id: andata ? bianco.id : nero.id,
      nero_id: andata ? nero.id : bianco.id,
      risultato: null,
    });
  }

  return accoppiamenti;
}
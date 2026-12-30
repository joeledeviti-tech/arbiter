"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { calcolaClassifica } from "@/lib/svizzero";

type Torneo = {
  id: string;
  nome: string;
  formato: string;
  turni: number;
  luogo: string | null;
  data: string | null;
  ora: string | null;
  tempo: string | null;
  stato: string;
  pubblico: boolean;
  iscrizioni_aperte: boolean;
  scadenza_iscrizioni: string | null;
  ora_scadenza_iscrizioni: string | null;
  max_giocatori: number | null;
  quota: number | null;
  tipo_torneo: string;
  sezioni: string[] | null;
  sezioni_unite: string[][] | null;
};

type Giocatore = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  titolo: string | null;
  categoria: string | null;
  club: string | null;
  ritirato: boolean;
  sezione: string | null;
  anno_nascita: number | null;
  bye_prossimo_turno: boolean;
  punti_bye: number;
};

type Partita = {
  id: string;
  turno: number;
  scacchiera: number;
  bianco_id: string | null;
  nero_id: string | null;
  risultato: string | null;
  sezione: string | null;
};

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

function dataItaliana(data: string | null) {
  if (!data) return null;
  const testo = new Date(data + "T12:00:00").toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

function categoriaDaAnno(annoNascita: number | null, dataTorneo: string | null) {
  if (!annoNascita) return null;
  const annoTorneo = dataTorneo
    ? Number(dataTorneo.slice(0, 4))
    : new Date().getFullYear();
  const eta = annoTorneo - annoNascita;
  if (eta <= 8) return "U8";
  if (eta <= 10) return "U10";
  if (eta <= 12) return "U12";
  if (eta <= 14) return "U14";
  if (eta <= 16) return "U16";
  if (eta <= 18) return "U18";
  if (eta <= 20) return "U20";
  if (eta >= 65) return "Over 65";
  if (eta >= 50) return "Over 50";
  return "Senior";
}


function sezioneDelGiocatore(
  giocatore: { sezione?: string | null; categoria?: string | null; anno_nascita?: number | null },
  dataTorneo: string | null
) {
  return (
    giocatore.sezione ??
    giocatore.categoria ??
    categoriaDaAnno(giocatore.anno_nascita ?? null, dataTorneo) ??
    ""
  );
}

function PubblicoPageInterna() {
  const params = useParams();
  const [torneo, setTorneo] = useState<Torneo | null>(null);
  const [giocatori, setGiocatori] = useState<Giocatore[]>([]);
  const [partite, setPartite] = useState<Partita[]>([]);
  const [messaggio, setMessaggio] = useState("Caricamento...");
  const [turnoVisto, setTurnoVisto] = useState<number | null>(null);
  const [sezioneAttiva, setSezioneAttiva] = useState<string | null>(null);
  const [sezione, setSezione] = useState<"torneo" | "iscrizione">("torneo");
  const [iscNome, setIscNome] = useState("");
  const [iscCognome, setIscCognome] = useState("");
  const [iscElo, setIscElo] = useState("");
  const [iscCategoria, setIscCategoria] = useState("");
  const [iscAnnoNascita, setIscAnnoNascita] = useState("");
  const [iscClub, setIscClub] = useState("");
  const [iscContatto, setIscContatto] = useState("");
  const [iscMessaggio, setIscMessaggio] = useState("");
  const [iscInviata, setIscInviata] = useState(false);
  const [iscInvio, setIscInvio] = useState(false);

  useEffect(() => {
    async function carica() {
      const supabase = createClient();

      const { data: torneoData, error } = await supabase
        .from("tournaments")
        .select("*")
        .eq("id", params.id)
        .eq("pubblico", true)
        .single();

      if (error || !torneoData) {
        setMessaggio(
          "Torneo non trovato, oppure il link pubblico non è attivo."
        );
        return;
      }

      setTorneo(torneoData);

      const { data: giocatoriData } = await supabase
        .from("players")
        .select("id, nome, cognome, elo, titolo, categoria, club, ritirato, sezione, anno_nascita, bye_prossimo_turno, punti_bye")
        .eq("tournament_id", params.id)
        .order("elo", { ascending: false, nullsFirst: false })
        .order("cognome", { ascending: true });

      setGiocatori(giocatoriData ?? []);

      const { data: partiteData } = await supabase
        .from("matches")
        .select("*")
        .eq("tournament_id", params.id)
        .order("turno", { ascending: true })
        .order("scacchiera", { ascending: true });

      setPartite(partiteData ?? []);
      setMessaggio("");
    }

    carica();
  }, [params.id]);

  const aSezioni = torneo?.tipo_torneo === "sezioni";
  const sezioniTorneo = aSezioni ? (torneo?.sezioni ?? []) : [];
  const gruppiSezioni: string[][] = [];
  if (aSezioni) {
    const usate = new Set<string>();
    for (const gruppo of torneo?.sezioni_unite ?? []) {
      const valide = gruppo.filter((x) => sezioniTorneo.includes(x));
      if (valide.length > 1) {
        gruppiSezioni.push(valide);
        valide.forEach((x) => usate.add(x));
      }
    }
    for (const sezione of sezioniTorneo) {
      if (!usate.has(sezione)) gruppiSezioni.push([sezione]);
    }
  }
  const etichetteGruppi = gruppiSezioni.map((g) => g.join("+"));
  const sezioneCorrente = aSezioni
    ? sezioneAttiva && etichetteGruppi.includes(sezioneAttiva)
      ? sezioneAttiva
      : etichetteGruppi[0] ?? null
    : null;
  const gruppoCorrente =
    gruppiSezioni.find((g) => g.join("+") === sezioneCorrente) ?? [];
  const giocatoriSezione = aSezioni
    ? giocatori.filter((g) => gruppoCorrente.includes(sezioneDelGiocatore(g, torneo?.data ?? null)))
    : giocatori;
  const partiteSezione = aSezioni
    ? partite.filter((pt) => pt.sezione === sezioneCorrente)
    : partite;

  const classifica = useMemo(() => {
    const base = calcolaClassifica(giocatoriSezione, partiteSezione).map((r) => ({
      ...r,
      punti: r.punti + ((r.giocatore as { punti_bye?: number }).punti_bye ?? 0),
    }));
    const puntiPerId = new Map(base.map((r) => [r.giocatore.id, r.punti]));
    const extra = (giocatoreId: string) => {
      const puntiAvversari: number[] = [];
      let sonnebornBerger = 0;
      for (const partita of partiteSezione) {
        if (!partita.risultato || partita.risultato === "bye") continue;
        const conBianco = partita.bianco_id === giocatoreId;
        const conNero = partita.nero_id === giocatoreId;
        if (!conBianco && !conNero) continue;
        const avversarioId = conBianco ? partita.nero_id : partita.bianco_id;
        if (!avversarioId) continue;
        const puntiAvversario = puntiPerId.get(avversarioId) ?? 0;
        puntiAvversari.push(puntiAvversario);
        const vinto =
          (conBianco && (partita.risultato === "1-0" || partita.risultato === "1-0F")) ||
          (conNero && (partita.risultato === "0-1" || partita.risultato === "0-1F"));
        if (vinto) sonnebornBerger += puntiAvversario;
        else if (partita.risultato === "1/2-1/2") sonnebornBerger += puntiAvversario / 2;
      }
      const buchholz = puntiAvversari.reduce((somma, p) => somma + p, 0);
      return {
        buchholzCut:
          puntiAvversari.length > 0 ? buchholz - Math.min(...puntiAvversari) : 0,
        sonnebornBerger,
      };
    };
    // Ordine spareggi dei tornei veri: punti, Buchholz Cut 1, Buchholz,
    // Sonneborn-Berger, vittorie, Elo.
    return [...base].sort((a, b) => {
      if (b.punti !== a.punti) return b.punti - a.punti;
      const ea = extra(a.giocatore.id);
      const eb = extra(b.giocatore.id);
      if (eb.buchholzCut !== ea.buchholzCut) return eb.buchholzCut - ea.buchholzCut;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (eb.sonnebornBerger !== ea.sonnebornBerger)
        return eb.sonnebornBerger - ea.sonnebornBerger;
      if (b.vittorie !== a.vittorie) return b.vittorie - a.vittorie;
      return (b.giocatore.elo ?? 0) - (a.giocatore.elo ?? 0);
    });
  }, [giocatoriSezione, partiteSezione]);

  const giocatoriPerId = useMemo(
    () => new Map(giocatori.map((g) => [g.id, g])),
    [giocatori]
  );

  const ultimoTurno = partiteSezione.reduce(
    (massimo, partita) => Math.max(massimo, partita.turno),
    0
  );
  const turnoMostrato = turnoVisto ?? ultimoTurno;
  const partiteTurno = partiteSezione.filter((p) => p.turno === turnoMostrato);

  async function inviaIscrizione(e: React.FormEvent) {
    e.preventDefault();
    if (!torneo) return;
    setIscMessaggio("");
    setIscInvio(true);
    const supabase = createClient();
    const { error } = await supabase.from("iscrizioni").insert({
      tournament_id: torneo.id,
      nome: iscNome.trim(),
      cognome: iscCognome.trim(),
      elo: iscElo ? Number(iscElo) : null,
      categoria: categoriaDaAnno(
        iscAnnoNascita ? Number(iscAnnoNascita) : null,
        torneo.data
      ),
      anno_nascita: iscAnnoNascita ? Number(iscAnnoNascita) : null,
      club: iscClub.trim() || null,
      contatto: iscContatto.trim() || null,
    });
    setIscInvio(false);
    if (error) {
      setIscMessaggio(
        "Iscrizione non riuscita: iscrizioni chiuse oppure limite giocatori raggiunto."
      );
      return;
    }
    setIscInviata(true);
  }



  function spareggiExtra(giocatoreId: string) {
    const puntiPerId = new Map(classifica.map((r) => [r.giocatore.id, r.punti]));
    const puntiAvversari: number[] = [];
    let sonnebornBerger = 0;
    for (const partita of partiteSezione) {
      if (!partita.risultato || partita.risultato === "bye") continue;
      const conBianco = partita.bianco_id === giocatoreId;
      const conNero = partita.nero_id === giocatoreId;
      if (!conBianco && !conNero) continue;
      const avversarioId = conBianco ? partita.nero_id : partita.bianco_id;
      if (!avversarioId) continue;
      const puntiAvversario = puntiPerId.get(avversarioId) ?? 0;
      puntiAvversari.push(puntiAvversario);
      const vinto =
        (conBianco && (partita.risultato === "1-0" || partita.risultato === "1-0F")) ||
        (conNero && (partita.risultato === "0-1" || partita.risultato === "0-1F"));
      if (vinto) sonnebornBerger += puntiAvversario;
      else if (partita.risultato === "1/2-1/2") sonnebornBerger += puntiAvversario / 2;
    }
    const buchholz = puntiAvversari.reduce((somma, p) => somma + p, 0);
    const buchholzCut =
      puntiAvversari.length > 0
        ? buchholz - Math.min(...puntiAvversari)
        : 0;
    return { buchholzCut, sonnebornBerger };
  }

  function nomeGiocatore(id: string | null) {
    if (!id) return "Bye";
    const giocatore = giocatoriPerId.get(id);
    if (!giocatore) return "—";
    return `${giocatore.cognome} ${giocatore.nome}${giocatore.elo ? ` (${giocatore.elo})` : ""}`;
  }

  if (!torneo) {
    return (
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-3xl px-6 py-20">
          <h1 className="text-3xl font-semibold">Arbiter</h1>
          <p className="mt-6 text-neutral-600">{messaggio}</p>
        </div>
      </main>
    );
  }

  const dataTesto = dataItaliana(torneo.data);

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          {nomiFormato[torneo.formato] ?? torneo.formato} · {torneo.turni} turni
          {torneo.tempo ? ` · ${torneo.tempo}` : ""}
        </p>
        <h1 className="mt-3 text-4xl font-semibold">{torneo.nome}</h1>
        <p className="mt-3 text-neutral-600">
          {[dataTesto, torneo.ora ? `ore ${torneo.ora.slice(0, 5)}` : null, torneo.luogo]
            .filter(Boolean)
            .join(" · ")}
        </p>

        {aSezioni && sezioniTorneo.length > 0 && sezione === "torneo" && (
          <div className="mt-10 flex flex-wrap gap-2">
            {etichetteGruppi.map((sezioneNome) => (
              <button
                key={sezioneNome}
                onClick={() => {
                  setSezioneAttiva(sezioneNome);
                  setTurnoVisto(null);
                }}
                className={
                  sezioneNome === sezioneCorrente
                    ? "rounded-md bg-neutral-900 px-5 py-2 text-white"
                    : "rounded-md border border-neutral-300 bg-white px-5 py-2"
                }
              >
                {sezioneNome} ({giocatori.filter((g) => sezioneNome.split("+").includes(sezioneDelGiocatore(g, torneo.data))).length})
              </button>
            ))}
          </div>
        )}

        {torneo.iscrizioni_aperte && (
          <div className="mt-10 flex gap-2">
            <button
              onClick={() => setSezione("torneo")}
              className={
                sezione === "torneo"
                  ? "rounded-md bg-neutral-900 px-5 py-2 text-white"
                  : "rounded-md border border-neutral-300 bg-white px-5 py-2"
              }
            >
              Torneo
            </button>
            <button
              onClick={() => setSezione("iscrizione")}
              className={
                sezione === "iscrizione"
                  ? "rounded-md bg-neutral-900 px-5 py-2 text-white"
                  : "rounded-md border border-neutral-300 bg-white px-5 py-2"
              }
            >
              Iscrizione
            </button>
          </div>
        )}

        {sezione === "iscrizione" && torneo.iscrizioni_aperte ? (
          <section className="mt-12 rounded-lg border border-neutral-200 bg-white p-6">
            <h2 className="text-2xl font-semibold">Iscriviti al torneo</h2>
            {torneo.quota !== null && (
              <p className="mt-2 text-neutral-600">Quota: {torneo.quota} €</p>
            )}
            {torneo.scadenza_iscrizioni && (
              <p className="mt-1 text-neutral-600">
                Iscrizioni entro il {torneo.scadenza_iscrizioni}
                {torneo.ora_scadenza_iscrizioni
                  ? ` alle ${torneo.ora_scadenza_iscrizioni.slice(0, 5)}`
                  : ""}
              </p>
            )}
            {iscInviata ? (
              <p className="mt-6 rounded-md border border-green-300 bg-green-50 p-4 text-neutral-700">
                Iscrizione inviata. L&apos;organizzatore la controllerà e ti
                confermerà la partecipazione.
              </p>
            ) : (
              <form onSubmit={inviaIscrizione} className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Nome</label>
                  <input required value={iscNome} onChange={(e) => setIscNome(e.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Cognome</label>
                  <input required value={iscCognome} onChange={(e) => setIscCognome(e.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Elo (se ce l&apos;hai)</label>
                  <input type="number" value={iscElo} onChange={(e) => setIscElo(e.target.value)} placeholder="1600" className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Anno di nascita</label>
                  <input type="number" value={iscAnnoNascita} onChange={(e) => setIscAnnoNascita(e.target.value)} placeholder="Esempio 2012" className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                  {iscAnnoNascita && (
                    <p className="mt-1 text-sm text-neutral-600">
                      Categoria: {categoriaDaAnno(Number(iscAnnoNascita), torneo.data)}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium">Club</label>
                  <input value={iscClub} onChange={(e) => setIscClub(e.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Telefono o email</label>
                  <input value={iscContatto} onChange={(e) => setIscContatto(e.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" />
                </div>
                {iscMessaggio && <p className="text-sm text-red-700 sm:col-span-2">{iscMessaggio}</p>}
                <button type="submit" disabled={iscInvio} className="rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50 sm:col-span-2">
                  {iscInvio ? "Invio..." : "Invia iscrizione"}
                </button>
              </form>
            )}
          </section>
        ) : (
          <>
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">{ultimoTurno > 0 ? "Classifica" : `Giocatori (${giocatoriSezione.length})`}</h2>
          {giocatoriSezione.length === 0 ? (
            <p className="mt-4 text-neutral-600">Nessun giocatore ancora.</p>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Giocatore</th>
                    <th className="px-4 py-3">Elo</th>
                    {ultimoTurno > 0 ? (
                      <>
                        <th className="px-4 py-3">Punti</th>
                        <th className="px-4 py-3">Buchholz</th>
                        <th className="px-4 py-3">Buchholz Cut 1</th>
                        <th className="px-4 py-3">Sonneborn-Berger</th>
                        <th className="px-4 py-3">Vittorie</th>
                      </>
                    ) : (
                      <>
                        <th className="px-4 py-3">Categoria</th>
                        <th className="px-4 py-3">Club</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {classifica.map((riga, indice) => (
                    <tr
                      key={riga.giocatore.id}
                      className="border-b border-neutral-100 last:border-0"
                    >
                      <td className="px-4 py-3">{indice + 1}</td>
                      <td className="px-4 py-3 font-medium">
                        {riga.giocatore.cognome} {riga.giocatore.nome}
                        {riga.giocatore.ritirato ? " · Ritirato" : ""}
                      </td>
                      <td className="px-4 py-3">{riga.giocatore.elo ?? "—"}</td>
                      {ultimoTurno > 0 ? (
                        <>
                          <td className="px-4 py-3 font-semibold">{riga.punti}</td>
                          <td className="px-4 py-3">{riga.buchholz}</td>
                          <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).buchholzCut}</td>
                          <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).sonnebornBerger}</td>
                          <td className="px-4 py-3">{riga.vittorie}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3">{riga.giocatore.categoria ?? "—"}</td>
                          <td className="px-4 py-3">{riga.giocatore.club ?? "—"}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {ultimoTurno > 0 && (
        <section className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">
              {ultimoTurno > 0
                ? `Accoppiamenti · Turno ${turnoMostrato} di ${torneo.turni}`
                : "Accoppiamenti"}
            </h2>
            {ultimoTurno > 1 && (
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setTurnoVisto(Math.max(1, turnoMostrato - 1))
                  }
                  disabled={turnoMostrato <= 1}
                  className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
                >
                  ← Turno prima
                </button>
                <button
                  onClick={() =>
                    setTurnoVisto(Math.min(ultimoTurno, turnoMostrato + 1))
                  }
                  disabled={turnoMostrato >= ultimoTurno}
                  className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
                >
                  Turno dopo →
                </button>
              </div>
            )}
          </div>

          {ultimoTurno === 0 ? (
            <p className="mt-4 text-neutral-600">
              Il primo turno non è ancora stato generato.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {partiteTurno.map((partita) => (
                <div
                  key={partita.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4"
                >
                  <p className="text-sm text-neutral-500">
                    Scacchiera {partita.scacchiera}
                  </p>
                  <p className="font-medium">
                    {nomeGiocatore(partita.bianco_id)}
                    {" — "}
                    {partita.risultato === "bye"
                      ? "Bye"
                      : nomeGiocatore(partita.nero_id)}
                  </p>
                  <p className="font-semibold">
                    {partita.risultato === "bye"
                      ? "1 punto"
                      : (partita.risultato ?? "da giocare")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

          </>
        )}

        <p className="mt-14 text-center text-sm text-neutral-500">♞ Arbiter</p>
      </div>
    </main>
  );
}

export default function PubblicoPage() {
  return (
    <Suspense fallback={<p className="p-10">Caricamento...</p>}>
      <PubblicoPageInterna />
    </Suspense>
  );
}

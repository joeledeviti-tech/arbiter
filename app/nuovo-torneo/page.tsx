"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  notePredefinite,
  premiPredefiniti,
  tempiDiGioco,
} from "@/lib/opzioni-locandina";

function oggiLocale() {
  const adesso = new Date();
  const anno = adesso.getFullYear();
  const mese = String(adesso.getMonth() + 1).padStart(2, "0");
  const giorno = String(adesso.getDate()).padStart(2, "0");
  return `${anno}-${mese}-${giorno}`;
}

export default function NuovoTorneoPage() {
  const router = useRouter();
  const [ruoloProfilo, setRuoloProfilo] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [formato, setFormato] = useState("svizzero");
  const [turni, setTurni] = useState(5);
  const [luogo, setLuogo] = useState("");
  const [data, setData] = useState("");
  const [dataMinima, setDataMinima] = useState("");
  const [ora, setOra] = useState("");
  const [oraFine, setOraFine] = useState("");
  const [quota, setQuota] = useState("");
  const [tempo, setTempo] = useState("");
  const [tempoPersonalizzato, setTempoPersonalizzato] = useState(false);
  const [premi, setPremi] = useState("");
  const [premiPersonalizzati, setPremiPersonalizzati] = useState(false);
  const [scadenzaIscrizioni, setScadenzaIscrizioni] = useState("");
  const [oraScadenzaIscrizioni, setOraScadenzaIscrizioni] = useState("");
  const [maxGiocatori, setMaxGiocatori] = useState("");
  const [contatto, setContatto] = useState("");
  const [note, setNote] = useState("");
  const [premiCumulabili, setPremiCumulabili] = useState(false);
  const [premiPostiGenerali, setPremiPostiGenerali] = useState(3);
  const [premiCategoria, setPremiCategoria] = useState(true);
  const [premiSenzaElo, setPremiSenzaElo] = useState(false);
  const [premiFasciaElo, setPremiFasciaElo] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  useEffect(() => {
    setDataMinima(oggiLocale());

    async function caricaRuolo() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: profilo } = await supabase
        .from("profiles")
        .select("ruolo")
        .eq("id", user.id)
        .single();

      setRuoloProfilo(profilo?.ruolo ?? null);
    }

    caricaRuolo();
  }, [router]);

  async function crea(e: React.FormEvent) {
    e.preventDefault();
    setMessaggio("");

    if (data && data < oggiLocale()) {
      setMessaggio("La data del torneo non può essere nel passato.");
      return;
    }

    if (ora && oraFine && oraFine <= ora) {
      setMessaggio("L'orario di fine deve essere dopo l'orario di inizio.");
      return;
    }

    setCaricamento(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const { data: torneo, error } = await supabase
      .from("tournaments")
      .insert({
        creator_id: user.id,
        nome,
        formato,
        turni,
        luogo: luogo || null,
        data: data || null,
        ora: ora || null,
        ora_fine: oraFine || null,
        quota: quota ? Number(quota) : null,
        tempo: tempo || null,
        premi: premi || null,
        scadenza_iscrizioni: scadenzaIscrizioni || null,
        ora_scadenza_iscrizioni: oraScadenzaIscrizioni || null,
        max_giocatori: maxGiocatori ? Number(maxGiocatori) : null,
        contatto: contatto || null,
        note: note || null,
        premi_cumulabili: premiCumulabili,
        premi_posti_generali: premiPostiGenerali,
        premi_categoria: premiCategoria,
        premi_senza_elo: premiSenzaElo,
        premi_fascia_elo: premiFasciaElo ? Number(premiFasciaElo) : null,
        stato: "bozza",
      })
      .select("id")
      .single();

    if (error || !torneo) {
      setCaricamento(false);
      setMessaggio("Errore: " + (error?.message ?? "torneo non creato"));
      return;
    }

    const { error: erroreMembro } = await supabase
      .from("tournament_members")
      .insert({
        tournament_id: torneo.id,
        user_id: user.id,
        ruolo: ruoloProfilo,
      });

    setCaricamento(false);

    if (erroreMembro) {
      setMessaggio("Torneo creato, ma errore staff: " + erroreMembro.message);
      return;
    }

    router.push(`/tornei/${torneo.id}`);
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";

  if (ruoloProfilo === "arbitro") {
    return (
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-3xl px-6 py-20">
          <h1 className="text-4xl font-semibold">Nuovo torneo</h1>
          <p className="mt-6 text-neutral-700">
            Come solo arbitro non puoi creare tornei. Cambia il ruolo nel tuo
            profilo in organizzatore, oppure fatti invitare in un torneo da un
            organizzatore.
          </p>
          <a
            href="/dashboard"
            className="mt-8 inline-block rounded-md border border-neutral-300 bg-white px-5 py-3"
          >
            Torna ai tuoi tornei
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-4xl font-semibold">Nuovo torneo</h1>

        <form
          onSubmit={crea}
          className="mt-10 grid gap-5 rounded-lg border border-neutral-200 bg-white p-6 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className={labelClass}>Nome del torneo</label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Formato</label>
            <select
              value={formato}
              onChange={(e) => setFormato(e.target.value)}
              className={inputClass}
            >
              <option value="svizzero">Sistema svizzero</option>
              <option value="girone">Girone all&apos;italiana</option>
              <option value="eliminazione">Eliminazione diretta</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Turni</label>
            <input
              type="number"
              min={1}
              required
              value={turni}
              onChange={(e) => setTurni(Number(e.target.value))}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Luogo</label>
            <input
              value={luogo}
              onChange={(e) => setLuogo(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Data</label>
            <input
              type="date"
              min={dataMinima || undefined}
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Ora di inizio</label>
            <input
              type="time"
              value={ora}
              onChange={(e) => setOra(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Ora di fine indicativa</label>
            <input
              type="time"
              value={oraFine}
              onChange={(e) => setOraFine(e.target.value)}
              className={inputClass}
            />
          </div>

          <details className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
            <summary className="cursor-pointer font-medium">
              Dati per il bando
            </summary>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Quota di iscrizione (€)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={quota}
                  onChange={(e) => setQuota(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Tempo di riflessione</label>
                <select
                  value={tempoPersonalizzato ? "personalizzato" : tempo}
                  onChange={(e) => {
                    if (e.target.value === "personalizzato") {
                      setTempoPersonalizzato(true);
                      setTempo("");
                    } else {
                      setTempoPersonalizzato(false);
                      setTempo(e.target.value);
                    }
                  }}
                  className={inputClass}
                >
                  <option value="">Non indicato</option>
                  {tempiDiGioco.map((opzione) => (
                    <option key={opzione} value={opzione}>{opzione}</option>
                  ))}
                  <option value="personalizzato">Altro tempo...</option>
                </select>
                {tempoPersonalizzato && (
                  <input
                    value={tempo}
                    onChange={(e) => setTempo(e.target.value)}
                    placeholder="Scrivi il tempo di gioco"
                    className={inputClass}
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Premi</label>
                <select
                  value={premiPersonalizzati ? "personalizzato" : premi}
                  onChange={(e) => {
                    if (e.target.value === "personalizzato") {
                      setPremiPersonalizzati(true);
                      setPremi("");
                    } else {
                      setPremiPersonalizzati(false);
                      setPremi(e.target.value);
                    }
                  }}
                  className={inputClass}
                >
                  <option value="">Non indicati</option>
                  {premiPredefiniti.map((opzione) => (
                    <option key={opzione} value={opzione}>{opzione}</option>
                  ))}
                  <option value="personalizzato">Scrivo io i premi...</option>
                </select>
                {premiPersonalizzati && (
                  <textarea
                    value={premi}
                    onChange={(e) => setPremi(e.target.value)}
                    placeholder="Esempio: 1° classificato..., 2° classificato..."
                    className={inputClass}
                    rows={3}
                  />
                )}
              </div>
              <div>
                <label className={labelClass}>Scadenza iscrizioni</label>
                <input
                  type="date"
                  value={scadenzaIscrizioni}
                  onChange={(e) => setScadenzaIscrizioni(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Ora scadenza iscrizioni</label>
                <input
                  type="time"
                  value={oraScadenzaIscrizioni}
                  onChange={(e) => setOraScadenzaIscrizioni(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Massimo giocatori</label>
                <input
                  type="number"
                  min={2}
                  value={maxGiocatori}
                  onChange={(e) => setMaxGiocatori(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Contatto per iscriversi</label>
                <input
                  value={contatto}
                  onChange={(e) => setContatto(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Note</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Scrivi le note del torneo, oppure aggiungi i blocchetti qui sotto"
                  className={inputClass}
                  rows={4}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {notePredefinite.map((opzione) => (
                    <button
                      key={opzione}
                      type="button"
                      onClick={() =>
                        setNote((attuali) =>
                          attuali.includes(opzione)
                            ? attuali
                            : attuali.trim()
                              ? `${attuali.trim()}\n${opzione}`
                              : opzione
                        )
                      }
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-left text-sm"
                    >
                      + Aggiungi: {opzione}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>

          <details className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
            <summary className="cursor-pointer font-medium">
              Premi automatici
            </summary>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Premi classifica generale</label>
                <select
                  value={premiPostiGenerali}
                  onChange={(e) => setPremiPostiGenerali(Number(e.target.value))}
                  className={inputClass}
                >
                  <option value={0}>Nessuno</option>
                  <option value={1}>Solo il vincitore</option>
                  <option value={2}>Primi 2</option>
                  <option value={3}>Primi 3</option>
                  <option value={5}>Primi 5</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Premio fascia Elo (sotto)</label>
                <input
                  type="number"
                  value={premiFasciaElo}
                  onChange={(e) => setPremiFasciaElo(e.target.value)}
                  placeholder="Esempio 1600, vuoto = nessuno"
                  className={inputClass}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={premiCategoria} onChange={(e) => setPremiCategoria(e.target.checked)} />
                Miglior giocatore per ogni categoria
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={premiSenzaElo} onChange={(e) => setPremiSenzaElo(e.target.checked)} />
                Miglior giocatore senza Elo
              </label>
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={premiCumulabili} onChange={(e) => setPremiCumulabili(e.target.checked)} className="mt-1" />
                <span>
                  Premi cumulabili
                  <span className="block text-neutral-600">Se non è spuntato, chi vince un premio generale lascia il premio speciale al prossimo.</span>
                </span>
              </label>
            </div>
          </details>

          {messaggio && (
            <p className="text-sm text-red-700 sm:col-span-2">{messaggio}</p>
          )}

          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={caricamento}
              className="rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
            >
              {caricamento ? "Creazione..." : "Crea torneo"}
            </button>
            <a
              href="/dashboard"
              className="rounded-md border border-neutral-300 bg-white px-5 py-3"
            >
              Annulla
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  notePredefinite,
  premiPredefiniti,
  tempiDiGioco,
} from "@/lib/opzioni-locandina";

const sezioniPossibili = [
  "U8", "U10", "U12", "U14", "U16", "U18", "U20", "Senior", "Over 50", "Over 65",
];

type PremioLista = {
  tipo: string;
  dettaglio: string;
  descrizione: string;
};

const tipiPremio: Record<string, string> = {
  posto1: "1° classificato",
  posto2: "2° classificato",
  posto3: "3° classificato",
  posto4: "4° classificato",
  posto5: "5° classificato",
  categoria: "Miglior giocatore di categoria",
  fascia: "Miglior giocatore sotto fascia Elo",
  senza_elo: "Miglior giocatore senza Elo",
  sezione1: "1° di categoria",
  sezione2: "2° di categoria",
  sezione3: "3° di categoria",
};

function nomePremio(premio: PremioLista) {
  if (premio.tipo === "categoria")
    return `Miglior ${premio.dettaglio || "categoria"}`;
  if (premio.tipo.startsWith("sezione"))
    return `${premio.tipo.slice(-1)}° ${premio.dettaglio || "categoria"}`;
  if (premio.tipo === "fascia")
    return `Miglior Elo sotto ${premio.dettaglio || "?"}`;
  return tipiPremio[premio.tipo] ?? premio.tipo;
}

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
  const [categorie, setCategorie] = useState(true);
  const [tipoTorneo, setTipoTorneo] = useState("categorie");
  const [sezioni, setSezioni] = useState<string[]>(["U8", "U10", "U12", "U14", "U16", "U18"]);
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
  const [premiLista, setPremiLista] = useState<PremioLista[]>([]);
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
        categorie: tipoTorneo !== "open",
        tipo_torneo: tipoTorneo,
        sezioni: tipoTorneo === "sezioni" ? sezioni : [],
        turni,
        luogo: luogo || null,
        data: data || null,
        ora: ora || null,
        ora_fine: oraFine || null,
        quota: quota ? Number(quota) : null,
        tempo: tempo || null,
        premi:
          premiLista.length > 0
            ? premiLista
                .map((premio) =>
                  premio.descrizione
                    ? `${nomePremio(premio)}: ${premio.descrizione}`
                    : nomePremio(premio)
                )
                .join(" · ")
            : premi || null,
        premi_lista: premiLista,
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
            <label className={labelClass}>Tipo di torneo</label>
            <select
              value={tipoTorneo}
              onChange={(e) => setTipoTorneo(e.target.value)}
              className={inputClass}
            >
              <option value="open">Open, senza categorie</option>
              <option value="categorie">Open con premi di categoria</option>
              <option value="sezioni">Sezioni per categoria</option>
            </select>
            {tipoTorneo === "sezioni" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {sezioniPossibili.map((sezione) => (
                  <label key={sezione} className="flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-sm">
                    <input
                      type="checkbox"
                      checked={sezioni.includes(sezione)}
                      onChange={(e) =>
                        setSezioni((attuali) =>
                          e.target.checked
                            ? [...attuali, sezione]
                            : attuali.filter((x) => x !== sezione)
                        )
                      }
                    />
                    {sezione}
                  </label>
                ))}
              </div>
            )}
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

            <div className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
              <p className="font-medium">Premi</p>
              <p className="mt-1 text-sm text-neutral-600">
                Una riga per premio: a chi va e cos&apos;è. Il bando si scrive da solo da questa lista.
              </p>
              <div className="mt-4 space-y-3">
                {premiLista.map((premio, indice) => (
                  <div key={indice} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <select
                      value={premio.tipo}
                      onChange={(e) =>
                        setPremiLista((attuali) =>
                          attuali.map((pr, i) => (i === indice ? { ...pr, tipo: e.target.value } : pr))
                        )
                      }
                      className={inputClass}
                    >
                      {Object.entries(tipiPremio).map(([chiave, nome]) => (
                        <option key={chiave} value={chiave}>{nome}</option>
                      ))}
                    </select>
                    {premio.tipo === "categoria" || premio.tipo.startsWith("sezione") ? (
                      <select
                        value={premio.dettaglio}
                        onChange={(e) =>
                          setPremiLista((attuali) =>
                            attuali.map((pr, i) => (i === indice ? { ...pr, dettaglio: e.target.value } : pr))
                          )
                        }
                        className={inputClass}
                      >
                        <option value="">Scegli la categoria</option>
                        {sezioniPossibili.map((categoria) => (
                          <option key={categoria} value={categoria}>{categoria}</option>
                        ))}
                      </select>
                    ) : premio.tipo === "fascia" ? (
                      <input
                        type="number"
                        value={premio.dettaglio}
                        onChange={(e) =>
                          setPremiLista((attuali) =>
                            attuali.map((pr, i) => (i === indice ? { ...pr, dettaglio: e.target.value } : pr))
                          )
                        }
                        placeholder="Sotto Elo, es. 1600"
                        className={inputClass}
                      />
                    ) : (
                      <span />
                    )}
                    <input
                      value={premio.descrizione}
                      onChange={(e) =>
                        setPremiLista((attuali) =>
                          attuali.map((pr, i) => (i === indice ? { ...pr, descrizione: e.target.value } : pr))
                        )
                      }
                      placeholder="Cos'è: Coppa, 50 €, cesto..."
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPremiLista((attuali) => attuali.filter((_, i) => i !== indice))
                      }
                      className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                    >
                      Togli
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setPremiLista((attuali) => [
                    ...attuali,
                    { tipo: `posto${Math.min(attuali.length + 1, 5)}`, dettaglio: "", descrizione: "" },
                  ])
                }
                className="mt-4 rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
              >
                + Aggiungi premio
              </button>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" checked={premiCumulabili} onChange={(e) => setPremiCumulabili(e.target.checked)} className="mt-1" />
                <span>
                  Premi cumulabili
                  <span className="block text-neutral-600">Se non è spuntato, chi vince un premio lascia gli altri al prossimo.</span>
                </span>
              </label>
            </div>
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

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function NuovoTorneoPage() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [formato, setFormato] = useState("svizzero");
  const [turni, setTurni] = useState(5);
  const [luogo, setLuogo] = useState("");
  const [data, setData] = useState("");
  const [ora, setOra] = useState("");
  const [quota, setQuota] = useState("");
  const [tempo, setTempo] = useState("");
  const [premi, setPremi] = useState("");
  const [scadenzaIscrizioni, setScadenzaIscrizioni] = useState("");
  const [contatto, setContatto] = useState("");
  const [maxGiocatori, setMaxGiocatori] = useState("");
  const [note, setNote] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function crea(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");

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
        quota: quota || null,
        tempo: tempo || null,
        premi: premi || null,
        scadenza_iscrizioni: scadenzaIscrizioni || null,
        contatto: contatto || null,
        max_giocatori: maxGiocatori ? Number(maxGiocatori) : null,
        note: note || null,
      })
      .select()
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
        ruolo: profilo?.ruolo ?? "entrambi",
      });

    setCaricamento(false);
    if (erroreMembro) {
      setMessaggio("Torneo creato, ma errore sul ruolo: " + erroreMembro.message);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Nuovo torneo</h1>
        <form onSubmit={crea} className="mt-8 space-y-4">
          <div>
            <label className={labelClass}>Nome del torneo</label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Mozzano Chess Tournament"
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
            <label className={labelClass}>Numero di turni</label>
            <input
              type="number"
              min={1}
              max={15}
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
              placeholder="Sala del circolo, Mozzano (AP)"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Data</label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Ora di inizio</label>
              <input
                value={ora}
                onChange={(e) => setOra(e.target.value)}
                placeholder="15:00"
                className={inputClass}
              />
            </div>
          </div>

          <details className="rounded-lg border border-neutral-200 bg-white p-4">
            <summary className="cursor-pointer font-medium">
              Dati per la locandina (opzionale)
            </summary>
            <div className="mt-4 space-y-4">
              <div>
                <label className={labelClass}>Quota di iscrizione</label>
                <input
                  value={quota}
                  onChange={(e) => setQuota(e.target.value)}
                  placeholder="5 €"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Tempo di riflessione</label>
                <input
                  value={tempo}
                  onChange={(e) => setTempo(e.target.value)}
                  placeholder="15 minuti a giocatore"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Premi</label>
                <input
                  value={premi}
                  onChange={(e) => setPremi(e.target.value)}
                  placeholder="Coppa e cesti locali in base agli iscritti"
                  className={inputClass}
                />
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
                <label className={labelClass}>Contatto per iscriversi</label>
                <input
                  value={contatto}
                  onChange={(e) => setContatto(e.target.value)}
                  placeholder="WhatsApp 371 000 0000"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Numero massimo di giocatori</label>
                <input
                  type="number"
                  min={2}
                  value={maxGiocatori}
                  onChange={(e) => setMaxGiocatori(e.target.value)}
                  placeholder="20"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Note</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Torneo amatoriale non omologato, aperto a tutti"
                  className={inputClass}
                  rows={3}
                />
              </div>
            </div>
          </details>

          <button
            type="submit"
            disabled={caricamento}
            className="w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento ? "Creazione..." : "Crea torneo"}
          </button>
        </form>
        {messaggio && <p className="mt-4 text-sm text-neutral-700">{messaggio}</p>}
        <p className="mt-6 text-sm text-neutral-600">
          <a href="/dashboard" className="underline">
            Torna ai tuoi tornei
          </a>
        </p>
      </div>
    </main>
  );
}
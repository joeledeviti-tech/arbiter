"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function NuovoTorneoPage() {
  const router = useRouter();
  const [puoCreare, setPuoCreare] = useState<boolean | null>(null);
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

  useEffect(() => {
    async function controllaRuolo() {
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

      setPuoCreare(
        profilo?.ruolo === "organizzatore" || profilo?.ruolo === "entrambi"
      );
    }
    controllaRuolo();
  }, [router]);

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

    if (profilo?.ruolo === "arbitro") {
      setCaricamento(false);
      setMessaggio(
        "Come solo arbitro non puoi creare tornei. Cambia il ruolo nel profilo in Arbitro e organizzatore."
      );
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
        quota: quota || null,
        tempo: tempo || null,
        premi: premi || null,
        scadenza_iscrizioni: scadenzaIscrizioni || null,
        contatto: contatto || null,
        max_giocatori: maxGiocatori ? Number(maxGiocatori) : null,
        note: note || null,
      })
      .select("id")
      .single();

    if (error || !torneo) {
      setCaricamento(false);
      setMessaggio("Errore: " + (error?.message ?? "torneo non creato"));
      return;
    }

    await supabase.from("tournament_members").insert({
      tournament_id: torneo.id,
      user_id: user.id,
      ruolo: profilo?.ruolo ?? "entrambi",
    });

    router.push(`/tornei/${torneo.id}`);
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";

  if (puoCreare === null) {
    return (
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-2xl px-6 py-20">
          <p className="text-neutral-600">Caricamento...</p>
        </div>
      </main>
    );
  }

  if (!puoCreare) {
    return (
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-2xl px-6 py-20">
          <h1 className="text-3xl font-semibold">Nuovo torneo</h1>
          <p className="mt-4 text-neutral-600">
            Come solo arbitro non puoi creare tornei. Un torneo deve nascere da
            un organizzatore, oppure da chi è arbitro e organizzatore.
          </p>
          <p className="mt-4 text-neutral-600">
            Se vuoi crearne uno tuo, cambia il ruolo nel profilo in{" "}
            <strong>Arbitro e organizzatore</strong>. Altrimenti fatti invitare
            da un organizzatore.
          </p>
          <div className="mt-8 flex gap-3">
            <a
              href="/profilo"
              className="rounded-md bg-neutral-900 px-5 py-3 text-white"
            >
              Vai al profilo
            </a>
            <a
              href="/dashboard"
              className="rounded-md border border-neutral-300 bg-white px-5 py-3"
            >
              Torna ai tuoi tornei
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-2xl px-6 py-20">
        <h1 className="text-3xl font-semibold">Nuovo torneo</h1>
        <p className="mt-4 text-neutral-600">
          Dati del torneo. La sezione locandina è opzionale: compilala se vuoi
          generare la locandina da Arbiter.
        </p>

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
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>
          <div>
            <label className={labelClass}>Luogo</label>
            <input
              value={luogo}
              onChange={(e) => setLuogo(e.target.value)}
              placeholder="Mozzano (Ascoli Piceno)"
              className={inputClass}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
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
                type="time"
                value={ora}
                onChange={(e) => setOra(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <details className="rounded-lg border border-neutral-200 bg-white p-5">
            <summary className="cursor-pointer font-semibold">
              Dati per la locandina (opzionale)
            </summary>
            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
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
                    placeholder="15 minuti"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Premi</label>
                <input
                  value={premi}
                  onChange={(e) => setPremi(e.target.value)}
                  placeholder="Coppa, medaglie e cesti locali"
                  className={inputClass}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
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
                  <label className={labelClass}>Max giocatori</label>
                  <input
                    type="number"
                    min={2}
                    value={maxGiocatori}
                    onChange={(e) => setMaxGiocatori(e.target.value)}
                    placeholder="20"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Contatto per iscriversi</label>
                <input
                  value={contatto}
                  onChange={(e) => setContatto(e.target.value)}
                  placeholder="Telefono o WhatsApp"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Note</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Torneo amatoriale non omologato..."
                  className={inputClass}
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
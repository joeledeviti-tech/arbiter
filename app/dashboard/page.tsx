"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Torneo = {
  id: string;
  creator_id: string;
  nome: string;
  formato: string;
  turni: number;
  luogo: string | null;
  data: string | null;
  stato: string;
  created_at: string;
};

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

const nomiStato: Record<string, string> = {
  bozza: "Bozza",
  in_corso: "In corso",
  finito: "Finito",
  archiviato: "Archiviato",
};

export default function DashboardPage() {
  const router = useRouter();
  const [utenteId, setUtenteId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [iniziali, setIniziali] = useState("?");
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [ruoloProfilo, setRuoloProfilo] = useState<string | null>(null);
  const [tornei, setTornei] = useState<Torneo[]>([]);
  const [ricerca, setRicerca] = useState("");
  const [filtroFormato, setFiltroFormato] = useState("tutti");
  const [filtroStato, setFiltroStato] = useState("tutti");
  const [ordinamento, setOrdinamento] = useState("recenti");
  const [caricamento, setCaricamento] = useState(true);
  const [messaggio, setMessaggio] = useState("");
  const [torneoDaEliminare, setTorneoDaEliminare] = useState<Torneo | null>(
    null
  );

  const puoCreareTornei =
    ruoloProfilo === "organizzatore" || ruoloProfilo === "entrambi";

  async function caricaTornei() {
    const supabase = createClient();
    const { data } = await supabase
      .from("tournaments")
      .select("id, creator_id, nome, formato, turni, luogo, data, stato, created_at")
      .order("created_at", { ascending: false });

    setTornei(data ?? []);
    setCaricamento(false);
  }

  useEffect(() => {
    async function carica() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUtenteId(user.id);
      setEmail(user.email ?? null);

      const { data: profilo } = await supabase
        .from("profiles")
        .select("nome, cognome, ruolo, foto_url")
        .eq("id", user.id)
        .single();

      if (profilo) {
        setIniziali(
          `${profilo.nome.charAt(0)}${profilo.cognome.charAt(0)}`.toUpperCase()
        );
        setFotoUrl(profilo.foto_url);
        setRuoloProfilo(profilo.ruolo);
      } else if (user.email) {
        setIniziali(user.email.charAt(0).toUpperCase());
      }

      caricaTornei();
    }
    carica();
  }, [router]);

  const torneiFiltrati = useMemo(() => {
    const testo = ricerca.trim().toLowerCase();

    const filtrati = tornei.filter((torneo) => {
      if (filtroFormato !== "tutti" && torneo.formato !== filtroFormato) {
        return false;
      }
      if (filtroStato !== "tutti" && torneo.stato !== filtroStato) {
        return false;
      }
      if (!testo) return true;

      const formato = nomiFormato[torneo.formato] ?? torneo.formato;
      const stato = nomiStato[torneo.stato] ?? torneo.stato;
      return (
        torneo.nome.toLowerCase().includes(testo) ||
        (torneo.luogo ?? "").toLowerCase().includes(testo) ||
        formato.toLowerCase().includes(testo) ||
        stato.toLowerCase().includes(testo)
      );
    });

    return [...filtrati].sort((a, b) => {
      if (ordinamento === "nome") {
        return a.nome.localeCompare(b.nome, "it");
      }
      if (ordinamento === "data") {
        return (a.data ?? "9999-12-31").localeCompare(b.data ?? "9999-12-31");
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [tornei, ricerca, filtroFormato, filtroStato, ordinamento]);

  async function confermaEliminaTorneo() {
    if (!torneoDaEliminare) return;

    const supabase = createClient();
    const { error } = await supabase
      .from("tournaments")
      .delete()
      .eq("id", torneoDaEliminare.id);

    if (error) {
      setMessaggio("Errore: " + error.message);
      setTorneoDaEliminare(null);
      return;
    }

    setMessaggio(`Torneo "${torneoDaEliminare.nome}" eliminato.`);
    setTorneoDaEliminare(null);
    caricaTornei();
  }

  async function esci() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const selectClass =
    "w-full rounded-md border border-neutral-300 bg-white px-3 py-3 text-sm";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold">Arbiter</span>
          <a href="/profilo" title="Il tuo profilo">
            {fotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={fotoUrl}
                alt="Foto profilo"
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
                {iniziali}
              </span>
            )}
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          Area personale
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl font-semibold">I tuoi tornei</h1>
          {puoCreareTornei ? (
            <a
              href="/nuovo-torneo"
              className="rounded-md bg-neutral-900 px-5 py-3 text-white"
            >
              Nuovo torneo
            </a>
          ) : (
            <span className="rounded-md border border-neutral-300 bg-white px-5 py-3 text-sm text-neutral-600">
              Come solo arbitro non puoi creare tornei
            </span>
          )}
        </div>
        <p className="mt-4 text-neutral-600">
          {email ? `Sei dentro come ${email}.` : "Caricamento..."}
        </p>
        {ruoloProfilo === "arbitro" && (
          <p className="mt-2 text-sm text-neutral-600">
            Sei registrato come solo arbitro: puoi essere invitato nei tornei
            degli altri. Per crearne uno tuo, cambia il ruolo nel profilo in
            Arbitro e organizzatore.
          </p>
        )}
        {messaggio && <p className="mt-3 text-sm text-neutral-700">{messaggio}</p>}

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
            placeholder="Cerca nome, luogo..."
            className="w-full rounded-md border border-neutral-300 bg-white px-4 py-3 text-sm sm:col-span-2 lg:col-span-1"
          />
          <select
            value={filtroFormato}
            onChange={(e) => setFiltroFormato(e.target.value)}
            className={selectClass}
          >
            <option value="tutti">Tutti i formati</option>
            <option value="svizzero">Sistema svizzero</option>
            <option value="girone">Girone all&apos;italiana</option>
            <option value="eliminazione">Eliminazione diretta</option>
          </select>
          <select
            value={filtroStato}
            onChange={(e) => setFiltroStato(e.target.value)}
            className={selectClass}
          >
            <option value="tutti">Tutti gli stati</option>
            <option value="bozza">Bozza</option>
            <option value="in_corso">In corso</option>
            <option value="finito">Finito</option>
            <option value="archiviato">Archiviato</option>
          </select>
          <select
            value={ordinamento}
            onChange={(e) => setOrdinamento(e.target.value)}
            className={selectClass}
          >
            <option value="recenti">Più recenti</option>
            <option value="data">Data del torneo</option>
            <option value="nome">Nome A-Z</option>
          </select>
        </div>

        {ricerca.trim() && (
          <p className="mt-4 text-sm text-neutral-500">
            {torneiFiltrati.length} tornei trovati
          </p>
        )}

        <div className="mt-4 space-y-4">
          {caricamento ? (
            <p className="text-neutral-600">Caricamento tornei...</p>
          ) : tornei.length === 0 ? (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <p className="text-neutral-600">
                Nessun torneo ancora.
                {puoCreareTornei
                  ? " Crea il primo con il pulsante Nuovo torneo."
                  : " Quando un organizzatore ti inviterà, il torneo apparirà qui."}
              </p>
            </div>
          ) : torneiFiltrati.length === 0 ? (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <p className="text-neutral-600">
                Nessun torneo trovato con questa ricerca e questi filtri.
              </p>
            </div>
          ) : (
            torneiFiltrati.map((torneo) => (
              <div
                key={torneo.id}
                className="rounded-lg border border-neutral-200 bg-white p-6"
              >
                <a href={`/tornei/${torneo.id}`} className="block hover:opacity-80">
                  <h2 className="text-xl font-semibold">{torneo.nome}</h2>
                  <p className="mt-2 text-sm text-neutral-600">
                    {nomiFormato[torneo.formato] ?? torneo.formato} ·{" "}
                    {torneo.turni} turni
                    {torneo.luogo ? ` · ${torneo.luogo}` : ""}
                    {torneo.data
                      ? ` · ${new Date(torneo.data).toLocaleDateString("it-IT")}`
                      : ""}
                  </p>
                  <p className="mt-1 text-sm text-neutral-500">
                    Stato: {nomiStato[torneo.stato] ?? torneo.stato}
                  </p>
                </a>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`/tornei/${torneo.id}/locandina`}
                    className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
                  >
                    Genera locandina
                  </a>
                  {utenteId === torneo.creator_id && (
                    <button
                      onClick={() => setTorneoDaEliminare(torneo)}
                      className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-700"
                    >
                      Elimina torneo
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <button
          onClick={esci}
          className="mt-10 rounded-md border border-neutral-300 bg-white px-5 py-3"
        >
          Esci
        </button>
      </div>

      {torneoDaEliminare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Eliminare questo torneo?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Stai per eliminare{" "}
              <strong>{torneoDaEliminare.nome}</strong>. Verranno cancellati
              anche giocatori, partite e staff di questo torneo. Non si può
              annullare.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setTorneoDaEliminare(null)}
                className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
              >
                Annulla
              </button>
              <button
                onClick={confermaEliminaTorneo}
                className="rounded-md bg-red-600 px-4 py-2 text-sm text-white"
              >
                Elimina torneo
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
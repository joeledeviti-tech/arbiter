"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type RigaInvito = {
  email: string;
  ruolo: string;
};

function InvitaPageInterna() {
  const router = useRouter();
  const params = useParams();
  const [righe, setRighe] = useState<RigaInvito[]>([
    { email: "", ruolo: "arbitro" },
  ]);
  const [risultati, setRisultati] = useState<string[]>([]);
  const [caricamento, setCaricamento] = useState(false);

  function aggiornaRiga(indice: number, campo: keyof RigaInvito, valore: string) {
    setRighe((precedenti) =>
      precedenti.map((riga, i) =>
        i === indice ? { ...riga, [campo]: valore } : riga
      )
    );
  }

  function aggiungiRiga() {
    setRighe((precedenti) => [...precedenti, { email: "", ruolo: "arbitro" }]);
  }

  function rimuoviRiga(indice: number) {
    setRighe((precedenti) =>
      precedenti.length === 1
        ? precedenti
        : precedenti.filter((_, i) => i !== indice)
    );
  }

  async function invitaTutti(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setRisultati([]);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const esiti: string[] = [];

    for (const riga of righe) {
      const email = riga.email.trim();
      if (!email) continue;

      const { data, error } = await supabase.rpc("invita_membro", {
        p_tournament_id: params.id,
        p_email: email,
        p_ruolo: riga.ruolo,
      });

      if (error) {
        esiti.push(`${email}: errore - ${error.message}`);
      } else {
        esiti.push(`${email}: ${data}`);
      }
    }

    setRisultati(esiti);
    setCaricamento(false);
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-2xl px-6 py-20">
        <h1 className="text-3xl font-semibold">Invita nel torneo</h1>
        <p className="mt-4 text-neutral-600">
          Puoi invitare più persone insieme. Ognuna deve avere già un account
          Arbiter e il profilo compilato. L&apos;invito rispetta il ruolo
          dichiarato nel profilo di ciascuno.
        </p>

        <form onSubmit={invitaTutti} className="mt-8 space-y-6">
          {righe.map((riga, indice) => (
            <div
              key={indice}
              className="rounded-lg border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Persona {indice + 1}</h2>
                {righe.length > 1 && (
                  <button
                    type="button"
                    onClick={() => rimuoviRiga(indice)}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1 text-sm"
                  >
                    Rimuovi
                  </button>
                )}
              </div>
              <div className="mt-4 space-y-4">
                <div>
                  <label className={labelClass}>Email della persona</label>
                  <input
                    type="email"
                    required
                    value={riga.email}
                    onChange={(e) =>
                      aggiornaRiga(indice, "email", e.target.value)
                    }
                    placeholder="emanuele@esempio.it"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Ruolo in questo torneo</label>
                  <select
                    value={riga.ruolo}
                    onChange={(e) =>
                      aggiornaRiga(indice, "ruolo", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="arbitro">Solo arbitro</option>
                    <option value="organizzatore">Solo organizzatore</option>
                    <option value="entrambi">Arbitro e organizzatore</option>
                  </select>
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={aggiungiRiga}
            className="w-full rounded-md border border-neutral-300 bg-white px-5 py-3"
          >
            Aggiungi persona
          </button>

          <button
            type="submit"
            disabled={caricamento}
            className="w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento ? "Inviti in corso..." : "Invita tutti"}
          </button>
        </form>

        {risultati.length > 0 && (
          <div className="mt-8 rounded-lg border border-neutral-200 bg-white p-5">
            <h2 className="font-semibold">Risultato inviti</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-neutral-700">
              {risultati.map((risultato, indice) => (
                <li key={indice}>{risultato}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-6 text-sm text-neutral-600">
          <a href={`/tornei/${params.id}`} className="underline">
            Torna al torneo
          </a>
        </p>
      </div>
    </main>
  );
}

export default function InvitaPage() {
  return (
    <Suspense fallback={<p className="p-10">Caricamento...</p>}>
      <InvitaPageInterna />
    </Suspense>
  );
}
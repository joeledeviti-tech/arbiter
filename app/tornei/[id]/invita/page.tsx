"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function InvitaPageInterna() {
  const router = useRouter();
  const params = useParams();
  const [email, setEmail] = useState("");
  const [ruolo, setRuolo] = useState("arbitro");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function invita(e: React.FormEvent) {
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

    const { data, error } = await supabase.rpc("invita_membro", {
      p_tournament_id: params.id,
      p_email: email.trim(),
      p_ruolo: ruolo,
    });

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
    } else {
      setMessaggio(data);
      setEmail("");
    }
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Invita nel torneo</h1>
        <p className="mt-4 text-neutral-600">
          La persona deve avere già un account Arbiter e il profilo compilato.
          L&apos;invito rispetta il ruolo dichiarato nel suo profilo.
        </p>
        <form onSubmit={invita} className="mt-8 space-y-4">
          <div>
            <label className={labelClass}>Email della persona</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="emanuele@esempio.it"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Ruolo in questo torneo</label>
            <select
              value={ruolo}
              onChange={(e) => setRuolo(e.target.value)}
              className={inputClass}
            >
              <option value="arbitro">Solo arbitro</option>
              <option value="organizzatore">Solo organizzatore</option>
              <option value="entrambi">Arbitro e organizzatore</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={caricamento}
            className="w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento ? "Invito in corso..." : "Invita"}
          </button>
        </form>
        {messaggio && <p className="mt-4 text-sm text-neutral-700">{messaggio}</p>}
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
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function PasswordDimenticataPage() {
  const [email, setEmail] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [inviato, setInviato] = useState(false);
  const [caricamento, setCaricamento] = useState(false);

  async function invia(e: React.FormEvent) {
    e.preventDefault();
    setMessaggio("");
    setCaricamento(true);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/nuova-password`,
    });

    setCaricamento(false);

    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }

    setInviato(true);
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-4xl font-semibold">Password dimenticata</h1>

        {inviato ? (
          <div className="mt-10 rounded-lg border border-neutral-200 bg-white p-6">
            <p className="text-neutral-700">
              Se esiste un account con questa email, ti abbiamo inviato un
              link per scegliere una nuova password. Controlla anche la posta
              indesiderata.
            </p>
            <a
              href="/login"
              className="mt-6 inline-block rounded-md bg-neutral-900 px-5 py-3 text-white"
            >
              Torna all&apos;accesso
            </a>
          </div>
        ) : (
          <form
            onSubmit={invia}
            className="mt-10 rounded-lg border border-neutral-200 bg-white p-6"
          >
            <p className="text-sm text-neutral-600">
              Scrivi l&apos;email del tuo account Arbiter: ti mandiamo un link
              per impostare una nuova password.
            </p>

            <div className="mt-5">
              <label className="block text-sm font-medium">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            {messaggio && (
              <p className="mt-4 text-sm text-red-700">{messaggio}</p>
            )}

            <button
              type="submit"
              disabled={caricamento}
              className="mt-6 w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
            >
              {caricamento ? "Invio..." : "Invia link di recupero"}
            </button>

            <a
              href="/login"
              className="mt-4 block text-center text-sm text-neutral-600"
            >
              Torna all&apos;accesso
            </a>
          </form>
        )}
      </div>
    </main>
  );
}

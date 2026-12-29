"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function RegistratiPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function registrati(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: `${window.location.origin}/login`,
  },
});

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
    } else {
      setMessaggio(
        "Registrazione riuscita. Controlla la tua email per confermare l'account, poi accedi."
      );
    }
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Registrati ad Arbiter</h1>
        <form onSubmit={registrati} className="mt-8 space-y-4">
          <div>
            <label className="block text-sm font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={caricamento}
            className="w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento ? "Registrazione in corso..." : "Registrati"}
          </button>
        </form>
        {messaggio && <p className="mt-4 text-sm text-neutral-700">{messaggio}</p>}
        <p className="mt-6 text-sm text-neutral-600">
          Hai già un account?{" "}
          <a href="/login" className="underline">
            Accedi
          </a>
        </p>
      </div>
    </main>
  );
}
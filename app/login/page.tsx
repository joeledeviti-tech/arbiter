"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  async function accedi(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Accedi ad Arbiter</h1>
        <form onSubmit={accedi} className="mt-8 space-y-4">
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
            {caricamento ? "Accesso in corso..." : "Accedi"}
          </button>
          <a
            href="/password-dimenticata"
            className="block text-center text-sm text-neutral-600 underline"
          >
            Password dimenticata?
          </a>
        </form>
        {messaggio && <p className="mt-4 text-sm text-neutral-700">{messaggio}</p>}
        <p className="mt-6 text-sm text-neutral-600">
          Non hai un account?{" "}
          <a href="/registrati" className="underline">
            Registrati
          </a>
        </p>
      </div>
    </main>
  );
}

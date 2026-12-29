"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ProfiloPage() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [ruolo, setRuolo] = useState("entrambi");
  const [messaggio, setMessaggio] = useState("");
  const [caricamento, setCaricamento] = useState(false);

  useEffect(() => {
    async function caricaProfilo() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("nome, cognome, ruolo")
        .eq("id", user.id)
        .single();

      if (data) {
        setNome(data.nome);
        setCognome(data.cognome);
        setRuolo(data.ruolo);
      }
    }
    caricaProfilo();
  }, [router]);

  async function salva(e: React.FormEvent) {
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

        const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      nome,
      cognome,
      ruolo,
      email: user.email,
    });

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
    } else {
      setMessaggio("Profilo salvato.");
    }
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Il tuo profilo</h1>
        <form onSubmit={salva} className="mt-8 space-y-4">
          <div>
            <label className="block text-sm font-medium">Nome</label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Cognome</label>
            <input
              required
              value={cognome}
              onChange={(e) => setCognome(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Ruolo</label>
            <select
              value={ruolo}
              onChange={(e) => setRuolo(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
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
            {caricamento ? "Salvataggio..." : "Salva profilo"}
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
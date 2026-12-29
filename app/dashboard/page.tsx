"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Torneo = {
  id: string;
  nome: string;
  formato: string;
  turni: number;
  luogo: string | null;
  data: string | null;
  stato: string;
};

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

export default function DashboardPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [iniziali, setIniziali] = useState("?");
  const [tornei, setTornei] = useState<Torneo[]>([]);
  const [caricamento, setCaricamento] = useState(true);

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

      setEmail(user.email ?? null);

      const { data: profilo } = await supabase
        .from("profiles")
        .select("nome, cognome")
        .eq("id", user.id)
        .single();

      if (profilo) {
        setIniziali(
          `${profilo.nome.charAt(0)}${profilo.cognome.charAt(0)}`.toUpperCase()
        );
      } else if (user.email) {
        setIniziali(user.email.charAt(0).toUpperCase());
      }

      const { data } = await supabase
        .from("tournaments")
        .select("id, nome, formato, turni, luogo, data, stato")
        .order("created_at", { ascending: false });

      setTornei(data ?? []);
      setCaricamento(false);
    }
    carica();
  }, [router]);

  async function esci() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold">Arbiter</span>
          <a
            href="/profilo"
            title="Il tuo profilo"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            {iniziali}
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          Area personale
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl font-semibold">I tuoi tornei</h1>
          <a
            href="/nuovo-torneo"
            className="rounded-md bg-neutral-900 px-5 py-3 text-white"
          >
            Nuovo torneo
          </a>
        </div>
        <p className="mt-4 text-neutral-600">
          {email ? `Sei dentro come ${email}.` : "Caricamento..."}
        </p>

        <div className="mt-10 space-y-4">
          {caricamento ? (
            <p className="text-neutral-600">Caricamento tornei...</p>
          ) : tornei.length === 0 ? (
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <p className="text-neutral-600">
                Nessun torneo ancora. Crea il primo con il pulsante Nuovo torneo.
              </p>
            </div>
          ) : (
            tornei.map((torneo) => (
  <div
    key={torneo.id}
    className="rounded-lg border border-neutral-200 bg-white p-6"
  >
    <a href={`/tornei/${torneo.id}`} className="block hover:opacity-80">
      <h2 className="text-xl font-semibold">{torneo.nome}</h2>
      <p className="mt-2 text-sm text-neutral-600">
        {nomiFormato[torneo.formato] ?? torneo.formato} · {torneo.turni} turni
        {torneo.luogo ? ` · ${torneo.luogo}` : ""}
        {torneo.data
          ? ` · ${new Date(torneo.data).toLocaleDateString("it-IT")}`
          : ""}
      </p>
      <p className="mt-1 text-sm text-neutral-500">Stato: {torneo.stato}</p>
    </a>
    <a
      href={`/tornei/${torneo.id}/locandina`}
      className="mt-4 inline-block rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
    >
      Genera locandina
    </a>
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
    </main>
  );
}
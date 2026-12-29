"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function DashboardPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [iniziali, setIniziali] = useState("?");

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

      const { data } = await supabase
        .from("profiles")
        .select("nome, cognome")
        .eq("id", user.id)
        .single();

      if (data) {
        setIniziali(
          `${data.nome.charAt(0)}${data.cognome.charAt(0)}`.toUpperCase()
        );
      } else if (user.email) {
        setIniziali(user.email.charAt(0).toUpperCase());
      }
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
        <h1 className="mt-3 text-4xl font-semibold">I tuoi tornei</h1>
        <p className="mt-4 text-neutral-600">
          {email ? `Sei dentro come ${email}.` : "Caricamento..."}
        </p>
        <p className="mt-2 text-neutral-600">
          Qui compariranno i tornei che crei e quelli condivisi con te.
        </p>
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
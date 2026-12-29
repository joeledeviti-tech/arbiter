"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Torneo = {
  id: string;
  nome: string;
  formato: string;
  turni: number;
  luogo: string | null;
  data: string | null;
  ora: string | null;
  quota: string | null;
  tempo: string | null;
  premi: string | null;
  scadenza_iscrizioni: string | null;
  contatto: string | null;
  max_giocatori: number | null;
  note: string | null;
};

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

function dataItaliana(data: string | null) {
  if (!data) return null;
  return new Date(data + "T12:00:00").toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function LocandinaPageInterna() {
  const router = useRouter();
  const params = useParams();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [torneo, setTorneo] = useState<Torneo | null>(null);
  const [messaggio, setMessaggio] = useState("Caricamento...");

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

      const { data, error } = await supabase
        .from("tournaments")
        .select("*")
        .eq("id", params.id)
        .single();

      if (error || !data) {
        setMessaggio("Torneo non trovato.");
        return;
      }

      setTorneo(data);
      setMessaggio("");
    }
    carica();
  }, [params.id, router]);

  useEffect(() => {
    if (!torneo || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = "#faf7f0";
    ctx.fillRect(0, 0, W, H);

    const lato = 56;
    const inizioX = W / 2 - lato * 4;
    for (let riga = 0; riga < 8; riga++) {
      for (let colonna = 0; colonna < 8; colonna++) {
        ctx.fillStyle = (riga + colonna) % 2 === 0 ? "#e8dcc3" : "#8a6d4b";
        ctx.fillRect(inizioX + colonna * lato, 90 + riga * lato, lato, lato);
      }
    }

    ctx.fillStyle = "#171717";
    ctx.textAlign = "center";

    ctx.font = "600 34px Arial";
    ctx.fillText("TORNEO DI SCACCHI", W / 2, 620);

    ctx.font = "700 76px Arial";
    const parole = torneo.nome.split(" ");
    const righeTitolo: string[] = [];
    let riga = "";
    for (const parola of parole) {
      if ((riga + " " + parola).trim().length > 22 && riga) {
        righeTitolo.push(riga);
        riga = parola;
      } else {
        riga = (riga + " " + parola).trim();
      }
    }
    if (riga) righeTitolo.push(riga);
    righeTitolo.forEach((testo, i) => {
      ctx.fillText(testo, W / 2, 720 + i * 86);
    });

    let y = 720 + righeTitolo.length * 86 + 40;
    ctx.font = "400 40px Arial";
    ctx.fillStyle = "#404040";

    const righe: string[] = [];
    const dataTesto = dataItaliana(torneo.data);
    if (dataTesto)
      righe.push(dataTesto + (torneo.ora ? ` · ore ${torneo.ora}` : ""));
    if (torneo.luogo) righe.push(torneo.luogo);
    righe.push(
      `${nomiFormato[torneo.formato] ?? torneo.formato} · ${torneo.turni} turni`
    );
    if (torneo.tempo) righe.push(`Tempo: ${torneo.tempo}`);
    if (torneo.quota) righe.push(`Quota di iscrizione: ${torneo.quota}`);
    if (torneo.premi) righe.push(`Premi: ${torneo.premi}`);
    if (torneo.max_giocatori)
      righe.push(`Massimo ${torneo.max_giocatori} giocatori`);
    const scadenza = dataItaliana(torneo.scadenza_iscrizioni);
    if (scadenza) righe.push(`Iscrizioni entro ${scadenza}`);
    if (torneo.contatto) righe.push(`Iscrizioni: ${torneo.contatto}`);
    if (torneo.note) righe.push(torneo.note);

    for (const testo of righe) {
      ctx.fillText(testo, W / 2, y);
      y += 62;
    }

    ctx.font = "600 30px Arial";
    ctx.fillStyle = "#737373";
    ctx.fillText("Generata con Arbiter", W / 2, H - 70);
  }, [torneo]);

  function scarica() {
    const canvas = canvasRef.current;
    if (!canvas || !torneo) return;
    const link = document.createElement("a");
    link.download = `locandina-${torneo.nome
      .toLowerCase()
      .replaceAll(" ", "-")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-semibold">Locandina del torneo</h1>
        {messaggio && <p className="mt-4 text-neutral-600">{messaggio}</p>}
        {torneo && (
          <>
            <canvas
              ref={canvasRef}
              width={1240}
              height={1754}
              className="mt-8 w-full rounded-lg border border-neutral-200 bg-white"
            />
            <button
              onClick={scarica}
              className="mt-6 rounded-md bg-neutral-900 px-5 py-3 text-white"
            >
              Scarica locandina
            </button>
          </>
        )}
        <p className="mt-6 text-sm text-neutral-600">
          <a href="/dashboard" className="underline">
            Torna ai tuoi tornei
          </a>
        </p>
      </div>
    </main>
  );
}

export default function LocandinaPage() {
  return (
    <Suspense fallback={<p className="p-10">Caricamento...</p>}>
      <LocandinaPageInterna />
    </Suspense>
  );
}
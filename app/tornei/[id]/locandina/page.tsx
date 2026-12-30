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
  ora_fine: string | null;
  quota: string | number | null;
  tempo: string | null;
  premi: string | null;
  scadenza_iscrizioni: string | null;
  contatto: string | null;
  max_giocatori: number | null;
  note: string | null;
};

type Stile = "notte" | "avorio" | "verde";

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

const stili: Record<
  Stile,
  {
    nome: string;
    sfondo: string;
    pannello: string;
    testo: string;
    tenue: string;
    accento: string;
    bordo: string;
    cavallo: string;
  }
> = {
  notte: {
    nome: "Notte elegante",
    sfondo: "#111827",
    pannello: "#1f2937",
    testo: "#f9fafb",
    tenue: "#cbd5e1",
    accento: "#d4af37",
    bordo: "#374151",
    cavallo: "rgba(212,175,55,0.10)",
  },
  avorio: {
    nome: "Avorio pulita",
    sfondo: "#faf7f0",
    pannello: "#ffffff",
    testo: "#171717",
    tenue: "#57534e",
    accento: "#b45309",
    bordo: "#e7e5e4",
    cavallo: "rgba(180,83,9,0.08)",
  },
  verde: {
    nome: "Verde torneo",
    sfondo: "#14532d",
    pannello: "#166534",
    testo: "#f0fdf4",
    tenue: "#bbf7d0",
    accento: "#facc15",
    bordo: "#15803d",
    cavallo: "rgba(250,204,21,0.10)",
  },
};

function dataItaliana(data: string | null) {
  if (!data) return null;
  const testo = new Date(data + "T12:00:00").toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

function quotaTesto(quota: string | number | null) {
  if (quota === null || quota === "") return null;
  const numero = Number(quota);
  if (Number.isNaN(numero)) return String(quota);
  return `${numero.toLocaleString("it-IT", {
    minimumFractionDigits: numero % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} €`;
}

function righeTesto(
  ctx: CanvasRenderingContext2D,
  testo: string,
  larghezzaMassima: number
) {
  const parole = testo.split(/\s+/).filter(Boolean);
  const righe: string[] = [];
  let riga = "";

  for (const parola of parole) {
    const prova = riga ? `${riga} ${parola}` : parola;
    if (ctx.measureText(prova).width > larghezzaMassima && riga) {
      righe.push(riga);
      riga = parola;
    } else {
      riga = prova;
    }
  }

  if (riga) righe.push(riga);
  return righe;
}

function rettangoloArrotondato(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  larghezza: number,
  altezza: number,
  raggio: number
) {
  ctx.beginPath();
  ctx.moveTo(x + raggio, y);
  ctx.lineTo(x + larghezza - raggio, y);
  ctx.quadraticCurveTo(x + larghezza, y, x + larghezza, y + raggio);
  ctx.lineTo(x + larghezza, y + altezza - raggio);
  ctx.quadraticCurveTo(
    x + larghezza,
    y + altezza,
    x + larghezza - raggio,
    y + altezza
  );
  ctx.lineTo(x + raggio, y + altezza);
  ctx.quadraticCurveTo(x, y + altezza, x, y + altezza - raggio);
  ctx.lineTo(x, y + raggio);
  ctx.quadraticCurveTo(x, y, x + raggio, y);
  ctx.closePath();
}

function LocandinaPageInterna() {
  const router = useRouter();
  const params = useParams();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [torneo, setTorneo] = useState<Torneo | null>(null);
  const [messaggio, setMessaggio] = useState("Caricamento...");
  const [stile, setStile] = useState<Stile>("notte");
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [nomeLogo, setNomeLogo] = useState("");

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
    const tema = stili[stile];
    const margine = 90;
    const larghezza = W - margine * 2;

    ctx.fillStyle = tema.sfondo;
    ctx.fillRect(0, 0, W, H);

    // Cavallo grande e leggero sullo sfondo, non una scacchiera a caso.
    ctx.fillStyle = tema.cavallo;
    ctx.font = "900px Georgia, serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("♞", W + 90, 760);

    // Striscia superiore
    ctx.fillStyle = tema.accento;
    ctx.fillRect(0, 0, W, 18);

    let spostamento = 0;
    if (logo) {
      const altezzaLogo = 170;
      const larghezzaLogo = Math.min(
        larghezza,
        (logo.width / logo.height) * altezzaLogo
      );
      ctx.drawImage(
        logo,
        (W - larghezzaLogo) / 2,
        50,
        larghezzaLogo,
        altezzaLogo
      );
      spostamento = 200;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = tema.accento;
    ctx.font = "700 34px Arial";
    ctx.fillText("T O R N E O   D I   S C A C C H I", W / 2, 150 + spostamento);

    // Titolo
    ctx.fillStyle = tema.testo;
    let dimensioneTitolo = 96;
    let righeTitolo: string[] = [];
    while (dimensioneTitolo >= 54) {
      ctx.font = `800 ${dimensioneTitolo}px Arial`;
      righeTitolo = righeTesto(ctx, torneo.nome, larghezza);
      if (righeTitolo.length <= 3) break;
      dimensioneTitolo -= 8;
    }

    let y = 270 + spostamento;
    for (const riga of righeTitolo) {
      ctx.fillText(riga, W / 2, y);
      y += dimensioneTitolo * 1.08;
    }

    // Linea decorativa
    y += 18;
    ctx.strokeStyle = tema.accento;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 120, y);
    ctx.lineTo(W / 2 + 120, y);
    ctx.stroke();
    y += 78;

    // Data e luogo
    const dataTesto = dataItaliana(torneo.data);
    if (dataTesto) {
      ctx.fillStyle = tema.testo;
      ctx.font = "700 52px Arial";
      const oraTesto = torneo.ora
        ? ` · ore ${torneo.ora.slice(0, 5)}${torneo.ora_fine ? `–${torneo.ora_fine.slice(0, 5)}` : ""}`
        : "";
      for (const riga of righeTesto(ctx, dataTesto + oraTesto, larghezza)) {
        ctx.fillText(riga, W / 2, y);
        y += 64;
      }
    }

    if (torneo.luogo) {
      ctx.fillStyle = tema.tenue;
      ctx.font = "400 42px Arial";
      for (const riga of righeTesto(ctx, torneo.luogo, larghezza)) {
        ctx.fillText(riga, W / 2, y);
        y += 56;
      }
    }

    y += 42;

    // Schede informazioni
    const schede: Array<{ etichetta: string; valore: string }> = [
      {
        etichetta: "FORMATO",
        valore: `${nomiFormato[torneo.formato] ?? torneo.formato} · ${torneo.turni} turni`,
      },
    ];
    if (torneo.tempo) {
      schede.push({ etichetta: "TEMPO DI RIFLESSIONE", valore: torneo.tempo });
    }
    const quota = quotaTesto(torneo.quota);
    if (quota) {
      schede.push({ etichetta: "QUOTA DI ISCRIZIONE", valore: quota });
    }
    if (torneo.max_giocatori) {
      schede.push({
        etichetta: "POSTI DISPONIBILI",
        valore: `Massimo ${torneo.max_giocatori} giocatori`,
      });
    }

    const spazio = 28;
    const larghezzaScheda = (larghezza - spazio) / 2;
    const altezzaScheda = 150;

    schede.forEach((scheda, indice) => {
      const colonna = indice % 2;
      const riga = Math.floor(indice / 2);
      const x = margine + colonna * (larghezzaScheda + spazio);
      const schedaY = y + riga * (altezzaScheda + spazio);

      ctx.fillStyle = tema.pannello;
      rettangoloArrotondato(ctx, x, schedaY, larghezzaScheda, altezzaScheda, 24);
      ctx.fill();
      ctx.strokeStyle = tema.bordo;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = tema.accento;
      ctx.font = "700 25px Arial";
      ctx.fillText(scheda.etichetta, x + 34, schedaY + 48);

      ctx.fillStyle = tema.testo;
      ctx.font = "700 38px Arial";
      const righeValore = righeTesto(
        ctx,
        scheda.valore,
        larghezzaScheda - 68
      ).slice(0, 2);
      righeValore.forEach((testo, i) => {
        ctx.fillText(testo, x + 34, schedaY + 98 + i * 44);
      });
    });

    y += Math.ceil(schede.length / 2) * (altezzaScheda + spazio) + 28;

    // Premi
    if (torneo.premi) {
      ctx.textAlign = "center";
      ctx.fillStyle = tema.accento;
      ctx.font = "700 30px Arial";
      ctx.fillText("P R E M I", W / 2, y);
      y += 54;

      ctx.fillStyle = tema.testo;
      ctx.font = "600 42px Arial";
      for (const riga of righeTesto(ctx, torneo.premi, larghezza).slice(0, 3)) {
        ctx.fillText(riga, W / 2, y);
        y += 54;
      }
      y += 26;
    }

    // Iscrizioni
    const scadenza = dataItaliana(torneo.scadenza_iscrizioni);
    if (torneo.contatto || scadenza) {
      const altezzaBox = torneo.contatto && scadenza ? 205 : 160;
      ctx.fillStyle = tema.accento;
      rettangoloArrotondato(ctx, margine, y, larghezza, altezzaBox, 28);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = stile === "avorio" ? "#ffffff" : "#111827";
      ctx.font = "800 34px Arial";
      ctx.fillText("ISCRIZIONI", W / 2, y + 58);

      ctx.font = "700 44px Arial";
      let boxY = y + 118;
      if (torneo.contatto) {
        for (const riga of righeTesto(ctx, torneo.contatto, larghezza - 80).slice(0, 2)) {
          ctx.fillText(riga, W / 2, boxY);
          boxY += 52;
        }
      }
      if (scadenza) {
        ctx.font = "600 34px Arial";
        ctx.fillText(`Entro ${scadenza.toLowerCase()}`, W / 2, boxY);
      }

      y += altezzaBox + 42;
    }

    // Note
    if (torneo.note) {
      ctx.textAlign = "center";
      ctx.fillStyle = tema.tenue;
      ctx.font = "400 34px Arial";
      for (const riga of righeTesto(ctx, torneo.note, larghezza).slice(0, 3)) {
        if (y > H - 150) break;
        ctx.fillText(riga, W / 2, y);
        y += 46;
      }
    }

    // Piè di pagina
    ctx.fillStyle = tema.tenue;
    ctx.font = "600 28px Arial";
    ctx.textAlign = "center";
    ctx.fillText("♞  Arbiter", W / 2, H - 64);

    ctx.fillStyle = tema.accento;
    ctx.fillRect(0, H - 18, W, 18);
  }, [torneo, stile, logo]);

  function caricaLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const immagine = new Image();
    immagine.onload = () => {
      setLogo(immagine);
      setNomeLogo(file.name);
    };
    immagine.src = URL.createObjectURL(file);
  }

  function scarica() {
    const canvas = canvasRef.current;
    if (!canvas || !torneo) return;
    const link = document.createElement("a");
    link.download = `bando-${torneo.nome
      .toLowerCase()
      .replaceAll(" ", "-")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-semibold">Bando del torneo</h1>
        <p className="mt-3 text-neutral-600">
          Scegli lo stile: l&apos;anteprima cambia subito e i dati sono quelli
          del torneo.
        </p>

        {messaggio && <p className="mt-4 text-neutral-600">{messaggio}</p>}

        {torneo && (
          <>
            <div className="mt-8 flex flex-wrap gap-2">
              {(Object.keys(stili) as Stile[]).map((chiave) => (
                <button
                  key={chiave}
                  onClick={() => setStile(chiave)}
                  className={
                    stile === chiave
                      ? "rounded-md bg-neutral-900 px-4 py-2 text-sm text-white"
                      : "rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
                  }
                >
                  {stili[chiave].nome}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-lg border border-neutral-200 bg-white p-4">
              <label className="block text-sm font-medium">
                Logo del circolo o dello sponsor
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={caricaLogo}
                className="mt-2 text-sm"
              />
              {nomeLogo && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-sm text-neutral-600">{nomeLogo}</span>
                  <button
                    onClick={() => {
                      setLogo(null);
                      setNomeLogo("");
                    }}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1 text-sm"
                  >
                    Togli logo
                  </button>
                </div>
              )}
            </div>

            <canvas
              ref={canvasRef}
              width={1240}
              height={1754}
              className="mt-6 w-full rounded-lg border border-neutral-200 bg-white shadow-sm"
            />
            <button
              onClick={scarica}
              className="mt-6 rounded-md bg-neutral-900 px-5 py-3 text-white"
            >
              Scarica bando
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

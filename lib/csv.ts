function cellaCsv(valore: string | number | null | undefined) {
  if (valore === null || valore === undefined) return "";
  const testo = String(valore);
  if (testo.includes(";") || testo.includes('"') || testo.includes("\n")) {
    return `"${testo.replaceAll('"', '""')}"`;
  }
  return testo;
}

export function scaricaCsv(
  nomeFile: string,
  intestazioni: string[],
  righe: (string | number | null | undefined)[][]
) {
  const contenuto = [intestazioni, ...righe]
    .map((riga) => riga.map(cellaCsv).join(";"))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + contenuto], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeFile;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function nomeFileCsv(nomeTorneo: string, tipo: string) {
  const pulito = nomeTorneo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `arbiter_${pulito || "torneo"}_${tipo}.csv`;
}

export function numeroCsv(numero: number) {
  return numero.toString().replace(".", ",");
}
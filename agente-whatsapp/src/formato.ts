// Da formato de WhatsApp a lo que escribe el agente: cada idea en su propio
// párrafo y la pregunta final siempre aparte, como escribe una persona.
const LIMITE_PARRAFO = 170;

function oraciones(parrafo: string): string[] {
  return parrafo.split(/(?<=[.!?])\s+(?=[¡¿"«(A-ZÁÉÍÓÚÑ])/).map((o) => o.trim()).filter(Boolean);
}

export function formatearMensaje(texto: string): string {
  const salida: string[] = [];
  for (const parrafo of texto.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
    // Listas o renglones cortos que ya vienen separados se respetan.
    if (parrafo.includes("\n")) {
      salida.push(parrafo);
      continue;
    }
    let actual = "";
    for (const o of oraciones(parrafo)) {
      const pregunta = o.startsWith("¿");
      if (actual && (pregunta || actual.length + 1 + o.length > LIMITE_PARRAFO)) {
        salida.push(actual);
        actual = o;
      } else {
        actual = actual ? `${actual} ${o}` : o;
      }
    }
    if (actual) salida.push(actual);
  }
  return salida.join("\n\n");
}

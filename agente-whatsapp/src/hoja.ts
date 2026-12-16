import { buscarOficina, type Oficina } from "./clientes.js";
import { esBsuid, type Conversacion } from "./store.js";

// Manda a la hoja de Google Sheets de la oficina (vía un Apps Script publicado como
// aplicación web) a los candidatos que califican o quedan para revisión.
// Los encabezados imitan los del formulario de Meta para que la hoja los reconozca.

export function filaParaHoja(c: Conversacion, o: Oficina, ahora = new Date()): Record<string, string> {
  // Formato de Meta: 2026-12-16T16:30:00+0000 (la hoja lo convierte a hora de CDMX).
  const created_time = ahora.toISOString().slice(0, 19) + "+0000";
  const respuesta = (id: string) => c.respuestas[id] ?? "";
  const otras = Object.entries(c.respuestas)
    .filter(([id]) => id !== "estudios")
    .map(([id, v]) => `${id}: ${v}`)
    .join(" · ");
  const resultado =
    c.estado === "en_revision" ? "Para revisión" : c.estado === "cita_solicitada" ? "Calificado" : c.estado;
  return {
    created_time,
    full_name: c.nombre || c.nombrePerfil || "Sin nombre",
    whatsapp: esBsuid(c.telefono) ? "Número oculto: responder desde el WhatsApp de Susy" : `https://wa.me/${c.telefono}`,
    nivel_de_estudios: respuesta("estudios"),
    campaign_name: o.hoja?.campana ?? `WhatsApp${c.anuncioId ? ` (anuncio ${c.anuncioId})` : ""}`,
    resultado_susy: resultado,
    respuestas_susy: otras,
    notas_susy: [c.motivoResultado, c.cita?.notas].filter(Boolean).join(" · "),
  };
}

export async function enviarAHoja(c: Conversacion): Promise<void> {
  const o = buscarOficina(c.oficinaId);
  const url = o?.hoja?.variable ? process.env[o.hoja.variable] : undefined;
  if (!o || !url || c.hojaEnviada) return;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(filaParaHoja(c, o)),
      redirect: "follow",
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    c.hojaEnviada = new Date().toISOString();
  } catch (error) {
    console.error(`No se pudo escribir en la hoja de ${o.id}:`, error);
  }
}

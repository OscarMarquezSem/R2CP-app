import { config } from "./config.js";
import { buscarOficina } from "./clientes.js";
import { estaEnCalendario, inicioAEpoch, localAEpoch, textoFecha, textoHora } from "./agenda.js";
import { guardarConversacion, todasLasConversaciones, type Conversacion } from "./store.js";
import { enviarPlantilla } from "./whatsapp.js";

// Recordatorio de la entrevista: se manda la tarde anterior (18:00 hora local),
// solo si quien entrevista ya la agregó a su calendario (eso es su confirmación)
// y si el candidato la apartó antes de esa hora (si agendó para hoy o mañana
// temprano, acaba de recibir los datos y no hace falta recordarle).
const HORA_RECORDATORIO = 18;
const MARGEN_MINIMO_MS = 90 * 60_000;

export function momentoRecordatorio(zona: string, epochCita: number): number {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date(epochCita - 86_400_000))
    .split("-")
    .map(Number);
  return localAEpoch(zona, y, m, d, HORA_RECORDATORIO, 0);
}

export function tocaRecordar(c: Conversacion, zona: string, epochCita: number, ahora: number): boolean {
  if (c.estado !== "cita_solicitada" || c.cita?.recordatorioEnviado) return false;
  const momento = momentoRecordatorio(zona, epochCita);
  const solicitada = Date.parse(c.cita?.solicitada ?? "");
  if (!(solicitada < momento)) return false;
  return ahora >= momento && ahora <= epochCita - MARGEN_MINIMO_MS;
}

export async function revisarRecordatorios(ahora = Date.now()): Promise<number> {
  let enviados = 0;
  for (const c of todasLasConversaciones()) {
    const oficina = buscarOficina(c.oficinaId);
    if (!oficina || !c.cita?.inicio) continue;
    const zona = oficina.zonaHoraria ?? "America/Mexico_City";
    const epoch = inicioAEpoch(oficina, c.cita.inicio);
    if (Number.isNaN(epoch) || !tocaRecordar(c, zona, epoch, ahora)) continue;
    try {
      if (!(await estaEnCalendario(oficina, epoch))) continue;
      const nombre = (c.nombre ?? c.nombrePerfil ?? "").split(" ")[0] || "¿qué tal?";
      await enviarPlantilla(c.telefono, config.plantillaRecordatorio, [
        nombre,
        textoFecha(zona, epoch, ahora),
        textoHora(zona, epoch),
        oficina.nombrePublico,
        oficina.entrevista.mapa || oficina.entrevista.direccion,
      ]);
      c.cita.recordatorioEnviado = new Date(ahora).toISOString();
      guardarConversacion(c);
      enviados++;
    } catch (error) {
      console.error(`No se pudo mandar el recordatorio a ${c.telefono}:`, error);
    }
  }
  return enviados;
}

export function iniciarRecordatorios(): void {
  const revisar = () => revisarRecordatorios().catch((e) => console.error("Recordatorios:", e));
  setTimeout(revisar, 30_000);
  setInterval(revisar, 5 * 60_000);
}

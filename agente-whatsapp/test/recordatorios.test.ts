import { test } from "node:test";
import assert from "node:assert/strict";
import { momentoRecordatorio, tocaRecordar } from "../src/recordatorios.js";
import type { Conversacion } from "../src/store.js";

const zona = "America/Cancun";
const cita = Date.parse("2026-12-10T17:00:00Z"); // jueves 10 dic, 12:00 en Cancún
const base = (solicitada: string, extra: Partial<NonNullable<Conversacion["cita"]>> = {}): Conversacion => ({
  telefono: "529980000000",
  estado: "cita_solicitada",
  respuestas: {},
  historial: [],
  creado: "",
  actualizado: "",
  cita: { dia: "jueves 10 de diciembre", horario: "12:00", inicio: "2026-12-10T12:00", solicitada, ...extra },
});

test("el recordatorio es a las 8:00 del mismo día, hora de Cancún", () => {
  assert.equal(new Date(momentoRecordatorio(zona, cita)).toISOString(), "2026-12-10T13:00:00.000Z");
});

test("cuándo toca mandar el recordatorio", () => {
  const c = base("2026-12-08T15:00:00Z");
  assert.equal(tocaRecordar(c, zona, cita, Date.parse("2026-12-10T12:30:00Z")), false); // aún no
  assert.equal(tocaRecordar(c, zona, cita, Date.parse("2026-12-10T13:05:00Z")), true);
  assert.equal(tocaRecordar(c, zona, cita, Date.parse("2026-12-10T16:30:00Z")), false); // < 60 min
  // Ya enviado
  assert.equal(tocaRecordar(base("2026-12-08T15:00:00Z", { recordatorioEnviado: "x" }), zona, cita, Date.parse("2026-12-10T13:05:00Z")), false);
  // La apartó el mismo día: acaba de recibir los datos, no se recuerda
  assert.equal(tocaRecordar(base("2026-12-10T14:00:00Z"), zona, cita, Date.parse("2026-12-10T14:30:00Z")), false);
});

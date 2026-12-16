import { test } from "node:test";
import assert from "node:assert/strict";
import { filaParaHoja } from "../src/hoja.js";
import { buscarOficina } from "../src/clientes.js";
import type { Conversacion } from "../src/store.js";

test("arma la fila con los encabezados que reconoce la hoja de la oficina", () => {
  const o = buscarOficina("cdmx-iad-01")!;
  const c = {
    telefono: "525512345678",
    nombre: "Ana López",
    oficinaId: o.id,
    estado: "cita_solicitada",
    respuestas: { estudios: "Licenciatura trunca", comision: "Sí", equipo: "Sí" },
    cita: { dia: "Por coordinar con Fernando", horario: "", notas: "Vende seguros" },
    historial: [],
    creado: "",
    actualizado: "",
  } as unknown as Conversacion;
  const fila = filaParaHoja(c, o, new Date("2026-12-16T16:30:05Z"));
  assert.equal(fila.created_time, "2026-12-16T16:30:05+0000");
  assert.equal(fila.full_name, "Ana López");
  assert.equal(fila.whatsapp, "https://wa.me/525512345678");
  assert.equal(fila.nivel_de_estudios, "Licenciatura trunca");
  assert.equal(fila.campaign_name, "WhatsApp – Susy");
  assert.equal(fila.resultado_susy, "Calificado");
  assert.equal(fila.respuestas_susy, "comision: Sí · equipo: Sí");
  assert.equal(fila.notas_susy, "Vende seguros");
});

// Pruebas sin conexión: no llaman a Claude ni a WhatsApp.
process.env.MODO_PRUEBA = "true";
process.env.CLAVE_PANEL = "clave-prueba";
process.env.WHATSAPP_VERIFY_TOKEN = "token-prueba";
process.env.META_APP_SECRET = "secreto-prueba";
process.env.DATA_DIR = `./data-test-${process.pid}`;

import { test, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import type { AddressInfo } from "node:net";

const { crearApp } = await import("../src/server.js");
const { normalizarTelefono, obtenerConversacion } = await import("../src/store.js");
const { detectarOficina } = await import("../src/clientes.js");
const { destinatario, firmaValida, usarSalidaPrueba } = await import("../src/whatsapp.js");

const enviados: { destino: string; texto: string }[] = [];
usarSalidaPrueba((destino, texto) => enviados.push({ destino, texto }));

const servidor = crearApp().listen(0);
const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
after(() => {
  servidor.close();
  fs.rmSync(process.env.DATA_DIR!, { recursive: true, force: true });
});

test("normaliza teléfonos de México", () => {
  assert.equal(normalizarTelefono("998 123 4567"), "529981234567");
  assert.equal(normalizarTelefono("5219981234567"), "529981234567");
  assert.equal(normalizarTelefono("+52 998 123 4567"), "529981234567");
});

test("detecta la oficina por palabra clave; sin pistas no asigna (requiereOrigen)", () => {
  assert.equal(detectarOficina({ texto: "Hola, me interesa en Cancún" })?.id, "cancun-01");
  assert.equal(detectarOficina({}), undefined);
});

test("valida la firma de Meta", () => {
  const cuerpo = Buffer.from('{"a":1}');
  const firma = "sha256=" + crypto.createHmac("sha256", "secreto-prueba").update(cuerpo).digest("hex");
  assert.equal(firmaValida(cuerpo, firma), true);
  assert.equal(firmaValida(cuerpo, "sha256=00"), false);
  assert.equal(firmaValida(cuerpo, undefined), false);
});

test("verificación del webhook", async () => {
  const ok = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=token-prueba&hub.challenge=123`);
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), "123");
  const mal = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=123`);
  assert.equal(mal.status, 403);
});

test("rechaza mensajes sin firma válida", async () => {
  const res = await fetch(`${base}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": "sha256=00" },
    body: JSON.stringify({ entry: [] }),
  });
  assert.equal(res.status, 401);
});

test("lead de formulario: pide clave y manda la plantilla de bienvenida", async () => {
  const sinClave = await fetch(`${base}/leads`, { method: "POST" });
  assert.equal(sinClave.status, 401);

  const res = await fetch(`${base}/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-clave": "clave-prueba" },
    body: JSON.stringify({
      telefono: "998 765 4321",
      nombre: "Luis Pérez",
      oficina_id: "cancun-01",
      respuestas: { comision: "Sí", auto: "No" },
    }),
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, accion: "contactado" });
  assert.ok(enviados.some((e) => e.destino === "529987654321" && e.texto.includes("bienvenida_candidato")));
  const c = obtenerConversacion("529987654321");
  assert.equal(c?.oficinaId, "cancun-01");
  assert.match(c?.contextoPendiente ?? "", /comision: Sí/);
});

test("reporte CSV protegido con clave", async () => {
  assert.equal((await fetch(`${base}/panel/candidatos.csv`)).status, 401);
  const res = await fetch(`${base}/panel/candidatos.csv?clave=clave-prueba`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Luis Pérez/);
});

test("sirve la foto de la oficina para WhatsApp", async () => {
  const res = await fetch(`${base}/fotos/cancun-01.jpg`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /image\/jpeg/);
});

test("candidatos con nombre de usuario (BSUID, sin número)", async () => {
  assert.equal(normalizarTelefono("MX.1234567890"), "MX.1234567890");
  assert.deepEqual(destinatario("MX.1234567890"), { recipient: "MX.1234567890" });
  assert.deepEqual(destinatario("529981234567"), { to: "529981234567" });

  const cuerpo = JSON.stringify({
    entry: [{ changes: [{ value: {
      contacts: [{ user_id: "MX.1234567890", profile: { name: "Ana" } }],
      messages: [{ id: "wamid.bsuid1", from_user_id: "MX.1234567890", type: "text", text: { body: "#reiniciar" } }],
    } }] }],
  });
  const firma = "sha256=" + crypto.createHmac("sha256", "secreto-prueba").update(cuerpo).digest("hex");
  enviados.length = 0;
  const res = await fetch(`${base}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": firma },
    body: cuerpo,
  });
  assert.equal(res.status, 200);
  for (let i = 0; i < 50 && !enviados.length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(enviados[0]?.destino, "MX.1234567890");
});

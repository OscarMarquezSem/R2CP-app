import { test } from "node:test";
import assert from "node:assert/strict";
import { detectarOficina } from "../src/clientes.js";

test("Top Properties solo recibe candidatos de su anuncio o que mencionan Cancún", () => {
  assert.equal(detectarOficina({ texto: "Hola, quiero ser asesor inmobiliario" }), undefined);
  assert.equal(detectarOficina({ texto: "Hola, vi el anuncio de Top Properties Cancún" })?.id, "cancun-01");
  assert.equal(detectarOficina({ texto: "Nombre: Ana\nCiudad: Puebla\nExperiencia: Sin experiencia" }), undefined);
});

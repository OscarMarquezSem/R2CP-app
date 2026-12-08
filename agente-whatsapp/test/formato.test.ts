import { test } from "node:test";
import assert from "node:assert/strict";
import { formatearMensaje } from "../src/formato.js";

test("separa ideas y deja la pregunta en su propio párrafo", () => {
  const primero = formatearMensaje(
    "Hola Ana, gracias por completar el registro. Somos una oficina inmobiliaria profesional y establecida, y estamos buscando asesores inmobiliarios con o sin experiencia. Buscamos personas emprendedoras, con metas y objetivos, sin miedo a comprometerse con un negocio productivo y con muchas ganas de aprender. ¿Qué te parece?",
  );
  assert.deepEqual(primero.split("\n\n"), [
    "Hola Ana, gracias por completar el registro. Somos una oficina inmobiliaria profesional y establecida, y estamos buscando asesores inmobiliarios con o sin experiencia.",
    "Buscamos personas emprendedoras, con metas y objetivos, sin miedo a comprometerse con un negocio productivo y con muchas ganas de aprender.",
    "¿Qué te parece?",
  ]);
  const invitacion = formatearMensaje(
    "¡Excelente, Juan! El siguiente paso es una entrevista en la oficina con Oscar Márquez, director de la empresa. Ahí te explicará cómo funciona el negocio y podrás hacer todas las preguntas que quieras. ¿Puedes mañana a las 10:00?",
  );
  assert.deepEqual(invitacion.split("\n\n"), [
    "¡Excelente, Juan! El siguiente paso es una entrevista en la oficina con Oscar Márquez, director de la empresa.",
    "Ahí te explicará cómo funciona el negocio y podrás hacer todas las preguntas que quieras.",
    "¿Puedes mañana a las 10:00?",
  ]);
  assert.equal(formatearMensaje("Perfecto. ¿Tienes auto?"), "Perfecto.\n\n¿Tienes auto?");
  assert.equal(formatearMensaje("Son las 10:00 a.m. del día"), "Son las 10:00 a.m. del día");
});

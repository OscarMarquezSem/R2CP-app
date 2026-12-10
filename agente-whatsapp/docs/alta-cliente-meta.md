# Alta de un cliente en Meta (anuncios con su página, pagados por el cliente)

Objetivo: que los anuncios de reclutamiento salgan con la **página del cliente**, se **cobren a su tarjeta**
y abran el chat del agente (+52 998 413 7770, portafolio Quiero Ser Asesor).

Cómo funciona: el cliente comparte su **página** y su **cuenta publicitaria** con el portafolio de
Quiero Ser como **socio**. La cuenta de WhatsApp del agente **no se comparte** (Meta no lo permite).

> Estado: **confirmado** con Top Properties (diciembre 2026). Con la página y la cuenta publicitaria
> compartidas, al crear el anuncio aparece el número del agente. Meta permite hasta 50 números de
> WhatsApp por página.
>
> **Importante: el cliente debe compartir las DOS cosas (página y cuenta publicitaria), no una u otra.**

## Lo que le pides al cliente

- Que tenga un **portafolio comercial** (business.facebook.com) con su página de Facebook y su cuenta
  publicitaria con tarjeta.
- Que sea **administrador** de ese portafolio.
- Le das el **identificador del portafolio de Quiero Ser Asesor**
  (Quiero Ser → ⚙️ Configuración → Información del negocio → Identificador del portafolio).
  Este número no es secreto, se puede compartir.

## Paso 1 · El cliente comparte su página

1. business.facebook.com → arriba a la izquierda, elegir **su portafolio**.
2. ⚙️ **Configuración** (abajo a la izquierda).
3. Menú izquierdo: **Cuentas** → **Páginas** (no "Cuentas de WhatsApp").
4. Clic en su página → **Asignar socio**.
5. Elegir **Identificador del portafolio comercial** → pegar el identificador de Quiero Ser → **Siguiente**.
6. Permisos: **Control total** → **Asignar**.

## Paso 2 · El cliente comparte su cuenta publicitaria

1. En la misma Configuración: **Cuentas** → **Cuentas publicitarias**.
2. Clic en su cuenta publicitaria → **Asignar socio**.
3. Mismo identificador de Quiero Ser → **Siguiente**.
4. Permisos: **Control total** (o al menos "Administrar campañas") → **Asignar**.
5. La tarjeta sigue siendo la del cliente: Meta le cobra y le factura a él.

## Paso 3 · Tú (Óscar), desde el portafolio de Quiero Ser

1. Cambiar al portafolio **Quiero Ser Asesor** → ⚙️ Configuración → **Solicitudes**: aprobar si hay algo pendiente.
2. Administrador de anuncios → elegir la **cuenta publicitaria del cliente** (aparece como compartida).
3. Campaña con objetivo **Clientes potenciales** (o **Interacción**) → ubicación de la conversión **WhatsApp**.
4. Identidad: **la página del cliente**.
5. En WhatsApp, elegir el número **+52 998 413 7770**.
6. Pasarle a Claude el **ID del anuncio** (o del formulario) para registrarlo en la oficina del cliente
   (`origen.anuncios` / `origen.formularios` en `config/clientes.json`), así el agente sabe a qué oficina va cada candidato.

## Errores conocidos

- **"Este número no está asociado a una cuenta de WhatsApp"** al conectar el número desde la página:
  esa ventana solo encuentra números de la app; el número del agente es de la API. No usar ese camino.
- **"No se pudo asignar el socio"** al compartir una cuenta de WhatsApp: Meta no permite compartir
  cuentas de WhatsApp de la API. Compartir la página y la cuenta publicitaria en su lugar.
- **"Número máximo de socios"** en el WhatsApp del cliente: es su número de la app; no hace falta compartirlo.

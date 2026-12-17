# Playbook: campañas de reclutamiento para un cliente (Meta + WhatsApp de Susy)

Objetivo: que los anuncios de reclutamiento salgan con la **página del cliente**, se **cobren a su tarjeta**
y abran el chat de Susy (+52 998 413 7770, portafolio **Quiero Ser Asesor Inmobiliario**).

> Estado: **confirmado** con Top Properties (diciembre 2026): el anuncio publica sin errores.
> Meta permite hasta 50 números de WhatsApp por página.

**Identificador del portafolio de Quiero Ser Asesor Inmobiliario: `769721071636640`**
(es el que se le da al cliente; no es secreto. El de Top Properties es otro: 965976129041680).

## Las 4 reglas que no se pueden olvidar

1. El cliente comparte **las DOS cosas** con Quiero Ser: su **página** y su **cuenta publicitaria** (no una u otra).
2. En Quiero Ser hay que **asignarse uno mismo** a lo que el cliente compartió (si no, no aparece en el Administrador de anuncios).
3. La campaña se crea **siempre desde el portafolio de Quiero Ser**, nunca desde el del cliente
   (desde el del cliente sale el error #2923012 "se requiere una cuenta de WhatsApp Business").
4. **Nunca presionar "Instalar"** en avisos de WhatsApp: registraría el número de Susy en la app y dejaría de funcionar.

## Paso 0 · Lo que le pides al cliente

- Que tenga un **portafolio comercial** (business.facebook.com) con su página de Facebook y su cuenta
  publicitaria con tarjeta, y que sea **administrador** de ese portafolio.
- Le das el **identificador del portafolio de Quiero Ser Asesor: `769721071636640`**. No es secreto.

## Paso 1 · El cliente comparte su página (en SU portafolio)

1. business.facebook.com → elegir **su portafolio** → ⚙️ **Configuración**.
2. **Cuentas** → **Páginas** (no "Cuentas de WhatsApp") → su página → **Asignar socio**.
3. **Identificador del portafolio comercial** → pegar **769721071636640** → **Siguiente** → **Control total** → **Asignar**.

## Paso 2 · El cliente comparte su cuenta publicitaria (en SU portafolio)

1. Misma Configuración → **Cuentas** → **Cuentas publicitarias** → su cuenta → **Asignar socio**.
2. Mismo identificador (**769721071636640**) → **Control total** → **Asignar**.
3. La tarjeta sigue siendo la del cliente: Meta le cobra y le factura a él.

Comprobación: en su portafolio, cuenta publicitaria → pestaña **Socios** → debe aparecer
"Quiero Ser Asesor Inmobiliario · Acceso total".

## Paso 3 · Tú te asignas en Quiero Ser

1. Cambiar al portafolio **Quiero Ser Asesor Inmobiliario** → ⚙️ Configuración → **Solicitudes**: aprobar si hay algo.
2. **Cuentas** → **Cuentas publicitarias** → la del cliente ("Pertenece a …") → **Asignar personas**
   → marcar **solo Oscar Marquez** → **Control total** → **Asignar**.
3. **Cuentas** → **Páginas** → la página del cliente → **Asignar personas** → **solo Oscar Marquez**
   → **Acceso parcial** (es lo único que ofrece y es suficiente: incluye anuncios y clientes potenciales) → **Asignar**.
4. No asignar "agente-whatsapp (System user)" ni usuarios de Instagram: no lo necesitan.

## Paso 4 · Crear la campaña (desde Quiero Ser)

1. Quiero Ser → Configuración → Cuentas publicitarias → la del cliente → **Abrir en el administrador de anuncios**.
2. Confirmar arriba a la izquierda: portafolio **Quiero Ser Asesor Inmobiliario**, cuenta **del cliente**.
3. Crear **a mano** (Meta no deja publicar campañas importadas en cuentas nuevas):
   - Objetivo **Clientes potenciales**.
   - Ubicación de la conversión: **WhatsApp**. Objetivo de rendimiento: **Maximizar el número de conversaciones**.
   - Página de Facebook: **la del cliente**. WhatsApp: **+52 998 413 7770**.
   - Mensaje prellenado: p. ej. "Hola, quiero información de la vacante de asesor inmobiliario en [ciudad]".
   - En el anuncio, si ya existe la publicación en la página del cliente: **Usar publicación existente**
     (conserva comentarios y reacciones).
4. **Obtener vista previa para publicar** → revisar que no haya errores → publicar.

## Paso 5 · Registrar al cliente en Susy (con Claude)

- Crear la oficina del cliente en `config/clientes.json` (ficha: datos de entrevista, caminos con y sin
  experiencia, filtros, preguntas frecuentes, compromisos de tiempo, mensajes modelo, agenda/calendario, avisos).
- Pasarle a Claude el **ID del anuncio** para `origen.anuncios` de esa oficina, así Susy sabe a qué oficina va
  cada candidato (indispensable cuando haya más de un cliente activo).

## Errores conocidos

| Error | Causa | Solución |
|---|---|---|
| "Este número no está asociado a una cuenta de WhatsApp" (en la página → Cuentas vinculadas) | Esa ventana solo encuentra números de la app; Susy es de la API | No usar ese camino |
| "No se pudo asignar el socio" (al compartir la cuenta de WhatsApp) | Meta no deja compartir cuentas de WhatsApp de la API | Compartir página y cuenta publicitaria |
| "Número máximo de socios" (en el WhatsApp del cliente) | Es su número de la app | No hace falta compartirlo |
| "No hay cuentas publicitarias disponibles" en Quiero Ser | Falta asignarte en Quiero Ser | Paso 3 |
| "Se requiere una cuenta de WhatsApp Business… Instalar" (#2923012) | Campaña creada desde el portafolio del cliente | Crearla desde Quiero Ser. **No presionar Instalar** |
| "No se permite la publicación de anuncios importados" (#3738001) | Cuenta sin historial suficiente | Crear la campaña a mano |

# Actualizaciones de Ariadna

## Actualización 3 (`ariadna_actualizacion_3.zip`) · acumulada: incluye la 1 y la 2

**Qué trae:**
1. Videos con «Aparta X: video y tarea».
2. Rutina diaria: «Usa 1 de los 3 diálogos para llamar que vienen en tu hoja de Mi Mapa…» y mención de los diálogos en S1 D2 y D3.
3. S2 D4: «Analiza 3 propiedades de la oficina…», con su guía; mínimo de la Semana 2 = 3.
4. Guías nuevas: inventario (S3 D3), invitación al Open House (S3 D4) y las 17 actividades que no tenían guía.
5. La imagen de Ariadna: su rostro en cada mensaje, su imagen en la bienvenida y como ícono de la app y de las notificaciones.
6. Ariadna celebrando al guardar el día (y «¡Cerraste tu Semana N!» al terminar el repaso semanal), relajada con su café en los días de descanso y con su diploma al terminar el curso.
7. «Ver como asesor» muestra también la celebración y la graduación.

**Archivos:** `hoy.php`, `admin_preview.php`, `inc/hoy_view.php`, `inc/app.php`, `assets/style.css`, `assets/ariadna*.jpg` (5 imágenes), `assets/icon-192.png`, `assets/icon-512.png`, `sw.js` y `actualizar_plan.php` (de un solo uso).

**Cómo aplicarla:**
1. Administrador de archivos → carpeta de Ariadna → sube el zip → Extract con «Overwrite existing files».
2. Entra como administrador y abre `https://ariadna.oscarmarquez.com/actualizar_plan.php`.
3. Borra `actualizar_plan.php` y el zip.

`ariadna_hostinger.zip` (instalación nueva) ya trae todo incluido.

## Actualización 4 (`ariadna_actualizacion_4.zip`)

**Qué cambia:** las imágenes de Ariadna nunca se salen de su recuadro (aunque el navegador tenga estilos viejos guardados) y la app busca siempre primero los estilos más recientes.

**Archivos:** `inc/hoy_view.php` (va dentro de `inc`) y `sw.js` (va suelto en la carpeta de Ariadna).

## Actualización 5 (`ariadna_actualizacion_5.zip`)

**Qué trae:**
1. **Citas con el Team Leader en la oficina** (tipo de actividad nuevo «Cita con tu Team Leader»): 15 en el curso. Una el día 1 (bienvenida y agenda de horarios), una el mismo día de cada video, después de verlo (los 7 módulos y los 3 videos cortos), y el cierre del día 5 de cada semana.
2. La bienvenida de la Semana 1 deja de ser un tema que programa la oficina: ahora es la cita con el TL (quedan 11 temas de oficina).
3. Ariadna le insiste al asesor en ir a su oficina (bienvenida, mensaje del día y «Recuerda» de cada semana).
4. Panel de la oficina: «Hoy vienen a la oficina con su Team Leader» y columna «Citas con TL». Detalle del asesor: a cuántas citas fue y a cuáles faltó. Reporte semanal: «Citas con su TL».
5. Semáforo: si falta a 1 cita, Ariadna lo sugiere; si falta a 2, amarillo. Solo cuentan las citas desde el día en que se aplica la actualización.
6. Dar de baja: solo director y gerente. «No continúa»: cualquiera de los tres. Motivo obligatorio en los dos y sección «Movimientos» en el detalle del asesor.

**Archivos:** `actualizar_plan.php` (de un solo uso), `asesor.php`, `oficina.php`, `inc/app.php`, `inc/engine.php`, `inc/hoy_view.php`, `inc/cron_tasks.php`.

**Cómo aplicarla:**
1. Administrador de archivos → carpeta de Ariadna → sube el zip → Extract (escribe el nombre `temporal`) → mueve los archivos a su lugar (los de `inc` dentro de `inc`).
2. Entra como administrador y abre `https://ariadna.oscarmarquez.com/actualizar_plan.php`.
3. Borra `actualizar_plan.php`, la carpeta `temporal` y el zip.

## Actualización 6 (`ariadna_actualizacion_6.zip`) · acumulada: incluye la 5

**Qué trae:**
1. **Todo lo de la Actualización 5:** citas con el Team Leader, permisos de baja con motivo y «Movimientos». Si no subiste la 5, no hace falta: esta la incluye.
2. **Reto del video:** 5 preguntas con respuesta clave por cada uno de los 7 módulos, tomadas de la transcripción. El TL las aplica con el botón **Aplicar Reto**. Valen 10 puntos de la evaluación; el cierre de renta pasa de 20 a 10.
3. **Jornada de opinión de valor:** tercera opción en Sesiones, para oficinas que no hacen Open House ni Recorrido en vivo.
4. **El plan dice lo mismo que los videos:**
   - Semana 1: 3 propiedades (2 en venta y 1 en renta) en todas las redes y en 5 grupos, 1 contenido de valor y WhatsApp Business.
   - Semana 2: foto y biografía.
   - Ritmo de cada semana: 3 propiedades y 1 contenido. Mínimos de promovidas: 3 y 3; semáforo de la Semana 2: 6.
   - Semana 4: identificar y llamar 20 tratos directos (mínimo 20).
   - Semana 5: organizar y clasificar contactos, 10 mensajes con pretexto de valor, 3 citas con propietarios (mínimo 3) y roleplay de las 5 objeciones.
5. **Correcciones:** en el detalle del asesor, las preguntas del repaso mostraban `{OH}`; y una tabla se salía del ancho del celular.

**Archivos (13):**
- Sueltos en la carpeta de Ariadna: `actualizar_plan.php` (de un solo uso), `reto.php` (nuevo), `asesor.php`, `oficina.php`, `sesiones.php`, `admin_plan.php`, `admin_ajustes.php`, `export.php`.
- Dentro de `inc`: `app.php`, `engine.php`, `hoy_view.php`, `cron_tasks.php`.
- Dentro de `assets`: `style.css`.

**Cómo aplicarla:**
1. Administrador de archivos → carpeta de Ariadna → sube el zip → Extract (escribe el nombre `temporal`).
2. Mueve los archivos a su lugar: los de `inc` dentro de `inc`, `style.css` dentro de `assets` y los demás sueltos en la carpeta de Ariadna.
3. Entra como administrador y abre `https://ariadna.oscarmarquez.com/actualizar_plan.php`. Debe decir «Se aplicaron N cambios»: unos 52 si no subiste la 5, o unos 44 si ya la habías subido.
4. Borra `actualizar_plan.php`, la carpeta `temporal` y el zip.

## Actualización 7 (`ariadna_actualizacion_7.zip`) · Edalo

**Qué trae:**
1. **Edalo, el programa Fast Track Industrial (4 semanas, 12 videos)**, en la misma instalación de Ariadna. El administrador marca en **Oficinas** qué programas tiene cada oficina. La oficina elige el programa al dar de alta al asesor.
2. **El asesor de Edalo** ve su propia marca, colores, bienvenida, plan, videos, números del día (llamadas, recorridos, fichas, cadenas, leads y piezas), filtro de la Semana 2, logros y evaluación.
3. **Panel de la oficina con pestañas** Todos · Ariadna · Edalo, con la etiqueta del programa en cada asesor. Plan y «Ver como asesor» también se eligen por programa.
4. **Correos por programa:** remitente, encabezado y firma de Edalo; el reporte semanal llega en un correo por programa.
5. **Punto de control (Ariadna y Edalo):** al cerrar la Semana 3, el asesor ve en su pantalla qué cumplió y qué le faltó, sin detenerlo. La oficina recibe un recordatorio diario hasta registrar «continúa» o «no continúa».
6. **Correcciones:** en «Hoy vienen», el botón «Aplicar Reto» ya no sale en la bienvenida.

**Archivos (32):**
- Sueltos en la carpeta de Ariadna: `actualizar_plan.php` (de un solo uso), `admin.php`, `admin_ajustes.php`, `admin_oficina.php`, `admin_plan.php`, `admin_preview.php`, `asesor.php`, `export.php`, `hoy.php`, `login.php`, `manifest.php`, `oficina.php`, `privacidad.php`, `reto.php`, `sw.js`.
- Dentro de `inc`: `app.php`, `cron_tasks.php`, `engine.php`, `hoy_view.php`, `layout.php`, `mailer.php`, `programs.php` (nuevo), `push.php`.
- Dentro de `assets`: `style.css`, `edalo.jpg`, `edalo-avatar.jpg`, `edalo-celebra.jpg`, `edalo-descanso.jpg`, `edalo-graduacion.jpg`, `edalo.svg`, `edalo-icon-192.png` y `edalo-icon-512.png` (nuevos).

**Cómo aplicarla:**
1. Sube y mueve **todos** los archivos antes de abrir el paso 3.
2. Agrega a `config.php` la dirección de Edalo y su remitente (`edalo@` es un alias de `ariadna@`: envía con el mismo buzón, sin otra contraseña).
3. Abre `actualizar_plan.php` como administrador. Debe decir «Plan de Edalo cargado: 4 semanas, 70 actividades y 12 videos con su Reto».
4. Borra `actualizar_plan.php`, la carpeta `temporal` y el zip.
5. En **Oficinas**, marca Edalo en las oficinas que lo van a usar.

## Actualización 8 (`ariadna_actualizacion_8.zip`)

**Qué trae:**
1. **Mensaje de bienvenida por WhatsApp nuevo**, uno por programa (Ariadna y Edalo), editable en **Ajustes** con {nombre}, {oficina} y {enlace}. Ya no lleva el emoji del hilo, que WhatsApp Web mostraba como «�».
2. **Edalo:** en el detalle del asesor, los Retos ya no dicen «valen 10 puntos».
3. **Correos marcados en español:** Gmail ya no ofrece traducirlos.
4. **Edalo · correo del filtro de la Semana 2:** la oficina recibe un aviso cuando el asesor repite la Semana 2, y otro si al terminar la repetición tampoco cumple.
5. **Playbooks:** el de Ariadna actualizado (pestañas, punto de control con recordatorio diario) y el nuevo de Edalo, cada uno con su PDF.

**Archivos (9):** sueltos en la carpeta de Ariadna: `admin_ajustes.php`, `asesor.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`, `mailer.php`, `cron_tasks.php`.

**Cómo aplicarla:** sube el zip a la carpeta de Ariadna → Extract con nombre de carpeta `ariadna`, destino `public_html` y ☑ «Overwrite existing files». No lleva `actualizar_plan.php` ni cambios en `config.php`.

## Actualización 9 (`ariadna_actualizacion_9.zip`)

**Qué trae:**
1. **Corrección importante (Ariadna y Edalo):** si el asesor dejaba su pantalla abierta en el celular más de unos 24 minutos, al guardar salía «La sesión expiró» y su día no se guardaba. Ahora la pantalla del asesor se protege con su enlace personal y no caduca.
2. **Plan:** los botones Ariadna · Edalo se ven separados de las semanas, y Edalo tiene su propio texto de ayuda. La versión de la app sube a 1.4.0 para que todos los navegadores carguen los estilos nuevos.

3. **Panel de la oficina:** la sesión de director, gerente y team leader dura hasta 8 horas sin actividad (antes, unos 24 minutos). Las sesiones se guardan en `storage/sessions`, que la app crea sola.

**Archivos (5):** sueltos en la carpeta de Ariadna: `hoy.php`, `admin_plan.php`, `sw.js`. Dentro de `inc`: `app.php`, `hoy_view.php`.

**Cómo aplicarla:** sube el zip a la carpeta de Ariadna → Extract con nombre de carpeta `ariadna`, destino `public_html` (sin ninguna carpeta marcada) y ☑ «Overwrite existing files». No lleva `actualizar_plan.php` ni cambios en `config.php`.

## Actualización 10 (`ariadna_actualizacion_10.zip`)
Oficinas: «Editar nombre, correo o rol» en cada usuario. Archivo: `admin_oficina.php`.

## Actualización 11 (`ariadna_actualizacion_11.zip`) · incluye la 10

**Qué trae:**
1. **Borrar asesores dados de baja:** en su detalle aparece «Borrar asesor para siempre» (director, gerente y administrador). Se borran su avance, registros, Retos y fotos.
2. **Equipo de la oficina** (Configuración): el director desactiva y borra gerentes y team leaders; el gerente, team leaders. Primero se desactiva y luego se borra. Nadie puede borrarse a sí mismo ni al director.
3. **Administrador:** botón «Borrar» para usuarios inactivos en Oficinas. Las oficinas no se borran: las inactivas van al final con su propio título y no cuentan en los totales de arriba.
4. **Playbooks:** dos preguntas nuevas sobre cómo borrar asesores y personas del equipo.

**Archivos (9):** sueltos en la carpeta de Ariadna: `admin.php`, `admin_oficina.php`, `asesor.php`, `config_oficina.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`.

## Actualización 12 (`ariadna_actualizacion_12.zip`)

**Qué trae:**
1. **Borrar oficina** (solo el administrador): en «Editar y usuarios», al final. Primero hay que desactivarla y escribir su nombre para confirmar. Se borra con sus usuarios, asesores, registros y fotos.
2. **Entrar sin tropiezos:** el inicio de sesión ya no falla por un espacio que se cuela al copiar de WhatsApp ni por la mayúscula automática del celular en el correo.
3. **Contraseñas fáciles de dictar** (ej. Kx7m-Pq4r-Tz9w), sin letras que se confunden como 0/O o 1/l/I.
4. **Restablecer contraseña:** ya trae una sugerida, la muestra al guardar para que la copies, reactiva al usuario si estaba inactivo y quita el bloqueo de «Demasiados intentos».
5. Cada usuario muestra su **último acceso** o «Todavía no ha entrado».

**Archivos (3):** sueltos en la carpeta de Ariadna: `admin_oficina.php`, `login.php`. Dentro de `inc`: `app.php`.

## Actualización 13 (`ariadna_actualizacion_13.zip`) · incluye lo de `inc/app.php` de la 12

**Qué trae:**
1. **Reiniciar su curso** (director, gerente y administrador), en el detalle del asesor: elige la fecha en que empieza de nuevo y se borra lo que registró (días, fotos, Retos, metas, repasos y logros). Conserva su enlace, su PIN, su aceptación del aviso y sus movimientos; queda registrado como «Reinició su curso».
2. **Playbooks:** pregunta nueva «Hay que empezar su curso de nuevo».

**Archivos (6):** sueltos en la carpeta de Ariadna: `asesor.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`.

## Actualización 14 (`ariadna_actualizacion_14.zip`)

**Qué trae:**
1. **Videos solo en la oficina** (por oficina y por programa): el administrador lo marca en Oficinas → Editar y usuarios → «¿Dónde ven los videos sus asesores?». El asesor ve la actividad del video con el aviso «Este video lo ves en tu oficina», sin reproductor ni enlace. Sin marcar, todo sigue como siempre.
2. **Página «Videos»** en el panel de la oficina: los videos de cada programa por semana, para ponerlos en la oficina o repasarlos.
3. **Base de datos v5:** la columna nueva se agrega sola la primera vez que se abre la app (no hay `actualizar_plan.php`).
4. **Playbooks:** pregunta nueva «Queremos que vean los videos solo en la oficina». La versión de la app sube a 1.5.0.

**Archivos (10):** sueltos en la carpeta de Ariadna: `videos.php` (nuevo), `admin_oficina.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`, `hoy_view.php`, `layout.php`. Dentro de `assets`: `style.css`.

## Actualización 15 (`ariadna_actualizacion_15.zip`)

**Qué trae:**
1. **Alta de alguien que ya iba en el curso:** en Alta de asesor, «¿Ya iba en el curso antes de darlo de alta?» → elige qué semana y qué día le toca hoy; la app calcula su fecha de inicio.
2. **Lo anterior al alta no cuenta:** desde la fecha de alta (o de inicio, la que sea más tarde) se cuentan días sin registrar, citas con el TL, Retos y actividades. No hay semáforo rojo ni correos de semanas que ya habían terminado al darlo de alta (S1 sin actividad, mínimos de la S2, punto de control, filtro de Edalo). Si ya llevaba una semana o más, no se le asigna capacitación interna.
3. **Playbooks:** pregunta nueva «Ya iba en el curso antes de darlo de alta».

**Archivos (8):** sueltos en la carpeta de Ariadna: `oficina.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `engine.php`, `cron_tasks.php`, `hoy_view.php`.

## Actualización 16 (`ariadna_actualizacion_16.zip`)

**Qué trae:**
1. **Día después de la capacitación interna:** la pantalla del asesor dice «El día hábil anterior fue tu capacitación interna, por eso hoy sigues con el Día N de tu plan. No te atrasaste…», y el recordatorio de la mañana lo explica también.
2. **Detalle del asesor:** a quien ya iba en el curso al darse de alta ya no le sale en rojo «Sin fecha de capacitación interna».
3. Versión 1.6.0 (para que los navegadores carguen los estilos nuevos).

**Archivos (6):** suelto en la carpeta de Ariadna: `asesor.php`. Dentro de `inc`: `app.php`, `engine.php`, `hoy_view.php`, `cron_tasks.php`. Dentro de `assets`: `style.css`.

## Actualización 17 (`ariadna_actualizacion_17.zip`) · incluye la 16

**Qué trae:**
1. **El director da de alta a su equipo:** Configuración → Equipo de la oficina → «Agregar persona». El director da de alta gerentes y team leaders; el gerente, team leaders. La contraseña se muestra una sola vez para mandarla.
2. **Restablecer contraseña sin mostrar contraseñas en pantalla:** en Oficinas (administrador) y en Equipo (director y gerente) ya no aparece una contraseña sugerida; al tocar el botón se crea una nueva y se muestra una sola vez.
3. **Todo lo de la Actualización 16** (aviso del día después de la capacitación interna).
4. **Playbooks:** «Dar de alta a un gerente o team leader», y el director aparece como responsable de su equipo.

**Archivos (12):** sueltos en la carpeta de Ariadna: `asesor.php`, `admin_oficina.php`, `config_oficina.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`, `engine.php`, `hoy_view.php`, `cron_tasks.php`. Dentro de `assets`: `style.css`.

## Actualización 18 (`ariadna_actualizacion_18.zip`)

**Qué trae:**
1. **Equipos por Team Leader:** cada asesor va en el equipo de un TL. Lo eligen el director o el gerente (en el alta, en el detalle del asesor o en Configuración → Equipos, para todos de una vez). Si la oficina tiene un solo TL, todos quedan con él. Si un TL da de alta a un asesor, queda en su equipo.
2. **El TL ve solo a sus asesores** (panel, detalle, Retos, sesiones, recordatorio y reporte de WhatsApp).
3. **Nombre del equipo:** lo ponen y cambian el TL (solo el suyo), el gerente y el director.
4. **Competencia de equipos** en el panel (esta semana o la pasada): total y promedio por asesor. Ariadna: contactos, citas, operaciones y días registrados. Edalo: llamadas, recorridos, leads, operaciones y días registrados. 🏆 al mejor promedio. Operaciones = captaciones + rentas + ventas.
5. **Correos:** director y gerente reciben el reporte completo; cada TL, solo el de su equipo; todos con la competencia. La alerta roja, el punto de control y el filtro de Edalo le llegan también al TL del asesor.
6. **CRM opcional:** la oficina lo activa en Configuración y le pone nombre; actividad diaria «Agrega tus contactos de hoy a tu [nombre]». No cuenta para semáforo, avance ni evaluación.
7. **Venta** en «Mis logros» (los dos programas), con fecha. Cuenta en Operaciones, no en la evaluación.
8. **Base de datos v6:** se actualiza sola al abrir la app (no hay `actualizar_plan.php`). Versión 1.7.0.

**Archivos (15):** sueltos en la carpeta de Ariadna: `oficina.php`, `asesor.php`, `config_oficina.php`, `admin_oficina.php`, `sesiones.php`, `hoy.php`, `playbook.html`, `Playbook_Ariadna.pdf`, `playbook_edalo.html`, `Playbook_Edalo.pdf`. Dentro de `inc`: `app.php`, `engine.php`, `cron_tasks.php`, `hoy_view.php`. Dentro de `assets`: `style.css`.

## Actualización 19 (`ariadna_actualizacion_19.zip`)

**Qué trae:** el panel de la oficina ya no tiene «Recordatorio del día» ni «Reporte para WhatsApp» (ni sus botones de arriba): director, gerente y TL ven todo en el panel. El alta de asesor queda sola, más limpia. El playbook de Ariadna ya no los menciona.

**Archivos (3):** sueltos en la carpeta de Ariadna: `oficina.php`, `playbook.html`, `Playbook_Ariadna.pdf`.

## Actualización 20 (`ariadna_actualizacion_20.zip`) · incluye la 19

**Qué trae:**
1. **Contactos diarios (Ariadna):** el programa pide 20 llamadas de arranque y un mínimo de 20 contactos al día. La oficina puede **subirlos** en Configuración → Contactos diarios, nunca bajarlos.
2. **Meta ajustada por asesor:** en el detalle del asesor, el director o el gerente ajustan su meta según su Mi Mapa (de 5 a 19), con motivo. Reemplaza sus llamadas de arranque y su mínimo diario. Queda a la vista («Meta ajustada: 5 · autorizada por…») en el panel, en el detalle, en el reporte del viernes y en sus Movimientos. La recomendación de 20 diarios solo la ve la oficina.
3. **Todo lo de la 19:** el panel ya no tiene los textos para WhatsApp.
4. **Playbook de Ariadna** actualizado. **Base de datos v7:** se actualiza sola. Versión 1.8.0.

**Archivos (10):** sueltos en la carpeta de Ariadna: `oficina.php`, `config_oficina.php`, `asesor.php`, `playbook.html`, `Playbook_Ariadna.pdf`. Dentro de `inc`: `app.php`, `engine.php`, `hoy_view.php`, `cron_tasks.php`. Dentro de `assets`: `style.css`.

## Paquete completo 21 (`ariadna_completa_21.zip`)

**Para qué:** dejar la app al día de una sola vez cuando no se sabe qué actualizaciones se subieron. Trae los 53 archivos de la app en su versión más reciente (todo lo de las actualizaciones 7 a 20). **No trae** `config.php`, las carpetas `storage`, `uploads`, `cron` ni `install`, ni los `.htaccess`, así que no toca la configuración, las fotos ni los datos.

**Cómo aplicarlo:** sube el zip a la carpeta de Ariadna → Extraer a → Aquí, reemplazando los archivos existentes.

## Actualización 22 (`ariadna_actualizacion_22.zip`) · Mi Mapa en la app

**Qué trae:**
1. **Mi Mapa se llena en Ariadna** (Semana 1, Día 2): el asesor escribe sus gastos del mes y su comisión promedio, y Ariadna le hace la cuenta de la hoja (A a H) mientras escribe. Le dice cuántos contactos le marca y que al principio lo ignore y haga los del programa (20). Las instrucciones dicen que en el video se piden las hojas, pero que también lo puede llenar en Ariadna.
2. **Lo puede revisar y cambiar cuando quiera:** en su pantalla de Hoy aparece la tarjeta «Mi Mapa» con su meta de ingresos y sus contactos.
3. **La oficina lo ve** en el detalle del asesor (tarjeta «Mi Mapa»): meta de ingresos, lados, exclusivas, citas, contactos al día y el historial de cambios.
4. **Comisión promedio de la oficina** (opcional) en Configuración → Contactos diarios: el asesor la ve ya escrita y la puede cambiar.
5. **La foto del viernes** ahora es la de su registro de contactos de la semana (ya no la de las hojas de Mi Mapa).
6. **Playbook de Ariadna** actualizado. **Base de datos v8:** se actualiza sola. Versión 1.9.0.

**Archivos (10):** sueltos en la carpeta de Ariadna: `asesor.php`, `config_oficina.php`, `hoy.php`, `playbook.html`, `Playbook_Ariadna.pdf`. Dentro de `inc`: `app.php`, `engine.php`, `hoy_view.php`. Dentro de `assets`: `app.js`, `style.css`.

## Actualización 23 (`ariadna_actualizacion_23.zip`) · requiere la 22

**Qué trae:** los asesores de Ariadna que ya pasaron su Semana 1, Día 2 sin llenar Mi Mapa en la app ven en su pantalla de Hoy la tarjeta «Llena tu Mi Mapa aquí en Ariadna». Al llenarlo, la tarjeta cambia por su resumen (meta de ingresos y contactos al día). Versión 1.9.1.

**Archivos (3):** dentro de `inc`: `hoy_view.php`, `app.php`. Dentro de `assets`: `style.css`.

## Próxima actualización (se junta con lo que salga de la prueba)

| # | Cambio | Archivo |
|---|---|---|
| 1 | Preguntas del Reto para los 3 videos cortos (conceptos básicos, opinión de valor, perfilamiento), cuando estén grabados y transcritos. | Plan (se agregan desde el panel) |

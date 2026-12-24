<?php
/**
 * ARIADNA · Configuración de la oficina: días hábiles, PIN y capacitación interna.
 */
declare(strict_types=1);
require __DIR__ . '/inc/app.php';

enforce_https();
$u = require_user();
$office = panel_office($u);
$qs = office_qs($office);
$self = 'config_oficina.php' . ($qs ? '?' . $qs : '');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $act = post('action');
    if ($act === 'general') {
        $wd = parse_workdays(implode(',', array_map('intval', (array)($_POST['workdays'] ?? []))));
        if (!$wd) { flash('Elige al menos un día hábil.', 'err'); redirect($self); }
        $tw = (int)post('training_weekday');
        $hm = max(5, min(13, (int)post('remind_morning_hour')));
        $hn = max(14, min(23, (int)post('remind_night_hour')));
        q('UPDATE offices SET workdays = ?, pin_enabled = ?, training_weekday = ?, remind_morning = ?, remind_morning_hour = ?, remind_night = ?, remind_night_hour = ? WHERE id = ?',
            [implode(',', $wd), !empty($_POST['pin_enabled']) ? 1 : 0, ($tw >= 1 && $tw <= 7) ? $tw : null,
             !empty($_POST['remind_morning']) ? 1 : 0, $hm, !empty($_POST['remind_night']) ? 1 : 0, $hn, $office['id']]);
        q('UPDATE offices SET crm_enabled = ?, crm_name = ? WHERE id = ?', [!empty($_POST['crm_enabled']) ? 1 : 0, mb_substr(trim(post('crm_name')), 0, 60) ?: 'CRM', $office['id']]);
        flash('Configuración guardada.');
    } elseif ($act === 'add_date') {
        $d = post('tdate');
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) {
            q('INSERT IGNORE INTO office_training_dates (office_id, tdate) VALUES (?, ?)', [$office['id'], $d]);
            flash('Fecha agregada.');
        }
    } elseif ($act === 'contactos' && in_array($u['role'], ['admin', 'director', 'gerente'], true)) {
        // La oficina solo puede SUBIR los números del programa; menos o igual = el del programa.
        $val = function (string $field, string $key): ?int {
            $v = trim((string)post($field));
            if ($v === '') return null;
            $n = min(200, (int)$v);
            return $n > (int)setting($key) ? $n : null;
        };
        $a = $val('arranque_llamadas', 'arranque_llamadas'); $m = $val('min_contactos', 'goal_min_contactos_dia');
        $cp = (int)preg_replace('/\D/', '', (string)post('comision_promedio'));
        q('UPDATE offices SET arranque_llamadas = ?, min_contactos = ?, comision_promedio = ? WHERE id = ?', [$a, $m, $cp > 0 ? min(99999999, $cp) : null, $office['id']]);
        $low = (trim((string)post('arranque_llamadas')) !== '' && $a === null && (int)post('arranque_llamadas') < (int)setting('arranque_llamadas'))
            || (trim((string)post('min_contactos')) !== '' && $m === null && (int)post('min_contactos') < (int)setting('goal_min_contactos_dia'));
        flash($low ? 'Guardado. Los números no se pueden bajar del programa (' . (int)setting('goal_min_contactos_dia') . '): se quedó el del programa. Para un asesor con experiencia que ya usó su lista, ajusta su meta en su detalle.'
            : 'Contactos diarios guardados. Tus asesores lo ven desde su siguiente día.', $low ? 'err' : 'ok');
        redirect($self . '#contactos');
    } elseif ($act === 'team_name') {
        $t = one("SELECT * FROM users WHERE id = ? AND office_id = ? AND role = 'team_leader'", [(int)post('user_id'), $office['id']]);
        $can = $t && ($u['role'] !== 'team_leader' || (int)$t['id'] === (int)$u['id']);
        if ($can) {
            q('UPDATE users SET team_name = ? WHERE id = ?', [mb_substr(trim(post('team_name')), 0, 80) ?: null, $t['id']]);
            flash('Nombre del equipo guardado.');
        } else flash('Solo puedes cambiar el nombre de tu propio equipo.', 'err');
        redirect($self . '#equipos');
    } elseif ($act === 'team_assign' && in_array($u['role'], ['admin', 'director', 'gerente'], true)) {
        $valid = array_map('intval', array_column(office_tls($office), 'id'));
        foreach ((array)($_POST['tl'] ?? []) as $aid => $tid) {
            $tid = (int)$tid;
            if ($tid !== 0 && !in_array($tid, $valid, true)) continue;
            q('UPDATE advisors SET tl_user_id = ? WHERE id = ? AND office_id = ?', [$tid ?: null, (int)$aid, $office['id']]);
        }
        flash('Equipos guardados.');
        redirect($self . '#equipos');
    } elseif ($act === 'team_add') {
        $email = mb_strtolower(trim(post('email')));
        $role = post('role');
        $name = trim(post('name'));
        $target = ['id' => 0, 'role' => $role, 'office_id' => $office['id']];
        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !in_array($role, ['gerente', 'team_leader'], true) || !can_manage_user($u, $target)) {
            flash('Revisa el nombre, el correo y el puesto.', 'err');
        } elseif (val('SELECT id FROM users WHERE email = ?', [$email])) {
            flash('Ya existe una cuenta con ese correo. Si es de alguien que ya no está, primero bórrala.', 'err');
        } else {
            $pass = readable_password();
            create_user((int)$office['id'], $name, $email, $pass, $role);
            flash('Listo, diste de alta a ' . $name . '. Mándale por WhatsApp su correo (' . $email . ') y su contraseña: ' . $pass . ' · Cópiala ahora: no se vuelve a mostrar. Entra en ' . prog_base_url(office_programs($office)[0]) . ' y la puede cambiar en «Mi cuenta».');
        }
        redirect($self . '#equipo');
    } elseif ($act === 'team_reset') {
        $t = one('SELECT * FROM users WHERE id = ? AND office_id = ?', [(int)post('user_id'), $office['id']]);
        if ($t && can_manage_user($u, $t)) {
            $pass = reset_user_password($t);
            flash('Contraseña nueva de ' . $t['name'] . ': ' . $pass . ' · Cópiala ahora y mándasela junto con su correo (' . $t['email'] . '). No se vuelve a mostrar.');
        } else {
            flash('No tienes permiso para cambiar a esa persona.', 'err');
        }
        redirect($self . '#equipo');
    } elseif (in_array($act, ['team_toggle', 'team_delete'], true)) {
        $t = one('SELECT * FROM users WHERE id = ? AND office_id = ?', [(int)post('user_id'), $office['id']]);
        if (!$t || !can_manage_user($u, $t)) {
            flash('No tienes permiso para cambiar a esa persona.', 'err');
        } elseif ($act === 'team_toggle') {
            q('UPDATE users SET active = 1 - active WHERE id = ?', [$t['id']]);
            flash((int)$t['active'] ? $t['name'] . ' quedó inactivo: ya no puede entrar.' : $t['name'] . ' puede volver a entrar.');
        } elseif (!(int)$t['active']) {
            q('DELETE FROM users WHERE id = ? AND active = 0', [$t['id']]);
            q('UPDATE advisors SET tl_user_id = NULL WHERE tl_user_id = ?', [$t['id']]);   // su equipo queda «Sin equipo»
            flash($t['name'] . ' se borró. Si regresa, el administrador lo da de alta otra vez.');
        }
        redirect($self);
    } elseif ($act === 'del_date') {
        q('DELETE FROM office_training_dates WHERE id = ? AND office_id = ?', [(int)post('date_id'), $office['id']]);
        flash('Fecha eliminada.');
    }
    $office = one('SELECT * FROM offices WHERE id = ?', [$office['id']]);
    reassign_training($office);
    redirect($self);
}

$wd = parse_workdays($office['workdays']);
$dates = all('SELECT * FROM office_training_dates WHERE office_id = ? AND tdate >= ? ORDER BY tdate', [$office['id'], office_today($office)]);
$noTraining = advisors_without_training($office);
$team = all('SELECT * FROM users WHERE office_id = ? ORDER BY active DESC, FIELD(role, "director", "gerente", "team_leader"), name', [$office['id']]);
$canTeam = in_array($u['role'], ['admin', 'director', 'gerente'], true);
page_start('Configuración', ['nav' => $u, 'office' => $office, 'active' => 'config']);
$hidden = is_admin($u) ? '<input type="hidden" name="office" value="' . (int)$office['id'] . '">' : '';
?>
<h1>Configuración de la oficina</h1>
<?php if ($noTraining > 0): ?>
  <div class="box warn">Tienes <b><?= $noTraining ?></b> <?= $noTraining === 1 ? 'asesor nuevo' : 'asesores nuevos' ?> sin día de capacitación interna. Programa un día fijo o agrega una fecha.</div>
<?php endif; ?>

<div class="card">
  <form method="post" class="form">
    <?= csrf_field() . $hidden ?><input type="hidden" name="action" value="general">
    <h2>Días hábiles</h2>
    <p class="small muted">Los días que no marques son de descanso: Ariadna no muestra actividades ni envía recordatorios. Puedes ajustar los días de un asesor en su detalle.</p>
    <div class="days-pick">
      <?php foreach (DIAS as $n => $dn): ?><label><input type="checkbox" name="workdays[]" value="<?= $n ?>" <?= in_array($n, $wd, true) ? 'checked' : '' ?>> <?= h(ucfirst($dn)) ?></label><?php endforeach; ?>
    </div>
    <h2>Capacitación interna</h2>
    <p class="small muted">Ariadna asigna a cada asesor nuevo la siguiente fecha disponible después de su arranque. Ese día ve «Capacitación interna: políticas y documentos de la oficina» y sus actividades se recorren al siguiente día hábil.</p>
    <label>Día fijo cada semana
      <select name="training_weekday">
        <option value="0">Sin día fijo</option>
        <?php foreach (DIAS as $n => $dn): ?><option value="<?= $n ?>" <?= (int)$office['training_weekday'] === $n ? 'selected' : '' ?>>Todos los <?= h($dn) ?></option><?php endforeach; ?>
      </select></label>
    <h2>Avisos a los asesores</h2>
    <p class="small muted">Solo en días hábiles. Llegan como notificación del celular o, si el asesor no la activó, por correo.</p>
    <div class="grid2">
      <label class="check"><input type="checkbox" name="remind_morning" value="1" <?= (int)$office['remind_morning'] ? 'checked' : '' ?>> Aviso de la mañana: qué le toca hoy</label>
      <label>Hora<select name="remind_morning_hour"><?php for ($i = 6; $i <= 12; $i++) echo '<option value="' . $i . '"' . ((int)$office['remind_morning_hour'] === $i ? ' selected' : '') . '>' . $i . ':00</option>'; ?></select></label>
      <label class="check"><input type="checkbox" name="remind_night" value="1" <?= (int)$office['remind_night'] ? 'checked' : '' ?>> Aviso de la noche: solo si aún no guardó su día</label>
      <label>Hora<select name="remind_night_hour"><?php for ($i = 17; $i <= 22; $i++) echo '<option value="' . $i . '"' . ((int)$office['remind_night_hour'] === $i ? ' selected' : '') . '>' . $i . ':00</option>'; ?></select></label>
    </div>
    <p class="small muted">Si se le olvida, a la mañana siguiente Ariadna le propone registrar el día anterior, hasta las <?= (int)setting('ayer_until_hour') ?>:00.</p>
    <h2>Sistema de contactos (opcional)</h2>
    <label class="check"><input type="checkbox" name="crm_enabled" value="1" <?= (int)($office['crm_enabled'] ?? 0) ? 'checked' : '' ?>> Mis asesores registran sus contactos en un sistema (CRM o bolsa inmobiliaria)</label>
    <label>¿Cómo se llama? <input name="crm_name" maxlength="60" value="<?= h($office['crm_name'] ?? 'CRM') ?>" placeholder="Ej. CRM, Wiggot, EasyBroker, bolsa inmobiliaria"></label>
    <p class="small muted">Si lo activas, cada día hábil tus asesores ven «Agrega tus contactos de hoy a tu [nombre]». Es opcional: no cuenta para su semáforo, su avance ni su evaluación.</p>
    <h2>Seguridad</h2>
    <label class="check"><input type="checkbox" name="pin_enabled" value="1" <?= (int)$office['pin_enabled'] ? 'checked' : '' ?>> Pedir a los asesores un PIN de 4 dígitos además de su enlace</label>
    <button class="btn btn-main">Guardar</button>
  </form>
</div>

<div class="card">
  <h2>Fechas específicas de capacitación</h2>
  <p class="small muted">Úsalas además del día fijo, o en lugar de él.</p>
  <?php if ($dates): ?>
    <ul>
    <?php foreach ($dates as $d): ?>
      <li><?= h(ucfirst(fecha_larga($d['tdate']))) ?>
        <form method="post" class="inline-form"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="del_date"><input type="hidden" name="date_id" value="<?= (int)$d['id'] ?>"><button class="btn btn-sm btn-ghost">Quitar</button></form></li>
    <?php endforeach; ?>
    </ul>
  <?php else: ?><p class="muted">No hay fechas próximas.</p><?php endif; ?>
  <form method="post" class="form grid2">
    <?= csrf_field() . $hidden ?><input type="hidden" name="action" value="add_date">
    <label>Nueva fecha<input type="date" name="tdate" required min="<?= h(office_today($office)) ?>"></label>
    <div style="align-self:end;margin-bottom:14px"><button class="btn">Agregar fecha</button></div>
  </form>
</div>
<?php if (in_array('residencial', office_programs($office), true)):
  $canNum = in_array($u['role'], ['admin', 'director', 'gerente'], true);
  $defA = (int)setting('arranque_llamadas'); $defM = (int)setting('goal_min_contactos_dia'); ?>
<div class="card" id="contactos">
  <h2>Contactos diarios · Ariadna</h2>
  <p class="small muted">Lo que les pides cada día a tus asesores de Ariadna. El programa pide <b><?= $defA ?></b> llamadas de arranque y un mínimo de <b><?= $defM ?></b> contactos al día. Tu oficina puede pedir <b>más</b>, pero no menos. Si lo dejas vacío, se usa el del programa.</p>
  <div class="box" style="margin:0 0 12px"><?= h(CONTACTS_RECOMMENDATION) ?> Para un asesor con experiencia que ya usó su lista de contactos, el director o el gerente pueden ajustar <b>su</b> meta, según su Mi Mapa, en su detalle.</div>
  <form method="post" class="form"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="contactos">
    <div class="grid2">
      <label>Llamadas de arranque (sus primeros <?= (int)setting('arranque_dias') ?> días hábiles)
        <input type="number" name="arranque_llamadas" min="<?= $defA ?>" max="200" inputmode="numeric" value="<?= h((string)($office['arranque_llamadas'] ?? '')) ?>" placeholder="<?= $defA ?> (el del programa)"<?= $canNum ? '' : ' disabled' ?>></label>
      <label>Mínimo de contactos al día (después del arranque)
        <input type="number" name="min_contactos" min="<?= $defM ?>" max="200" inputmode="numeric" value="<?= h((string)($office['min_contactos'] ?? '')) ?>" placeholder="<?= $defM ?> (el del programa)"<?= $canNum ? '' : ' disabled' ?>></label>
    </div>
    <label>Comisión promedio por lado (para Mi Mapa)
      <input type="text" name="comision_promedio" inputmode="numeric" value="<?= !empty($office['comision_promedio']) ? number_format((int)$office['comision_promedio'], 0, '.', ',') : '' ?>" placeholder="Ej. 30,000"<?= $canNum ? '' : ' disabled' ?>></label>
    <p class="small muted">Si la pones, tus asesores la ven ya escrita al llenar su Mi Mapa en Ariadna (la pueden cambiar). Si la dejas vacía, se la indica su Team Leader.</p>
    <p class="small muted">Hoy aplica: <b><?= office_base_num('arranque_llamadas', $office) ?></b> llamadas de arranque y un mínimo de <b><?= office_base_num('goal_min_contactos_dia', $office) ?></b> contactos al día. Si un asesor se pone una meta por debajo del mínimo, te aviso.</p>
    <?php if ($canNum): ?><button class="btn btn-main">Guardar</button><?php else: ?><p class="small muted">Lo cambian el director o el gerente.</p><?php endif; ?>
  </form>
</div>
<?php endif; ?>
<?php $tlsE = office_tls($office); if ($tlsE): ?>
<div class="card" id="equipos">
  <h2>Equipos</h2>
  <p class="small muted">Cada Team Leader tiene su equipo. El TL ve solo a sus asesores y recibe el reporte del viernes de su equipo; en el panel, todos ven la competencia de equipos. El nombre lo puede cambiar el TL, el gerente o el director.</p>
  <?php foreach ($tlsE as $t): $canName = $u['role'] !== 'team_leader' || (int)$t['id'] === (int)$u['id']; $nA = (int)val('SELECT COUNT(*) FROM advisors WHERE office_id = ? AND active = 1 AND tl_user_id = ?', [$office['id'], $t['id']]); ?>
    <div class="plan-act">
      <b><?= h(team_label($t)) ?></b> · <span class="muted">TL: <?= h($t['name']) ?> · <?= $nA ?> <?= $nA === 1 ? 'asesor' : 'asesores' ?></span>
      <?php if ($canName): ?>
      <form method="post" class="inline-form actions" style="margin-top:8px"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_name"><input type="hidden" name="user_id" value="<?= (int)$t['id'] ?>">
        <input name="team_name" maxlength="80" value="<?= h($t['team_name'] ?? '') ?>" placeholder="Ej. Los Tiburones" style="max-width:260px;min-height:38px;margin:0" aria-label="Nombre del equipo"><button class="btn btn-sm">Guardar nombre</button></form>
      <?php endif; ?>
    </div>
  <?php endforeach; ?>
  <?php if (in_array($u['role'], ['admin', 'director', 'gerente'], true) && count($tlsE) > 0):
    $advsE = all("SELECT id, name, program, tl_user_id FROM advisors WHERE office_id = ? AND active = 1 AND (decision IS NULL OR decision <> 'no_continua') ORDER BY name", [$office['id']]); ?>
    <h3 style="margin-top:20px">¿Con quién va cada asesor?</h3>
    <?php if (!$advsE): ?><p class="muted">Aún no hay asesores activos.</p><?php else: ?>
    <form method="post" class="form"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_assign">
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Asesor</th><th>Team Leader</th></tr></thead><tbody>
      <?php foreach ($advsE as $x): ?>
        <tr><td><?= h($x['name']) ?><?= count(office_programs($office)) > 1 ? ' <span class="prog-chip p-' . h($x['program']) . '">' . h(P($x['program'])['name']) . '</span>' : '' ?></td>
          <td><select name="tl[<?= (int)$x['id'] ?>]" style="margin:0"><option value="0">Sin equipo</option><?php foreach ($tlsE as $t): ?><option value="<?= (int)$t['id'] ?>" <?= (int)($x['tl_user_id'] ?? 0) === (int)$t['id'] ? 'selected' : '' ?>><?= h($t['name'] . ' · ' . team_label($t)) ?></option><?php endforeach; ?></select></td></tr>
      <?php endforeach; ?>
      </tbody></table></div>
      <button class="btn btn-main">Guardar equipos</button>
    </form>
    <?php endif; ?>
  <?php endif; ?>
</div>
<?php endif; ?>
<?php if ($canTeam): ?>
<div class="card" id="equipo">
  <h2>Equipo de la oficina</h2>
  <p class="small muted">El director da de alta, desactiva y borra a gerentes y team leaders; el gerente, a team leaders. Para quitar a alguien, primero se desactiva (ya no puede entrar) y después, si no va a regresar, se borra. Para cambiar el correo de alguien, escríbele a Oscar.</p>
  <?php foreach ($team as $x): $can = can_manage_user($u, $x); ?>
    <div class="plan-act">
      <b><?= h($x['name']) ?></b> · <?= h(ROLE_LABELS[$x['role']] ?? $x['role']) ?> · <span class="muted"><?= h($x['email']) ?></span>
      <?= !(int)$x['active'] ? ' · <b style="color:var(--red)">Inactivo</b>' : '' ?>
      <?php if ((int)$x['id'] === (int)$u['id']): ?><span class="muted small"> · eres tú</span><?php endif; ?>
      <?php if ($can): ?>
      <div class="actions" style="margin-top:8px">
        <?php if ((int)$x['active']): ?>
        <form method="post" class="inline-form" data-confirm="¿Crear una contraseña nueva para <?= h($x['name']) ?>? La anterior deja de funcionar."><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_reset"><input type="hidden" name="user_id" value="<?= (int)$x['id'] ?>">
          <button class="btn btn-sm btn-ghost">Restablecer contraseña</button></form>
        <?php endif; ?>
        <form method="post" class="inline-form" data-confirm="<?= (int)$x['active'] ? '¿Desactivar a ' . h($x['name']) . '? Ya no podrá entrar.' : '¿Activar otra vez a ' . h($x['name']) . '?' ?>"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_toggle"><input type="hidden" name="user_id" value="<?= (int)$x['id'] ?>">
          <button class="btn btn-sm <?= (int)$x['active'] ? 'btn-danger' : 'btn-ghost' ?>"><?= (int)$x['active'] ? 'Desactivar' : 'Activar' ?></button></form>
        <?php if (!(int)$x['active']): ?>
        <form method="post" class="inline-form" data-confirm="¿Borrar para siempre a <?= h($x['name']) ?>? No se puede deshacer."><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_delete"><input type="hidden" name="user_id" value="<?= (int)$x['id'] ?>">
          <button class="btn btn-sm btn-danger">Borrar</button></form>
        <?php endif; ?>
      </div>
      <?php endif; ?>
    </div>
  <?php endforeach; ?>
  <?php $roles = array_values(array_filter(['gerente', 'team_leader'], fn($r) => can_manage_user($u, ['id' => 0, 'role' => $r, 'office_id' => $office['id']]))); ?>
  <?php if ($roles): ?>
  <h3 style="margin-top:20px">Agregar persona</h3>
  <form method="post" class="form"><?= csrf_field() . $hidden ?><input type="hidden" name="action" value="team_add">
    <div class="grid2">
      <label>Nombre completo<input name="name" required maxlength="150"></label>
      <label>Correo<input type="email" name="email" required autocapitalize="none"></label>
    </div>
    <label>Puesto<select name="role"><?php foreach ($roles as $r): ?><option value="<?= $r ?>"><?= h(ROLE_LABELS[$r]) ?></option><?php endforeach; ?></select></label>
    <p class="small muted">Al guardar te muestro su contraseña para que se la mandes. La puede cambiar en «Mi cuenta».</p>
    <button class="btn btn-main">Dar de alta</button>
  </form>
  <?php endif; ?>
</div>
<?php endif; ?>
<?php page_end();

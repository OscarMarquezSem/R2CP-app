<?php
/**
 * ARIADNA · Panel de la oficina (director, gerente, team leader).
 */
declare(strict_types=1);
require __DIR__ . '/inc/app.php';

enforce_https();
$u = require_user();
$office = panel_office($u);
$qs = office_qs($office);
$amp = $qs ? '&' . $qs : '';

// Alta de asesor
if ($_SERVER['REQUEST_METHOD'] === 'POST' && post('action') === 'add') {
    csrf_check();
    $name = post('name'); $phone = post('phone'); $email = mb_strtolower(post('email'));
    $start = post('start_date') ?: office_today($office);
    $err = '';
    $posW = (int)post('pos_week'); $posD = (int)post('pos_day');
    $progAlta = in_array(post('program'), office_programs($office), true) ? post('program') : office_programs($office)[0];
    if ($posW > 1 || $posD > 1) {   // ya iba en el curso: calculo su fecha de inicio para que hoy le toque esa semana y ese día
        $posW = max(1, min(prog_weeks($progAlta), $posW)); $posD = max(1, min(PLAN_DAYS_PER_WEEK, $posD));
        $start = start_for_position($office, $progAlta, $posW, $posD) ?? '';
        if ($start === '') $err = 'Hoy es día de descanso en tu oficina. Dalo de alta el siguiente día hábil, o escribe su fecha de inicio a mano.';
    }
    if ($name === '') $err = 'Escribe el nombre del asesor.';
    elseif (strlen(preg_replace('/\D/', '', $phone)) < 10) $err = 'Escribe un celular de 10 dígitos.';
    elseif ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $err = 'El correo no es válido.';
    elseif (!$err && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $start)) $err = 'La fecha de inicio no es válida.';
    if ($err) { flash($err, 'err'); redirect('oficina.php' . ($qs ? '?' . $qs : '') . '#alta'); }
    $prog = in_array(post('program'), office_programs($office), true) ? post('program') : office_programs($office)[0];
    // Su TL: el director o el gerente lo eligen; si lo da de alta un TL, queda en su equipo.
    $tlAlta = $u['role'] === 'team_leader' ? (int)$u['id'] : ((int)post('tl_user_id') ?: null);
    $id = create_advisor($office, $name, $phone, $email ?: null, $start, $prog, $tlAlta);
    flash('Listo, diste de alta a ' . $name . ($posW > 1 || $posD > 1 ? '. Hoy le toca la Semana ' . $posW . ', Día ' . $posD . ' (su fecha de inicio quedó el ' . fecha_larga($start) . '); lo anterior no le cuenta como falta' : '') . '. Ahora envíale su enlace por WhatsApp.');
    redirect('asesor.php?id=' . $id . $amp);
}

$officeRows = office_advisors_stats($office);
$rowsAll = rows_for_user($officeRows, $u);   // el TL ve solo a su equipo
$isTL = $u['role'] === 'team_leader';
$tlsOffice = office_tls($office);
$lastWeek = ($_GET['semana'] ?? '') === 'pasada';
// Pestañas Todos · Ariadna · Edalo (solo si la oficina tiene los dos programas)
$progs = office_programs($office);
$multi = count($progs) > 1;
$tab = $multi && in_array($_GET['p'] ?? '', $progs, true) ? $_GET['p'] : ($multi ? 'todos' : $progs[0]);
$rows = $tab === 'todos' ? $rowsAll : array_values(array_filter($rowsAll, fn($r) => advisor_program($r['adv']) === $tab));
$tabUrl = fn(string $p) => 'oficina.php?' . ltrim(($qs ? $qs . '&' : '') . 'p=' . $p, '&');
$counts = ['verde' => 0, 'amarillo' => 0, 'rojo' => 0];
$inProgram = 0;
foreach ($rows as $r) { $counts[$r['stats']['status']['color']]++; if (!$r['stats']['finished']) $inProgram++; }
$noTraining = advisors_without_training($office);
$reminder = daily_reminder_text($office, $u);
$attention = array_values(array_filter($rows, fn($r) => $r['stats']['status']['action'] !== ''));
$unscheduled = office_unscheduled($office, $rows);
$waReport = weekly_report_text($office, $rowsAll);

page_start('Asesores', ['nav' => $u, 'office' => $office, 'active' => 'oficina', 'wide' => true]);
?>
<div class="page-head">
  <div><span class="eyebrow">Panel de la oficina</span><h1>Tus asesores</h1></div>
  <div class="actions">
    <button class="btn" type="button" data-copy="recordatorio">Copiar recordatorio del día</button>
    <button class="btn" type="button" data-copy="reporteWa">Copiar reporte para WhatsApp</button>
    <a class="btn btn-main" href="#alta">+ Alta de asesor</a>
  </div>
</div>

<?php if ($unscheduled): ?>
  <div class="box warn"><b><?= count($unscheduled) ?> <?= count($unscheduled) === 1 ? 'tema de oficina sin fecha' : 'temas de oficina sin fecha' ?></b> que tus asesores ya necesitan:
    <?= h(implode(' · ', array_map(fn($n) => $n['activity']['title'] . ' (' . implode(', ', $n['names']) . ')', $unscheduled))) ?>.
    <a href="sesiones.php<?= $qs ? '?' . $qs : '' ?>">Prográmalos aquí</a>.</div>
<?php endif; ?>
<?php if ($noTraining > 0): ?>
  <div class="box warn">Tienes <b><?= $noTraining ?></b> <?= $noTraining === 1 ? 'asesor nuevo' : 'asesores nuevos' ?> sin día de capacitación interna.
    <a href="config_oficina.php<?= $qs ? '?' . $qs : '' ?>">Prográmala aquí</a>.</div>
<?php endif; ?>

<?php if ($multi): ?>
<nav class="prog-tabs" aria-label="Programa">
  <a class="<?= $tab === 'todos' ? 'on' : '' ?>" href="<?= h($tabUrl('todos')) ?>">Todos · <?= count($rowsAll) ?></a>
  <?php foreach ($progs as $pk): $n = count(array_filter($rowsAll, fn($r) => advisor_program($r['adv']) === $pk)); ?>
    <a class="<?= $tab === $pk ? 'on' : '' ?>" href="<?= h($tabUrl($pk)) ?>"><?= h(P($pk)['name'] . ' · ' . P($pk)['area'] . ' · ' . $n) ?></a>
  <?php endforeach; ?>
</nav>
<?php endif; ?>
<div class="summary">
  <div class="kpi"><span class="kpi-v"><?= $inProgram ?></span><span class="kpi-l">En el programa</span></div>
  <div class="kpi"><span class="kpi-v"><?= $counts['verde'] ?></span><span class="kpi-l"><?= status_badge('verde') ?></span></div>
  <div class="kpi"><span class="kpi-v"><?= $counts['amarillo'] ?></span><span class="kpi-l"><?= status_badge('amarillo') ?></span></div>
  <div class="kpi"><span class="kpi-v"><?= $counts['rojo'] ?></span><span class="kpi-l"><?= status_badge('rojo') ?></span></div>
</div>

<?php
// Competencia de equipos (solo si el programa tiene 2 equipos o más)
[$cFrom, $cTo] = competition_range($office, $lastWeek);
$compProgs = $tab === 'todos' ? $progs : [$tab];
foreach ($compProgs as $cp) {
    $comp = team_competition($office, $officeRows, $cp, $cFrom, $cTo);
    if ($comp['real'] < 2) continue;
    $myTeam = $isTL ? (int)$u['id'] : 0;
    $weekUrl = fn(bool $past) => 'oficina.php?' . ltrim(($qs ? $qs . '&' : '') . ($tab !== 'todos' ? 'p=' . $tab . '&' : '') . ($past ? 'semana=pasada' : ''), '&');
    echo '<div class="card comp"><div class="comp-head"><div><span class="eyebrow">Competencia de equipos' . ($multi ? ' · ' . h(P($cp)['name']) : '') . '</span>'
        . '<h2 style="margin:2px 0 0">' . ($lastWeek ? 'La semana pasada' : 'Esta semana') . '</h2><p class="small muted" style="margin:0">' . h(fecha_corta($cFrom)) . ' al ' . h(fecha_corta($cTo)) . ' · total del equipo y promedio por asesor</p></div>'
        . '<div class="tabs" style="margin:0"><a class="' . (!$lastWeek ? 'on' : '') . '" href="' . h($weekUrl(false)) . '">Esta semana</a><a class="' . ($lastWeek ? 'on' : '') . '" href="' . h($weekUrl(true)) . '">Semana pasada</a></div></div>';
    echo competition_table_html($comp, $myTeam, false) . '</div>';
}
prog_set($tab === 'todos' ? $progs[0] : $tab);
?>
<?php $tlToday = [];
foreach ($rows as $r) {
    $ctx = $r['stats']['ctx'];
    if (!$ctx || $r['adv']['decision'] === 'no_continua') continue;
    prog_set(advisor_program($r['adv']));   // cada asesor con el plan de su programa
    foreach (day_items($ctx, ['office' => $office, 'sessions' => $r['stats']['sessions'], 'done_elsewhere' => $ctx['type'] === 'catchup' ? done_keys($r['stats']['logs'], $r['stats']['today']) : []]) as $it) {
        if ($it['kind'] !== 'tl') continue;
        $retoLink = null;
        foreach ($r['stats']['retos']['list'] as $rv) {
            if ((int)$rv['activity']['week_no'] !== (int)$it['week'] || (int)$rv['activity']['day_no'] !== (int)$it['day']) continue;
            $link = 'reto.php?id=' . (int)$r['adv']['id'] . '&a=' . (int)$rv['activity']['id'] . $amp;
            if (!$rv['row'] && !$retoLink) $retoLink = $link;   // con dos videos el mismo día: primero el que falta
            if (!$retoLink) $retoLink = $link;
        }
        if (mb_stripos($it['title'], 'Reto') !== 0) $retoLink = null;   // solo las citas de Reto llevan el botón
        $tlToday[] = [$r['adv'], $it, $retoLink];
    }
}
prog_set($tab === 'industrial' ? 'industrial' : 'residencial');
if ($tlToday): ?>
  <div class="card">
    <h2>Hoy vienen a la oficina con su Team Leader</h2>
    <ul class="attn">
      <?php foreach ($tlToday as [$x, $it, $retoLink]): ?>
        <li><?php if ($multi): ?><span class="prog-chip p-<?= h(advisor_program($x)) ?>"><?= h(P(advisor_program($x))['name']) ?></span> <?php endif; ?><a href="asesor.php?id=<?= (int)$x['id'] . $amp ?>"><b><?= h($x['name']) ?></b></a> · <?= h($it['title']) ?><?= $it['origin'] ? ' <span class="small muted">(' . h(mb_strtolower($it['origin'])) . ')</span>' : '' ?>
          <?php if ($retoLink): ?> <a class="btn btn-sm btn-main" href="<?= h($retoLink) ?>">Aplicar Reto</a><?php endif; ?></li>
      <?php endforeach; ?>
    </ul>
  </div>
<?php endif; ?>

<?php if ($attention): ?>
  <div class="card">
    <h2><?= $tab === 'todos' ? 'Te sugiero atender hoy a' : h(P($tab)['name']) . ' te sugiere atender hoy a' ?></h2>
    <ul class="attn">
      <?php foreach ($attention as $r): ?>
        <li><?= status_badge($r['stats']['status']['color']) ?> <a href="asesor.php?id=<?= (int)$r['adv']['id'] . $amp ?>"><?= h($r['stats']['status']['action']) ?></a></li>
      <?php endforeach; ?>
    </ul>
  </div>
<?php endif; ?>

<div class="tbl-wrap">
<table class="tbl responsive">
  <thead><tr>
    <th>Asesor</th><?php if ($tab === 'todos'): ?><th>Programa</th><?php endif; ?><th>Semáforo</th><th>Semana</th><th>Actividades</th>
    <th>Citas con TL</th><th>Retos</th>
    <?php if ($tab === 'residencial'): ?><th>Contactos</th><th>Citas</th><th>Captaciones</th><?php elseif ($tab === 'industrial'): ?><th>Llamadas</th><th>Recorridos</th><th>Leads</th><th>Captación</th><?php endif; ?>
    <th>Último registro</th><th></th>
  </tr></thead>
  <tbody>
  <?php if (!$rows): ?><tr><td colspan="12" class="muted">Aún no tienes asesores. Da de alta al primero abajo.</td></tr><?php endif; ?>
  <?php foreach ($rows as $r): $a = $r['adv']; $s = $r['stats']; $st = $s['status']; ?>
    <tr>
      <td class="first"><a href="asesor.php?id=<?= (int)$a['id'] . $amp ?>"><b><?= h($a['name']) ?></b></a>
        <?php if (!$isTL && count($tlsOffice) > 1): $tlOf = array_values(array_filter($tlsOffice, fn($t) => (int)$t['id'] === (int)($a['tl_user_id'] ?? 0)))[0] ?? null; ?><span class="small muted" style="display:block"><?= h($tlOf ? team_label($tlOf) : 'Sin equipo') ?></span><?php endif; ?>
        <?php if ($st['action']): ?><span class="action-hint"><?= h($st['action']) ?></span><?php endif; ?>
        <?php if ($a['decision'] === 'no_continua'): ?><span class="action-hint">No continúa en el programa</span><?php endif; ?></td>
      <?php if ($tab === 'todos'): ?><td data-l="Programa"><span class="prog-chip p-<?= h(advisor_program($a)) ?>"><?= h(P(advisor_program($a))['name']) ?></span></td><?php endif; ?>
      <td data-l="Semáforo"><?= status_badge($st['color'], $st['reason']) ?></td>
      <td data-l="Semana"><?= !$s['started'] ? 'Inicia ' . h(fecha_corta($a['start_date'])) : ($s['finished'] ? 'Terminó' : 'S' . (int)$s['week'] . (!empty($s['ctx']['repeat']) ? ' (repite)' : '') . ' · ' . h($s['ctx'] ? ctx_label($s['ctx']) : '')) ?></td>
      <td data-l="Actividades" class="n"><?= (int)$s['pct'] ?>%</td>
      <td data-l="Citas con TL" class="n"><?= $s['tl']['due'] ? (int)$s['tl']['done'] . ' de ' . (int)$s['tl']['due'] : '—' ?></td>
      <td data-l="Retos" class="n"><?= $s['retos']['due'] ? h(reto_points_label($s['retos']['points'])) . ' de ' . (int)$s['retos']['due'] : '—' ?></td>
      <?php if ($tab === 'residencial'): ?>
      <td data-l="Contactos" class="n"><?= (int)$s['totals']['contactos'] ?></td>
      <td data-l="Citas" class="n"><?= (int)$s['totals']['citas'] ?></td>
      <td data-l="Captaciones" class="n"><?= (int)$s['totals']['captaciones'] ?></td>
      <?php elseif ($tab === 'industrial'): ?>
      <td data-l="Llamadas" class="n"><?= (int)$s['totals']['llamadas'] ?></td>
      <td data-l="Recorridos" class="n"><?= (int)$s['totals']['recorridos'] ?></td>
      <td data-l="Leads" class="n"><?= (int)$s['totals']['leads'] ?></td>
      <td data-l="Captación" class="n"><?= (int)$a['ind_cap_done'] ? 'Sí' : '—' ?></td>
      <?php endif; ?>
      <td data-l="Último registro"><?= h(fecha_corta($s['last_log'])) ?></td>
      <td data-l=""><a class="btn btn-sm btn-wa" href="<?= h(wa_link($a, $office)) ?>" target="_blank" rel="noopener">WhatsApp</a></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>

<?php $inactive = all('SELECT id, name, tl_user_id FROM advisors WHERE office_id = ? AND active = 0 ORDER BY name', [$office['id']]);
$inactive = array_values(array_filter($inactive, fn($x) => user_sees_advisor($u, $x)));
if ($inactive): ?>
  <p class="small muted">Dados de baja: <?php foreach ($inactive as $i => $x) echo ($i ? ', ' : '') . '<a href="asesor.php?id=' . (int)$x['id'] . $amp . '">' . h($x['name']) . '</a>'; ?></p>
<?php endif; ?>

<div class="cols">
  <div class="card" id="alta">
    <h2>Alta de asesor</h2>
    <form method="post" class="form">
      <?= csrf_field() ?><input type="hidden" name="action" value="add">
      <?php if (is_admin($u)): ?><input type="hidden" name="office" value="<?= (int)$office['id'] ?>"><?php endif; ?>
      <?php if (count(office_programs($office)) > 1): ?>
      <fieldset class="progs"><legend><b>Programa</b></legend>
        <?php foreach (office_programs($office) as $i => $pk): ?>
          <label class="check"><input type="radio" name="program" value="<?= h($pk) ?>" <?= $i === 0 ? 'checked' : '' ?> required> <span><b><?= h(P($pk)['name']) ?></b> · <?= h(P($pk)['area']) ?></span></label>
        <?php endforeach; ?>
      </fieldset>
      <?php else: ?><input type="hidden" name="program" value="<?= h(office_programs($office)[0]) ?>"><?php endif; ?>
      <label>Nombre completo<input name="name" required maxlength="150"></label>
      <label>Celular (10 dígitos)<input type="tel" name="phone" required inputmode="tel" placeholder="998 123 4567"></label>
      <label>Correo (opcional)<input type="email" name="email"></label>
      <?php if (!$isTL && $tlsOffice): ?>
      <label>Team Leader<select name="tl_user_id"><?php if (count($tlsOffice) > 1): ?><option value="">Sin equipo por ahora</option><?php endif; ?><?php foreach ($tlsOffice as $t): ?><option value="<?= (int)$t['id'] ?>"><?= h($t['name'] . ' · ' . team_label($t)) ?></option><?php endforeach; ?></select></label>
      <?php endif; ?>
      <label>Fecha de inicio<input type="date" name="start_date" value="<?= h(office_today($office)) ?>"></label>
      <details class="ya-iba"><summary class="small"><b>¿Ya iba en el curso antes de darlo de alta?</b></summary>
        <p class="small muted">Elige qué le toca <b>hoy</b> y calculo su fecha de inicio. Lo anterior a hoy no le cuenta como falta ni le pone el semáforo en rojo, y no se le asigna capacitación interna si ya llevaba una semana o más.</p>
        <div class="grid2">
          <label>Hoy le toca la semana<select name="pos_week"><?php for ($i = 1; $i <= 5; $i++) echo '<option value="' . $i . '">Semana ' . $i . '</option>'; ?></select></label>
          <label>Día<select name="pos_day"><?php for ($i = 1; $i <= PLAN_DAYS_PER_WEEK; $i++) echo '<option value="' . $i . '">Día ' . $i . '</option>'; ?></select></label>
        </div>
      </details>
      <button class="btn btn-main">Dar de alta</button>
    </form>
  </div>
  <div class="card">
    <h2>Recordatorio del día</h2>
    <p class="small muted">Cópialo y pégalo en el grupo de WhatsApp de la oficina. Los asesores en descanso no aparecen.</p>
    <textarea id="recordatorio" class="copyarea" readonly><?= h($reminder) ?></textarea>
    <p><button class="btn" type="button" data-copy="recordatorio">Copiar recordatorio</button></p>
    <h2>Reporte para WhatsApp</h2>
    <p class="small muted">El mismo resumen del correo del viernes, en texto, para mandarlo a tu Team Leader o a tu gerente.</p>
    <textarea id="reporteWa" class="copyarea" readonly><?= h($waReport) ?></textarea>
    <p><button class="btn" type="button" data-copy="reporteWa">Copiar reporte</button></p>
  </div>
</div>
<?php page_end();

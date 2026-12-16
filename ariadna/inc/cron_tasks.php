<?php
/**
 * ARIADNA · Tareas programadas (cron de Hostinger, cada hora):
 *  - Semáforo y cierres de semana; alerta inmediata cuando un asesor pasa a rojo.
 *  - Correo de punto de control al cerrar la Semana 3.
 *  - Aviso de la mañana (qué le toca hoy) y aviso de la noche (solo si no ha registrado),
 *    por notificación del celular y, si no la tiene, por correo. Nunca en días de descanso.
 *  - Aviso al director de temas de oficina sin fecha que sus asesores ya necesitan.
 *  - Reporte semanal (viernes 6 pm, configurable).
 */
declare(strict_types=1);

function run_cron(bool $verbose = false): array
{
    $log = [];
    $say = function (string $m) use (&$log, $verbose) { $log[] = $m; if ($verbose) echo $m, PHP_EOL; };
    foreach (all('SELECT * FROM offices WHERE active = 1') as $office) {
        foreach (all('SELECT * FROM advisors WHERE office_id = ? AND active = 1', [$office['id']]) as $adv) {
            try { cron_advisor($adv, $office, $say); }
            catch (Throwable $e) { $say('Error con asesor ' . $adv['id'] . ': ' . $e->getMessage()); }
        }
        try { cron_unscheduled_sessions($office, $say); } catch (Throwable $e) { $say('Error en sesiones de ' . $office['name'] . ': ' . $e->getMessage()); }
        try { cron_weekly_report($office, $say); } catch (Throwable $e) { $say('Error en reporte de ' . $office['name'] . ': ' . $e->getMessage()); }
    }
    set_setting('last_cron_run', date('Y-m-d H:i:s'));
    return $log;
}

function cron_advisor(array $adv, array $office, callable $say): void
{
    if ($adv['decision'] === 'no_continua') return;
    $s = advisor_stats($adv, $office);
    if (!$s['started']) return;
    $st = $s['status'];

    if ($s['closed_weeks'] > (int)$adv['closed_weeks']) {
        for ($w = (int)$adv['closed_weeks'] + 1; $w <= $s['closed_weeks']; $w++) {
            if ($w === 3 && $s['pre_weeks'] < 3) {
                send_checkpoint_email($adv, $office, $s);
                notice_once('cp_pendiente:' . $adv['id'] . ':' . $s['today']);   // el recordatorio diario empieza mañana
                $say("Punto de control enviado: {$adv['name']}");
            }
        }
        q('UPDATE advisors SET closed_weeks = ? WHERE id = ?', [$s['closed_weeks'], $adv['id']]);
    } elseif ($s['closed_weeks'] >= 3 && $s['pre_weeks'] < 3 && !$s['finished'] && in_array($adv['decision'] ?? null, [null, '', 'pendiente'], true)
        && (int)office_now($office)->format('G') >= 9 && notice_once('cp_pendiente:' . $adv['id'] . ':' . $s['today'])) {
        send_checkpoint_reminder($adv, $office, $s);
        $say("Recordatorio de punto de control: {$adv['name']}");
    }
    // Edalo: aviso a la oficina cuando el asesor repite la Semana 2 y si al terminar la repetición tampoco cumple.
    $f = $s['filtro'] ?? null;
    if ($f && $f['repeating'] && notice_once('filtro_repite:' . $adv['id'])) { send_filtro_email($adv, $office, $s, false); $say("Aviso de filtro (repite S2): {$adv['name']}"); }
    if ($f && $f['failed'] && notice_once('filtro_falla:' . $adv['id'])) { send_filtro_email($adv, $office, $s, true); $say("Aviso de filtro (no cumplió): {$adv['name']}"); }
    if ($st['color'] === 'rojo' && $adv['status_color'] !== 'rojo') { send_red_alert($adv, $office, $s); $say("Alerta roja enviada: {$adv['name']}"); }
    if ($st['color'] !== $adv['status_color'] || $st['reason'] !== $adv['status_reason']) {
        q('UPDATE advisors SET status_color = ?, status_reason = ? WHERE id = ?', [$st['color'], $st['reason'], $adv['id']]);
    }

    // Avisos al asesor (nunca en descanso)
    if (setting('reminder_enabled') !== '1' || $s['finished'] || !$adv['consent_at']) return;
    $ctx = $s['ctx'];
    if (!$ctx || $ctx['type'] === 'rest') return;
    $hour = (int)office_now($office)->format('G');
    $today = $s['today'];
    $logged = isset($s['logs'][$today]);
    if ((int)$office['remind_morning'] === 1 && $hour >= (int)$office['remind_morning_hour'] && $hour < (int)$office['remind_morning_hour'] + 3
        && $adv['last_morning_reminder'] !== $today && !$logged) {
        q('UPDATE advisors SET last_morning_reminder = ? WHERE id = ?', [$today, $adv['id']]);
        $how = send_morning_reminder($adv, $office, $s);
        $say("Aviso de la mañana ($how): {$adv['name']}");
    }
    if ((int)$office['remind_night'] === 1 && $hour >= (int)$office['remind_night_hour']
        && $adv['last_night_reminder'] !== $today && !$logged) {
        q('UPDATE advisors SET last_night_reminder = ? WHERE id = ?', [$today, $adv['id']]);
        $how = send_night_reminder($adv, $office);
        $say("Aviso de la noche ($how): {$adv['name']}");
    }
}

function panel_link(array $office, ?int $advisorId = null): string
{
    return $advisorId ? base_url('asesor.php?id=' . $advisorId) : base_url('oficina.php');
}

/** Notificación al celular; si no tiene, correo. Regresa por dónde salió. */
function notify_advisor(array $adv, array $office, string $title, string $body, string $emailTitle, string $emailHtml, string $kind): string
{
    $url = advisor_link($adv);
    if (push_to_advisor((int)$adv['id'], $title, $body, $url) > 0) return 'celular';
    if ($adv['email']) {
        send_mail([$adv['email']], P()['name'] . ' · ' . $emailTitle, email_wrap($emailTitle, $emailHtml), [], $kind, (int)$office['id'], (int)$adv['id']);
        return 'correo';
    }
    return 'sin medio';
}

function send_morning_reminder(array $adv, array $office, array $s): string
{
    $items = day_items($s['ctx'], ['office' => $office, 'sessions' => $s['sessions'], 'goal_contactos' => goal_for($s['goals'], $s['ctx']['week'], 'contactos')]);
    $name = first_name($adv['name']);
    $head = headline_activity($items);
    $afterT = $s['ctx']['type'] === 'plan' && after_training($s['schedule'], $s['ctx']['date']);
    $body = "Buen día, $name. Hoy te toca: $head. " . ($afterT ? 'Ayer fue tu capacitación interna, por eso hoy sigues con el ' . ctx_label($s['ctx']) . ' de tu plan. ' : '') . T('mail_first');
    $list = '';
    foreach ($items as $it) {
        $extra = $it['session'] ? ' (' . time_label($it['session']['stime']) . ')' : '';
        $txt = $it['pending_session'] ? 'Pide a tu oficina tu sesión de: ' . $it['title'] : (kind_prefix($it['kind']) . $it['title'] . $extra);
        $list .= '<li>' . h($txt) . '</li>';
    }
    $html = '<p>Buen día, ' . h($name) . '. Soy ' . h(P()['name']) . '. Hoy es tu Semana ' . (int)$s['ctx']['week'] . ' · ' . h(ctx_label($s['ctx'])) . ' y esto te toca:</p>' . ($afterT ? '<p>Ayer fue tu capacitación interna, por eso hoy sigues con el ' . h(ctx_label($s['ctx'])) . ' de tu plan. No te atrasaste.</p>' : '') . '<ul>' . $list . '</ul>'
        . '<p>Cuando termines, cuéntame cómo te fue (menos de 2 minutos):</p>' . email_button(advisor_link($adv), 'Abrir mi día')
        . '<p>' . h(T('mail_sign')) . '<br>— ' . h(P()['name']) . ', tu Team Leader del ' . h(P()['course']) . '</p>';
    return notify_advisor($adv, $office, P()['name'] . ' · Tu día de hoy', $body, 'Tu día de hoy', $html, 'recordatorio');
}

function send_night_reminder(array $adv, array $office): string
{
    $name = first_name($adv['name']);
    $body = "$name, todavía no me cuentas cómo te fue hoy. Te toma menos de 2 minutos. " . T('mail_sign');
    $html = '<p>' . h($body) . '</p>' . email_button(advisor_link($adv), 'Abrir mi día') . '<p>— ' . h(P()['name']) . '</p>';
    return notify_advisor($adv, $office, P()['name'], $body, 'Todavía no me cuentas cómo te fue', $html, 'aviso_noche');
}

function email_button(string $url, string $label): string
{
    return '<p><a href="' . h($url) . '" style="display:inline-block;background:#C75D3A;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">' . h($label) . '</a></p>';
}

/** Totales del asesor en una línea, con los números de su programa. */
function results_line(array $t): string
{
    $out = [];
    $short = ['contactos' => 'Contactos', 'tratos' => 'Tratos', 'analizadas' => 'Analizadas', 'promovidas' => 'Promovidas', 'citas' => 'Citas',
        'captaciones' => 'Captaciones', 'llamadas' => 'Llamadas', 'recorridos' => 'Recorridos', 'fichas' => 'Fichas', 'cadenas' => 'Cadenas',
        'leads' => 'Leads', 'piezas' => 'Piezas'];
    foreach (result_fields() as $k => $label) $out[] = ($short[$k] ?? $label) . ' ' . (int)($t[$k] ?? 0);
    return implode(' · ', $out);
}

function director_name(int $officeId): string
{
    $n = val("SELECT name FROM users WHERE office_id = ? AND role = 'director' AND active = 1 ORDER BY id LIMIT 1", [$officeId]);
    return $n ? first_name((string)$n) : 'Hola';
}

function send_red_alert(array $adv, array $office, array $s): void
{
    $html = '<p>' . h(director_name((int)$office['id'])) . ', te aviso que <b>' . h($adv['name']) . '</b> (' . h($office['name']) . ') pasó a ' . email_dot('rojo') . '.</p>'
        . '<p><b>Motivo:</b> ' . h($s['status']['reason']) . '</p><p><b>Te sugiero:</b> ' . h($s['status']['action']) . '</p>'
        . '<p>Semana ' . (int)$s['week'] . ' · Actividades cumplidas: ' . $s['pct'] . '% · ' . h(results_line($s['totals'])) . '</p>'
        . '<p><a href="' . h(panel_link($office, (int)$adv['id'])) . '" style="color:#C75D3A;font-weight:bold">Ver su detalle</a></p><p>— ' . h(P()['name']) . '</p>';
    send_mail(advisor_staff_recipients($office, $adv, ['director']), P()['name'] . ' · ' . $adv['name'] . ' pasó a rojo',
        email_wrap('Alerta: asesor en rojo', $html), admin_recipients(), 'alerta_rojo', (int)$office['id'], (int)$adv['id']);
}

function send_low_goals_alert(array $adv, array $office, int $week, array $low): void
{
    $rows = '';
    foreach ($low as [$f, $label, $val, $min]) {
        $rows .= '<tr style="border-bottom:1px solid #E6DECB"><td style="padding:8px">' . h($label) . '</td><td style="padding:8px;color:#A94B2C;font-weight:bold">' . $val . '</td><td style="padding:8px">' . $min . '</td></tr>';
    }
    $html = '<p>' . h(director_name((int)$office['id'])) . ', te aviso que <b>' . h($adv['name']) . '</b> (Semana ' . $week . ') se puso metas por debajo del mínimo del programa. Se lo hice notar y decidió dejarlas así.</p>'
        . '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px"><tr style="background:#F1EBDC;text-align:left"><th style="padding:8px">Meta</th><th style="padding:8px">Su meta</th><th style="padding:8px">Mínimo del programa</th></tr>' . $rows . '</table>'
        . '<p><b>Te sugiero:</b> hablar con él o ella hoy. Con estas metas es difícil que su arranque sea rentable; vale la pena revisar juntos su Mi Mapa y su compromiso con el curso.</p>'
        . '<p><a href="' . h(panel_link($office, (int)$adv['id'])) . '" style="color:#C75D3A;font-weight:bold">Ver su detalle</a></p><p>— ' . h(P()['name']) . '</p>';
    send_mail(advisor_staff_recipients($office, $adv, ['director']), P()['name'] . ' · ' . $adv['name'] . ' se puso metas por debajo del mínimo',
        email_wrap('Metas por debajo del mínimo', $html), admin_recipients(), 'metas_bajas', (int)$office['id'], (int)$adv['id']);
}

function send_checkpoint_email(array $adv, array $office, array $s): void
{
    $cp = checkpoint($adv, $s, $office);
    $html = '<p>Hola, ' . h(director_name((int)$office['id'])) . '. ' . h($adv['name']) . ' cerró su Semana 3. Te comparto su punto de control para que decidas si continúa en el curso.</p>'
        . '<p style="font-size:18px"><b>Resultado: ' . ($cp['pass'] ? '<span style="color:#2E8B57">Cumple</span>' : '<span style="color:#C0392B">No cumple</span>') . '</b></p><ul>';
    foreach ($cp['checks'] as [$l, $ok]) $html .= '<li>' . ($ok ? '✅' : '❌') . ' ' . h($l) . '</li>';
    $html .= '</ul><table cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:14px;width:100%"><tr style="background:#F1EBDC"><th align="left">Criterio</th><th>Resultado</th><th>Puntos</th></tr>';
    foreach ($s['evaluation']['rows'] as $r) {
        $html .= '<tr style="border-bottom:1px solid #E6DECB"><td>' . h($r['label']) . '</td><td align="center">' . h((string)$r['result'])
            . '</td><td align="center">' . h(rtrim(rtrim(number_format($r['pts'], 1), '0'), '.')) . ' / ' . (int)$r['max'] . '</td></tr>';
    }
    $html .= '<tr><td colspan="2"><b>Total</b></td><td align="center"><b>' . (int)$s['evaluation']['total'] . ' / 100</b></td></tr></table>'
        . '<p>' . h($s['evaluation']['level_text']) . '</p>'
        . '<p><a href="' . h(panel_link($office, (int)$adv['id'])) . '" style="color:#C75D3A;font-weight:bold">Registrar la decisión</a></p><p>— ' . h(P()['name']) . '</p>';
    send_mail(advisor_staff_recipients($office, $adv), P()['name'] . ' · Punto de control de ' . $adv['name'] . ': ' . ($cp['pass'] ? 'cumple' : 'no cumple'),
        email_wrap('Punto de control · Semana 3', $html), admin_recipients(), 'punto_control', (int)$office['id'], (int)$adv['id']);
}

/** Edalo · Filtro de la Semana 2: avisa a la oficina que el asesor repite la semana, o que la repitió y no cumplió. */
function send_filtro_email(array $adv, array $office, array $s, bool $failed): void
{
    $f = $s['filtro'];
    $name = first_name($adv['name']);
    $rows = '';
    foreach (FILTRO_S2 as $k => $min) {
        $v = (int)$f['sums'][$k];
        $rows .= '<li>' . ($v >= $min ? '✅' : '❌') . ' ' . h(result_fields()[$k]) . ': ' . $v . ' de ' . $min . '</li>';
    }
    $html = '<p>' . h(director_name((int)$office['id'])) . ', ' . ($failed
            ? '<b>' . h($adv['name']) . '</b> repitió su Semana 2 y tampoco completó su filtro. Ya pasa a la Semana 3; habla con ' . h($name) . ' y registra si continúa.'
            : '<b>' . h($adv['name']) . '</b> no completó su filtro al cerrar la Semana 2, así que <b>repite la Semana 2</b>. En cuanto lo complete, empieza la Semana 3 al día siguiente.')
        . '</p><p><b>Su filtro (semanas 1 y 2 juntas):</b></p><ul>' . $rows . '</ul>'
        . ($failed ? '' : '<p><b>Te sugiero:</b> acompáñalo esta semana con sus llamadas y recorridos. ' . h(ucfirst(filtro_falta_frase($f['faltan']))) . '.</p>')
        . '<p><a href="' . h(panel_link($office, (int)$adv['id'])) . '" style="color:#C75D3A;font-weight:bold">' . ($failed ? 'Registrar la decisión' : 'Ver su detalle') . '</a></p><p>— ' . h(P()['name']) . '</p>';
    send_mail(advisor_staff_recipients($office, $adv),
        P()['name'] . ' · ' . $adv['name'] . ($failed ? ' no completó su filtro de la Semana 2' : ' repite la Semana 2'),
        email_wrap($failed ? 'Filtro de la Semana 2 · no cumplió' : 'Filtro de la Semana 2 · repite la semana', $html), [], 'filtro_s2', (int)$office['id'], (int)$adv['id']);
}

/** Avisa al director (una sola vez por asesor y tema) de los temas de oficina que faltan programar. */
function cron_unscheduled_sessions(array $office, callable $say): void
{
    prog_set('residencial');
    $new = [];
    foreach (office_unscheduled($office) as $n) {
        foreach ($n['advisors'] as $i => $aid) {
            if (notice_once('sesion_sin_fecha:' . $aid . ':' . $n['activity']['id'])) $new[$n['activity']['title']][] = $n['names'][$i];
        }
    }
    if (!$new) return;
    $list = '';
    foreach ($new as $title => $names) $list .= '<li><b>' . h($title) . '</b> · lo necesita: ' . h(implode(', ', $names)) . '</li>';
    $html = '<p>' . h(director_name((int)$office['id'])) . ', estos temas de oficina todavía no tienen fecha y tus asesores ya los necesitan:</p><ul>' . $list . '</ul>'
        . '<p>Programa el día y la hora en tu panel. Cuando lo hagas, yo se los muestro a cada asesor en su día.</p>'
        . '<p><a href="' . h(base_url('sesiones.php')) . '" style="color:#C75D3A;font-weight:bold">Programar sesiones</a></p><p>— Ariadna</p>';
    send_mail(office_recipients((int)$office['id'], ['director', 'gerente', 'team_leader']), 'Ariadna · Temas de oficina sin fecha',
        email_wrap('Temas de oficina sin fecha', $html), [], 'sesiones_sin_fecha', (int)$office['id']);
    $say('Aviso de temas sin fecha: ' . $office['name']);
}

function cron_weekly_report(array $office, callable $say, bool $force = false): void
{
    $tz = new DateTimeZone((string)setting('report_timezone') ?: 'America/Cancun');
    $now = new DateTimeImmutable('now', $tz);
    $today = $now->format('Y-m-d');
    if (!$force) {
        if ((int)$now->format('N') !== (int)setting('report_weekday')) return;
        if ((int)$now->format('G') < (int)setting('report_hour')) return;
        if ($office['last_report_date'] === $today) return;
    }
    send_weekly_report($office);
    q('UPDATE offices SET last_report_date = ? WHERE id = ?', [$today, $office['id']]);
    $say('Reporte semanal enviado: ' . $office['name']);
}

function send_weekly_report(array $office): bool
{
    // Un correo por programa: el de Ariadna (residencial) y el de Edalo (industrial), cada uno con su remitente.
    $all = office_advisors_stats($office);
    $progs = office_programs($office);
    $sent = false;
    foreach ($progs as $pg) {
        $sub = array_values(array_filter($all, fn($r) => advisor_program($r['adv']) === $pg));
        if (!$sub && count($progs) > 1) continue;
        $sent = send_weekly_report_one($office, $all, $sub, $pg) || $sent;
    }
    prog_set('residencial');
    return $sent;
}

function send_weekly_report_one(array $office, array $all, array $sub, string $pg): bool
{
    // Competencia de equipos de la semana (si el programa tiene 2 equipos o más)
    [$cFrom, $cTo] = competition_range($office);
    $comp = team_competition($office, $all, $pg, $cFrom, $cTo);
    $compHtml = $comp['real'] >= 2 ? '<h2 style="font-size:17px;margin:22px 0 8px">Competencia de equipos · esta semana</h2>' . competition_table_html($comp, 0, true) : '';
    // Director y gerente: todos los asesores. Cada TL: solo su equipo.
    $sent = send_weekly_report_mail($office, $all, $sub, $pg, office_recipients((int)$office['id'], ['director', 'gerente']), director_name((int)$office['id']), true, $compHtml, admin_recipients());
    foreach (office_tls($office) as $tl) {
        $mine = array_values(array_filter($sub, fn($r) => (int)($r['adv']['tl_user_id'] ?? 0) === (int)$tl['id']));
        if (!$mine) continue;
        $compMine = $comp['real'] >= 2 ? '<h2 style="font-size:17px;margin:22px 0 8px">Competencia de equipos · esta semana</h2>' . competition_table_html($comp, (int)$tl['id'], true) : '';
        $sent = send_weekly_report_mail($office, $all, $mine, $pg, [$tl['email']], first_name($tl['name']), false, $compMine, [], team_label($tl)) || $sent;
    }
    return $sent;
}

function send_weekly_report_mail(array $office, array $all, array $sub, string $pg, array $to, string $hello, bool $officeNotices, string $compHtml, array $cc, ?string $team = null): bool
{
    if (!$to) return false;
    prog_set($pg);
    $pp = P();
    $ind = $pg === 'industrial';
    $rows = array_values(array_filter($sub, fn($r) => $r['stats']['started'] && $r['adv']['decision'] !== 'no_continua'
        && $r['stats']['elapsed'] < $r['stats']['program_days'] + 7));
    $td = 'style="padding:8px;border-bottom:1px solid #E6DECB;font-size:13px;vertical-align:top"';
    $html = '<p>Hola, ' . h($hello) . '. Soy ' . h($pp['name']) . ', ' . ($ind ? 'el' : 'la')
        . ' Team Leader de tus asesores en el curso ' . h($pp['course']) . '. Te cuento cómo van ' . ($team ? 'en tu equipo <b>' . h($team) . '</b>' : 'en <b>' . h($office['name']) . '</b>') . ' esta semana.</p>';
    if ($officeNotices && $pg === office_programs($office)[0]) {
        $nt = advisors_without_training($office);
        if ($nt) $html .= '<p style="background:#FBE9DF;padding:10px;border-radius:8px">Tienes <b>' . $nt . '</b> asesores nuevos sin día de capacitación interna.</p>';
    }
    if ($officeNotices && !$ind) {
        $un = office_unscheduled($office, $all);
        prog_set($pg);
        if ($un) $html .= '<p style="background:#FBE9DF;padding:10px;border-radius:8px"><b>' . count($un) . '</b> temas de oficina sin fecha que tus asesores ya necesitan: ' . h(implode(' · ', array_map(fn($n) => $n['activity']['title'], $un))) . '.</p>';
    }
    if (!$rows) {
        $html .= '<p>No hay asesores activos en el curso.</p>';
    } else {
        $html .= '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%"><tr style="background:#F1EBDC">'
            . '<th align="left" ' . $td . '>Asesor</th><th ' . $td . '>Semáforo</th><th ' . $td . '>Semana</th><th ' . $td . '>Actividades</th>'
            . '<th align="left" ' . $td . '>Resultados</th><th align="left" ' . $td . '>Te sugiero</th></tr>';
        foreach ($rows as $r) {
            $a = $r['adv']; $s = $r['stats'];
            prog_set($pg);
            $wk = $s['finished'] ? 'Terminó' : (int)$s['week'] . (!empty($s['filtro']['repeating']) ? ' (repite)' : '');
            $html .= '<tr><td ' . $td . '><b>' . h($a['name']) . '</b>' . (goal_override_label($a) ? '<br><span style="font-size:12px;color:#7A5A00">' . h(goal_override_label($a, true)) . '</span>' : '') . '</td><td ' . $td . '>' . email_dot($s['status']['color']) . '</td>'
                . '<td ' . $td . ' align="center">' . h((string)$wk) . '</td>'
                . '<td ' . $td . ' align="center">' . $s['done'] . ' de ' . $s['assigned'] . ' (' . $s['pct'] . '%)</td>'
                . '<td ' . $td . '>' . h(results_line($s['totals'])) . '</td><td ' . $td . '>' . h($s['status']['action'] ?: '—') . '</td></tr>';
        }
        $html .= '</table>';
    }
    $html .= $compHtml;
    $html .= '<p style="margin-top:16px"><a href="' . h(panel_link($office) . (count(office_programs($office)) > 1 ? '?p=' . $pg : '')) . '" style="color:#C75D3A;font-weight:bold">Abrir el panel de la oficina</a></p><p>'
        . h(T('report_sign')) . '<br>— ' . h($pp['name']) . '</p>';
    return send_mail($to, $pp['name'] . ' · Reporte semanal · ' . ($team ? $team . ' · ' : '') . $office['name'],
        email_wrap('Reporte semanal', $html), $cc, 'reporte_semanal', (int)$office['id']);
}

/**
 * Punto de control pendiente: mientras la oficina no registre «continúa» o «no continúa»,
 * le recuerda una vez al día (a partir del día siguiente al correo del punto de control).
 */
function send_checkpoint_reminder(array $adv, array $office, array $s): void
{
    $cp = checkpoint($adv, $s, $office);
    $html = '<p>' . h(director_name((int)$office['id'])) . ', sigue pendiente tu decisión sobre <b>' . h($adv['name']) . '</b>. Cerró su Semana 3 y su punto de control '
        . ($cp['pass'] ? '<b style="color:#2E8B57">cumple</b>' : '<b style="color:#C0392B">no cumple</b>') . ' (' . (int)$cp['score'] . ' puntos).</p>'
        . '<p>Platica con ' . h(first_name($adv['name'])) . ' y registra si continúa en el curso. Te lo recuerdo cada día hasta que lo registres.</p>'
        . '<p><a href="' . h(panel_link($office, (int)$adv['id'])) . '" style="color:#C75D3A;font-weight:bold">Registrar la decisión</a></p><p>— ' . h(P()['name']) . '</p>';
    send_mail(office_recipients((int)$office['id'], ['director', 'gerente']), P()['name'] . ' · Decisión pendiente: punto de control de ' . $adv['name'],
        email_wrap('Decisión pendiente · Punto de control', $html), [], 'punto_control_pendiente', (int)$office['id'], (int)$adv['id']);
}

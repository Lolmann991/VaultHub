// Der Firmen-PC: grüner Textmodus-Desktop mit Programmen.
// Mit dem Upgrade „Zweites Terminal-Display“ laufen zwei Programme nebeneinander.

import {
  UPGRADES, STAGES, MONTH_NAMES, MONTH_SHORT, DIFFICULTIES, SHARES_OUTSTANDING, SHARE_DISCOUNT,
  DIVIDEND_PER_SHARE, PRIVATE_LOAN_RATE, PRIVATE_LOAN_STEPS, PROJECT_SHARES, TRAITS, PRODUCT_SPEC, PRODUCT_PRICES, ORION_HOME,
  TECHS, ENDLESS_TECHS, LINES, MARKETING, MANAGERS, MGR_BUDGETS, FIN_STRATEGIES, STAFF, STAFF_STEPS, MODEL_VARIANTS, SEVERANCE_MONTHS, CRUNCH_MULT, RD_BUDGETS, RD_BUDGETS_CEO, DEPT_COMMISSION,
  NET_CITIES, NET_NODE_COST, NET_NODE_UPKEEP, NET_TARIFFS, NET_UPGRADES,
  STARTUPS, DIVIDEND_POLICIES, CORP_LOAN_STEP, CORP_LOAN_RATE, LOAN_TYPES,
  TAKEOVER, ACHIEVEMENTS, WORLD_REGIONS, SUBSIDIARIES, SUB_MAX_LEVEL, SUB_SELL, CORP_PROJECTS, FIN_ASSETS, FIN_STEPS, REPO_PCT, futureName, futureCost, fromCur, cur, fmtDM, fmtMoney, fmtShort, fmtCount, fmtNum, fmtInt, fmtPct, numAt,
} from './data.js';
import { sfx, setSound } from './sound.js';
import { MISSIONS, SIDE_GOALS, missionsDone } from './story.js';
import { Game } from './game.js';

// group: Bereich in der Seitenleiste · help: kurze Erklärung unter der Überschrift
const APPS = [
  { id: 'post', label: 'POST', title: 'Postfach', group: 'ARBEIT', help: 'Mails von Kollegen und Vorstand. Mit ? markierte Mails warten auf deine Entscheidung.' },
  { id: 'aufg', label: 'AUFG', title: 'Aufträge', group: 'ARBEIT', help: 'Code abtippen, Enter drücken. Jeder Auftrag bringt Punkte fürs Monatsziel. Ab 100 % gibt es Note B, ab 150 % Note A.' },
  { id: 'proj', label: 'PROJ', title: 'Projekte', group: 'ARBEIT', minStage: 1, help: 'Ein Projekt läuft neben dem Monatsziel. Fertige Projekte bringen eine Prämie auf die nächste Abrechnung.' },
  { id: 'pers', label: 'PERS', title: 'Personal', group: 'FIRMA', minStage: 2, help: 'Dein Team arbeitet mit. Gute Moral steigert die Leistung. Unter 25 % Moral kündigen Leute.' },
  { id: 'prod', label: 'PROD', title: 'Produkte', group: 'FIRMA', minStage: 2, help: 'Modelle entwickeln, Preis und Marketing festlegen. Die Tabelle zeigt für jeden Preis, was im nächsten Monat zu erwarten ist.' },
  { id: 'rat', label: 'BERATER', title: 'Berater', group: 'FIRMA', minStage: 3, need: (g) => g.perk('berater') > 0, help: 'Empfehlungen aus deinem Vermächtnis: was den Wert steigert, was vor Krisen schützt und was gegen eine Übernahme hilft. Ein Klick setzt die Empfehlung um.' },
  { id: 'mgmt', label: 'MANAGER', title: 'Manager', group: 'FIRMA', minStage: 3, help: 'Manager erledigen Aufgaben automatisch zum Monatswechsel. Sie haben keine Moral, kosten aber mehr als normale Leute. Ihr Gehalt zählt zu den Personalkosten.' },
  { id: 'fue', label: 'F&E', title: 'Forschung', group: 'FIRMA', minStage: 3, help: 'Das Budget erzeugt Forschungspunkte (FP). Jede Technologie hebt die Qualität deiner Produkte oder schaltet neue frei.' },
  { id: 'abt', label: 'ABT', title: 'Abteilung', group: 'FIRMA', minStage: 3, help: 'Was die Abteilung verdient: echte Zahlen der letzten Monate und die Planung für die nächsten zwölf.' },
  { id: 'netz', label: 'NETZ', title: 'KB-Net', group: 'FIRMA', minStage: 4, help: 'Einwahlknoten bauen, Tarif wählen und Kunden gewinnen. Mehr Qualität und Reichweite schlagen die Konkurrenz.' },
  { id: 'fin', label: 'FIN', title: 'Finanzen', group: 'FIRMA', minStage: 5, help: 'Konzernkasse, Kredite, Dividende und Beteiligungen. Bleibt die Kasse drei Monate im Minus, droht die Abberufung.' },
  { id: 'buch', label: 'BUCH', title: 'Buchhaltung', group: 'FIRMA', minStage: 5, help: 'Wohin das Geld geht und woher es kommt: alle Einnahmen und Ausgaben nach Kategorie, Monat für Monat, und was jeder Manager kostet und bringt.' },
  { id: 'bank', label: 'BANK', title: 'Bank', group: 'FIRMA', minStage: 5, help: 'Kredite ohne Obergrenze. Je höher die Schulden im Verhältnis zur Bonitätsgrenze, desto höher der Zins für neue und variable Kredite. Feste Kredite behalten ihren Zins.' },
  { id: 'toch', label: 'TÖCHTER', title: 'Tochterfirmen', group: 'FIRMA', minStage: 5, help: 'Firmen kaufen, die jeden Monat Gewinn in die Konzernkasse bringen. Viele geben KB zusätzlich einen Vorteil. Ausbauen erhöht den Gewinn um 25 % je Stufe.' },
  { id: 'inv', label: 'INVEST', title: 'Investitionen', group: 'FIRMA', minStage: 5, help: 'Konzernprojekte wirken dauerhaft. Finanzanlagen bringen Zinsen und Miete, das Geld lässt sich jederzeit wieder abziehen.' },
  { id: 'abwehr', label: 'ABWEHR', title: 'Übernahmeabwehr', group: 'FIRMA', minStage: 6, help: 'Orion braucht 50 % der Stimmen. Hoher Kurs, Rückkäufe und Kampagnen halten die Aktionäre bei KB.' },
  { id: 'welt', label: 'WELT', title: 'Weltmarkt', group: 'FIRMA', minStage: 6, help: 'Jede Niederlassung vergrößert den Markt aller Produktlinien und bringt zusätzliches Stammgeschäft.' },
  { id: 'lohn', label: 'LOHN', title: 'Abrechnungen', group: 'PRIVAT', help: 'Deine monatlichen Gehaltsabrechnungen mit Note, Brutto und Netto.' },
  { id: 'depot', label: 'DEPOT', title: 'Konto & Depot', group: 'PRIVAT', help: 'Dein privates Geld. KB-Aktien gibt es für Mitarbeiter mit Rabatt, im Dezember kommt die Dividende.' },
  { id: 'shop', label: 'BEDARF', title: 'Bürobedarf', group: 'PRIVAT', help: 'Ausstattung für deinen Platz, bezahlt vom Girokonto. Viele Teile erhöhen die Grundleistung.' },
  { id: 'karr', label: 'KARR', title: 'Karriere', group: 'ICH', help: 'Ziele für die nächste Beförderung, freiwillige Nebenziele und deine Laufbahn.' },
  { id: 'erf', label: 'ERFOLGE', title: 'Erfolge', group: 'ICH', help: 'Besondere Leistungen über das ganze Spiel.' },
  { id: 'sys', label: 'SYS', title: 'System', group: 'ICH', help: 'Speichern, Export, Monatslänge und Töne.' },
];
const GROUPS = ['ARBEIT', 'FIRMA', 'PRIVAT', 'ICH'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Kennzahlen-Kacheln: [Titel, Wert (HTML), Zusatz, Klasse]
const tiles = (list) => `<div class="tiles">${list.filter(Boolean).map(([l, v, sub, cls]) => `<div class="tile ${cls || ''}"><span class="t-l">${l}</span><b class="t-v">${v}</b>${sub ? `<span class="t-s">${sub}</span>` : ''}</div>`).join('')}</div>`;
const table = (head, rows) => `<div class="tscroll"><table class="ttable"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
const signed = (v, f = fmtMoney) => `${v > 0 ? '+' : ''}${f(v)}`;
const bar = (frac, cls = '') => `<span class="tbar ${cls}"><span style="width:${Math.max(0, Math.min(100, frac * 100)).toFixed(1)}%"></span></span>`;

export class PC {
  constructor(root, game, ui) {
    this.root = root;
    this.game = game;
    this.ui = ui;
    this.panes = ['aufg', 'post'];
    this.mailSel = null;
    this.confirmNew = false;
    this.lastResult = null;
    this.exportText = '';
    this.screens = root.querySelector('.pc-screens');
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('keydown', (e) => this.onKey(e));
    root.addEventListener('change', (e) => this.onChange(e));
    root.addEventListener('input', (e) => { if (e.target.classList?.contains('bank-amt')) this.bankPreview(Number(e.target.dataset.pane)); });
  }

  get open() { return !this.root.hidden; }
  paneCount() { return this.game.owned('monitor2') ? 2 : 1; }

  show(app) {
    if (app) this.panes[0] = app;
    this.root.hidden = false;
    this.build();
    this.focusInput();
  }
  hide() { this.root.hidden = true; }

  osName() {
    const g = this.game, y = g.s.time.year;
    if (g.era() >= 4) return y >= 2020 ? 'KB OS 26' : y >= 2014 ? 'KB OS 14' : 'KB OS 2008';
    if (g.era() >= 3) return 'KB-WINDOWS 2000';
    if (g.era() === 2) return y >= 1992 ? 'KB-WINDOWS 3.1' : 'KB-WINDOWS 1.0';
    return 'KB-TERMINAL 3270';
  }

  build() {
    const n = this.paneCount(), g = this.game;
    this.screens.classList.toggle('dual', n === 2);
    this.root.classList.toggle('era2', g.era() >= 2);
    this.root.classList.toggle('era3', g.era() >= 3);
    this.root.classList.toggle('era4', g.era() >= 4);
    const apps = APPS.filter((a) => (a.minStage || 0) <= g.s.player.stage && (!a.need || a.need(g)));
    this.screens.innerHTML = this.panes.slice(0, n).map((_, i) => `
      <section class="crt" data-pane="${i}">
        <div class="crt-glass">
          <header class="crt-top">
            <span class="os">${this.osName()}${n === 2 ? ` · DISPLAY ${i + 1}` : ''}</span>
            <span class="app-title" data-title></span>
            <span data-live="date"></span>
          </header>
          <div class="crt-main">
            <nav class="crt-nav" aria-label="Programme">
              ${GROUPS.map((gr) => {
                const list = apps.filter((a) => a.group === gr);
                return list.length ? `<div class="nav-group"><span class="nav-h">${gr}</span>${list.map((a) => `<button type="button" data-app="${a.id}" data-pane="${i}" title="${esc(a.title)}"><span class="nav-s">${a.label}</span><span class="nav-l">${esc(a.title)}</span><i class="badge" data-badge="${a.id}"></i></button>`).join('')}</div>` : '';
              }).join('')}
            </nav>
            <div class="crt-body" id="pane-${i}"></div>
          </div>
          <footer class="crt-foot"><span data-live="foot1"></span><span data-live="foot2"></span><span class="foot-esc">[ESC] AUFSTEHEN</span></footer>
        </div>
      </section>`).join('');
    for (let i = 0; i < n; i++) this.renderPane(i);
    this.refreshLive();
  }

  renderPane(i) {
    const body = this.root.querySelector(`#pane-${i}`);
    if (!body) return;
    const app = this.panes[i];
    const def = APPS.find((a) => a.id === app);
    body.dataset.view = app;
    let html = this['app_' + app](i);
    if (def?.help) html = html.replace('</h2>', `</h2><p class="app-help">${esc(def.help)}</p>`);
    body.innerHTML = html;
    const crt = this.root.querySelector(`.crt[data-pane="${i}"]`);
    const title = crt?.querySelector('[data-title]');
    if (title) title.textContent = (def?.title || '').toUpperCase();
    crt?.querySelectorAll('.crt-nav button').forEach((b) => b.classList.toggle('on', b.dataset.app === app));
    if (app === 'depot') this.drawChart(i);
    if (app === 'welt') this.drawMap(i);
    if (app === 'bank') this.bankPreview(i);
  }

  // Programme mit gleichem Namen in allen Fenstern neu zeichnen (z. B. nach Kauf)
  rerender(apps) {
    if (!this.open) return;
    const n = this.paneCount();
    if (this.screens.querySelectorAll('.crt').length !== n) { this.build(); return; }
    for (let i = 0; i < n; i++) {
      if (!apps || apps.includes(this.panes[i])) {
        const active = document.activeElement;
        const keepTask = this.panes[i] === 'aufg' && active?.id === `task-input-${i}`;
        const val = keepTask ? active.value : null;
        this.renderPane(i);
        if (keepTask) { const inp = this.root.querySelector(`#task-input-${i}`); inp.value = val; inp.focus(); }
      }
    }
    this.refreshLive();
  }

  focusInput() {
    const inp = this.root.querySelector('.task-input');
    if (inp) setTimeout(() => inp.focus(), 30);
  }

  // ------------------------------------------------------------ Live-Werte (4× pro Sekunde)
  refreshLive() {
    if (!this.open) return;
    const g = this.game, s = g.s, p = s.player;
    const target = g.target();
    const vals = {
      date: g.dateText().toUpperCase(),
      foot1: `KONTO ${fmtDM(p.cash)}`,
      foot2: p.stage >= 5 && s.corp.active ? `KONZERNKASSE ${fmtMoney(s.corp.cash)}` : `LEISTUNG ${fmtPct(p.perf / target)} · NOTE ${this.gradeNow()}`,
      gradeNow: this.gradeNow(),
      perf: `${fmtInt(p.perf)} / ${fmtInt(target)}`,
      perfPct: fmtPct(p.perf / target),
      rate: `${fmtInt(g.perMonth(g.passiveRate()))} Pkt/Monat`,
      taskValue: `${g.taskValue()} Pkt`,
      streak: p.streak ? `Serie ×${p.streak} (+${fmtPct(g.streakBonus())})` : 'keine Serie',
      cash: fmtDM(p.cash),
      price: fmtDM(s.shares.price),
      eprice: fmtDM(g.employeePrice()),
      depotValue: fmtDM(s.shares.owned * s.shares.price),
      owned: fmtInt(s.shares.owned),
      vote: fmtPct(s.shares.owned / g.totalShares(), 4),
      days: `${MONTH_NAMES[s.time.month]}: Tag ${g.day()}`,
      teamRate: `${fmtInt(g.perMonth(g.teamRate()))} Pkt/Monat (${s.team.members.length} Leute)`,
      payroll: `${fmtMoney(g.payroll())} VON ${fmtMoney(g.personalBudget())}`,
      morale: fmtPct(g.avgMorale() / 100),
      rushLeft: s.rush ? String(Math.max(0, Math.ceil(s.rush.left))) : '',
      projPP: s.projects.active ? `${fmtInt(s.projects.active.pp)} / ${fmtInt(s.projects.active.need)} (${fmtPct(s.projects.active.pp / s.projects.active.need)})` : '',
      projEta: s.projects.active ? this.projEta() : '',
    };
    this.root.querySelectorAll('[data-live]').forEach((el) => {
      const v = vals[el.dataset.live];
      if (v != null && el.textContent !== v) el.textContent = v;
    });
    const set = (sel, f) => this.root.querySelectorAll(sel).forEach((el) => { el.style.width = `${Math.max(0, Math.min(100, f * 100)).toFixed(1)}%`; });
    set('[data-bar="perf"] > span', p.perf / target);
    set('[data-bar="month"] > span', s.time.monthProgress / g.monthSeconds());
    if (s.projects.active) set('[data-bar="proj"] > span', s.projects.active.pp / s.projects.active.need);
    set('[data-bar="payroll"] > span', g.payroll() / (g.personalBudget() || 1));
    if (s.rush) set('[data-bar="rush"] > span', s.rush.left / s.rush.total);
    set('[data-bar="morale"] > span', g.avgMorale() / 100);
    this.root.querySelectorAll('[data-bar="perf"]').forEach((el) => {
      const r = p.perf / target;
      el.dataset.grade = r >= 1.5 ? 'A' : r >= 1 ? 'B' : r >= 0.7 ? 'C' : 'D';
    });
    const decide = s.mails.filter((m) => m.choices && m.chosen == null).length;
    const badges = {
      post: g.unreadCount() ? String(g.unreadCount()) : decide ? '?' : '',
      aufg: s.rush ? '!' : '',
      proj: !s.projects.active && s.projects.offered.length ? String(s.projects.offered.length) : '',
      karr: missionsDone(g) && p.stage < 6 ? '★' : '',
    };
    this.root.querySelectorAll('[data-badge]').forEach((el) => {
      const v = badges[el.dataset.badge] || '';
      if (el.textContent !== v) el.textContent = v;
      el.classList.toggle('hot', el.dataset.badge === 'post' ? decide > 0 : v === '!');
    });
    this.root.querySelectorAll('button[data-need]').forEach((b) => { b.disabled = p.cash < Number(b.dataset.need); });
  }

  gradeNow() {
    const g = this.game, r = g.s.player.perf / g.target();
    return r >= 1.5 ? 'A' : r >= 1 ? 'B' : r >= 0.7 ? 'C' : 'D';
  }

  // ------------------------------------------------------------ Programme
  // Auf schmalen Displays zeigt POST entweder die Liste oder eine geöffnete Mail (mailReading).
  paneWide(i) { return (this.root.querySelector(`#pane-${i}`)?.closest('.crt-glass')?.clientWidth || 0) >= 760; }
  app_post(i) {
    const mails = this.game.s.mails;
    if (!mails.length) return `<h2>POSTFACH</h2><p class="dim">Keine Nachrichten.</p>`;
    const sel = mails.find((m) => m.uid === this.mailSel) || mails[0];
    this.mailSel = sel.uid;
    if (this.mailReading || this.paneWide(i)) this.game.readMail(sel.uid);
    const open = mails.filter((m) => m.choices && m.chosen == null).length;
    const unread = mails.filter((m) => !m.read).length;
    const list = mails.map((m) => `
      <button type="button" class="mail-row ${m.uid === sel.uid ? 'sel' : ''} ${m.read ? '' : 'unread'}" data-act="mail" data-arg="${m.uid}">
        <span class="m-flag">${m.read ? ' ' : '■'}${m.choices && m.chosen == null ? '?' : ' '}</span>
        <span class="m-from">${esc(m.from)}</span>
        <span class="m-subj">${esc(m.subject)}</span>
      </button>`).join('');
    const choices = sel.choices ? `<div class="choices">${sel.choices.map((c, i) => `
      <button type="button" class="tbtn ${sel.chosen === i ? 'chosen' : ''}" data-act="mail-choice" data-arg="${sel.uid}" data-idx="${i}" ${sel.chosen != null ? 'disabled' : ''}>
        ${sel.chosen === i ? '► ' : ''}${esc(c)}</button>`).join('')}</div>` : '';
    return `
      <h2>POSTFACH <span class="dim">${mails.length} NACHRICHTEN${unread ? ` · ${unread} UNGELESEN` : ''}${open ? ` · ${open} MIT ENTSCHEIDUNG` : ''}</span></h2>
      <div class="mail ${this.mailReading ? 'reading' : ''}">
        <div class="mail-list">${list}</div>
        <article class="mail-view">
          <button type="button" class="tbtn small mail-back" data-act="mail-back">◄ ZURÜCK ZUR LISTE</button>
          <div class="dim">VON: ${esc(sel.from)}<br>DATUM: ${esc(sel.date)}</div>
          <h3>${esc(sel.subject)}</h3>
          <pre>${esc(sel.body)}</pre>
          ${choices}
        </article>
      </div>`;
  }

  app_aufg(i) {
    const g = this.game, t = g.s.task, r = this.lastResult;
    const fb = r ? (r.ok ? `<p class="ok">✓ ${esc(r.code)} BEARBEITET · +${r.value} PKT</p>` : `<p class="err">✗ CODE FALSCH · SERIE VERLOREN</p>`) : '<p class="dim">Tippe den Auftragscode ab und drücke die Eingabetaste.</p>';
    return `
      <h2>AUFTRAGSBEARBEITUNG <span class="dim">RECHENZENTRUM</span></h2>
      ${tiles([
        ['LEISTUNG', '<span data-live="perfPct"></span>', '<span data-live="perf"></span> PKT'],
        ['NOTE BISHER', '<span data-live="gradeNow"></span>', 'B AB 100 % · A AB 150 %'],
        ['JE AUFTRAG', '<span data-live="taskValue"></span>', '<span data-live="streak"></span>'],
        ['GRUNDLEISTUNG', '<span data-live="rate"></span>', g.s.team.members.length ? 'INKL. TEAM' : 'AUTOMATISCH'],
      ])}
      <div class="kv">
        <span>MONATSZIEL</span><span class="tbar big" data-bar="perf"><span></span><em style="left:${(100 / 1.5).toFixed(1)}%">B</em><em style="left:100%">A</em></span>
        <span>MONAT</span><span><span data-live="days"></span></span>
        <span></span><span class="tbar" data-bar="month"><span></span></span>
        ${g.s.team.members.length ? '<span>DAVON TEAM</span><span data-live="teamRate"></span>' : ''}
      </div>
      ${g.s.rush ? `<div class="task rush">
        <div class="err">EILAUFTRAG ${g.s.rush.idx + 1}/${g.s.rush.codes.length} · NOCH <b data-live="rushLeft"></b> SEKUNDEN</div>
        <div class="task-title">${esc(g.s.rush.codes[g.s.rush.idx].title)}</div>
        <div class="task-code">AUFTRAGSCODE: <b>${esc(g.s.rush.codes[g.s.rush.idx].code)}</b> · DOPPELTE PUNKTE</div>
        <span class="tbar" data-bar="rush"><span></span></span>
        <div class="dim">ALLE DREI RECHTZEITIG: SONDERPRÄMIE ${fmtDM(g.rushReward())} UND RUF +1</div>
      </div>` : ''}
      <div class="task">
        <div class="dim">AKTUELLER AUFTRAG${g.s.rush ? ' · DU KANNST AUCH HIER DEN EILCODE EINGEBEN' : ''}</div>
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-code">AUFTRAGSCODE: <b>${esc(t.code)}</b></div>
        <label class="prompt" for="task-input-${i}">&gt;
          <input id="task-input-${i}" class="task-input" data-pane="${i}" autocomplete="off" spellcheck="false" maxlength="16" aria-label="Auftragscode eingeben">
        </label>
        <div class="dim">WERT <span data-live="taskValue"></span> · <span data-live="streak"></span></div>
        ${fb}
      </div>`;
  }

  monthLabel(offset) {
    const t = this.game.s.time;
    const k = t.month + offset;
    return `${MONTH_NAMES[((k % 12) + 12) % 12]} ${t.year + Math.floor(k / 12)}`;
  }

  projEta() {
    const g = this.game, act = g.s.projects.active;
    const perMonth = g.projectPerMonth(act);
    if (perMonth <= 0) return 'Ohne Arbeitszeit kommt das Projekt nicht voran.';
    const m = Math.ceil((act.need - act.pp) / perMonth);
    return `Bei gleicher Arbeit fertig in ca. ${m} Monat${m === 1 ? '' : 'en'}. Aufträge beschleunigen das.`;
  }

  // Wer arbeitet am Projekt mit? (für PROJ und PROD)
  projectTeamPanel() {
    const g = this.game, pr = g.s.projects, tm = g.s.team;
    const projMembers = tm.members.filter((m) => m.task === 'proj');
    if (!tm.members.length && !g.staff('entw')) return '';
    const parts = [
      ['DU', g.perMonth(g.ownRate() * pr.share)],
      [`KERNTEAM IM TAGESGESCHÄFT (${tm.members.length - projMembers.length})`, g.perMonth(g.teamRateFor('tag') * pr.share)],
      [`PROJEKTTEAM (${projMembers.length})`, g.perMonth(g.teamRateFor('proj')) * (pr.crunch ? CRUNCH_MULT : 1)],
      g.s.player.stage >= 3 ? [`ENTWICKLUNG (${fmtInt(g.staff('entw'))} LEUTE)`, g.perMonth(g.staffPPRate()) * (pr.crunch ? CRUNCH_MULT : 1)] : null,
    ].filter(Boolean);
    return `<h3>PROJEKTLEISTUNG <span class="dim">CA. ${fmtInt(g.projectPerMonth())} PKT IM MONAT</span></h3>
      <div class="kv">${parts.map(([l, v]) => `<span>${l}</span><span>${fmtInt(v)} PKT/MONAT</span>`).join('')}</div>
      <div class="row">
        <button type="button" class="tbtn small ${pr.crunch ? 'chosen' : ''}" data-act="crunch" data-arg="${pr.crunch ? 0 : 1}">${pr.crunch ? 'SONDERSCHICHTEN AN' : 'SONDERSCHICHTEN'}</button>
        <span class="dim">+${fmtPct(CRUNCH_MULT - 1)} für Projektteam und Entwicklung, kostet aber Moral und Betriebsklima</span>
      </div>
      <p class="dim">Leute aus dem Kernteam stellst du im Programm PERS ins Projekt ab. Sie arbeiten dann voll am Projekt statt am Monatsziel.</p>`;
  }

  app_proj() {
    const g = this.game, pr = g.s.projects, t = g.s.time, act = pr.active;
    let html = `<h2>PROJEKTE <span class="dim">EIGENVERANTWORTUNG</span></h2>`;
    if (act) {
      const left = act.deadline - t.totalMonths;
      const frist = act.late ? '<span class="err">FRIST ÜBERSCHRITTEN · HALBE PRÄMIE</span>'
        : `ENDE ${this.monthLabel(left - 1).toUpperCase()} <span class="dim">(${left <= 1 ? 'DIESER MONAT' : `NOCH ${left} MONATE`})</span>`;
      html += `
      <div class="task">
        <div class="dim">AKTIVES PROJEKT · ${esc(act.sponsor || '')}</div>
        <div class="task-title">${esc(act.name)}</div>
        <p>${esc(act.desc)}</p>
        <div class="kv">
          <span>FORTSCHRITT</span><span data-live="projPP"></span>
          <span></span><span class="tbar big" data-bar="proj"><span></span></span>
          <span>FRIST</span><span>${frist}</span>
          <span>PRÄMIE</span><span>${fmtDM(act.late ? act.reward / 2 : act.reward)}${act.boost ? ` · HILFE +${fmtPct(act.boost)}` : ''}</span>
        </div>
        <h3>ARBEITSZEIT IM PROJEKT</h3>
        <div class="row">${PROJECT_SHARES.map((x) => `<button type="button" class="tbtn ${pr.share === x ? 'chosen' : ''}" data-act="share" data-arg="${x}">${fmtPct(x)}</button>`).join('')}</div>
        <p class="dim">Dieser Anteil deiner Leistung und des Tagesgeschäfts fließt ins Projekt statt ins Monatsziel. <span data-live="projEta"></span></p>
      </div>${this.projectTeamPanel()}`;
    } else {
      html += `<p class="dim">Kein aktives Projekt. Deine ganze Leistung zählt fürs Monatsziel.</p>`;
    }
    if (pr.offered.length) {
      html += `<h3>ANGEBOTE</h3>` + pr.offered.map((o) => `
        <div class="shop-row">
          <div><b>${esc(o.name)}</b> <span class="dim">[${esc(o.sponsor || 'W. HOFF')}]</span><br>
            <span class="dim">${esc(o.desc)}</span><br>
            UMFANG ${fmtInt(o.need)} PKT · FRIST ${o.months} MONATE · PRÄMIE ${fmtDM(o.reward)}${o.exclusive ? '<br><span class="err">NUR EINE EINREICHUNG MÖGLICH</span>' : ''}</div>
          <div class="r"><button type="button" class="tbtn" data-act="project" data-arg="${esc(o.id)}" ${act ? 'disabled title="Erst das aktive Projekt abschließen"' : ''}>ÜBERNEHMEN</button></div>
        </div>`).join('');
    } else if (!act) {
      html += `<p class="dim">Zurzeit keine Angebote. Neue Projekte kommen über die Story.</p>`;
    }
    if (pr.done.length) {
      html += `<h3>ABGESCHLOSSEN</h3><ul class="tlist">${pr.done.slice(-6).reverse().map((d) => `<li class="${d.late ? 'err' : 'ok'}">${d.late ? '[!]' : '[X]'} ${esc(d.name)} <span class="dim">${esc(d.date)} · ${fmtDM(d.reward)}</span></li>`).join('')}</ul>`;
    }
    return html;
  }

  stars(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  app_pers() {
    const g = this.game, tm = g.s.team, now = g.s.time.totalMonths, st = g.s.player.stage;
    const budget = g.personalBudget(), over = g.payroll() > budget;
    const dinnerDone = tm.dinnerMonth === now;
    const members = tm.members.map((m) => {
      const tr = TRAITS[m.trait] || {};
      const fire = this.confirmFire === m.id
        ? `<span class="err">WIRKLICH ENTLASSEN?</span> <button type="button" class="tbtn small" data-act="fire-yes" data-arg="${m.id}">JA</button> <button type="button" class="tbtn small" data-act="fire-no">NEIN</button>`
        : `<button type="button" class="tbtn small dimbtn" data-act="fire" data-arg="${m.id}">ENTLASSEN</button>`;
      const task = m.task || 'tag';
      return `<div class="member">
        <div><b>${esc(m.name)}</b> <span class="stars">${this.stars(m.skill)}</span> <span class="dim">[${esc(tr.label || m.trait).toUpperCase()}: ${esc(tr.desc || '')}]</span></div>
        <div class="kv">
          <span>GEHALT</span><span>${fmtDM(m.salary)} · LEISTUNG ${fmtInt(g.perMonth(g.memberRate(m)))} PKT/MONAT</span>
          <span>MORAL</span><span class="mrow">${bar(m.morale / 100, m.morale < 35 ? 'low' : '')} ${fmtInt(m.morale)} %</span>
        </div>
        <div class="row">
          <span class="dim">EINSATZ</span>
          <button type="button" class="tbtn small ${task === 'tag' ? 'chosen' : ''}" data-act="assign" data-arg="${m.id}" data-val="tag">TAGESGESCHÄFT</button>
          <button type="button" class="tbtn small ${task === 'proj' ? 'chosen' : ''}" data-act="assign" data-arg="${m.id}" data-val="proj">PROJEKT</button>
        </div>
        <div class="row">
          <button type="button" class="tbtn small" data-act="praise" data-arg="${m.id}" ${m.praised === now ? 'disabled' : ''}>${m.praised === now ? 'GELOBT' : 'LOBEN'}</button>
          <button type="button" class="tbtn small" data-act="raise" data-arg="${m.id}">+10 % GEHALT (+${fmtDM(Math.round(m.salary * 0.1 / 10) * 10)})</button>
          ${m.skill < 5 ? `<button type="button" class="tbtn small" data-act="train" data-arg="${m.id}" ${g.canTrain(m) && (st >= 3 || g.s.player.cash >= g.trainingCost(m)) ? '' : 'disabled'}>${g.canTrain(m) ? `WEITERBILDUNG · ${fmtDM(g.trainingCost(m))}${st >= 3 ? '' : ' PRIVAT'}` : 'WEITERBILDUNG IN ARBEIT'}</button>` : ''}
          ${fire}
        </div>
      </div>`;
    }).join('');
    const cands = tm.candidates.map((c) => {
      const tr = TRAITS[c.trait] || {};
      const afterOver = g.payroll() + c.salary > budget;
      return `<div class="shop-row">
        <div><b>${esc(c.name)}</b> <span class="stars">${this.stars(c.skill)}</span> <span class="dim">[${esc(tr.label || c.trait).toUpperCase()}: ${esc(tr.desc || '')}]</span><br>
          GEHALTSWUNSCH ${fmtDM(c.salary)}${afterOver ? ' <span class="err">· ÜBER BUDGET</span>' : ''}</div>
        <div class="r"><button type="button" class="tbtn" data-act="hire" data-arg="${c.id}" ${tm.members.length >= g.teamMax() ? 'disabled' : ''}>EINSTELLEN</button></div>
      </div>`;
    }).join('');
    const effect = {
      entw: () => `+${fmtInt(g.perMonth(g.staffPPRate()))} PKT/MONAT AUFS PROJEKT`,
      vertrieb: () => `+${fmtPct(g.salesBoost())} ANZIEHUNGSKRAFT`,
      labor: () => `+${fmtInt(g.staffFP())} FP/MONAT`,
      service: () => `+${fmtPct(g.serviceMargin(), 1)} MARGE`,
    };
    const free = budget - g.payroll();
    const staff = st >= 3 ? `<h3>BELEGSCHAFT <span class="dim">${fmtCount(g.staffTotal())} LEUTE · BETRIEBSKLIMA ${fmtInt(tm.climate ?? 65)} %</span></h3>
      <p class="dim">Ganze Gruppen statt einzelner Leute. Ein gutes Betriebsklima steigert die Wirkung, Abbau kostet ${SEVERANCE_MONTHS} Monatsgehälter Abfindung je Kopf.</p>
      ${Object.entries(STAFF).map(([id, d]) => {
        const n = g.staff(id), sal = g.staffSalary(id);
        return `<div class="member">
          <div><b>${esc(d.name)}</b> <span class="dim">${esc(d.desc)}</span></div>
          <div class="kv">
            <span>LEUTE</span><span><b>${fmtCount(n)}</b> · KOSTEN ${fmtMoney(n * sal)} PRO MONAT <span class="dim">(${fmtDM(sal)} JE KOPF)</span></span>
            <span>WIRKUNG</span><span class="${n ? 'ok' : 'dim'}">${effect[id]()}</span>
          </div>
          <div class="row">
            ${STAFF_STEPS.map((k) => `<button type="button" class="tbtn small ${free < k * sal ? 'dimbtn' : ''}" data-act="staff-hire" data-arg="${id}" data-val="${k}" title="${free < k * sal ? 'Über dem Budget' : ''}">+${k}</button>`).join('')}
            <span class="dim">·</span>
            ${STAFF_STEPS.slice(0, 2).map((k) => `<button type="button" class="tbtn small dimbtn" data-act="staff-fire" data-arg="${id}" data-val="${k}" ${n < k ? 'disabled' : ''}>−${k}</button>`).join('')}
          </div>
        </div>`;
      }).join('')}` : '';
    return `<h2>PERSONAL <span class="dim">${esc(g.stage.dept.toUpperCase())}</span></h2>
      ${tiles([
        ['KERNTEAM', `${tm.members.length} VON ${g.teamMax()}`, `${tm.members.filter((m) => m.task === 'proj').length} DAVON IM PROJEKT`],
        st >= 3 ? ['BELEGSCHAFT', fmtCount(g.staffTotal()), `BETRIEBSKLIMA ${fmtInt(tm.climate ?? 65)} %`, (tm.climate ?? 65) < 40 ? 'bad' : ''] : ['Ø MORAL', fmtPct(g.avgMorale() / 100), g.avgMorale() < 35 ? 'KRITISCH' : 'IM TEAM', g.avgMorale() < 35 ? 'bad' : ''],
        ['PERSONALKOSTEN', fmtMoney(g.payroll()), 'PRO MONAT', over ? 'bad' : ''],
        ['BUDGET FREI', fmtMoney(free), `VON ${fmtMoney(budget)} PRO MONAT`, over ? 'bad' : 'good'],
      ])}
      <div class="kv">
        <span>AUSLASTUNG</span><span class="tbar ${over ? 'low' : ''}" data-bar="payroll"><span></span></span>
        ${st >= 3 ? `<span>BUDGET</span><span>GRUNDBUDGET ${fmtMoney(tm.budget)} + 35 % VOM VERKAUFSGEWINN (Ø 3 MONATE) ${fmtMoney(g.profitBudget())}</span>` : '<span>BUDGET</span><span>FEST VORGEGEBEN</span>'}
        ${tm.members.length ? `<span>Ø MORAL</span><span class="mrow">${bar(g.avgMorale() / 100, g.avgMorale() < 35 ? 'low' : '')} ${fmtPct(g.avgMorale() / 100)}</span>` : ''}
        <span>GUTE MONATE</span><span>${tm.moraleMonths} (Ø MORAL AB 60 %)</span>
      </div>
      <div class="row">
        <button type="button" class="tbtn" data-act="dinner" data-need="${g.dinnerCost()}" ${dinnerDone || !tm.members.length ? 'disabled' : ''}>${dinnerDone ? 'TEAMESSEN DIESEN MONAT ERLEDIGT' : `TEAMESSEN · ${fmtDM(g.dinnerCost())} PRIVAT`}</button>
      </div>
      ${staff}
      <h3>KERNTEAM ${tm.members.length}/${g.teamMax()}</h3>
      ${members || '<p class="dim">Noch niemand im Kernteam.</p>'}
      <h3>BEWERBUNGEN <span class="dim">NEUE JEDEN MONAT</span></h3>
      ${cands || '<p class="dim">Keine Bewerbungen.</p>'}`;
  }

  estimateShare(q, price) {
    const g = this.game;
    const kb = g.attract(q, price);
    const orion = g.s.story.flags.orion_home ? g.attract(ORION_HOME.q, ORION_HOME.price) : 0;
    return kb / (kb + orion + 0.6);
  }

  app_prod() {
    if (this.game.s.player.stage >= 3) return this.app_lines();
    const g = this.game, pd = g.s.product;
    let html = `<h2>PRODUKT <span class="dim">KB HC-1 · HEIMCOMPUTER</span></h2>`;
    const orionInfo = g.s.story.flags.orion_home
      ? `<p class="dim">KONKURRENZ: ${esc(ORION_HOME.name)} · QUALITÄT ${ORION_HOME.q}/10 · ${fmtDM(ORION_HOME.price)}</p>` : '';
    if (pd.stage === 'none') return html + '<p class="dim">Noch kein Produktauftrag. Der Vorstand berät.</p>';
    if (pd.stage === 'spec') {
      html += '<p>Lege die Ausstattung fest. Mehr Ausstattung bringt Qualität, kostet aber Entwicklungsarbeit.</p>';
      for (const [key, def] of Object.entries(PRODUCT_SPEC)) {
        html += `<h3>${esc(def.label.toUpperCase())}</h3><div class="row">${def.options.map((o) => `
          <button type="button" class="tbtn ${pd.spec[key] === o.id ? 'chosen' : ''}" data-act="spec" data-arg="${key}" data-val="${o.id}">${esc(o.label)}${o.need ? ` · +${fmtInt(o.need)} PKT` : ''}</button>`).join('')}</div>
          <p class="dim">${def.options.map((o) => `${esc(o.label)}: ${esc(o.note)}`).join(' · ')}</p>`;
      }
      html += `<div class="kv">
          <span>AUFWAND</span><span><b>${fmtInt(g.productNeed())} PKT</b>${g.s.story.flags.wb_choice === 'mikro' ? ' (−15 % DANK KB-MIKRO-STUDIE)' : ''}</span>
          <span>QUALITÄT</span><span><b>${g.productQuality()}/10</b> (ERWARTET, JE NACH TEAM)</span>
        </div>${orionInfo}
        <div class="row"><button type="button" class="tbtn" data-act="prod-start">ENTWICKLUNG STARTEN</button></div>
        <p class="dim">Die Entwicklung läuft als Projekt im Programm PROJ. Ein laufendes Projekt wird dafür pausiert.</p>`;
      return html;
    }
    if (pd.stage === 'dev') {
      const a = g.s.projects.active;
      html += a?.id === 'hc1' ? `<div class="kv">
          <span>ENTWICKLUNG</span><span data-live="projPP"></span>
          <span></span><span class="tbar big" data-bar="proj"><span></span></span>
          <span>QUALITÄT</span><span>${g.productQuality()}/10 (ERWARTET)</span>
        </div>
        <h3>ARBEITSZEIT IM PROJEKT</h3>
        <div class="row">${PROJECT_SHARES.map((x) => `<button type="button" class="tbtn ${g.s.projects.share === x ? 'chosen' : ''}" data-act="share" data-arg="${x}">${fmtPct(x)}</button>`).join('')}</div>
        <p class="dim">Gilt für dich und dein ganzes Team. Ab 50 % leidet die Moral unter dem Termindruck.</p>`
        : '<p class="dim">Die Entwicklung ist pausiert. Übernimm sie im Programm PROJ wieder.</p>';
      return html + orionInfo;
    }
    const sel = this.priceSel || pd.price;
    const priceRow = (act) => `<div class="row">${PRODUCT_PRICES.map((pr) => `
      <button type="button" class="tbtn ${sel === pr ? 'chosen' : ''}" data-act="${act}" data-arg="${pr}">${fmtDM(pr)} · ~${fmtPct(this.estimateShare(pd.quality, pr))} ANTEIL</button>`).join('')}</div>`;
    if (pd.stage === 'launch') {
      html += `<p>Der HC-1 ist fertig. Qualität laut Prüfabteilung: <b>${pd.quality}/10</b>.</p>
        <h3>VERKAUFSPREIS</h3>${priceRow('price-sel')}${orionInfo}
        <div class="row"><button type="button" class="tbtn" data-act="launch">MARKTEINFÜHRUNG ZU ${fmtDM(sel)}</button></div>
        <p class="dim">Der Anteil ist eine Schätzung des Vertriebs. Pro verkauftem Gerät erhältst du eine Erfolgsbeteiligung.</p>`;
      return html;
    }
    // Markt
    const rows = pd.history.slice(-8).reverse().map((h) => `<tr><td>${esc(h.label)}</td><td class="r">${fmtInt(h.units)}</td><td class="r">${fmtInt(h.orion)}</td><td class="r">${fmtPct(h.share)}</td><td class="r">${fmtInt(h.price)}</td></tr>`).join('');
    html += `<div class="kv">
        <span>VERKAUFT</span><span><b>${fmtInt(pd.units)} GERÄTE</b></span>
        <span>UMSATZ</span><span>${fmtDM(pd.revenue)}</span>
        <span>QUALITÄT</span><span>${pd.quality}/10</span>
      </div>
      <h3>PREIS ÄNDERN</h3>${priceRow('price-set')}
      ${rows ? `<h3>VERKÄUFE</h3><table class="ttable"><thead><tr><th>MONAT</th><th class="r">HC-1</th><th class="r">OR-HOME</th><th class="r">ANTEIL</th><th class="r">PREIS</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<p class="dim">Die ersten Verkaufszahlen kommen zum Monatsende.</p>'}`;
    return html;
  }

  // Planungstabelle: Prognose je Preis für ein Modell
  priceTable(id, q, months, variant, mk, current, act) {
    const g = this.game;
    const rows = g.linePrices(id).map((pr) => ({ pr, fc: g.lineForecast(id, q, pr, mk, months, variant, 0) }));
    const best = rows.reduce((a, r) => (r.fc.contrib > a.fc.contrib ? r : a), rows[0]);
    return table('<th>PREIS</th><th class="r">MARKTANTEIL</th><th class="r">STÜCK</th><th class="r">UMSATZ</th><th class="r">GEWINN NACH WERBUNG</th><th></th>',
      rows.map(({ pr, fc }) => `<tr class="${current === pr ? 'sel' : ''}"><td>${fmtMoney(pr)}${best.pr === pr ? ' <span class="ok">★</span>' : ''}</td><td class="r">${fmtPct(fc.share)}</td><td class="r">${fmtCount(fc.units)}</td><td class="r">${fmtMoney(fc.revenue)}</td><td class="r ${fc.contrib >= 0 ? 'ok' : 'err'}">${fmtMoney(fc.contrib)}</td>
        <td class="r">${current === pr ? '<span class="ok">AKTUELL</span>' : `<button type="button" class="tbtn small" data-act="${act}" data-line="${id}" data-arg="${pr}">${act === 'line-launch' ? 'EINFÜHREN' : 'WÄHLEN'}</button>`}</td></tr>`).join(''));
  }

  app_lines() {
    const g = this.game, f = g.s.story.flags;
    const vis = g.linesVisible();
    const sold = vis.filter(([id]) => g.s.lines[id].model);
    const sum = (k) => sold.reduce((a, [id]) => a + (g.s.lines[id].last?.[k] || 0), 0);
    const eco = g.economy(), eco6 = g.economyForecast(6);
    let html = `<h2>PRODUKTLINIEN <span class="dim">${esc(g.stage.dept.toUpperCase())}</span></h2>
      ${tiles([
        ['IM HANDEL', `${sold.length} VON ${vis.length}`, 'PRODUKTLINIEN'],
        ['VERKAUFT', fmtCount(sum('units')), 'STÜCK LETZTEN MONAT'],
        ['UMSATZ', fmtMoney(sum('revenue')), `VERKAUFSGEWINN ${fmtMoney(sum('gross'))}`],
        ['KONJUNKTUR', fmtPct(eco), `IN 6 MONATEN ${eco6 > eco + 0.01 ? '▲' : eco6 < eco - 0.01 ? '▼' : '►'} ${fmtPct(eco6)}`, eco < 0.95 ? 'bad' : ''],
      ])}
      <p class="dim">UMSATZ = VERKAUFTE STÜCK × PREIS. VERKAUFSGEWINN = UMSATZ MINUS HERSTELLKOSTEN. GEWINN NACH WERBUNG = VERKAUFSGEWINN MINUS MARKETING. PERSONAL UND FORSCHUNG ZIEHT ERST DAS PROGRAMM ABT AB. ★ = BESTER PREIS.</p>`;
    for (const [id, def] of vis) {
      const ln = g.s.lines[id];
      html += `<div class="member"><div><b>${esc(def.name.toUpperCase())}</b> <span class="dim">GEGEN ${esc(def.orion)}: QUALITÄT ${g.orionQ(id)}, PREIS ${fmtMoney(g.orionPrice(id))}</span></div>`;
      if (!g.lineUnlocked(id)) {
        const t = g.allTechs().find((x) => x.id === def.needs);
        html += `<p class="dim">GESPERRT · BRAUCHT DIE TECHNOLOGIE „${esc(t.name)}“${t.year ? ` (AB ${t.year})` : ''} IM PROGRAMM F&amp;E</p></div>`;
        continue;
      }
      if (id === 'pc' && f.pc_compat == null && !ln.model) html += '<p class="err">STANDARD NOCH NICHT ENTSCHIEDEN (SIEHE POST). OHNE ENTSCHEIDUNG GILT „EIGENER STANDARD“.</p>';
      if (ln.model) {
        const m = ln.model, last = ln.last, ph = g.lifePhase(m.months);
        const v = MODEL_VARIANTS[m.variant || 'std'];
        html += `<div class="kv">
          <span>IM HANDEL</span><span><b>${esc(m.name)}</b> (${esc(v.name)}) · QUALITÄT ${m.q} · ${fmtMoney(m.price)} · VOM PREIS BLEIBEN ${fmtPct(g.lineMargin(id, m.variant), 1)}</span>
          <span>LEBENSZYKLUS</span><span>${ph.name}, MONAT ${m.months + 1} <span class="dim">· ${esc(ph.hint)}</span></span>
          <span>LETZTER MONAT</span><span>${last ? `${fmtCount(last.units)} STÜCK (MARKTANTEIL ${fmtPct(last.share)}) · UMSATZ ${fmtMoney(last.revenue ?? last.units * m.price)}${last.gross != null ? ` · VERKAUFSGEWINN ${fmtMoney(last.gross)}` : ''}` : 'NOCH KEINE ZAHLEN'}</span>
        </div>
        <h3>PREIS WÄHLEN <span class="dim">ERWARTUNG FÜR DEN NÄCHSTEN MONAT</span></h3>
        ${this.priceTable(id, m.q, m.months, m.variant, ln.marketing, m.price, 'line-price')}
        <div class="row"><span class="dim">MARKETING → GEWINN NACH WERBUNG</span>${MARKETING.map((mk, k) => {
          const fc = g.lineForecast(id, m.q, m.price, k, m.months, m.variant, 0);
          return `<button type="button" class="tbtn small ${ln.marketing === k ? 'chosen' : ''}" data-act="line-mk" data-line="${id}" data-arg="${k}">${mk.label}${mk.cost ? ` (${fmtMoney(mk.cost)})` : ''} → ${fmtMoney(fc.contrib)}</button>`;
        }).join('')}</div>`;
      }
      if (ln.devGen) {
        const a = g.s.projects.active;
        const pid = `model-${id}-${ln.devGen}`;
        const eta = a?.id === pid ? Math.ceil((a.need - a.pp) / Math.max(1, g.projectPerMonth(a))) : null;
        html += `<p>IN ENTWICKLUNG: <b>${esc(g.modelName(id, ln.devGen))}</b> · ${esc(MODEL_VARIANTS[ln.devVariant || 'std'].name.toUpperCase())} ${a?.id === pid ? `· ${fmtInt(a.pp)}/${fmtInt(a.need)} PKT · FERTIG IN CA. ${eta} MONAT${eta === 1 ? '' : 'EN'}` : '<span class="err">· PAUSIERT, IN PROJ WIEDER ÜBERNEHMEN</span>'}</p>`;
      } else if (ln.pending) {
        const pn = ln.pending;
        html += `<p class="ok">FERTIG: <b>${esc(pn.name)}</b> · QUALITÄT ${pn.q}. PREIS WÄHLEN UND IN DEN HANDEL BRINGEN:</p>
          ${this.priceTable(id, pn.q, 0, pn.variant, ln.marketing, null, 'line-launch')}`;
      } else {
        const gen = ln.gen + 1, ppm = Math.max(1, g.projectPerMonth(null));
        html += `<h3>${ln.model ? 'NACHFOLGER' : 'ERSTES MODELL'} PLANEN: ${esc(g.modelName(id, gen))} <span class="dim">${esc(def.orion)} IN 12 MONATEN: QUALITÄT ${g.orionQ(id, g.s.time.year + 1)}</span></h3>
          <div class="variants">${Object.entries(MODEL_VARIANTS).map(([vid, v]) => {
            const need = g.modelNeed(id, vid), q = g.variantQuality(id, vid), mo = Math.ceil(need / ppm);
            const fc = g.lineForecast(id, q, LINES[id].prices[1], ln.marketing, 0, vid, 0);
            return `<div class="variant"><b>${esc(v.name.toUpperCase())}</b><span class="dim">${esc(v.desc)}</span>
              <span>QUALITÄT ${q} · VOM PREIS BLEIBEN ${fmtPct(g.lineMargin(id, vid), 1)}</span>
              <span>ENTWICKLUNG ${fmtInt(need)} PKT, CA. ${mo} MONAT${mo === 1 ? '' : 'E'}</span>
              <span class="dim">1. MONAT CA. ${fmtMoney(fc.contrib)} GEWINN NACH WERBUNG</span>
              <button type="button" class="tbtn small" data-act="line-dev" data-line="${id}" data-arg="${vid}">ENTWICKELN</button></div>`;
          }).join('')}</div>`;
      }
      html += '</div>';
    }
    return html + '<p class="dim">Neue Modelle laufen als Projekt im Programm PROJ. Das alte Modell verkauft sich weiter, bis der Nachfolger im Handel ist. Die Dauer hängt von der Projektleistung ab: Projektteam, Entwicklung und Sonderschichten verkürzen sie.</p>';
  }

  techRow(t) {
    const g = this.game, rd = g.s.rd, all = g.allTechs();
    const done = g.techDone(t.id), avail = g.techAvailable(t), isCur = rd.current === t.id;
    const early = t.year && !done && g.s.time.year < t.year;
    const missing = t.req.filter((r) => !g.techDone(r)).map((r) => all.find((x) => x.id === r)?.name || r);
    const state = done ? '<span class="ok">ERFORSCHT</span>' : isCur ? '<span class="ok">IN ARBEIT</span>'
      : avail ? `<button type="button" class="tbtn small" data-act="tech" data-arg="${t.id}">FORSCHEN</button>`
        : early ? `<span class="dim">AB ${t.year}</span>` : '<span class="dim">GESPERRT</span>';
    return `<div class="shop-row ${done ? 'owned' : !avail && !isCur ? 'locked' : ''}">
      <div><b>${done ? '[X]' : isCur ? '[>]' : '[ ]'} ${esc(t.name)}</b> <span class="dim">${fmtInt(t.cost)} FP${t.year ? ` · AB ${t.year}` : ''}</span><br>
        <span class="dim">${esc(t.desc)}${!done && missing.length ? ` · BRAUCHT ERST: ${esc(missing.join(', '))}` : ''}</span></div>
      <div class="r">${state}</div>
    </div>`;
  }

  app_fue() {
    const g = this.game, rd = g.s.rd, ceo = g.s.player.stage >= 6;
    const curTech = rd.current === 'future' ? { name: futureName(rd.futureDone || 0), cost: futureCost(rd.futureDone || 0) } : g.allTechs().find((x) => x.id === rd.current);
    const budgets = ceo ? RD_BUDGETS_CEO : RD_BUDGETS;
    const fpm = g.rdPerMonth();
    const eta = curTech && fpm > 0 ? Math.max(0, Math.ceil((curTech.cost - rd.pool) / fpm)) : null;
    const baseDone = TECHS.filter((t) => g.techDone(t.id)).length;
    const newDone = ENDLESS_TECHS.filter((t) => g.techDone(t.id)).length;
    const next = ENDLESS_TECHS.find((t) => !g.techDone(t.id) && g.s.time.year < t.year);
    return `<h2>FORSCHUNG &amp; ENTWICKLUNG <span class="dim">LABOR GEBÄUDE D</span></h2>
      ${tiles([
        ['BUDGET', fmtMoney(rd.budget), 'PRO MONAT, GEHT VOM ERGEBNIS AB'],
        ['FORSCHUNGSPUNKTE', `+${fmtInt(fpm)} FP`, 'ZUM MONATSENDE'],
        ['GUTHABEN', `${fmtInt(rd.pool)} FP`, curTech ? `NÖTIG ${fmtInt(curTech.cost)} FP` : 'NICHTS AUSGEWÄHLT', curTech ? '' : 'bad'],
        ['ERFORSCHT', ceo ? `${baseDone + newDone}/${TECHS.length + ENDLESS_TECHS.length}` : `${baseDone}/${TECHS.length}`, `HÖCHSTQUALITÄT ${g.qualityCap()}`],
      ])}
      <div class="kv">
        <span>AKTUELL</span><span>${curTech ? `<b>${esc(curTech.name)}</b> · ${eta === 0 ? 'FERTIG ZUM MONATSENDE' : eta ? `NOCH CA. ${eta} MONAT${eta === 1 ? '' : 'E'}` : 'OHNE BUDGET KEIN FORTSCHRITT'}` : '<span class="err">NICHTS AUSGEWÄHLT, WÄHLE UNTEN EINE TECHNOLOGIE</span>'}</span>
        ${curTech ? `<span></span><span class="tbar big"><span style="width:${Math.min(100, (rd.pool / curTech.cost) * 100).toFixed(1)}%"></span></span>` : ''}
      </div>
      <div class="row"><span class="dim">BUDGET PRO MONAT</span>${budgets.map((b) => `<button type="button" class="tbtn small ${rd.budget === b ? 'chosen' : ''}" data-act="rd-budget" data-arg="${b}">${b ? fmtMoney(b) : 'KEINS'}</button>`).join('')}</div>
      ${ceo ? `<h3>NEUE TECHNOLOGIEN <span class="dim">${newDone}/${ENDLESS_TECHS.length}${next ? ` · NÄCHSTE AB ${next.year}: ${esc(next.name.toUpperCase())}` : ''}</span></h3>
      <p class="dim">Jede neue Technik erscheint in ihrem Erfindungsjahr. Je zwei erforschte heben die Höchstqualität um 1.</p>
      ${ENDLESS_TECHS.map((t) => this.techRow(t)).join('')}` : ''}
      <h3>${ceo ? 'KLASSISCHE TECHNIK' : 'TECHNOLOGIEN'} <span class="dim">${baseDone}/${TECHS.length}</span></h3>${TECHS.map((t) => this.techRow(t)).join('')}
      ${g.futureAvailable() ? `<h3>ZUKUNFTSFORSCHUNG <span class="dim">${rd.futureDone || 0} ERFORSCHT · HÖCHSTQUALITÄT ${g.qualityCap()}</span></h3>
      <div class="shop-row"><div><b>${rd.current === 'future' ? '[>]' : '[ ]'} ${esc(futureName(rd.futureDone || 0))}</b> <span class="dim">${fmtInt(futureCost(rd.futureDone || 0))} FP</span><br>
        <span class="dim">+1 Qualität für alle Linien und +1 Höchstqualität. Danach folgt die nächste Generation.</span></div>
        <div class="r">${rd.current === 'future' ? '<span class="ok">IN ARBEIT</span>' : '<button type="button" class="tbtn small" data-act="tech" data-arg="future">FORSCHEN</button>'}</div></div>` : ''}
      <p class="dim">Kreative Leute im Team erhöhen die Forschungspunkte.</p>`;
  }

  app_abt() {
    const g = this.game, d = g.s.dept, last = d.history.at(-1);
    const fc = g.deptForecast(12);
    const planSum = fc.reduce((a, x) => a + x.result, 0);
    const eco = g.economy(), eco6 = g.economyForecast(6);
    const past = d.history.slice(-3).map((h) => ({ ...h, kind: 'ist' }));
    const rowsData = [...past, ...fc.map((x) => ({ ...x, kind: 'plan' }))];
    const max = Math.max(1, ...rowsData.map((x) => Math.abs(x.result)));
    const cell = (v, cls = '') => `<td class="r ${cls}">${fmtShort(v)}</td>`;
    const rows = rowsData.map((h, k) => `${h.kind === 'plan' && (k === 0 || rowsData[k - 1].kind === 'ist') ? '<tr class="divider"><td colspan="8">PLANUNG, WENN ALLES SO BLEIBT</td></tr>' : ''}
      <tr class="${h.kind}"><td>${esc(h.label)}</td>${cell(h.revenue)}${cell(h.gross)}${cell(-h.payroll)}${cell(-h.rd)}${cell(-h.mkt)}${cell(h.result, h.result >= 0 ? 'ok' : 'err')}
      <td class="plan-bar"><span class="${h.result >= 0 ? 'pos' : 'neg'}" style="width:${((Math.abs(h.result) / max) * 100).toFixed(0)}%"></span></td></tr>`).join('');
    return `<h2>ABTEILUNGSERGEBNIS <span class="dim">${esc(g.stage.dept.toUpperCase())}</span></h2>
      ${tiles([
        ['LETZTER MONAT', last ? signed(last.result) : '–', last ? (d.posStreak ? `${d.posStreak} MONAT${d.posStreak === 1 ? '' : 'E'} IN FOLGE IM PLUS` : 'IM MINUS') : 'NOCH KEINE ZAHLEN', last ? (last.result >= 0 ? 'good' : 'bad') : ''],
        ['PLAN 12 MONATE', signed(planSum), 'SUMME DER ERGEBNISSE', planSum >= 0 ? 'good' : 'bad'],
        ['KONJUNKTUR', fmtPct(eco), `IN 6 MONATEN ${eco6 > eco + 0.01 ? '▲' : eco6 < eco - 0.01 ? '▼' : '►'} ${fmtPct(eco6)}`, eco < 0.95 ? 'bad' : ''],
        ['DEIN ANTEIL', last && last.result > 0 ? fmtMoney(last.result * DEPT_COMMISSION) : '–', `${fmtPct(DEPT_COMMISSION, 2)} VOM ERGEBNIS AUF DEINER ABRECHNUNG`],
      ])}
      <p class="dim">SO WIRD GERECHNET: UMSATZ − HERSTELLKOSTEN = VERKAUFSGEWINN. VERKAUFSGEWINN − PERSONAL − FORSCHUNG − MARKETING = ERGEBNIS. KOSTEN STEHEN MIT MINUS IN DER TABELLE.</p>
      <h3>MONATE <span class="dim">BETRÄGE IN ${cur()}</span></h3>
      ${table('<th>MONAT</th><th class="r">UMSATZ</th><th class="r">VERKAUFS&shy;GEWINN</th><th class="r">PERSONAL</th><th class="r">FORSCHUNG</th><th class="r">MARKETING</th><th class="r">ERGEBNIS</th><th></th>', rows)}
      <p class="dim">Die oberen Zeilen sind echte Zahlen, darunter die Planung ohne Zufall: Konjunkturprognose und Lebenszyklus der Modelle im Handel. Preise, Personal und neue Modelle ändern die Planung sofort. Bester Monat bisher: ${fmtMoney(Math.max(0, d.best))}.</p>`;
  }

  app_netz() {
    const g = this.game, net = g.s.net;
    if (!net.invest && !net.nodes.length) return '<h2>KB-NET <span class="dim">ONLINEDIENST</span></h2><p class="dim">Noch kein Budget. Herr Kessler will mit dir darüber sprechen.</p>';
    const frozen = g.netFrozen();
    const last = net.history.at(-1);
    const cities = NET_CITIES.map((c) => {
      const built = net.nodes.includes(c.id), cost = NET_NODE_COST(c.pop);
      return `<div class="shop-row ${built ? 'owned' : ''}">
        <div><b>${esc(c.name)}</b> <span class="dim">${fmtCount(c.pop)} EINWOHNER</span></div>
        <div class="r">${built ? '<span class="ok">KNOTEN AKTIV</span>' : `<button type="button" class="tbtn small" data-act="node" data-arg="${c.id}" ${net.invest < cost || frozen ? 'disabled' : ''}>BAUEN · ${fmtMoney(cost)}</button>`}</div>
      </div>`;
    }).join('');
    const up = NET_UPGRADES[net.qLevel];
    const comps = g.netCompetitors().map((c) => `${esc(c.name)} Q${c.q} · ${fmtDM(c.tariff)}`).join(' · ');
    const rows = net.history.slice(-6).reverse().map((h) => `<tr><td>${esc(h.label)}</td><td class="r">${fmtCount(h.subs)}</td><td class="r ${h.delta >= 0 ? 'ok' : 'err'}">${h.delta >= 0 ? '+' : ''}${fmtCount(h.delta)}</td><td class="r">${fmtShort(h.revenue)}</td><td class="r">${fmtShort(-h.cost)}</td><td class="r ${h.result >= 0 ? 'ok' : 'err'}">${fmtShort(h.result)}</td></tr>`).join('');
    return `<h2>KB-NET <span class="dim">ONLINEDIENST</span></h2>
      ${frozen ? '<p class="err">INVESTITIONEN VOM VORSTAND EINGEFROREN</p>' : ''}
      ${tiles([
        ['KUNDEN', fmtCount(net.subs), last ? `${last.delta >= 0 ? '+' : ''}${fmtCount(last.delta)} IM LETZTEN MONAT` : 'NOCH KEINE ZAHLEN', last && last.delta < 0 ? 'bad' : ''],
        ['ERGEBNIS', last ? signed(last.result) : '–', 'LETZTER MONAT', last ? (last.result >= 0 ? 'good' : 'bad') : ''],
        ['INVESTITION', fmtMoney(net.invest), 'NOCH VERFÜGBAR'],
        ['QUALITÄT', `${g.netQuality()}/10`, `${net.nodes.length}/${NET_CITIES.length} KNOTEN`],
      ])}
      <div class="kv">
        <span>REICHWEITE</span><span>${fmtCount(g.netCovered())} EINWOHNER · ${fmtPct(g.adoption(), 1)} DAVON ONLINE</span>
        <span>TECHNIK</span><span>${esc(NET_UPGRADES[net.qLevel - 1]?.name || 'Modems mit 2.400 Baud')}</span>
        <span>BETRIEB</span><span>${fmtDM(NET_NODE_UPKEEP)} JE KNOTEN UND MONAT</span>
        <span>KONKURRENZ</span><span>${comps}</span>
      </div>
      <div class="row"><span class="dim">TARIF/MONAT</span>${NET_TARIFFS.map((x) => `<button type="button" class="tbtn small ${net.tariff === x ? 'chosen' : ''}" data-act="tariff" data-arg="${x}">${fmtDM(x)} · ~${fmtPct(g.netShareEstimate(x))}</button>`).join('')}</div>
      <div class="row"><span class="dim">MARKETING</span>${MARKETING.map((mk, k) => `<button type="button" class="tbtn small ${net.marketing === k ? 'chosen' : ''}" data-act="net-mk" data-arg="${k}">${mk.label}${mk.cost ? ` · ${fmtMoney(mk.cost)}/MONAT` : ''}</button>`).join('')}</div>
      ${up ? `<div class="row"><button type="button" class="tbtn" data-act="net-up" ${net.invest < up.cost || frozen ? 'disabled' : ''}>AUSBAU: ${esc(up.name.toUpperCase())} · ${fmtMoney(up.cost)}</button><span class="dim">+QUALITÄT</span></div>` : '<p class="ok">TECHNIK AUF DEM NEUESTEN STAND</p>'}
      <h3>EINWAHLKNOTEN ${net.nodes.length}/${NET_CITIES.length}</h3>${cities}
      ${rows ? `<h3>LETZTE MONATE <span class="dim">BETRÄGE IN ${cur()}</span></h3>${table('<th>MONAT</th><th class="r">KUNDEN</th><th class="r">NEU</th><th class="r">UMSATZ</th><th class="r">KOSTEN</th><th class="r">ERGEBNIS</th>', rows)}` : '<p class="dim">Die ersten Kunden kommen zum Monatsende, sobald ein Knoten steht.</p>'}`;
  }

  app_fin() {
    const g = this.game, c = g.s.corp, sh = g.s.shares;
    if (!c.active) return '<h2>FINANZEN</h2><p class="dim">Noch nicht im Vorstand.</p>';
    const M = fmtMoney;
    const last = c.history.at(-1);
    const owned = c.owned.map((o) => {
      const st = STARTUPS.find((x) => x.id === o.id), v = g.startupValue(o.id);
      return `<div class="shop-row"><div><b>${esc(st.name)}</b> <span class="dim">${esc(st.desc)}</span><br>
        GEKAUFT FÜR ${M(o.paid)} · WERT HEUTE <span class="${v >= o.paid ? 'ok' : 'err'}">${M(v)}</span> · VERBRENNT ${M(st.burn)} IM MONAT</div>
        <div class="r"><button type="button" class="tbtn small" data-act="sell-st" data-arg="${o.id}">VERKAUFEN · ${M(v * 0.9)}</button></div></div>`;
    }).join('');
    const offers = c.offers.map((id) => {
      const st = STARTUPS.find((x) => x.id === id), v = g.startupValue(id);
      return `<div class="shop-row"><div><b>${esc(st.name)}</b> <span class="dim">${esc(st.desc)}</span><br>
        KAUFPREIS ${M(v)} · VERBRENNT ${M(st.burn)} IM MONAT</div>
        <div class="r"><button type="button" class="tbtn small" data-act="buy-st" data-arg="${id}" ${c.cash < v ? 'disabled' : ''}>KAUFEN</button></div></div>`;
    }).join('');
    const hist = c.history.slice(-6).reverse();
    const showSt = hist.some((h) => Math.abs(h.startups) >= 1);
    const S = fmtShort;
    const rows = hist.map((h) => `<tr><td>${esc(h.label)}</td><td class="r">${S(h.legacy)}</td><td class="r">${S(h.bereich)}</td><td class="r">${S(h.subs || 0)}</td><td class="r">${S(h.fin || 0)}</td>${showSt ? `<td class="r">${S(h.startups)}</td>` : ''}<td class="r">${S(-h.interest)}</td><td class="r ${h.result >= 0 ? 'ok' : 'err'}">${S(h.result)}</td></tr>`).join('');
    return `<h2>FINANZEN <span class="dim">KONZERN · RESSORT ${esc(g.stage.title.toUpperCase())}</span></h2>
      ${tiles([
        ['KONZERNKASSE', M(c.cash), c.negMonths ? `${c.negMonths} MONAT(E) IM MINUS` : 'VERFÜGBAR', c.cash < 0 ? 'bad' : ''],
        ['ERGEBNIS', last ? signed(last.result) : '–', 'LETZTER MONAT', last ? (last.result >= 0 ? 'good' : 'bad') : ''],
        ['KB-AKTIE', fmtDM(sh.price), `BÖRSE: ${g.mood()}`],
        ['BÖRSENWERT', M(sh.price * c.shares), `${fmtCount(c.shares)} AKTIEN`],
      ])}
      <div class="kv">
        <span>KREDITE</span><span>${M(c.debt)} · Ø ${fmtPct(g.loanRate(), 1)} ZINS · BONITÄT ${g.rating()} <button type="button" class="tbtn small dimbtn" data-act="goto" data-arg="bank">ZUR BANK</button></span>
        <span>KURS VOR DEM HYPE</span><span>${fmtDM(c.base)}</span>
        <span>DEIN ANTEIL</span><span>${fmtInt(sh.owned)} AKTIEN · ${fmtPct(sh.owned / c.shares, 4)}</span>
      </div>
      <div class="row"><span class="dim">DIVIDENDE</span>${DIVIDEND_POLICIES.map((d) => `<button type="button" class="tbtn small ${c.policy === d.id ? 'chosen' : ''}" data-act="policy" data-arg="${d.id}">${d.label} · ${fmtPct(d.payout)}</button>`).join('')}</div>
      <div class="row"><span class="dim">KAPITAL</span>
        <button type="button" class="tbtn small" data-act="issue" ${g.canIssue() ? '' : 'disabled'}>KAPITALERHÖHUNG 10 % · CA. ${M(g.issueValue())}</button>
        ${g.canIpo() ? `<button type="button" class="tbtn small" data-act="ipo">KB-NET AN DIE BÖRSE (49 %) · CA. ${M(g.ipoValue())}</button>` : c.ipo ? '<span class="dim">KB-NET IST BÖRSENNOTIERT, 49 % GEHÖREN ANLEGERN</span>' : ''}</div>
      <p class="dim">Eine Kapitalerhöhung bringt Geld, verwässert aber deinen Stimmanteil und drückt kurz den Kurs. Einmal pro Jahr möglich.</p>
      ${owned ? `<h3>BETEILIGUNGEN</h3>${owned}` : ''}
      ${offers ? `<h3>ANGEBOTE VOM NEUEN MARKT</h3>${offers}` : ''}
      ${this.finOverview()}
      ${rows ? `<h3>KONZERNERGEBNIS <span class="dim">PRO MONAT · BETRÄGE IN ${cur()}</span></h3>${table(`<th>MONAT</th><th class="r">STAMMGESCHÄFT</th><th class="r">DEINE SPARTE</th><th class="r">TÖCHTER</th><th class="r">ANLAGEN</th>${showSt ? '<th class="r">START-UPS</th>' : ''}<th class="r">ZINSEN</th><th class="r">ERGEBNIS</th>`, rows)}
      <p class="dim">STAMMGESCHÄFT = GROSSRECHNER UND SERVICE. DEINE SPARTE = ERGEBNIS AUS DEM PROGRAMM ABT. TÖCHTER UND ANLAGEN SIEHE PROGRAMME TÖCHTER UND INVEST. ERGEBNIS = SUMME DAVON, ES FLIESST IN DIE KONZERNKASSE.</p>` : '<p class="dim">Das erste Konzernergebnis kommt zum Monatsende.</p>'}`;
  }

  app_rat() {
    const g = this.game;
    if (!g.perk('berater')) return '<h2>BERATER</h2><p class="dim">Wird im Vermächtnis-Baum freigeschaltet.</p>';
    const list = g.advice();
    const CATS = { krise: 'KRISE', abwehr: 'ÜBERNAHMEABWEHR', wert: 'FIRMENWERT', produkte: 'PRODUKTE', personal: 'PERSONAL' };
    const count = (k) => list.filter((a) => a.cat === k).length;
    const groups = Object.entries(CATS).map(([k, name]) => {
      const items = list.filter((a) => a.cat === k);
      if (!items.length) return '';
      return `<h3>${name} <span class="dim">${items.length}</span></h3>` + items.map((a) => `<div class="shop-row advice ${a.prio >= 85 ? 'urgent' : ''}">
        <div><b>${esc(a.title)}</b><br><span class="dim">${esc(a.why)}</span></div>
        <div class="r">${a.label && a.run ? `<button type="button" class="tbtn small" data-act="advice" data-arg="${esc(a.id)}">${esc(a.label)}</button>` : a.app ? `<button type="button" class="tbtn small dimbtn" data-act="goto" data-arg="${a.app}">ANSEHEN</button>` : ''}</div>
      </div>`).join('');
    }).join('');
    return `<h2>BERATER <span class="dim">EMPFEHLUNGEN</span></h2>
      ${tiles([
        ['EMPFEHLUNGEN', String(list.length), list.length ? 'WICHTIGSTE ZUERST' : 'ALLES IM GRÜNEN BEREICH', list.some((a) => a.prio >= 85) ? 'bad' : 'good'],
        ['KRISE', String(count('krise')), g.perk('fruehwarn') ? 'BLICK 12 MONATE VORAUS' : 'BLICK 6 MONATE VORAUS', count('krise') ? 'bad' : ''],
        ['FIRMENWERT', String(count('wert') + count('produkte')), 'CHANCEN'],
        ['ÜBERNAHME', String(count('abwehr')), g.perk('aktionaere') ? `+${4 * g.perk('aktionaere')} % TREUE STIMMEN` : 'SCHUTZ IM VERMÄCHTNIS'],
      ])}
      ${groups || '<p class="ok">Keine Empfehlungen. Die Firma läuft.</p>'}`;
  }

  // Auswahlknöpfe für eine Manager-Einstellung
  mgrOpts(id, key, opts) {
    const m = this.game.mgr(id);
    return opts.map(([val, label]) => `<button type="button" class="tbtn small ${String(m[key]) === String(val) ? 'chosen' : ''}" data-act="mgr-set" data-arg="${id}" data-key="${key}" data-val="${esc(String(val))}">${esc(label)}</button>`).join('');
  }
  mgrToggle(id, key, label) {
    const on = !!this.game.mgr(id)[key];
    return `<button type="button" class="tbtn small ${on ? 'chosen' : ''}" data-act="mgr-set" data-arg="${id}" data-key="${key}" data-val="${!on}">${on ? '☑' : '☐'} ${esc(label)}</button>`;
  }

  app_mgmt(i) {
    const g = this.game, st = g.s.player.stage, log = g.s.managers.log;
    const hired = Object.keys(MANAGERS).filter((id) => g.mgr(id).on);
    const settings = {
      forschung: () => {
        const lines = g.linesVisible().filter(([id]) => g.lineUnlocked(id)).map(([id, d]) => [id, `QUALITÄT ${d.name.toUpperCase()}`]);
        const cur = g.s.rd.current;
        return `<div class="row"><span class="dim">SCHWERPUNKT</span>${this.mgrOpts('forschung', 'focus', [['auto', 'AUSGEWOGEN'], ['unlock', 'NEUE PRODUKTE ZUERST'], ['cheap', 'SCHNELL UND BILLIG'], ...lines, ...(g.futureAvailable() ? [['future', 'ZUKUNFTSFORSCHUNG']] : [])])}</div>
          <p class="dim">GERADE IN ARBEIT: ${cur ? esc(cur === 'future' ? futureName(g.s.rd.futureDone || 0) : g.allTechs().find((t) => t.id === cur)?.name || cur) : g.researchChoice('auto') ? 'NICHTS' : 'NICHTS MEHR ZU ERFORSCHEN, NEUE TECHNIK GIBT ES SPÄTER'}. DAS BUDGET LEGST DU WEITER IM PROGRAMM F&amp;E FEST.</p>`;
      },
      produkt: () => `<div class="row"><span class="dim">AUSFÜHRUNG NEUER MODELLE</span>${this.mgrOpts('produkt', 'variant', [['auto', 'AM PROFITABELSTEN'], ...Object.entries(MODEL_VARIANTS).map(([v, d]) => [v, d.name.toUpperCase()])])}</div>
        <div class="row"><span class="dim">NEUES MODELL, WENN ES MEHR</span>${this.mgrOpts('produkt', 'metric', [['gewinn', 'GEWINN'], ['umsatz', 'UMSATZ']])}<span class="dim">BRINGT, UND ZWAR MINDESTENS</span>${this.mgrOpts('produkt', 'better', [[0, '+0 %'], [0.15, '+15 %'], [0.3, '+30 %'], [0.5, '+50 %']])}</div>
        <div class="row">${this.mgrToggle('produkt', 'price', 'PREISE OPTIMIEREN')}${this.mgrToggle('produkt', 'marketing', 'MARKETING OPTIMIEREN')}${this.mgrToggle('produkt', 'interrupt', 'ANDERE PROJEKTE DAFÜR PAUSIEREN')}</div>
        <p class="dim">FERTIGE MODELLE BRINGT ER SOFORT ZUM BESTEN PREIS IN DEN HANDEL. EINE NEUE ENTWICKLUNG STARTET ER NUR, WENN DAS NEUE MODELL BEIM ERSCHEINEN UM DIE GEWÄHLTE SCHWELLE MEHR ${g.mgr('produkt').metric === 'umsatz' ? 'UMSATZ' : 'GEWINN NACH WERBUNG'} BRINGT ALS DAS ALTE ZU DIESEM ZEITPUNKT. BISHER: ${g.mgr('produkt').launched || 0} EINGEFÜHRT, ${g.mgr('produkt').started || 0} ENTWICKLUNGEN GESTARTET.</p>`,
      projekt: () => `<div class="row"><span class="dim">REIHENFOLGE</span>${this.mgrOpts('projekt', 'order', [['produkt', 'NEUE PRODUKTE ZUERST'], ['praemie', 'HÖCHSTE PRÄMIE JE PUNKT'], ['schnell', 'KÜRZESTE ZUERST']])}</div>
        <div class="row"><span class="dim">ARBEITSZEIT IM PROJEKT</span>${this.mgrOpts('projekt', 'share', [['keep', 'NICHT ÄNDERN'], ...PROJECT_SHARES.filter((x) => x > 0).map((x) => [x, fmtPct(x)])])}</div>
        <p class="dim">STARTET DAS NÄCHSTE PROJEKT SOFORT, WENN EINS FERTIG IST. ${g.s.projects.active ? `GERADE: ${esc(g.s.projects.active.short || g.s.projects.active.name)}` : `${g.s.projects.offered.length} PROJEKTE WARTEN`}. MIT DEM PRODUKTMANAGEMENT ZUSAMMEN WERDEN NEUE MODELLE AUTOMATISCH GEPLANT UND ENTWICKELT.</p>`,
      personal: () => `<div class="row">${this.mgrToggle('personal', 'raise', 'GEHALT +10 % BEI MORAL UNTER 40 %')}${this.mgrToggle('personal', 'train', 'WEITERBILDUNG, SOLANGE BUDGET FREI IST')}${this.mgrToggle('personal', 'hire', 'FREIE STELLEN BESETZEN')}</div>
        <p class="dim">GELOBT WIRD IMMER: JEDEN MONAT DAS GANZE KERNTEAM.${g.mgr('personal').lastPraise ? ` ZULETZT ${esc(g.mgr('personal').lastPraise.date.toUpperCase())}: ${g.mgr('personal').lastPraise.n} LEUTE.` : ''}</p>`,
      finanz: () => {
        const m = g.mgr('finanz'), c = g.s.corp;
        const assets = FIN_ASSETS.reduce((a, x) => a + (c.assets[x.id] || 0), 0);
        const steps = [100, 250, 500, 1000];
        const limits = [0, 250, 500, 1000, 2500];
        const reserves = [50, 100, 250, 500];
        const disp = (dm) => Math.round(dm / fromCur(1e6));
        return `<div class="kv">
            <span>VERWALTET</span><span><b>${fmtMoney(m.pot + assets)}</b> · DAVON ${fmtMoney(m.pot)} NOCH IM TOPF</span>
            <span>EINGEZAHLT</span><span>${fmtMoney(m.given)} VON DIR · ERTRÄGE BISHER ${fmtMoney(m.earned)} · WIEDER ANGELEGT ${fmtMoney(m.taken)}</span>
            <span>EIGENE KREDITE</span><span>${fmtMoney(g.mgrDebt())} VON ${fmtMoney(m.debtLimit)} LIMIT · ERWARTETE RENDITE ${fmtPct(g.finExpected(), 1)}</span>
            <span>BILANZ</span><span class="${g.mgrBalance('finanz').gain >= 0 ? 'ok' : 'err'}"><b>${signed(g.mgrBalance('finanz').gain)}</b> NACH ZINSEN (${fmtMoney(m.interestPaid || 0)}) UND GEHALT · UMSATZ ${fmtMoney(m.turnover || 0)} <button type="button" class="tbtn small dimbtn" data-act="goto" data-arg="buch">DETAILS</button></span>
          </div>
          <h3>STATISTIK <span class="dim">SEIT DER EINSTELLUNG</span></h3>
          ${table('<th>POSTEN</th><th class="r">BETRAG</th>', g.mgrBalance('finanz').rows.map(([l, v, x]) => `<tr><td>${esc(l)}</td><td class="r ${(v ?? 0) < 0 ? 'err' : ''}">${fmtMoney(v ?? x)}</td></tr>`).join('')
            + `<tr class="sum"><td><b>ERGEBNIS</b></td><td class="r ${g.mgrBalance('finanz').gain >= 0 ? 'ok' : 'err'}"><b>${signed(g.mgrBalance('finanz').gain)}</b></td></tr>`)}
          <p class="dim">AKTIENRÜCKKÄUFE BISHER: ${fmtMoney(m.repoSpent || 0)} · ERWEITERUNGEN: ${fmtMoney(m.projectsSpent || 0)} · GETILGT: ${fmtMoney(m.repaid || 0)}</p>
          <div class="row"><span class="dim">GELD GEBEN</span>${steps.map((v) => `<button type="button" class="tbtn small" data-act="fin-give" data-arg="${v}">${fmtMoney(fromCur(v * 1e6))}</button>`).join('')}
            <label class="prompt bank-in">MIO.<input id="fin-amt-${i}" class="tinput" inputmode="decimal" autocomplete="off" placeholder="z. B. 600"></label>
            <button type="button" class="tbtn small" data-act="fin-give-input">GEBEN</button></div>
          <div class="row"><span class="dim">ZURÜCK</span><button type="button" class="tbtn small dimbtn" data-act="fin-recall" ${m.pot > 0 ? '' : 'disabled'}>TOPF IN DIE KASSE</button><button type="button" class="tbtn small dimbtn" data-act="fin-recall-all">ALLES VERKAUFEN UND ZURÜCK</button></div>
          <div class="row"><span class="dim">STRATEGIE</span>${this.mgrOpts('finanz', 'strategy', Object.entries(FIN_STRATEGIES).map(([k, d]) => [k, d.name.toUpperCase()]))}</div>
          <div class="row">${this.mgrToggle('finanz', 'expand', 'UNTERNEHMENSERWEITERUNGEN KAUFEN')}${this.mgrToggle('finanz', 'reinvest', 'ERTRÄGE WIEDER ANLEGEN')}${this.mgrToggle('finanz', 'repo', 'AKTIEN ZURÜCKKAUFEN, WENN DER KURS SCHWACH IST')}</div>
          <div class="row">${this.mgrToggle('finanz', 'debt', 'KREDITE AUFNEHMEN, WENN ES SICH LOHNT')}${this.mgrToggle('finanz', 'repay', 'TEURE KREDITE TILGEN')}${this.mgrToggle('finanz', 'repayAll', 'ALLE KREDITE TILGEN, WENN GENUG DA IST')}</div>
          <div class="row"><span class="dim">SCHULDEN-LIMIT</span>${limits.map((v) => `<button type="button" class="tbtn small ${disp(m.debtLimit) === v ? 'chosen' : ''}" data-act="mgr-set" data-arg="finanz" data-key="debtLimit" data-val="${Math.round(fromCur(v * 1e6))}">${v ? fmtMoney(fromCur(v * 1e6)) : 'KEINE'}</button>`).join('')}
            <label class="prompt bank-in">MIO.<input id="fin-limit-${i}" class="tinput" inputmode="decimal" autocomplete="off" placeholder="${disp(m.debtLimit)}"></label><button type="button" class="tbtn small" data-act="fin-limit-input">SETZEN</button></div>
          <div class="row"><span class="dim">KASSENRESERVE</span>${reserves.map((v) => `<button type="button" class="tbtn small ${disp(m.reserve) === v ? 'chosen' : ''}" data-act="mgr-set" data-arg="finanz" data-key="reserve" data-val="${Math.round(fromCur(v * 1e6))}">${fmtMoney(fromCur(v * 1e6))}</button>`).join('')}</div>
          <p class="dim">STRATEGIEN: SICHER 70 % ANLEIHEN, 30 % IMMOBILIEN · AUSGEWOGEN 40/30/30 · OFFENSIV 70 % FONDS · NACH BÖRSENLAGE: IM AUFSCHWUNG VIEL FONDS, VOR EINBRÜCHEN RAUS. KREDITE NIMMT SIE NUR BIS ZUM LIMIT UND NUR, WENN DER ZINS MINDESTENS 1 PROZENTPUNKT UNTER DER ERWARTETEN RENDITE LIEGT. TILGT KREDITE, DEREN ZINS ÜBER DER RENDITE LIEGT, AUCH FREMDE. DIE KASSENRESERVE BLEIBT IMMER STEHEN.</p>`;
      },
      beteiligung: () => {
        const m = g.mgr('beteiligung'), target = g.holdingTarget();
        const budgets = MGR_BUDGETS.map((v) => Math.round(fromCur(v)));
        const avail = SUBSIDIARIES.filter((d) => g.subAvailable(d));
        return `<div class="kv">
            <span>TOPF</span><span><b>${fmtMoney(m.pot)}</b> ${m.pot ? '<button type="button" class="tbtn small dimbtn" data-act="mgr-pot">AUFLÖSEN</button>' : ''}</span>
            ${target && m.buy ? `<span>SPART AUF</span><span>${esc(target.name)} · ${fmtMoney(g.subPrice(target.id))} <span class="dim">(${fmtPct(Math.min(1, m.pot / g.subPrice(target.id)))} ERREICHT)</span></span>` : ''}
          </div>
          <div class="kv"><span>BILANZ</span><span class="${g.mgrBalance('beteiligung').gain >= 0 ? 'ok' : 'err'}"><b>${signed(g.mgrBalance('beteiligung').gain)}</b> · ${(m.bought || []).length} FIRMEN GEKAUFT · ${fmtMoney(m.spent || 0)} AUSGEGEBEN <button type="button" class="tbtn small dimbtn" data-act="goto" data-arg="buch">DETAILS</button></span></div>
          <div class="row"><span class="dim">GELD GEBEN</span>${[50, 100, 250, 500].map((v) => `<button type="button" class="tbtn small" data-act="hold-give" data-arg="${v}">${fmtMoney(fromCur(v * 1e6))}</button>`).join('')}
            <label class="prompt bank-in">MIO.<input id="hold-amt-${i}" class="tinput" inputmode="decimal" autocomplete="off" placeholder="z. B. 300"></label><button type="button" class="tbtn small" data-act="hold-give-input">GEBEN</button></div>
          <div class="row"><span class="dim">BUDGET PRO MONAT</span>${budgets.map((v) => `<button type="button" class="tbtn small ${Math.abs(m.budget - v) < 1 ? 'chosen' : ''}" data-act="mgr-set" data-arg="beteiligung" data-key="budget" data-val="${v}">${fmtMoney(v)}</button>`).join('')}</div>
          <div class="row">${this.mgrToggle('beteiligung', 'buy', 'KAUFEN')}${this.mgrToggle('beteiligung', 'upgrade', 'AUSBAUEN')}${this.mgrToggle('beteiligung', 'fix', 'SANIEREN')}${this.mgrToggle('beteiligung', 'offers', 'KAUFANGEBOTE ANNEHMEN')}${this.mgrToggle('beteiligung', 'keepBonus', 'FIRMEN MIT VORTEIL BEHALTEN')}${this.mgrToggle('beteiligung', 'saveFor', 'AUF DIE NÄCHSTE FIRMA SPAREN')}</div>
          ${m.buy ? `<div class="row"><span class="dim">KAUFZIEL</span>${this.mgrOpts('beteiligung', 'target', [['auto', 'BESTE RENDITE'], ...avail.map((d) => [d.id, d.name.toUpperCase()])])}</div>` : ''}
          <p class="dim">ER HANDELT SOFORT, SOBALD DER TOPF REICHT: KAUFEN, AUSBAUEN, SANIEREN, ANGEBOTE ANNEHMEN. DAS BUDGET WANDERT ZUM MONATSWECHSEL AUS DER KONZERNKASSE IN DEN TOPF, ABER NUR, WENN DANACH NOCH EINE RESERVE BLEIBT. RUTSCHT DIE KASSE INS MINUS, GIBT DER TOPF GELD ZURÜCK. BEIM SPAREN AUF EINE FIRMA WIRD NUR AUS DEM ÜBERSCHUSS AUSGEBAUT.</p>`;
      },
    };
    const cards = Object.entries(MANAGERS).map(([id, d]) => {
      const m = g.mgr(id), locked = st < d.minStage || (id === 'beteiligung' && !g.s.corp.active);
      const mine = log.filter((x) => x.who === id).slice(0, 4);
      return `<div class="member ${locked ? 'locked' : ''}">
        <div><b>${esc(d.name.toUpperCase())}</b> ${m.on ? `<span class="ok">● ${esc(d.person)}</span>` : ''} <span class="dim">· ${fmtDM(g.managerSalary(id))} IM MONAT</span></div>
        <p class="dim">${esc(d.desc)}</p>
        ${locked ? `<p class="dim">AB ${esc(STAGES[d.minStage].title.toUpperCase())}</p>`
          : m.on ? `${settings[id]()}
            ${mine.length ? `<ul class="tlist">${mine.map((x) => `<li><span class="dim">${esc(x.date)}</span> ${esc(x.text)}</li>`).join('')}</ul>` : '<p class="dim">Noch nichts zu tun gehabt.</p>'}
            <div class="row">${this.confirmMgr === id ? `<span class="err">WIRKLICH KÜNDIGEN?</span> <button type="button" class="tbtn small" data-act="mgr-fire-yes" data-arg="${id}">JA</button> <button type="button" class="tbtn small" data-act="mgr-fire-no">NEIN</button>` : `<button type="button" class="tbtn small dimbtn" data-act="mgr-fire" data-arg="${id}">KÜNDIGEN</button>`}</div>`
            : `<div class="row"><button type="button" class="tbtn" data-act="mgr-hire" data-arg="${id}">${esc(d.person.toUpperCase())} EINSTELLEN · ${fmtDM(g.managerSalary(id))} IM MONAT</button></div>`}
      </div>`;
    }).join('');
    return `<h2>MANAGER <span class="dim">AUTOMATISIERUNG</span></h2>
      ${tiles([
        ['MANAGER', `${hired.length} VON ${Object.keys(MANAGERS).length}`, 'EINGESTELLT'],
        ['KOSTEN', fmtMoney(g.managerPayroll()), 'PRO MONAT'],
        ['BUDGET FREI', fmtMoney(g.personalBudget() - g.payroll()), 'IM PERSONALBUDGET', g.payroll() > g.personalBudget() ? 'bad' : ''],
        g.mgr('finanz').on ? ['VERMÖGENSVERWALTUNG', fmtMoney(g.mgr('finanz').pot + FIN_ASSETS.reduce((a, x) => a + (g.s.corp.assets[x.id] || 0), 0)), 'VERWALTET'] : g.mgr('beteiligung').on ? ['TOPF', fmtMoney(g.mgr('beteiligung').pot), 'BETEILIGUNGEN'] : null,
      ])}
      ${cards}`;
  }

  // Eingabe in Mio. der Anzeigewährung, z. B. „600“ oder „1,5“
  amountInput(sel) {
    const el = this.root.querySelector(sel);
    const v = parseFloat(String(el?.value || '').replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? Math.round(fromCur(v * 1e6)) : 0;
  }
  bankInput(i) {
    const el = this.root.querySelector(`#bank-amt-${i}`);
    const v = parseFloat(String(el?.value || '').replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? Math.round(fromCur(v * 1e6)) : 0;
  }
  bankPreview(i) {
    const g = this.game, el = this.root.querySelector(`#bank-quote-${i}`);
    if (!el) return;
    const amt = this.bankInput(i);
    this.bankAmt = this.root.querySelector(`#bank-amt-${i}`)?.value || '';
    if (!amt) { el.textContent = 'Betrag in Mio. eingeben.'; return; }
    const q = g.loanQuote(this.bankType || 'variabel', amt);
    el.textContent = q.ok
      ? `${fmtMoney(amt)} zu ${fmtPct(q.rate, 2)} im Jahr: ${fmtMoney(q.interest)} Zinsen im Monat${q.principal ? ` plus ${fmtMoney(q.principal)} Tilgung` : ''}. Bonität danach: ${g.rating(g.s.corp.debt + amt)}.`
      : `Mindestens ${fmtMoney(q.min)} für diese Kreditart.`;
  }

  app_bank(i) {
    const g = this.game, c = g.s.corp;
    if (!c.active) return '<h2>BANK</h2><p class="dim">Erst im Vorstand verfügbar.</p>';
    const types = LOAN_TYPES.filter((t) => g.loanTypeAvailable(t));
    if (!types.some((t) => t.id === this.bankType)) this.bankType = 'variabel';
    const ratio = c.debt / Math.max(1, g.creditLimit());
    const presets = [50, 100, 250, 600, 1000, 2500];
    const loans = c.loans.map((l) => {
      const t = LOAN_TYPES.find((x) => x.id === l.type), r = g.loanRateOf(l);
      return `<tr><td>${esc(t.name)}${t.fee ? `<br><span class="dim">${fmtPct(t.fee)} GEBÜHR BEI TILGUNG</span>` : ''}</td><td class="r">${fmtShort(l.amount)}</td><td class="r">${fmtPct(r, 2)}${t.fixed ? ' FEST' : ''}</td><td class="r">${fmtShort((l.amount * r) / 12)}</td>
        <td class="r">${t.term ? `${l.left} MON.` : '–'}</td>
        <td class="r"><button type="button" class="tbtn small" data-act="bank-repay" data-arg="${l.id}" ${c.cash < g.repayCost(l, Math.min(l.amount, fromCur(100e6))) ? 'disabled' : ''}>−${fmtShort(Math.min(l.amount, fromCur(100e6)))}</button>
          <button type="button" class="tbtn small dimbtn" data-act="bank-repay" data-arg="${l.id}" data-val="all" ${c.cash < g.repayCost(l, l.amount) ? 'disabled' : ''}>ALLES</button></td></tr>`;
    }).join('');
    const rateRows = [0, 0.5, 1, 1.5, 2, 3].map((x) => {
      const debt = g.creditLimit() * x;
      return `<span>${x === 0 ? 'OHNE SCHULDEN' : `SCHULDEN ${fmtMoney(debt)}`}</span><span>${fmtPct(g.loanTypeRate('variabel', debt), 2)} VARIABEL · BONITÄT ${g.rating(debt)}</span>`;
    }).join('');
    return `<h2>BANK <span class="dim">KREDITE UND ANLEIHEN</span></h2>
      ${tiles([
        ['SCHULDEN', fmtMoney(c.debt), `${c.loans.length} KREDIT${c.loans.length === 1 ? '' : 'E'}`],
        ['ZINSEN', fmtMoney(g.loanInterestMonth()), `PRO MONAT · Ø ${fmtPct(g.loanRate(), 1)}`],
        ['BONITÄT', g.rating(), `${fmtPct(ratio)} DER BONITÄTSGRENZE`, ratio > 1 ? 'bad' : ratio < 0.5 ? 'good' : ''],
        ['MARKTZINS', fmtPct(g.marketRate(), 1), `${g.s.time.year}${g.perk('zins') ? ` · −${g.perk('zins')} PKT. VERMÄCHTNIS` : ''}`],
      ])}
      <div class="kv">
        <span>BONITÄTSGRENZE</span><span>${fmtMoney(g.creditLimit())} <span class="dim">(500 MIO. DM, EIN VIERTEL DES BÖRSENWERTS UND DAS DREIFACHE JAHRESERGEBNIS${g.perk('kredit') ? `, +${50 * g.perk('kredit')} % VERMÄCHTNIS` : ''})</span></span>
        <span>KONZERNKASSE</span><span>${fmtMoney(c.cash)}</span>
      </div>
      <h3>NEUER KREDIT</h3>
      <div class="loan-types">${types.map((t) => `<button type="button" class="loan-type ${this.bankType === t.id ? 'chosen' : ''}" data-act="bank-type" data-arg="${t.id}">
        <b>${esc(t.name.toUpperCase())}</b><span>${fmtPct(g.loanTypeRate(t.id), 2)}${t.fixed ? ' FEST' : ' VARIABEL'}${t.term ? ` · ${t.term / 12} JAHRE` : ''}</span><small>${esc(t.desc)}</small></button>`).join('')}</div>
      <div class="row"><span class="dim">BETRAG</span>${presets.map((v) => `<button type="button" class="tbtn small" data-act="bank-preset" data-arg="${v}">${v >= 1000 ? `${v / 1000} MRD.` : `${v} MIO.`}</button>`).join('')}</div>
      <div class="row"><label class="prompt bank-in" for="bank-amt-${i}">BETRAG IN MIO. ${cur()}
        <input id="bank-amt-${i}" class="bank-amt task-input" data-pane="${i}" inputmode="decimal" autocomplete="off" placeholder="z. B. 600" value="${esc(this.bankAmt || '')}"></label>
        <button type="button" class="tbtn" data-act="bank-take">KREDIT AUFNEHMEN</button></div>
      <p class="dim" id="bank-quote-${i}">Betrag in Mio. eingeben.</p>
      ${loans ? `<h3>LAUFENDE KREDITE <span class="dim">BETRÄGE IN ${cur()}</span></h3>${table('<th>ART</th><th class="r">OFFEN</th><th class="r">ZINS</th><th class="r">ZINSEN/MONAT</th><th class="r">REST</th><th class="r">TILGEN</th>', loans)}
      <div class="row"><span class="dim">EIGENER BETRAG TILGEN</span><button type="button" class="tbtn small" data-act="bank-repay-input">EINGEGEBENEN BETRAG TILGEN</button><span class="dim">(TEUERSTE KREDITE OHNE GEBÜHR ZUERST)</span></div>` : '<p class="dim">Keine Kredite.</p>'}
      <h3>SO TEUER WIRD ES <span class="dim">VARIABLER ZINS JE NACH SCHULDEN</span></h3>
      <div class="kv">${rateRows}</div>
      <p class="dim">Kredite gibt es in jeder Höhe. Bis zur halben Bonitätsgrenze gilt der normale Zins, darüber steigt der Aufschlag, über der Grenze immer steiler. Feste Kredite behalten ihren Zins, auch wenn du später mehr Schulden machst. Ist eine Rate fällig und die Kasse leer, springt das Kontokorrent ein.</p>`;
  }

  app_toch() {
    const g = this.game, c = g.s.corp;
    if (!c.active) return '<h2>TOCHTERFIRMEN</h2><p class="dim">Erst im Vorstand verfügbar.</p>';
    const owned = c.subs.map((o) => {
      const d = g.subDef(o.id), val = g.subValue(o), prof = g.subProfit(o);
      const trend = o.drift >= 1.1 ? '<span class="ok">▲ LÄUFT SEHR GUT</span>' : o.drift < 0.85 ? '<span class="err">▼ IN SCHWIERIGKEITEN</span>' : '<span class="dim">● STABIL</span>';
      const up = o.level < SUB_MAX_LEVEL
        ? `<button type="button" class="tbtn small" data-act="sub-up" data-arg="${o.id}" ${c.cash < g.subUpgradeCost(o) ? 'disabled' : ''}>AUSBAUEN AUF STUFE ${o.level + 1} · ${fmtMoney(g.subUpgradeCost(o))}</button>`
        : '<span class="ok">VOLL AUSGEBAUT</span>';
      const fix = o.drift < 0.85 ? `<button type="button" class="tbtn small" data-act="sub-fix" data-arg="${o.id}" ${c.cash < g.subFixCost(o) ? 'disabled' : ''}>SANIEREN · ${fmtMoney(g.subFixCost(o))}</button>` : '';
      const sell = this.confirmSell === o.id
        ? `<span class="err">FÜR ${fmtMoney(val * SUB_SELL)} VERKAUFEN?</span> <button type="button" class="tbtn small" data-act="sub-sell-yes" data-arg="${o.id}">JA</button> <button type="button" class="tbtn small" data-act="sub-sell-no">NEIN</button>`
        : `<button type="button" class="tbtn small dimbtn" data-act="sub-sell" data-arg="${o.id}">VERKAUFEN · ${fmtMoney(val * SUB_SELL)}</button>`;
      return `<div class="member">
        <div><b>${esc(d.name)}</b> <span class="dim">${esc(d.sector.toUpperCase())} · STUFE ${o.level}/${SUB_MAX_LEVEL}</span> ${trend}</div>
        <div class="kv">
          <span>GEWINN</span><span class="${prof < 0 ? 'err' : ''}"><b>${signed(prof)}</b> IM MONAT</span>
          <span>WERT</span><span>${fmtMoney(val)} <span class="dim">· GEKAUFT FÜR ${fmtMoney(o.paid)}</span></span>
          ${d.bonusText ? `<span>VORTEIL</span><span class="ok">${esc(d.bonusText)}</span>` : ''}
        </div>
        <div class="row">${up}${fix}${sell}</div>
      </div>`;
    }).join('');
    const market = SUBSIDIARIES.filter((d) => g.subAvailable(d)).map((d) => {
      const price = g.subPrice(d.id);
      return `<div class="shop-row">
        <div><b>${esc(d.name)}</b> <span class="dim">${esc(d.sector.toUpperCase())}</span><br>
          <span class="dim">${esc(d.desc)}</span><br>
          GEWINN CA. ${fmtMoney((price * d.yield) / 12)} IM MONAT · ${fmtPct(d.yield)} IM JAHR · ${d.vol >= 0.1 ? '<span class="err">STARK SCHWANKEND</span>' : d.vol <= 0.03 ? '<span class="ok">SEHR STABIL</span>' : 'MITTLERES RISIKO'}
          ${d.bonusText ? `<br><span class="ok">VORTEIL: ${esc(d.bonusText)}</span>` : ''}</div>
        <div class="r"><button type="button" class="tbtn" data-act="sub-buy" data-arg="${d.id}" ${c.cash < price ? 'disabled' : ''}>KAUFEN · ${fmtMoney(price)}</button></div>
      </div>`;
    }).join('');
    const next = SUBSIDIARIES.filter((d) => d.year > g.s.time.year).slice(0, 3);
    const totalVal = c.subs.reduce((a, o) => a + g.subValue(o), 0);
    return `<h2>TOCHTERFIRMEN <span class="dim">BETEILIGUNGSMANAGEMENT</span></h2>
      ${tiles([
        ['TÖCHTER', `${c.subs.length}`, `VON ${SUBSIDIARIES.length} FIRMEN`],
        ['GEWINN', signed(c.lastSubs || 0), 'LETZTER MONAT', (c.lastSubs || 0) < 0 ? 'bad' : c.lastSubs ? 'good' : ''],
        ['WERT', fmtMoney(totalVal), 'ALLER TÖCHTER'],
        ['KONZERNKASSE', fmtMoney(c.cash), 'VERFÜGBAR', c.cash < 0 ? 'bad' : ''],
      ])}
      <h3>IM BESITZ</h3>${owned || '<p class="dim">Noch keine Tochterfirmen. Unten stehen Firmen zum Verkauf.</p>'}
      <h3>ZU VERKAUFEN <span class="dim">PREISE STEIGEN MIT DER BÖRSENSTIMMUNG</span></h3>${market || '<p class="dim">Zurzeit nichts im Angebot.</p>'}
      ${next.length ? `<p class="dim">SPÄTER AUF DEM MARKT: ${next.map((d) => `${esc(d.name)} (${d.year})`).join(' · ')}</p>` : ''}`;
  }

  app_inv() {
    const g = this.game, c = g.s.corp;
    if (!c.active) return '<h2>INVESTITIONEN</h2><p class="dim">Erst im Vorstand verfügbar.</p>';
    const built = CORP_PROJECTS.filter((p) => c.projects[p.id]).length;
    const projects = CORP_PROJECTS.map((p) => {
      const done = !!c.projects[p.id], avail = g.projectAvailable(p);
      const early = !done && g.s.time.year < p.year;
      const reqName = p.req && !c.projects[p.req] ? CORP_PROJECTS.find((x) => x.id === p.req).name : '';
      const state = done ? '<span class="ok">IN BETRIEB</span>'
        : avail ? `<button type="button" class="tbtn" data-act="proj-build" data-arg="${p.id}" ${c.cash < p.cost ? 'disabled' : ''}>BAUEN · ${fmtMoney(p.cost)}</button>`
          : `<span class="dim">${early ? `AB ${p.year}` : `BRAUCHT ERST: ${esc(reqName.toUpperCase())}`}</span>`;
      return `<div class="shop-row ${done ? 'owned' : !avail ? 'locked' : ''}">
        <div><b>${esc(p.name)}</b> <span class="dim">${fmtMoney(p.cost)}</span><br><span class="dim">${esc(p.desc)}</span> <span class="ok">${esc(p.bonusText)}</span></div>
        <div class="r">${state}</div></div>`;
    }).join('');
    const a = c.assets;
    const fondsGain = (a.fonds || 0) - (c.fondsIn || 0);
    const steps = FIN_STEPS.map((v) => Math.round(fromCur(v)));
    const assets = FIN_ASSETS.map((x) => {
      const have = a[x.id] || 0;
      const bonus = 0.01 * g.perk('rendite');
      const income = x.id === 'anleihen' ? have * (0.04 + bonus) / 12 : x.id === 'immo' ? have * (0.05 + bonus) / 12 : 0;
      return `<div class="member">
        <div><b>${esc(x.name)}</b> <span class="dim">${esc(x.desc)}</span></div>
        <div class="kv">
          <span>ANGELEGT</span><span><b>${fmtMoney(have)}</b>${x.id === 'fonds' && have ? ` <span class="${fondsGain >= 0 ? 'ok' : 'err'}">${signed(fondsGain)} SEIT KAUF</span>` : ''}</span>
          ${income ? `<span>ERTRAG</span><span class="ok">${signed(income)} IM MONAT</span>` : ''}
        </div>
        <div class="row">
          ${steps.map((v) => `<button type="button" class="tbtn small" data-act="fin-in" data-arg="${x.id}" data-val="${v}" ${c.cash < v ? 'disabled' : ''}>+${fmtMoney(v)}</button>`).join('')}
          <span class="dim">·</span>
          ${steps.slice(0, 2).map((v) => `<button type="button" class="tbtn small dimbtn" data-act="fin-out" data-arg="${x.id}" data-val="${v}" ${have < v ? 'disabled' : ''}>−${fmtMoney(v)}</button>`).join('')}
          <button type="button" class="tbtn small dimbtn" data-act="fin-out" data-arg="${x.id}" data-val="all" ${have < 1 ? 'disabled' : ''}>ALLES ABZIEHEN</button>
        </div>
      </div>`;
    }).join('');
    const to = g.s.takeover;
    const repoBlocked = to?.active && !to.done;
    return `<h2>INVESTITIONEN <span class="dim">KONZERNKASSE</span></h2>
      ${tiles([
        ['KONZERNKASSE', fmtMoney(c.cash), 'FREI VERFÜGBAR', c.cash < 0 ? 'bad' : ''],
        ['ANLAGEN', fmtMoney(g.finTotal()), 'ANLEIHEN, IMMOBILIEN, FONDS'],
        ['ERTRAG', signed(c.lastFin || 0), 'ZINSEN UND MIETE IM MONAT', c.lastFin ? 'good' : ''],
        ['PROJEKTE', `${built}/${CORP_PROJECTS.length}`, 'IN BETRIEB'],
      ])}
      <h3>KONZERNPROJEKTE <span class="dim">EINMAL BEZAHLEN, DAUERHAFT NUTZEN</span></h3>${projects}
      <h3>FINANZANLAGEN</h3>${assets}
      <h3>AKTIENRÜCKKAUF</h3>
      <p class="dim">KB kauft ${fmtPct(REPO_PCT)} der eigenen Aktien zurück. Es gibt danach weniger Aktien, jede einzelne ist mehr wert. Einmal pro Monat.</p>
      <div class="row">${repoBlocked ? '<span class="dim">WÄHREND DER ÜBERNAHMESCHLACHT IM PROGRAMM ABWEHR</span>'
        : `<button type="button" class="tbtn" data-act="repo" ${g.canRepo() ? '' : 'disabled'}>${fmtInt(Math.round(c.shares * REPO_PCT))} AKTIEN ZURÜCKKAUFEN · ${fmtMoney(g.repoCost())}</button>${c.repoMonth === g.s.time.totalMonths ? '<span class="dim">DIESEN MONAT ERLEDIGT</span>' : ''}`}</div>`;
  }

  app_buch() {
    const g = this.game, c = g.s.corp;
    if (!c.active) return '<h2>BUCHHALTUNG</h2><p class="dim">Erst im Vorstand verfügbar.</p>';
    const NAMES = {
      umsatz: 'Umsatz der Produkte und KB-Net', stamm: 'Stammgeschäft (Großrechner, Service)', toechterGewinn: 'Gewinne der Töchter', anlagenErtrag: 'Zinsen und Mieten der Anlagen',
      kredit: 'Neue Kredite', anlagenVerkauf: 'Anlagen verkauft', toechterVerkauf: 'Töchter verkauft', kapital: 'Kapitalerhöhung', privat: 'Von dir (Darlehen, Aktienkäufe)',
      herstellung: 'Herstellkosten', personal: 'Personal (Team und Belegschaft)', manager: 'Gehälter der Manager', forschung: 'Forschung', marketing: 'Marketing', sonstiges: 'Sonstiges (Weiterbildung, Abfindungen)',
      zinsen: 'Kreditzinsen', tilgung: 'Kredite getilgt', anlagen: 'Anlagen gekauft', toechter: 'Töchter gekauft, ausgebaut, saniert', toechterVerlust: 'Verluste der Töchter', projekte: 'Konzernprojekte',
      regionen: 'Niederlassungen im Ausland', dividende: 'Dividende an die Aktionäre', rueckkauf: 'Aktienrückkäufe', startups: 'Start-ups', umbuchung: 'An die Manager-Töpfe (Umbuchung)',
    };
    const per = this.buchPeriod || 1;
    const books = (c.books || []).slice(per === 'all' ? 0 : -per);
    const sum = (key) => books.reduce((acc, b) => { for (const [k, v] of Object.entries(b[key])) acc[k] = (acc[k] || 0) + v; return acc; }, {});
    const inc = sum('inc'), exp = sum('exp');
    const total = (o) => Object.values(o).reduce((a, v) => a + v, 0);
    const ti = total(inc), te = total(exp);
    const list = (o, tot, cls) => Object.entries(o).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<tr><td>${esc(NAMES[k] || k)}</td><td class="r ${cls}">${fmtShort(v)}</td><td class="r dim">${fmtPct(v / (tot || 1))}</td><td class="plan-bar"><span class="${cls === 'ok' ? 'pos' : 'neg'}" style="width:${((v / (tot || 1)) * 100).toFixed(0)}%"></span></td></tr>`).join('');
    const months = (c.books || []).slice(-12).reverse().map((b) => { const i = total(b.inc), e = total(b.exp); return `<tr><td>${esc(b.label)}</td><td class="r ok">${fmtShort(i)}</td><td class="r err">${fmtShort(-e)}</td><td class="r ${i - e >= 0 ? 'ok' : 'err'}">${fmtShort(i - e)}</td><td class="r">${fmtShort(b.cash)}</td></tr>`; }).join('');
    const mgrs = Object.keys(MANAGERS).filter((id) => g.mgr(id).on || g.mgr(id).cost).map((id) => {
      const bal = g.mgrBalance(id);
      return `<tr><td>${esc(MANAGERS[id].name)}${g.mgr(id).on ? '' : ' <span class="dim">(GEKÜNDIGT)</span>'}</td><td class="r err">${fmtShort(-bal.cost)}</td><td class="r ${bal.gain >= 0 ? 'ok' : 'err'}">${['finanz', 'beteiligung'].includes(id) ? fmtShort(bal.gain) : '–'}</td>
        <td class="dim wrap">${bal.rows.slice(1).map(([l, v, x, n]) => `${esc(l)}: ${v != null ? fmtShort(v) : n ? fmtInt(x) : fmtShort(x)}`).join(' · ')}</td></tr>`;
    }).join('');
    return `<h2>BUCHHALTUNG <span class="dim">KONZERN · BETRÄGE IN ${cur()}</span></h2>
      <div class="row"><span class="dim">ZEITRAUM</span>${[[1, 'LETZTER MONAT'], [12, 'LETZTE 12 MONATE'], ['all', 'GESAMT']].map(([v, l]) => `<button type="button" class="tbtn small ${String(per) === String(v) ? 'chosen' : ''}" data-act="buch-per" data-arg="${v}">${l}</button>`).join('')}<span class="dim">${books.length} MONAT${books.length === 1 ? '' : 'E'} ERFASST</span></div>
      ${tiles([
        ['EINNAHMEN', fmtMoney(ti), 'IM ZEITRAUM', 'good'],
        ['AUSGABEN', fmtMoney(te), 'IM ZEITRAUM', 'bad'],
        ['SALDO', signed(ti - te), 'VERÄNDERUNG DER KASSE', ti - te >= 0 ? 'good' : 'bad'],
        ['KONZERNKASSE', fmtMoney(c.cash), 'JETZT', c.cash < 0 ? 'bad' : ''],
      ])}
      ${books.length ? `<h3>EINNAHMEN</h3>${table('<th>WOHER</th><th class="r">BETRAG</th><th class="r">ANTEIL</th><th></th>', list(inc, ti, 'ok'))}
      <h3>AUSGABEN</h3>${table('<th>WOFÜR</th><th class="r">BETRAG</th><th class="r">ANTEIL</th><th></th>', list(exp, te, 'err'))}
      <p class="dim">Kredite, Tilgungen, Käufe und Verkäufe von Anlagen und Töchtern sind echte Geldbewegungen, aber keine Kosten im Konzernergebnis. Umbuchungen an die Töpfe der Manager bleiben im Konzern; was die Manager daraus kaufen, steht in ihrer Bilanz.</p>` : '<p class="dim">Das erste Monatsbuch entsteht zum Monatsende.</p>'}
      ${mgrs ? `<h3>MANAGER-BILANZ <span class="dim">SEIT DER EINSTELLUNG</span></h3>${table('<th>MANAGER</th><th class="r">GEHALT</th><th class="r">ERGEBNIS</th><th>DETAILS</th>', mgrs)}
      <p class="dim">Ergebnis Vermögensverwaltung: Vermögen minus eigene Kredite und Einzahlungen, plus was sie an die Kasse und für Erweiterungen, Rückkäufe und fremde Tilgungen gezahlt hat, minus Zinsen und Gehalt. Beteiligungsmanagement: Wert seiner Töchter, Topf, Gewinne und Verkäufe minus Budget und Gehalt.</p>` : ''}
      ${months ? `<h3>MONATE</h3>${table('<th>MONAT</th><th class="r">EINNAHMEN</th><th class="r">AUSGABEN</th><th class="r">SALDO</th><th class="r">KASSE DANACH</th>', months)}` : ''}`;
  }

  // Vermögensübersicht und Transferbuch für FIN
  finOverview() {
    const g = this.game, c = g.s.corp, S = fmtShort;
    const bonus = 0.01 * g.perk('rendite');
    const rows = [
      ['Konzernkasse', c.cash, null, ''],
      ['Bundesanleihen', c.assets.anleihen || 0, (c.assets.anleihen || 0) * (0.04 + bonus) / 12, 'INVEST'],
      ['Büroimmobilien', c.assets.immo || 0, (c.assets.immo || 0) * (0.05 + bonus) / 12, 'INVEST'],
      ['Aktienfonds', c.assets.fonds || 0, null, 'INVEST'],
      g.mgr('finanz').pot ? ['Topf Vermögensverwaltung', g.mgr('finanz').pot, null, 'MANAGER'] : null,
      g.mgr('beteiligung').pot ? ['Topf Beteiligungen', g.mgr('beteiligung').pot, null, 'MANAGER'] : null,
      ...c.subs.map((o) => [`Tochter: ${g.subDef(o.id).name}`, g.subValue(o), g.subProfit(o), 'TÖCHTER']),
      ...c.loans.map((l) => [`Kredit: ${LOAN_TYPES.find((x) => x.id === l.type)?.name}${l.byMgr ? ' (Verwaltung)' : ''}`, -l.amount, -(l.amount * g.loanRateOf(l)) / 12, 'BANK']),
    ].filter((r) => r && (r[1] || r[0] === 'Konzernkasse'));
    const net = rows.reduce((a, r) => a + r[1], 0), inc = rows.reduce((a, r) => a + (r[2] || 0), 0);
    const projects = CORP_PROJECTS.filter((p) => c.projects[p.id]).map((p) => p.name);
    const led = (c.ledger || []).slice(0, 25).map((x) => `<tr><td>${esc(x.date)}</td><td>${esc(x.text)}${x.pot ? ` <span class="dim">(${x.amount >= 0 ? 'IN DEN' : 'AUS DEM'} TOPF)</span>` : ''}</td><td class="r ${x.amount >= 0 ? 'ok' : 'err'}">${x.amount >= 0 ? '+' : ''}${S(x.amount)}</td></tr>`).join('');
    return `<h3>VERMÖGENSÜBERSICHT <span class="dim">BETRÄGE IN ${cur()}</span></h3>
      ${table('<th>POSTEN</th><th class="r">WERT</th><th class="r">LAUFEND/MONAT</th><th>PROGRAMM</th>', rows.map((r) => `<tr><td>${esc(r[0])}</td><td class="r ${r[1] < 0 ? 'err' : ''}">${S(r[1])}</td><td class="r ${r[2] < 0 ? 'err' : r[2] > 0 ? 'ok' : ''}">${r[2] == null ? '–' : S(r[2])}</td><td class="dim">${r[3]}</td></tr>`).join('')
        + `<tr class="sum"><td><b>NETTOVERMÖGEN</b></td><td class="r"><b>${S(net)}</b></td><td class="r ${inc >= 0 ? 'ok' : 'err'}"><b>${S(inc)}</b></td><td></td></tr>`)}
      <p class="dim">LAUFEND = ZINSEN, MIETEN, GEWINNE DER TÖCHTER, ABZÜGLICH KREDITZINSEN. KURSGEWINNE DER FONDS UND WERTZUWACHS DER IMMOBILIEN STECKEN IM WERT.</p>
      ${projects.length ? `<p class="dim">KONZERNPROJEKTE IN BETRIEB: ${esc(projects.join(', ').toUpperCase())}</p>` : ''}
      <h3>TRANSFERS <span class="dim">ALLE GELDBEWEGUNGEN, NEUESTE ZUERST</span></h3>
      ${led ? table('<th>MONAT</th><th>VORGANG</th><th class="r">BETRAG</th>', led) : '<p class="dim">Noch keine Transfers.</p>'}`;
  }

  app_abwehr() {
    const g = this.game, to = g.s.takeover, c = g.s.corp;
    if (!to.active) return `<h2>ÜBERNAHMEABWEHR</h2><p class="dim">Noch ist alles ruhig. Behalte Orion im Auge.</p>`;
    const blocks = g.loyalBlocks();
    const loyal = g.loyalTotal(), float = g.floatPct();
    const left = Math.max(0, to.hvMonth - g.s.time.totalMonths);
    const seg = (pct, cls, label) => `<span class="seg ${cls}" style="width:${Math.max(0, pct).toFixed(1)}%" title="${esc(label)}"></span>`;
    const rows = to.history.slice(-7).reverse().map((h) => `<tr><td>${esc(h.label)}</td><td class="r err">${fmtNum(h.orion)} %</td><td class="r ok">${fmtNum(h.loyal)} %</td><td class="r">${fmtNum(h.float)} %</td></tr>`).join('');
    const status = to.done ? (to.won ? '<p class="ok">ABGEWEHRT. KB BLEIBT UNABHÄNGIG.</p>' : '<p class="err">ORION HAT DIE MEHRHEIT.</p>')
      : `<p>HAUPTVERSAMMLUNG IN <b>${left} MONAT${left === 1 ? '' : 'EN'}</b>. ORION BRAUCHT 50 %.</p>`;
    return `<h2>ÜBERNAHMEABWEHR <span class="dim">ORION GEGEN KB</span></h2>
      ${status}
      ${tiles([
        ['ORION', `${fmtNum(to.orion)} %`, 'BRAUCHT 50 %', 'bad'],
        ['TREU ZU KB', `${fmtNum(loyal)} %`, 'STIMMEN SICHER', 'good'],
        ['STREUBESITZ', `${fmtNum(float)} %`, 'KÖNNEN VERKAUFEN'],
        ['HAUPTVERSAMMLUNG', to.done ? 'VORBEI' : `${left} MON.`, to.done ? '' : 'BIS ZUR ABSTIMMUNG'],
      ])}
      <div class="stack" aria-label="Stimmenverteilung">${seg(to.orion, 'orion', 'Orion')}${seg(float, 'float', 'Streubesitz')}${seg(to.buyback, 'retired', 'Zurückgekauft')}${seg(loyal, 'loyal', 'Treue Aktionäre')}<i class="mid"></i></div>
      <div class="kv">
        <span class="err">ORION</span><span><b>${fmtNum(to.orion)} %</b> · KAUFT MONATLICH CA. ${fmtPct(g.orionBuyRate())} DES STREUBESITZES</span>
        <span>STREUBESITZ</span><span>${fmtNum(float)} % · KÖNNEN AN ORION VERKAUFEN</span>
        <span class="ok">TREU ZU KB</span><span><b>${fmtNum(loyal)} %</b></span>
        <span>ANGEBOT</span><span>${fmtDM(to.offer)} JE AKTIE · KURS ${fmtDM(g.s.shares.price)} (${fmtPct(to.offer / g.s.shares.price - 1)} AUFSCHLAG)</span>
      </div>
      <ul class="tlist">${blocks.map((b) => `<li>${fmtNum(b.pct)} % ${esc(b.label)}</li>`).join('')}</ul>
      <p class="dim">Je höher der KB-Kurs im Vergleich zum Angebot, desto weniger Aktionäre verkaufen an Orion. Gute Ergebnisse und Kampagnen helfen.</p>
      ${to.done ? '' : `<h3>MASSNAHMEN · KASSE ${fmtMoney(c.cash)}</h3>
      <div class="row"><button type="button" class="tbtn" data-act="buyback" ${to.buybacks >= TAKEOVER.maxBuybacks || c.cash < g.buybackCost() ? 'disabled' : ''}>AKTIENRÜCKKAUF −${TAKEOVER.buybackPct} % STREUBESITZ · ${fmtDM(g.buybackCost())}</button><span class="dim">${to.buybacks}/${TAKEOVER.maxBuybacks}</span></div>
      <div class="row"><button type="button" class="tbtn" data-act="campaign" ${to.campaignMonth === g.s.time.totalMonths || c.cash < TAKEOVER.campaignCost ? 'disabled' : ''}>KAMPAGNE FÜR DIE AKTIONÄRE · ${fmtDM(TAKEOVER.campaignCost)}</button><span class="dim">STÜTZT DEN KURS, 1× PRO MONAT</span></div>
      <div class="row"><button type="button" class="tbtn" data-act="pacman" ${c.cash < g.orionTakeoverPrice() ? 'disabled' : ''}>GEGENANGEBOT: ORION KAUFEN · ${fmtDM(g.orionTakeoverPrice())}</button></div>
      <p class="dim">Für das Gegenangebot brauchst du genug Geld in der Konzernkasse. Kredite gibt es im Programm FIN.</p>`}
      ${rows ? `<h3>VERLAUF</h3><table class="ttable"><thead><tr><th>MONAT</th><th class="r">ORION</th><th class="r">TREU</th><th class="r">FREI</th></tr></thead><tbody>${rows}</tbody></table>` : ''}`;
  }

  app_welt(i) {
    const g = this.game, w = g.s.world, c = g.s.corp;
    const rows = WORLD_REGIONS.map((r) => {
      const open = w.open.includes(r.id), b = w.building.find((x) => x.id === r.id);
      const state = open ? '<span class="ok">AKTIV</span>' : b ? `<span class="dim">IM AUFBAU · NOCH ${Math.max(1, b.ready - g.s.time.totalMonths)} MON.</span>`
        : `<button type="button" class="tbtn small" data-act="region" data-arg="${r.id}" ${c.cash < r.cost ? 'disabled' : ''}>ERÖFFNEN · ${fmtMoney(r.cost)}</button>`;
      return `<div class="shop-row ${open ? 'owned' : ''}"><div><b>${esc(r.name)}</b> <br><span class="dim">+${Math.round(r.factor * 100)} % MARKT · ${r.months} MONATE AUFBAU</span></div><div class="r">${state}</div></div>`;
    }).join('');
    return `<h2>WELTMARKT <span class="dim">NIEDERLASSUNGEN</span></h2>
      ${tiles([
        ['NIEDERLASSUNGEN', `${w.open.length}/${WORLD_REGIONS.length}`, w.building.length ? `${w.building.length} IM AUFBAU` : 'AKTIV'],
        ['MARKTGRÖSSE', fmtPct(g.worldFactor()), 'DES HEIMATMARKTS'],
        ['KONZERNKASSE', fmtMoney(c.cash), 'FÜR NEUE STANDORTE', c.cash < 0 ? 'bad' : ''],
      ])}
      <div class="split">
        <div><canvas class="chart map" id="map-${i}" width="320" height="160" aria-label="Weltkarte mit Niederlassungen"></canvas>
        <p class="dim">GRÜN: AKTIV · ORANGE: IM AUFBAU · ROT: KASSEL</p></div>
        <div>${rows}</div>
      </div>`;
  }

  drawMap(i) {
    const cv = this.root.querySelector(`#map-${i}`) || this.root.querySelector('.map');
    if (!cv) return;
    const c = cv.getContext('2d'), w = this.game.s.world;
    const S = 5; // 64×32 Raster
    const two = this.game.era() >= 2;
    c.fillStyle = two ? '#cfe0ef' : '#06180c'; c.fillRect(0, 0, 320, 160);
    // grobe Kontinente
    const land = two ? '#b9b6ac' : '#1d5c2e';
    c.fillStyle = land;
    [[4, 3, 18, 12], [12, 15, 10, 15], [26, 2, 16, 12], [28, 14, 10, 14], [40, 4, 20, 12], [42, 14, 6, 6], [52, 20, 8, 6]].forEach(([x, y, ww, h]) => c.fillRect(x * S, y * S, ww * S, h * S));
    for (const r of WORLD_REGIONS) {
      const open = w.open.includes(r.id), b = w.building.some((x) => x.id === r.id);
      c.fillStyle = open ? (two ? '#2f9a55' : '#4dff7c') : b ? '#f2b134' : (two ? '#8f8b80' : '#2c9b4e');
      c.fillRect(r.x * S, r.y * S, r.w * S, r.h * S);
    }
    c.fillStyle = '#d0662a'; c.fillRect(31 * S, 9 * S, S, S); // Kassel
  }

  app_erf() {
    const a = this.game.s.achievements;
    const done = ACHIEVEMENTS.filter((x) => a[x.id]).length;
    return `<h2>ERFOLGE <span class="dim">${done}/${ACHIEVEMENTS.length}</span></h2>
      <ul class="tlist">${ACHIEVEMENTS.map((x) => `<li class="${a[x.id] ? 'ok' : 'dim'}">[${a[x.id] ? 'X' : ' '}] <b>${esc(x.name)}</b> · ${esc(x.desc)}${a[x.id] ? ` <span class="dim">(${esc(a[x.id])})</span>` : ''}</li>`).join('')}</ul>`;
  }

  app_lohn() {
    const slips = this.game.s.payslips;
    if (!slips.length) return `<h2>ENTGELTABRECHNUNGEN</h2><p class="dim">Die erste Abrechnung kommt zum Monatsende.</p>`;
    const rows = slips.slice().reverse().map((sl, ri) => {
      const idx = slips.length - 1 - ri;
      return `<tr><td>${MONTH_SHORT[sl.month]} ${sl.year}</td><td class="c g-${sl.grade}">${sl.grade}</td><td class="r">${numAt(sl.brutto, sl.year)}</td><td class="r">${numAt(sl.netto, sl.year)}</td>
        <td><button type="button" class="tbtn small" data-act="slip" data-arg="${idx}">ANSEHEN</button></td></tr>`;
    }).join('');
    const p = this.game.s.player;
    return `
      <h2>ENTGELTABRECHNUNGEN <span class="dim">PERS.-NR. ${esc(p.pnr)}</span></h2>
      <p class="dim">Netto seit Eintritt: ${fmtDM(p.totalNet)}</p>
      <table class="ttable"><thead><tr><th>MONAT</th><th class="c">NOTE</th><th class="r">BRUTTO</th><th class="r">NETTO</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  app_depot(i) {
    const g = this.game, s = g.s, h = s.shares.history;
    const prev = h[Math.max(0, h.length - 7)];
    const chg = (s.shares.price - prev) / prev;
    const unit = g.employeePrice();
    const free = g.buyableShares();
    const steps = PRIVATE_LOAN_STEPS.map((v) => Math.round(fromCur(v)));
    return `
      <h2>KONTO UND DEPOT <span class="dim">KB-MITARBEITERDEPOT</span></h2>
      ${tiles([
        ['GIROKONTO', '<span data-live="cash"></span>', `LEBENSHALTUNG ${fmtDM(g.stage.living)}/MONAT`],
        ['DEPOTWERT', '<span data-live="depotValue"></span>', '<span data-live="owned"></span> AKTIEN'],
        ['KB-AKTIE', '<span data-live="price"></span>', `${chg >= 0 ? '▲' : '▼'} ${fmtPct(Math.abs(chg), 1)} IN 6 MONATEN`, chg >= 0 ? 'good' : 'bad'],
        ['STIMMANTEIL', '<span data-live="vote"></span>', 'DER KB-AKTIEN'],
      ])}
      <div class="stock">
        <div class="stock-head">
          <span>KURSVERLAUF DER KB-AKTIE</span>
          <span class="dim">LETZTE 12 MONATE</span>
        </div>
        <canvas class="chart" id="chart-${i}" width="320" height="90" aria-label="Kursverlauf der KB-Aktie"></canvas>
      </div>
      <div class="kv">
        <span>MITARBEITERPREIS</span><span><b data-live="eprice"></b> (${fmtPct(SHARE_DISCOUNT)} RABATT)</span>
        <span>DIVIDENDE</span><span>${g.s.corp.active ? (g.s.corp.history.length ? `CA. ${fmtDM(g.dividendEstimate())} JE AKTIE IM DEZEMBER (NACH DEM BISHERIGEN ERGEBNIS)` : 'HÄNGT VOM KONZERNERGEBNIS AB, ERSTE SCHÄTZUNG NACH DEM MONATSENDE') : `${fmtDM(DIVIDEND_PER_SHARE)} JE AKTIE IM DEZEMBER`} · FÜR DICH CA. ${fmtDM(g.dividendEstimate() * s.shares.owned)}</span>
        <span>FREI HANDELBAR</span><span>${fmtCount(free)} AKTIEN IM STREUBESITZ <span class="dim">(DER REST GEHÖRT FESTEN AKTIONÄREN${g.s.takeover.active ? ' UND ORION' : ''})</span></span>
      </div>
      <div class="row">
        <button type="button" class="tbtn" data-act="buy" data-arg="1" data-need="${unit}" ${free < 1 ? 'disabled' : ''}>KAUFEN 1</button>
        <button type="button" class="tbtn" data-act="buy" data-arg="10" data-need="${unit * 10}" ${free < 10 ? 'disabled' : ''}>KAUFEN 10</button>
        <button type="button" class="tbtn" data-act="buy" data-arg="max" data-need="${unit}" ${free < 1 ? 'disabled' : ''}>KAUFEN MAX</button>
        <button type="button" class="tbtn dimbtn" data-act="sell" data-arg="1" ${s.shares.owned ? '' : 'disabled'}>VERKAUFEN 1</button>
        <button type="button" class="tbtn dimbtn" data-act="sell" data-arg="10" ${s.shares.owned >= 10 ? '' : 'disabled'}>VERKAUFEN 10</button>
      </div>
      <p class="dim">Gekauft wird aus dem Streubesitz, ${g.s.corp.active ? 'das Geld fließt in die Konzernkasse' : 'zum Mitarbeiterpreis'}. Verkauf zum Börsenkurs abzüglich 1 % Gebühr.</p>
      ${g.s.corp.active ? `<h3>PRIVATDARLEHEN AN KB <span class="dim">${fmtPct(PRIVATE_LOAN_RATE)} ZINSEN IM JAHR</span></h3>
      <p class="dim">Dein Geld geht ohne Aktien direkt in die Konzernkasse. KB zahlt jeden Monat Zinsen auf dein Girokonto und gibt das Geld zurück, solange die Kasse es hergibt.</p>
      <div class="kv"><span>VERLIEHEN</span><span><b>${fmtDM(s.player.loanToKb || 0)}</b> · ZINSEN ${fmtDM(g.loanInterest())} IM MONAT</span></div>
      <div class="row">${steps.map((v) => `<button type="button" class="tbtn small" data-act="lend" data-arg="${v}" data-need="${v}">+${fmtMoney(v)} EINZAHLEN</button>`).join('')}
        <button type="button" class="tbtn small dimbtn" data-act="recall" data-arg="all" ${(s.player.loanToKb || 0) > 0 ? '' : 'disabled'}>ALLES ZURÜCK</button></div>
      <div class="row"><label class="prompt bank-in" for="lend-amt-${i}">BETRAG IN TSD. ${cur()}<input id="lend-amt-${i}" class="tinput" inputmode="decimal" autocomplete="off" placeholder="z. B. 250"></label>
        <button type="button" class="tbtn small" data-act="lend-input">EINZAHLEN</button>
        <button type="button" class="tbtn small dimbtn" data-act="recall-input" ${(s.player.loanToKb || 0) > 0 ? '' : 'disabled'}>ZURÜCKHOLEN</button>
        <span class="dim">250 = ${fmtMoney(fromCur(250000))}</span></div>` : '<p class="dim">Ab dem Vorstand kannst du KB auch Geld leihen, ohne Aktien zu kaufen.</p>'}`;
  }

  drawChart(i) {
    const cv = this.root.querySelector(`#chart-${i}`);
    if (!cv) return;
    const c = cv.getContext('2d');
    const h = this.game.s.shares.history;
    const lo = Math.min(...h) * 0.98, hi = Math.max(...h) * 1.02;
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const two = this.game.era() >= 2;
    c.fillStyle = two ? 'rgba(0,0,0,0.12)' : 'rgba(77,255,124,0.10)';
    for (let y = 0; y < H; y += 18) c.fillRect(0, y, W, 1);
    const X = (k) => (k / (h.length - 1)) * (W - 4) + 2;
    const Y = (v) => H - 4 - ((v - lo) / (hi - lo)) * (H - 8);
    c.fillStyle = two ? 'rgba(31,58,138,0.18)' : 'rgba(77,255,124,0.16)';
    c.beginPath(); c.moveTo(X(0), H);
    h.forEach((v, k) => c.lineTo(X(k), Y(v)));
    c.lineTo(X(h.length - 1), H); c.fill();
    c.strokeStyle = two ? '#1f3a8a' : '#4dff7c'; c.lineWidth = 2;
    c.beginPath(); h.forEach((v, k) => (k ? c.lineTo(X(k), Y(v)) : c.moveTo(X(k), Y(v)))); c.stroke();
    c.fillStyle = two ? '#000' : '#c9ffd6'; c.fillRect(X(h.length - 1) - 3, Y(h.at(-1)) - 3, 6, 6);
  }

  app_shop() {
    const g = this.game;
    // kaufbare zuerst, dann gesperrte, gekaufte zuletzt
    const order = (u) => (g.owned(u.id) ? 2 : (u.minStage || 0) > g.s.player.stage ? 1 : 0);
    const rows = UPGRADES.filter((u) => u.shop !== false).sort((a, b) => order(a) - order(b) || a.price - b.price).map((u) => {
      const own = g.owned(u.id);
      const locked = (u.minStage || 0) > g.s.player.stage;
      return `<div class="shop-row ${own ? 'owned' : ''} ${locked ? 'locked' : ''}">
        <div><b>${esc(u.name)}</b> <span class="dim">[${u.kind.toUpperCase()}]</span><br><span class="dim">${esc(u.desc.replace(/\+(\d+) Leistung\/s/, (m, n) => `+${n * 60} Leistung pro Monat`))}</span></div>
        <div class="r">${own ? '<span class="ok">AM PLATZ</span>' : locked ? `<span class="dim">AB ${esc(STAGES[u.minStage].title.toUpperCase())}</span>`
          : `<button type="button" class="tbtn" data-act="upgrade" data-arg="${u.id}" data-need="${u.price}">${fmtDM(u.price)}</button>`}</div>
      </div>`;
    }).join('');
    return `<h2>BÜROBEDARF <span class="dim">HAUSINTERNE BESTELLUNG</span></h2>
      <p class="dim">Bezahlt wird privat vom Girokonto. Kontostand: <span data-live="cash"></span></p>
      <div class="shop">${rows}</div>`;
  }

  app_karr() {
    const g = this.game, s = g.s, p = s.player, d = g.diff;
    const ms = MISSIONS[p.stage] || [];
    const missions = ms.length ? ms.map((m) => {
      const [a, b] = m.prog(g);
      const done = a >= b;
      return `<li class="${done ? 'ok' : ''}">[${done ? 'X' : ' '}] ${esc(m.text)} <span class="dim">${Math.min(a, b)}/${b}</span></li>`;
    }).join('') : `<li class="dim">Kapitel ${p.stage + 1} ist in Arbeit. Du kannst als ${esc(g.stage.title)} endlos weiterspielen. Neue Projekte gibt es laufend im Programm PROJ.</li>`;
    const ladder = STAGES.map((st, i) => `<li class="${i === p.stage ? 'here' : i < p.stage ? 'past' : 'dim'}">${i === p.stage ? '►' : ' '} ${String(i + 1)} ${esc(st.title.toUpperCase())} <span class="dim">AB CA. ${st.year}</span></li>`).join('');
    const grades = p.grades.slice(-12).map((x) => `<span class="g-${x}">${x}</span>`).join(' ') || '<span class="dim">noch keine</span>';
    const warnText = d.warningsLimit === Infinity ? `${p.warnings} (kein Game Over)` : `${p.warnings} von ${d.warningsLimit}`;
    const mDone = ms.filter((m) => { const [a, b] = m.prog(g); return a >= b; }).length;
    return `<h2>KARRIERE <span class="dim">PERSONALAKTE ${esc(p.pnr)}</span></h2>
      ${tiles([
        ['POSITION', esc(g.stage.title), `STUFE ${p.stage + 1} VON ${STAGES.length}`],
        ['GRUNDGEHALT', fmtDM(g.stage.salary), 'BRUTTO IM MONAT'],
        ['RUF', String(p.rep), p.warnings ? `${p.warnings} ABMAHNUNG(EN)` : 'KEINE ABMAHNUNG', p.warnings ? 'bad' : ''],
        ['ZIELE', ms.length ? `${mDone}/${ms.length}` : '–', ms.length ? 'FÜR DIE BEFÖRDERUNG' : 'ENDLOSMODUS', ms.length && mDone === ms.length ? 'good' : ''],
      ])}
      <div class="kv">
        <span>NAME</span><span>${esc(p.name)}</span>
        <span>ABTEILUNG</span><span>${esc(g.stage.dept)}</span>
        <span>ABMAHNUNGEN</span><span class="${p.warnings ? 'err' : ''}">${warnText}</span>
        <span>NOTEN</span><span class="grades">${grades}</span>
      </div>
      <h3>ZIELE FÜR DIE BEFÖRDERUNG</h3>
      <ul class="tlist">${missions}</ul>
      ${s.story.flags.endless ? `<p class="ok">Die Geschichte ist erzählt. KB gehört dir. Ab jetzt läuft der Endlosmodus mit neuen Projekten, Produkten und Ereignissen.</p>
      <h3>NACHFOLGE</h3>
      <p>Wenn du in den Ruhestand gehst, endet dieses Spiel. Du erhältst <b>${g.legacyPoints()} Vermächtnis-Punkte</b> für dauerhafte Boni in neuen Spielen.</p>
      <div class="row">${this.confirmRetire ? '<span class="err">WIRKLICH? DER SPIELSTAND WIRD GESCHLOSSEN.</span><button type="button" class="tbtn" data-act="retire-yes">JA, RUHESTAND</button><button type="button" class="tbtn" data-act="retire-no">NEIN</button>' : '<button type="button" class="tbtn" data-act="retire">IN DEN RUHESTAND GEHEN …</button>'}</div>` : missionsDone(g) && p.stage < 6 ? '<p class="ok">Alle Ziele erreicht. Bald wird jemand mit dir sprechen.</p>' : ''}
      <h3>NEBENZIELE <span class="dim">FREIWILLIG, MIT BELOHNUNG</span></h3>
      <ul class="tlist">${(SIDE_GOALS[p.stage] || []).map((sg) => `<li class="${s.sideDone[sg.id] ? 'ok' : ''}">[${s.sideDone[sg.id] ? 'X' : ' '}] ${esc(sg.text)} <span class="dim">→ ${esc(sg.rewardText)}</span></li>`).join('') || '<li class="dim">Keine.</li>'}</ul>
      <h3>LAUFBAHN BEI KB</h3>
      <ul class="tlist ladder">${ladder}</ul>`;
  }

  app_sys() {
    const s = this.game.s;
    const saved = new Date(s.lastSaved).toLocaleTimeString('de-DE');
    return `<h2>SYSTEM <span class="dim">SPIELSTAND</span></h2>
      <div class="kv">
        <span>SCHWIERIGKEIT</span><span>${esc(DIFFICULTIES[s.difficulty].label.toUpperCase())}</span>
        <span>GESPEICHERT</span><span>${saved} (AUTOMATISCH ALLE 10 S)</span>
      </div>
      <div class="row">
        <button type="button" class="tbtn" data-act="save">JETZT SPEICHERN</button>
        <label class="tcheck"><input type="checkbox" id="opt-autoslip" data-opt="autoPayslip" ${s.settings.autoPayslip ? 'checked' : ''}> ABRECHNUNG AUTOMATISCH ZEIGEN</label>
        <label class="tcheck"><input type="checkbox" id="opt-sound" data-opt="sound" ${s.settings.sound ? 'checked' : ''}> TÖNE</label>
      </div>
      <div class="row"><span class="dim">MELDUNGEN</span>${[['alle', 'ALLE'], ['wichtig', 'NUR WICHTIGE'], ['aus', 'AUS']].map(([v, l]) => `<button type="button" class="tbtn small ${(s.settings.toasts || 'alle') === v ? 'chosen' : ''}" data-act="toasts" data-arg="${v}">${l}</button>`).join('')}</div>
      <div class="row"><span class="dim">MONATSLÄNGE</span>${[60, 120, 180, 300].map((x) => `<button type="button" class="tbtn small ${this.game.monthSeconds() === x ? 'chosen' : ''}" data-act="month-len" data-arg="${x}">${x / 60} MIN</button>`).join('')}</div>
      <p class="dim">Ein längerer Monat lässt mehr Zeit für die Aufträge. Monatsziele und Grundleistung pro Monat bleiben gleich. [P] pausiert das Spiel.</p>
      <h3>EXPORT</h3>
      <p class="dim">Kopiere den Code, um den Spielstand auf einen anderen Rechner zu übertragen.</p>
      <div class="row">
        <button type="button" class="tbtn" data-act="export">CODE ERZEUGEN</button>
        <button type="button" class="tbtn" data-act="copy" ${this.exportText ? '' : 'disabled'}>KOPIEREN</button>
        <button type="button" class="tbtn" data-act="download">ALS DATEI SPEICHERN</button>
      </div>
      <textarea id="export-out" class="tarea" readonly rows="3" aria-label="Exportcode">${esc(this.exportText)}</textarea>
      <h3>IMPORT</h3>
      <textarea id="import-in" class="tarea" rows="3" placeholder="Exportcode hier einfügen" aria-label="Importcode"></textarea>
      <div class="row">
        <button type="button" class="tbtn" data-act="import">CODE LADEN</button>
        <label class="tbtn file">DATEI LADEN<input type="file" id="import-file" accept=".json,.txt,application/json,text/plain" hidden></label>
      </div>
      <p class="sys-msg" id="sys-msg" role="status"></p>
      <h3>NEUES SPIEL</h3>
      ${this.confirmNew
        ? `<p class="err">Der aktuelle Spielstand wird gelöscht.</p><div class="row"><button type="button" class="tbtn" data-act="new-yes">JA, NEU BEGINNEN</button><button type="button" class="tbtn" data-act="new-no">ABBRECHEN</button></div>`
        : `<button type="button" class="tbtn dimbtn" data-act="new">NEUES SPIEL …</button>`}`;
  }

  sysMsg(text, ok = true) {
    const el = this.root.querySelector('#sys-msg');
    if (el) { el.textContent = text; el.className = 'sys-msg ' + (ok ? 'ok' : 'err'); }
  }

  // ------------------------------------------------------------ Eingaben
  onKey(e) {
    if (e.target.classList?.contains('bank-amt')) {
      if (e.key === 'Enter') { e.preventDefault(); this.root.querySelector(`.crt[data-pane="${e.target.dataset.pane}"] [data-act="bank-take"]`)?.click(); }
      return;
    }
    if (e.target.classList?.contains('task-input') && e.key.length === 1) sfx.key();
    if (e.target.classList?.contains('task-input') && e.key === 'Enter') {
      e.preventDefault();
      const val = e.target.value;
      if (!val.trim()) return;
      const r = this.game.submitTask(val);
      this.lastResult = r;
      (r.ok ? sfx.ok : sfx.error)();
      const pane = Number(e.target.dataset.pane);
      this.renderPane(pane);
      this.refreshLive();
      const inp = this.root.querySelector(`#task-input-${pane}`);
      inp.focus();
      const crt = this.root.querySelector(`.crt[data-pane="${pane}"]`);
      crt.classList.remove('flash-ok', 'flash-err');
      void crt.offsetWidth;
      crt.classList.add(r.ok ? 'flash-ok' : 'flash-err');
      // anderes Fenster aktualisieren, falls dort Karriere offen ist
      this.panes.forEach((a, k) => { if (k !== pane && a === 'karr') this.renderPane(k); });
    }
  }

  onChange(e) {
    if (e.target.dataset.opt) {
      this.game.s.settings[e.target.dataset.opt] = e.target.checked;
      if (e.target.dataset.opt === 'sound') setSound(e.target.checked);
    }
    if (e.target.id === 'import-file' && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => this.doImport(String(reader.result));
      reader.readAsText(e.target.files[0]);
    }
  }

  doImport(text) {
    try {
      const obj = Game.parseCode(text);
      this.ui.importSave(obj);
    } catch {
      this.sysMsg('Der Code ist ungültig. Bitte den vollständigen Exportcode einfügen.', false);
    }
  }

  onClick(e) {
    const appBtn = e.target.closest('button[data-app]');
    if (appBtn) {
      const pane = Number(appBtn.dataset.pane);
      this.panes[pane] = appBtn.dataset.app;
      if (appBtn.dataset.app !== 'aufg') this.lastResult = null;
      this.confirmNew = false;
      if (appBtn.dataset.app === 'post') this.mailReading = false;
      this.renderPane(pane);
      this.refreshLive();
      if (appBtn.dataset.app === 'aufg') this.root.querySelector(`#task-input-${pane}`)?.focus();
      if (appBtn.dataset.app === 'post') this.rerender(['post']);
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const g = this.game, act = b.dataset.act, arg = b.dataset.arg;
    switch (act) {
      case 'mail': {
        this.mailSel = arg; this.mailReading = true; this.rerender(['post']);
        const pane = b.closest('.crt')?.dataset.pane;
        const body = this.root.querySelector(`#pane-${pane}`);
        if (body && !this.paneWide(pane)) body.scrollTop = 0;
        break;
      }
      case 'mail-back': this.mailReading = false; this.rerender(['post']); break;
      case 'mail-choice': g.chooseMail(arg, Number(b.dataset.idx)); this.rerender(); break;
      case 'slip': this.ui.showPayslip(g.s.payslips[Number(arg)]); break;
      case 'project':
        if (g.startProject(arg)) this.ui.toast('Projekt übernommen', 'good');
        this.rerender(['proj']); break;
      case 'share': g.setProjectShare(Number(arg)); this.rerender(['proj', 'prod']); break;
      case 'praise': if (g.praise(Number(arg))) this.ui.toast('Lob ausgesprochen', 'good'); this.rerender(['pers']); break;
      case 'raise': g.raiseSalary(Number(arg)); this.ui.toast('Gehalt erhöht'); this.rerender(['pers']); break;
      case 'fire': this.confirmFire = Number(arg); this.rerender(['pers']); break;
      case 'fire-no': this.confirmFire = null; this.rerender(['pers']); break;
      case 'fire-yes': { const m = g.fire(Number(arg)); this.confirmFire = null; if (m) this.ui.toast(`${m.name} entlassen`, 'bad'); this.rerender(['pers', 'karr']); break; }
      case 'hire': { const m = g.hire(Number(arg)); if (m) this.ui.toast(`${m.name} eingestellt`, 'good'); this.rerender(['pers', 'karr']); break; }
      case 'dinner': { const c = g.dinner(); if (c) this.ui.toast(`Teamessen beim Griechen: ${fmtDM(c)}`, 'good'); this.rerender(['pers']); break; }
      case 'spec': g.setSpec(arg, b.dataset.val); this.rerender(['prod']); break;
      case 'line-dev': if (g.startModel(b.dataset.line, arg || 'std')) this.ui.toast('Entwicklung gestartet', 'good'); this.rerender(['prod', 'proj']); break;
      case 'assign': g.assign(Number(arg), b.dataset.val); this.rerender(['pers', 'proj', 'prod', 'aufg']); break;
      case 'train': { const v = g.train(Number(arg)); if (v) this.ui.toast(`Weiterbildung gebucht: ${fmtDM(v)}`, 'good'); this.rerender(['pers', 'abt']); break; }
      case 'crunch': g.setCrunch(arg === '1'); this.ui.toast(arg === '1' ? 'Sonderschichten angeordnet' : 'Sonderschichten beendet'); this.rerender(['proj', 'prod', 'pers']); break;
      case 'staff-hire': { const v = g.hireStaff(arg, Number(b.dataset.val)); if (v) this.ui.toast(`${v} Leute für ${STAFF[arg].name} eingestellt`, 'good'); this.rerender(['pers', 'proj', 'prod', 'abt', 'fue']); break; }
      case 'staff-fire': { const v = g.fireStaff(arg, Number(b.dataset.val)); if (v) this.ui.toast(`${v.n} Stellen abgebaut, Abfindungen ${fmtMoney(v.severance)}`, 'bad'); this.rerender(['pers', 'proj', 'prod', 'abt', 'fue']); break; }
      case 'line-launch': if (g.launchModel(b.dataset.line, Number(arg))) this.ui.toast('Neues Modell im Handel', 'good'); this.rerender(['prod', 'karr']); break;
      case 'line-price': g.setLinePrice(b.dataset.line, Number(arg)); this.rerender(['prod']); break;
      case 'line-mk': g.setMarketing(b.dataset.line, Number(arg)); this.rerender(['prod']); break;
      case 'rd-budget': g.setRdBudget(Number(arg)); this.rerender(['fue']); break;
      case 'tech': g.selectTech(arg); this.rerender(['fue', 'prod']); break;
      case 'node': if (g.buildNode(arg)) this.ui.toast('Einwahlknoten in Betrieb', 'good'); this.rerender(['netz', 'karr']); break;
      case 'net-up': if (g.upgradeNet()) this.ui.toast('Modempool ausgebaut', 'good'); this.rerender(['netz']); break;
      case 'tariff': g.setTariff(Number(arg)); this.rerender(['netz']); break;
      case 'policy': g.setPolicy(arg); this.rerender(['fin']); break;
      case 'region': if (g.openRegion(arg)) this.ui.toast('Niederlassung im Aufbau', 'good'); this.rerender(['welt', 'fin']); break;
      case 'advice': { const a = g.applyAdvice(arg); this.ui.toast(a ? `Umgesetzt: ${a.title}` : 'Nicht möglich', a ? 'good' : 'bad'); this.rerender(); break; }
      case 'goto': { const pane = Number(b.closest('.crt')?.dataset.pane || 0); this.panes[pane] = arg; this.renderPane(pane); this.refreshLive(); break; }
      case 'fin-give': { const v = g.giveFinance(Math.round(fromCur(Number(arg) * 1e6))); this.ui.toast(v ? `${fmtMoney(v)} an die Vermögensverwaltung` : 'Die Konzernkasse reicht nicht', v ? 'good' : 'bad'); this.rerender(['mgmt', 'fin', 'inv']); break; }
      case 'fin-give-input': { const pane = b.closest('.crt')?.dataset.pane; const v = g.giveFinance(this.amountInput(`#fin-amt-${pane}`)); this.ui.toast(v ? `${fmtMoney(v)} an die Vermögensverwaltung` : 'Betrag oder Kasse prüfen', v ? 'good' : 'bad'); this.rerender(['mgmt', 'fin', 'inv']); break; }
      case 'fin-recall': { const v = g.recallFinance(false); if (v) this.ui.toast(`${fmtMoney(v)} zurück in der Konzernkasse`); this.rerender(['mgmt', 'fin', 'inv']); break; }
      case 'fin-recall-all': { const v = g.recallFinance(true); this.ui.toast(`${fmtMoney(v)} zurück in der Konzernkasse`); this.rerender(['mgmt', 'fin', 'inv']); break; }
      case 'fin-limit-input': { const pane = b.closest('.crt')?.dataset.pane; const raw = this.root.querySelector(`#fin-limit-${pane}`)?.value.trim(); const v = this.amountInput(`#fin-limit-${pane}`); if (raw) { g.setManager('finanz', 'debtLimit', v); this.ui.toast(`Schulden-Limit: ${fmtMoney(v)}`); } this.rerender(['mgmt']); break; }
      case 'buch-per': this.buchPeriod = arg === 'all' ? 'all' : Number(arg); this.rerender(['buch']); break;
      case 'hold-give': { const v = g.giveHoldings(Math.round(fromCur(Number(arg) * 1e6))); this.ui.toast(v ? `${fmtMoney(v)} an das Beteiligungsmanagement` : 'Die Konzernkasse reicht nicht', v ? 'good' : 'bad'); this.rerender(['mgmt', 'toch', 'fin', 'buch']); break; }
      case 'hold-give-input': { const pane = b.closest('.crt')?.dataset.pane; const v = g.giveHoldings(this.amountInput(`#hold-amt-${pane}`)); this.ui.toast(v ? `${fmtMoney(v)} an das Beteiligungsmanagement` : 'Betrag oder Kasse prüfen', v ? 'good' : 'bad'); this.rerender(['mgmt', 'toch', 'fin', 'buch']); break; }
      case 'mgr-hire': if (g.hireManager(arg)) this.ui.toast(`${MANAGERS[arg].person} eingestellt`, 'good'); this.rerender(['mgmt', 'pers', 'fue', 'prod', 'proj', 'toch']); break;
      case 'mgr-fire': this.confirmMgr = arg; this.rerender(['mgmt']); break;
      case 'mgr-fire-no': this.confirmMgr = null; this.rerender(['mgmt']); break;
      case 'mgr-fire-yes': this.confirmMgr = null; if (g.fireManager(arg)) this.ui.toast(`${MANAGERS[arg].person} gekündigt`, 'bad'); this.rerender(['mgmt', 'pers', 'toch']); break;
      case 'mgr-set': {
        const raw = b.dataset.val, key = b.dataset.key;
        const val = raw === 'true' ? true : raw === 'false' ? false : ['budget', 'debtLimit', 'reserve', 'better'].includes(key) ? Number(raw) : raw;
        g.setManager(arg, key, val);
        if (key === 'focus' && !g.s.rd.current) g.runManager('forschung');
        this.rerender(['mgmt']);
        break;
      }
      case 'mgr-pot': { const v = g.potToCash(); if (v) this.ui.toast(`${fmtMoney(v)} zurück in der Konzernkasse`); this.rerender(['mgmt', 'toch', 'fin', 'inv']); break; }
      case 'sub-buy': { const v = g.buySubsidiary(arg); if (v) this.ui.toast(`Tochterfirma gekauft: ${fmtMoney(v)}`, 'good'); this.rerender(['toch', 'fin', 'inv', 'prod', 'fue']); break; }
      case 'sub-up': { const v = g.upgradeSubsidiary(arg); if (v) this.ui.toast(`Ausgebaut für ${fmtMoney(v)}: +25 % Gewinn`, 'good'); this.rerender(['toch', 'fin', 'inv']); break; }
      case 'sub-fix': { const v = g.fixSubsidiary(arg); if (v) this.ui.toast(`Sanierung für ${fmtMoney(v)} abgeschlossen`, 'good'); this.rerender(['toch', 'fin', 'inv']); break; }
      case 'sub-sell': this.confirmSell = arg; this.rerender(['toch']); break;
      case 'sub-sell-no': this.confirmSell = null; this.rerender(['toch']); break;
      case 'sub-sell-yes': { const v = g.sellSubsidiary(arg); this.confirmSell = null; if (v) this.ui.toast(`Tochterfirma verkauft: ${fmtMoney(v)}`); this.rerender(['toch', 'fin', 'inv', 'prod', 'fue']); break; }
      case 'proj-build': { const v = g.buildProject(arg); if (v) this.ui.toast(`Konzernprojekt gestartet: ${fmtMoney(v)}`, 'good'); this.rerender(['inv', 'fin', 'toch', 'prod', 'fue', 'pers']); break; }
      case 'fin-in': { const v = g.invest(arg, b.dataset.val); if (v) this.ui.toast(`${fmtMoney(v)} angelegt`, 'good'); this.rerender(['inv', 'fin', 'toch']); break; }
      case 'fin-out': { const v = g.divest(arg, b.dataset.val); if (v) this.ui.toast(`${fmtMoney(v)} zurück in der Konzernkasse`); this.rerender(['inv', 'fin', 'toch']); break; }
      case 'repo': { const v = g.repurchase(); if (v) this.ui.toast(`Aktienrückkauf: ${fmtMoney(v)}`, 'good'); this.rerender(['inv', 'fin', 'depot']); break; }
      case 'retire': this.confirmRetire = true; this.rerender(['karr']); break;
      case 'retire-no': this.confirmRetire = false; this.rerender(['karr']); break;
      case 'retire-yes': this.confirmRetire = false; this.ui.retire(); break;
      case 'month-len': g.setMonthSeconds(Number(arg)); this.ui.toast(`Ein Monat dauert jetzt ${Number(arg) / 60} Minute${Number(arg) === 60 ? '' : 'n'}`); this.rerender(['sys', 'aufg']); break;
      case 'buyback': { const v = g.buyback(); if (v) this.ui.toast(`Aktienrückkauf: ${fmtDM(v)}`, 'good'); this.rerender(['abwehr', 'fin']); break; }
      case 'campaign': if (g.campaign()) this.ui.toast('Kampagne läuft: Anzeigen in allen Wirtschaftszeitungen', 'good'); this.rerender(['abwehr', 'fin']); break;
      case 'pacman': { const v = g.pacman(); if (v) this.ui.toast(`Gegenangebot angenommen: KB kauft Orion für ${fmtDM(v)}`, 'good'); this.rerender(['abwehr', 'fin']); break; }
      case 'bank-type': this.bankType = arg; this.rerender(['bank']); this.root.querySelectorAll('.bank-amt').forEach((x) => this.bankPreview(Number(x.dataset.pane))); break;
      case 'bank-preset': {
        const pane = Number(b.closest('.crt')?.dataset.pane || 0), inp = this.root.querySelector(`#bank-amt-${pane}`);
        if (inp) { inp.value = arg; this.bankPreview(pane); }
        break;
      }
      case 'bank-take': {
        const pane = Number(b.closest('.crt')?.dataset.pane || 0), amt = this.bankInput(pane);
        const r = amt && g.takeLoan(this.bankType || 'variabel', amt);
        this.ui.toast(r ? `Kredit über ${fmtMoney(r.amount)} zu ${fmtPct(r.rate, 2)} aufgenommen` : 'Kredit nicht möglich: Betrag prüfen', r ? 'good' : 'bad');
        this.rerender(['bank', 'fin', 'rat']); this.root.querySelectorAll('.bank-amt').forEach((x) => this.bankPreview(Number(x.dataset.pane)));
        break;
      }
      case 'bank-repay': {
        const r = g.repayLoan(Number(arg), b.dataset.val === 'all' ? 'all' : Math.round(fromCur(100e6)));
        this.ui.toast(r ? `${fmtMoney(r.amount)} getilgt${r.fee ? `, Gebühr ${fmtMoney(r.fee)}` : ''}` : 'Die Kasse reicht nicht', r ? 'good' : 'bad');
        this.rerender(['bank', 'fin', 'rat']); break;
      }
      case 'bank-repay-input': {
        const pane = Number(b.closest('.crt')?.dataset.pane || 0);
        let rest = this.bankInput(pane), done = 0;
        const order = [...g.s.corp.loans].sort((x, y) => g.repayCost(x, 1) - g.repayCost(y, 1) || g.loanRateOf(y) - g.loanRateOf(x));
        for (const l of order) { if (rest <= 0) break; const r = g.repayLoan(l.id, Math.min(rest, l.amount)); if (r) { rest -= r.amount; done += r.amount; } }
        this.ui.toast(done ? `${fmtMoney(done)} getilgt` : 'Nichts getilgt: Betrag oder Kasse prüfen', done ? 'good' : 'bad');
        this.rerender(['bank', 'fin', 'rat']); break;
      }
      case 'loan': if (g.loan(Number(arg))) this.ui.toast(Number(arg) > 0 ? 'Kredit aufgenommen' : 'Kredit getilgt'); this.rerender(['fin']); break;
      case 'issue': { const v = g.capitalIncrease(); if (v) this.ui.toast(`Kapitalerhöhung: ${fmtDM(v)}`, 'good'); this.rerender(['fin']); break; }
      case 'ipo': { const v = g.ipoNet(); if (v) this.ui.toast(`Börsengang KB-Net: ${fmtDM(v)}`, 'good'); this.rerender(['fin', 'netz']); break; }
      case 'buy-st': { const v = g.buyStartup(arg); if (v) this.ui.toast(`Beteiligung gekauft: ${fmtDM(v)}`, 'good'); this.rerender(['fin']); break; }
      case 'sell-st': { const v = g.sellStartup(arg); if (v) this.ui.toast(`Beteiligung verkauft: ${fmtDM(v)}`); this.rerender(['fin']); break; }
      case 'net-mk': g.setNetMarketing(Number(arg)); this.rerender(['netz']); break;
      case 'prod-start': if (g.startProduct()) this.ui.toast('Entwicklung des HC-1 gestartet', 'good'); this.rerender(['prod', 'proj']); break;
      case 'price-sel': this.priceSel = Number(arg); this.rerender(['prod']); break;
      case 'launch': if (g.launchProduct(this.priceSel || g.s.product.price)) this.ui.toast('Der HC-1 ist im Handel', 'good'); this.priceSel = null; this.rerender(['prod', 'karr']); break;
      case 'price-set': g.setPrice(Number(arg)); this.priceSel = null; this.ui.toast(`Neuer Preis: ${fmtDM(Number(arg))}`); this.rerender(['prod']); break;
      case 'lend': { const v = g.lendToKb(Number(arg)); if (v) this.ui.toast(`${fmtMoney(v)} an KB verliehen`, 'good'); this.rerender(['depot', 'fin']); break; }
      case 'lend-input': case 'recall-input': {
        const pane = b.closest('.crt')?.dataset.pane;
        const raw = parseFloat(String(this.root.querySelector(`#lend-amt-${pane}`)?.value || '').replace(/\./g, '').replace(',', '.'));
        const amt = Number.isFinite(raw) && raw > 0 ? Math.round(fromCur(raw * 1000)) : 0;
        if (!amt) { this.ui.toast('Betrag in Tausend eingeben, z. B. 250', 'bad'); break; }
        if (act === 'lend-input') { const v = g.lendToKb(amt); this.ui.toast(v ? `${fmtMoney(v)} an KB verliehen` : 'So viel ist nicht auf dem Girokonto', v ? 'good' : 'bad'); }
        else { const v = g.recallLoan(amt); this.ui.toast(v ? `${fmtMoney(v)} zurück auf dem Girokonto` : 'Die Konzernkasse reicht gerade nicht', v ? 'good' : 'bad'); }
        this.rerender(['depot', 'fin', 'buch']); break;
      }
      case 'recall': { const v = g.recallLoan(arg); this.ui.toast(v ? `${fmtMoney(v)} zurück auf dem Girokonto` : 'Die Konzernkasse reicht gerade nicht', v ? 'good' : 'bad'); this.rerender(['depot', 'fin']); break; }
      case 'buy': {
        const n = g.buyShares(arg === 'max' ? 'max' : Number(arg));
        if (n) this.ui.toast(`${n} KB-Aktie${n > 1 ? 'n' : ''} gekauft`, 'good');
        this.rerender(['depot', 'karr', 'fin']); break;
      }
      case 'sell': {
        const n = g.sellShares(Number(arg));
        if (n) this.ui.toast(`${n} KB-Aktie${n > 1 ? 'n' : ''} verkauft`);
        this.rerender(['depot', 'karr']); break;
      }
      case 'upgrade':
        if (g.buyUpgrade(arg)) {
          const u = UPGRADES.find((x) => x.id === arg);
          this.ui.toast(`${u.name} steht jetzt am Platz`, 'good');
          if (arg === 'monitor2') { this.panes[1] = 'post'; this.build(); this.ui.refocusPC(); } else this.rerender(['shop', 'karr']);
        }
        break;
      case 'toasts': g.s.settings.toasts = arg; this.rerender(['sys']); break;
      case 'save': g.save(); this.rerender(['sys']); this.sysMsg('Gespeichert.'); break;
      case 'export': this.exportText = g.exportCode(); this.rerender(['sys']); this.sysMsg('Code erzeugt.'); break;
      case 'copy': {
        const ta = this.root.querySelector('#export-out');
        navigator.clipboard?.writeText(this.exportText).then(
          () => this.sysMsg('Code in die Zwischenablage kopiert.'),
          () => { ta.select(); this.sysMsg('Kopieren nicht erlaubt. Der Code ist markiert, kopiere ihn mit Strg+C.', false); },
        ) ?? (ta.select(), this.sysMsg('Der Code ist markiert, kopiere ihn mit Strg+C.', false));
        break;
      }
      case 'download': {
        const blob = new Blob([JSON.stringify(g.s, null, 1)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `konzern-${g.s.player.name.replace(/\W+/g, '_')}-${g.s.time.year}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        this.sysMsg('Download gestartet. Falls nichts passiert, nutze den Code-Export.');
        break;
      }
      case 'import': this.doImport(this.root.querySelector('#import-in').value); break;
      case 'new': this.confirmNew = true; this.rerender(['sys']); break;
      case 'new-no': this.confirmNew = false; this.rerender(['sys']); break;
      case 'new-yes': this.confirmNew = false; this.ui.toTitle(true); break;
      default: break;
    }
  }
}

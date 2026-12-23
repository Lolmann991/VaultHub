// Spiellogik ohne Rendering: Zustand, Tick, Monatsabschluss, Aktien, Speichern.

import {
  SAVE_KEY, SAVE_VERSION, MONTH_SECONDS, OFFLINE_SECONDS_PER_MONTH, OFFLINE_MAX_MONTHS,
  BASE_PASSIVE, TASK_BASE_VALUE, SHARE_DISCOUNT, DIVIDEND_PER_SHARE, DIFFICULTIES, STAGES, SHARES_OUTSTANDING, PRIVATE_LOAN_RATE,
  PLAYABLE_STAGES, UPGRADES, TASKS, WERKE, KUNDEN, DAYS_IN_MONTH, MONTH_NAMES, PROJECT_TEMPLATES,
  TEAM_MAX, TEAM_BUDGET, TEAM_RATE_PER_SKILL, DINNER_COST, TRAITS, FIRST_NAMES, LAST_NAMES,
  PRODUCT_SPEC, PRODUCT_BASE_NEED, PRODUCT_BASE_Q, PRODUCT_MARKET, PRODUCT_HYPE, PRODUCT_COMMISSION, ORION_HOME,
  CURRENCY, fmtDM, fmtPct, TEAM_MAX_BY_STAGE, RD_FP_PER_DM, TECHS, MARKETING, LINES, DEPT_COMMISSION,
  NET_CITIES, NET_NODE_COST, NET_NODE_UPKEEP, NET_ADOPTION, NET_UPGRADES, NET_COMPETITORS,
  CORP_START_CASH, CORP_SHARES, CORP_LEGACY_RESULT, CORP_LOAN_STEP, CORP_LOAN_RATE, DIVIDEND_POLICIES,
  HYPE_POINTS, ECONOMY_POINTS, STARTUPS, TAKEOVER, ACHIEVEMENTS,
  SUBSIDIARIES, SUB_MAX_LEVEL, SUB_SELL, CORP_PROJECTS, FIN_ASSETS, REPO_PCT,
  BUDGET_PROFIT_SHARE, TRAINING_COST, CRUNCH_MULT, STAFF, STAFF_PP, STAFF_FP, STAFF_SALES_MAX, STAFF_SALES_K,
  STAFF_MARGIN_MAX, STAFF_MARGIN_K, SEVERANCE_MONTHS, LIFE_PHASES, MODEL_VARIANTS, economyAt,
  MANAGERS, MGR_BETTER, FIN_STRATEGIES, FIN_EXPECTED,
  futureName, futureCost, WORLD_REGIONS, LEGACY_KEY, PERKS, perkCost, ENDLESS_TECHS, lineTrend, TREE_NODES, nodeCost, CREDIT_BASE, LOAN_TYPES, marketRateAt,
} from './data.js';
import { EVENTS, MAILS, DIALOGS, ON_MAIL_CHOICE, ON_DIALOG_DONE, ON_PROJECT_DONE, ENDLESS_EVENTS, SIDE_GOALS, warningVars } from './story.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const round2 = (x) => Math.round(x * 100) / 100;
const fmtDMs = (v) => fmtDM(v);

function freshState(name, difficulty) {
  const price = 84.5;
  return {
    version: SAVE_VERSION,
    difficulty,
    created: Date.now(),
    lastSaved: Date.now(),
    time: { year: 1978, month: 8, monthProgress: 0, totalMonths: 0 }, // month 0-basiert: 8 = September
    player: {
      name, pnr: String(Math.floor(rand(1000, 9999))).padStart(6, '0'),
      stage: 0, cash: 600, perf: 0, rep: 0, warnings: 0, goodStreak: 0, goodMonths: 0,
      tasksDone: 0, streak: 0, totalNet: 0, grades: [], salaryBonus: 0, pendingBonus: [],
    },
    shares: { price, owned: 0, history: Array.from({ length: 24 }, (_, i) => round2(price * (1 + Math.sin(i / 3) * 0.02 - (24 - i) * 0.001))) },
    upgrades: {},
    projects: { active: null, offered: [], done: [], share: 0.5, crunch: false },
    team: { members: [], candidates: [], budget: TEAM_BUDGET, nextId: 1, dinnerMonth: -1, moraleMonths: 0, overBudget: 0, staff: { entw: 0, vertrieb: 0, labor: 0, service: 0 }, climate: 65 },
    lines: Object.fromEntries(Object.keys(LINES).map((id) => [id, { gen: 0, model: null, pending: null, devGen: null, marketing: 0, units: 0, revenue: 0, last: null }])),
    rd: { budget: 25000, pool: 0, current: null, done: [] },
    dept: { history: [], best: 0, posStreak: 0 },
    corp: { active: false, cash: 0, debt: 0, policy: 'mittel', shares: CORP_SHARES, base: 0, startPrice: 0, startIdx: 0, owned: [], offers: [], ipo: false, history: [], negMonths: 0, posAfter: 0, lastIssue: -99, legacyBoost: 0, perfShock: 0, lastDps: 0, subs: [], projects: {}, assets: { anleihen: 0, immo: 0, fonds: 0 }, fondsIn: 0, lastHype: 0, repoMonth: -1, lastSubs: 0, lastFin: 0, loans: [], ledger: [], books: [] },
    takeover: { active: false, done: false, won: false, orion: 0, offer: 0, hvMonth: 0, startMonth: 0, buyback: 0, buybacks: 0, campaignMonth: -1, leak: 0, history: [] },
    achievements: {},
    sideDone: {},
    world: { open: [], building: [] },
    managers: {
      forschung: { on: false, focus: 'auto' },
      produkt: { on: false, variant: 'auto', price: true, marketing: true, interrupt: false, metric: 'gewinn', better: 0.15, launched: 0, started: 0 },
      projekt: { on: false, order: 'produkt', share: 'keep' },
      personal: { on: false, raise: true, train: false, hire: true, lastPraise: null },
      finanz: { on: false, pot: 0, strategy: 'ausgewogen', expand: true, debt: false, debtLimit: 500e6, repay: true, repayAll: false, reserve: 100e6, reinvest: true, repo: false, earned: 0, taken: 0, given: 0, interestPaid: 0, turnover: 0, projectsSpent: 0, repoSpent: 0, repaid: 0 },
      beteiligung: { on: false, budget: 10e6, pot: 0, buy: true, target: 'auto', upgrade: true, fix: true, offers: true, keepBonus: true, saveFor: false, in: 0, spent: 0, sold: 0, profit: 0, bought: [] },
      log: [],
    },
    perks: {},
    rush: null,
    net: { invest: 0, nodes: [], qLevel: 0, tariff: 19.9, marketing: 0, subs: 0, history: [], frozenUntil: -1 },
    product: { stage: 'none', spec: { mem: '16', drive: 'kassette', gfx: 'mono' }, quality: 0, price: 1995, units: 0, revenue: 0, months: 0, history: [] },
    mails: [],
    payslips: [],
    story: { fired: {}, flags: {} },
    dialogQueue: [],
    task: null,
    settings: { autoPayslip: true, monthSeconds: 120, sound: true },
    gameOver: null,
  };
}

export class Game {
  constructor() {
    this.s = null;
    this.listeners = {};
    this.offlineMode = false;
    this.slot = 1;
    this.shareTimer = 0;
    this.storyTimer = 0;
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, data) { (this.listeners[ev] || []).forEach((fn) => fn(data)); }

  // ------------------------------------------------------------ Lebenszyklus
  newGame(name, difficulty) {
    this.s = freshState(name.trim() || 'Alex Berger', difficulty);
    const perks = Game.readLegacy().perks || {};
    this.s.perks = { ...perks };
    this.s.player.cash += 3000 * (perks.kapital || 0);
    this.s.player.rep += 3 * (perks.ruf || 0);
    this.s.shares.owned += 10 * (perks.aktien || 0);
    // Eigene Ausstattung: die günstigsten Teile aus dem Bürobedarf
    UPGRADES.filter((u) => u.shop !== false && !(u.minStage > 0) && u.id !== 'monitor2').sort((a, b) => a.price - b.price)
      .slice(0, perks.ausstattung || 0).forEach((u) => { this.s.upgrades[u.id] = true; });
    this.newTask();
    this.syncCurrency();
    this.save();
    this.emit('reset');
  }

  loadFrom(obj) {
    if (!obj || typeof obj !== 'object' || !obj.player || !obj.time) throw new Error('Kein gültiger Spielstand.');
    const base = freshState(obj.player.name || 'Alex Berger', obj.difficulty || 'normal');
    // fehlende Felder aus neueren Versionen auffüllen
    this.s = {
      ...base, ...obj,
      time: { ...base.time, ...obj.time }, player: { ...base.player, ...obj.player },
      shares: { ...base.shares, ...obj.shares }, story: { ...base.story, ...obj.story },
      projects: { ...base.projects, ...obj.projects },
      team: { ...base.team, ...obj.team }, product: { ...base.product, ...obj.product },
      lines: { ...base.lines, ...obj.lines }, rd: { ...base.rd, ...obj.rd }, dept: { ...base.dept, ...obj.dept },
      net: { ...base.net, ...obj.net }, corp: { ...base.corp, ...obj.corp },
      takeover: { ...base.takeover, ...obj.takeover }, achievements: { ...base.achievements, ...obj.achievements },
      sideDone: { ...base.sideDone, ...obj.sideDone }, world: { ...base.world, ...obj.world },
      settings: { ...base.settings, ...obj.settings },
      managers: Object.fromEntries(Object.entries(base.managers).map(([k, v]) => [k, Array.isArray(v) ? (obj.managers?.[k] || v) : { ...v, ...obj.managers?.[k] }])),
    };
    if (!DIFFICULTIES[this.s.difficulty]) this.s.difficulty = 'normal';
    // alte Spielstände: bisherige Kredite werden zu einem variablen Darlehen
    const c0 = this.s.corp;
    if (!Array.isArray(c0.loans)) c0.loans = [];
    if (c0.debt > 0 && !c0.loans.length) c0.loans.push({ id: 1, type: 'variabel', amount: c0.debt, orig: c0.debt, rate: null, start: this.s.time.totalMonths, left: 0 });
    if (!this.s.task) this.newTask();
    this.syncCurrency();
    this.emit('reset');
  }

  // Drei Speicherplätze; Platz 1 nutzt den alten Schlüssel, damit bestehende Spielstände erhalten bleiben
  static key(slot = 1) { return slot === 1 ? SAVE_KEY : `${SAVE_KEY}.slot${slot}`; }
  static readSave(slot = 1) {
    try {
      const raw = localStorage.getItem(Game.key(slot));
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  save() {
    if (!this.s || this.s.gameOver) return false;
    this.s.lastSaved = Date.now();
    try { localStorage.setItem(Game.key(this.slot), JSON.stringify(this.s)); return true; } catch { return false; }
  }

  static deleteSave(slot = 1) { try { localStorage.removeItem(Game.key(slot)); } catch { /* egal */ } }

  exportCode() {
    this.s.lastSaved = Date.now();
    const json = JSON.stringify(this.s);
    return 'KONZERN1:' + btoa(unescape(encodeURIComponent(json)));
  }

  static parseCode(text) {
    const t = text.trim();
    if (t.startsWith('{')) return JSON.parse(t);
    const body = t.startsWith('KONZERN1:') ? t.slice(9) : t;
    return JSON.parse(decodeURIComponent(escape(atob(body.replace(/\s+/g, '')))));
  }

  // ------------------------------------------------------------ abgeleitete Werte
  get stage() { return STAGES[this.s.player.stage]; }
  get diff() { return DIFFICULTIES[this.s.difficulty]; }
  owned(id) { return !!this.s.upgrades[id]; }

  // Monatslänge (Einstellung). Pro Monat bleibt die Balance gleich: Raten werden durch F geteilt.
  monthSeconds() { return this.s?.settings?.monthSeconds || MONTH_SECONDS; }
  F() { return this.monthSeconds() / 60; }
  setMonthSeconds(sec) {
    const t = this.s.time, old = this.monthSeconds();
    t.monthProgress = (t.monthProgress / old) * sec;
    this.s.settings.monthSeconds = sec;
    this.emit('change');
  }
  passiveRate() {
    const perk = 1 + 0.1 * (this.s.perks?.fleiss || 0);
    return (UPGRADES.reduce((sum, u) => sum + (this.owned(u.id) ? (u.passive || 0) : 0), BASE_PASSIVE) * perk) / this.F() + this.teamRateFor('tag');
  }
  perMonth(rate) { return rate * this.monthSeconds(); }
  ownRate() { return this.passiveRate() - this.teamRateFor('tag'); }
  taskMult() {
    const f = this.s.story.flags;
    return UPGRADES.reduce((m, u) => m + (this.owned(u.id) ? (u.taskMult || 0) : 0), 1) + (f.cobol ? 0.15 : 0);
  }
  streakBonus() { return Math.min(0.5, this.s.player.streak * 0.05); }
  // Aufträge behalten ihren Wert: ein längerer Monat lässt mehr Zeit für dieselbe Zahl an Aufträgen
  perk(id) { return this.s.perks?.[id] || 0; }
  taskValue() { return Math.round(TASK_BASE_VALUE * this.taskMult() * (1 + this.streakBonus()) * (1 + 0.1 * this.perk('tippen'))); }
  target() {
    const firstMonth = this.s.time.totalMonths === 0 ? 0.5 : 1;
    return Math.round(this.stage.target * this.diff.target * firstMonth);
  }
  sharePrice() { return this.s.shares.price; }
  employeePrice() { return round2(this.s.shares.price * (1 - SHARE_DISCOUNT)); }
  unreadCount() { return this.s.mails.filter((m) => !m.read).length; }
  day() {
    const t = this.s.time;
    return Math.min(DAYS_IN_MONTH[t.month], 1 + Math.floor((t.monthProgress / this.monthSeconds()) * DAYS_IN_MONTH[t.month]));
  }
  dateText() { const t = this.s.time; return `${this.day()}. ${MONTH_NAMES[t.month]} ${t.year}`; }
  idle() { return this.s.dialogQueue.length === 0 && !this.dialogActive; }

  // ------------------------------------------------------------ Zeit
  syncCurrency() { if (this.s) CURRENCY.euro = this.s.time.year >= 2002; }

  tick(dt) {
    const s = this.s;
    if (!s || s.gameOver) return;
    this.syncCurrency();
    this.addWork(this.passiveRate() * dt);
    this.addProjectWork(dt);
    s.time.monthProgress += dt;

    this.shareTimer += dt;
    const step = this.monthSeconds() / 6;
    while (this.shareTimer >= step) { this.shareTimer -= step; this.stepShare(); }

    if (!this.offlineMode) {
      this.rushTick(dt);
      this.storyTimer += dt;
      if (this.storyTimer >= 1) { this.storyTimer = 0; this.checkStory(); if (this.s.managers?.beteiligung?.on) this.mgrHoldings(false); }
    }
    while (s.time.monthProgress >= this.monthSeconds() && !s.gameOver) {
      s.time.monthProgress -= this.monthSeconds();
      this.endMonth();
    }
  }

  // Abwesenheit nachrechnen (Tab geschlossen oder im Hintergrund).
  simulateAway(seconds) {
    if (!this.s || this.s.gameOver || seconds < 2) return null;
    const secs = seconds * this.diff.offline;
    const before = { cash: this.s.player.cash, slips: this.s.payslips.length };
    this.offlineMode = true;
    let months = 0;
    if (secs < this.monthSeconds() * 2) {
      // kurze Abwesenheit: normal weiterlaufen lassen (nur passive Leistung)
      let left = secs;
      while (left > 0) { const step = Math.min(1, left); this.tick(step); left -= step; }
    } else {
      months = Math.min(OFFLINE_MAX_MONTHS, Math.max(1, Math.floor(secs / OFFLINE_SECONDS_PER_MONTH)));
      for (let i = 0; i < months && !this.s.gameOver; i++) {
        const rest = this.monthSeconds() - this.s.time.monthProgress;
        this.tick(rest + 0.001);
      }
    }
    this.offlineMode = false;
    const slips = this.s.payslips.slice(before.slips);
    return {
      seconds, months: slips.length, slips,
      cashDelta: this.s.player.cash - before.cash,
      netSum: slips.reduce((a, p) => a + p.netto, 0),
    };
  }

  endMonth() {
    const s = this.s, p = s.player, t = s.time, st = this.stage, d = this.diff;
    this.marketMonth();
    this.deptMonth();
    this.corpMonth();
    if (s.gameOver) return;
    const target = this.target();
    const ratio = p.perf / target;
    let grade = ratio >= 1.5 ? 'A' : ratio >= 1 ? 'B' : ratio >= 0.7 ? 'C' : 'D';
    // Ab dem Vorstand bewertet der Aufsichtsrat das Konzernergebnis statt der Leistungspunkte
    const board = p.stage >= 5 && s.corp.active && s.corp.history.length ? s.corp.history.at(-1).result : null;
    if (board != null) grade = board >= 20e6 ? 'A' : board >= 0 ? 'B' : board >= -15e6 ? 'C' : 'D';
    // Abteilungs- und Bereichsleiter: es zählt die bessere Note aus Leistung und Abteilungsergebnis
    const deptRes = board == null && p.stage >= 3 && s.dept.history.length ? s.dept.history.at(-1).result : null;
    if (deptRes != null) {
      const dg = deptRes >= 2e6 ? 'A' : deptRes >= 100000 ? 'B' : deptRes >= -500000 ? 'C' : 'D';
      if (dg < grade) grade = dg; // 'A' < 'B' < 'C' < 'D'
    }
    if (this.offlineMode && grade === 'D') grade = 'C'; // offline kein Absturz unter C

    const base = round2(st.salary * (1 + (p.salaryBonus || 0)));
    const extras = p.pendingBonus.map((b) => ({ label: b.label, amount: round2(b.amount) }));
    p.pendingBonus = [];
    const extraSum = extras.reduce((a, b) => a + b.amount, 0);
    const zulage = grade === 'A' ? base * 0.25 : grade === 'B' ? base * 0.10 : 0;
    const kuerzung = grade === 'D' && d.id === 'leicht' ? base * 0.10 : 0;
    const xmas = t.month === 11 ? base * 0.5 : 0;
    const brutto = round2(base + zulage + xmas + extraSum - kuerzung);
    // Sozialversicherung 1978 (Arbeitnehmeranteil) mit Beitragsbemessungsgrenzen
    const rv = round2(Math.min(brutto, 3700) * 0.09);
    const av = round2(Math.min(brutto, 3700) * 0.015);
    const kv = round2(Math.min(brutto, 2775) * 0.057);
    const zvE = Math.max(0, brutto - 420);
    const lst = round2(zvE * (0.15 + Math.min(0.27, zvE / 30000)));
    const netto = round2(brutto - rv - av - kv - lst);

    p.cash = round2(p.cash + netto - st.living);
    let dispo = 0;
    if (p.cash < 0) { dispo = round2(p.cash * 0.0095); p.cash = round2(p.cash + dispo); }
    p.totalNet += netto;

    const slip = {
      year: t.year, month: t.month, grade, ratio, perf: Math.round(p.perf), target, board,
      base, extras, zulage: round2(zulage), xmas: round2(xmas), kuerzung: round2(kuerzung), brutto, rv, av, kv, lst, netto,
      living: st.living, dispo, cashAfter: p.cash, title: st.title, dept: st.dept,
    };
    s.payslips.push(slip);
    if (s.payslips.length > 120) s.payslips.shift();
    p.grades.push(grade);
    if (p.grades.length > 24) p.grades.shift();

    // Bewertung, Ruf, Abmahnungen
    const monthIdx = t.month;
    if (grade === 'A' || grade === 'B') {
      p.goodMonths++; p.goodStreak++;
      this.addRep(grade === 'A' ? 2 : 1, true);
      if (p.warnings > 0 && p.goodStreak >= d.warnDecay) {
        p.warnings--; p.goodStreak = 0;
        this.mail('warning_cleared', { count: p.warnings });
      }
    } else if (grade === 'C') {
      p.goodStreak = 0;
    } else {
      p.goodStreak = 0;
      this.addRep(-2, true);
      if (d.id === 'leicht') {
        this.mail('pay_cut', { ratio, monthName: MONTH_NAMES[monthIdx] });
      } else {
        p.warnings++;
        p.everWarned = true;
        this.mail('warning', warningVars(this, ratio, monthIdx));
        if (p.warnings >= d.warningsLimit) this.triggerGameOver('fired');
      }
    }

    // Zinsen aus dem Privatdarlehen an KB
    if ((p.loanToKb || 0) > 0 && s.corp.active) {
      const z = this.loanInterest();
      s.corp.cash -= z;
      p.cash = round2(p.cash + z);
    }
    // Dezember: Dividende
    const dps = s.corp.active ? s.corp.lastDps : DIVIDEND_PER_SHARE;
    if (t.month === 11 && s.shares.owned > 0 && dps > 0) {
      const total = round2(s.shares.owned * dps);
      p.cash = round2(p.cash + total);
      this.mail('dividend', { shares: s.shares.owned, perShare: dps, total });
    }

    this.checkProjectDeadline();
    this.teamMonth(grade);
    if (s.story.flags.endless && !this.offlineMode && Math.random() < 0.3) this.endlessEvent();

    // nächster Monat
    p.perf = 0;
    t.month++;
    if (t.month > 11) { t.month = 0; t.year++; }
    t.totalMonths++;
    this.managersMonth();
    this.emit('payslip', { slip, offline: this.offlineMode });
    this.emit('change');
  }

  triggerGameOver(reason) {
    if (this.s.gameOver) return;
    const t = this.s.time;
    this.s.gameOver = {
      reason, year: t.year, months: t.totalMonths + 1,
      date: `${DAYS_IN_MONTH[t.month]}. ${MONTH_NAMES[t.month]} ${t.year}`,
    };
    Game.deleteSave(this.slot);
    this.emit('gameover', this.s.gameOver);
  }

  // ------------------------------------------------------------ Aufträge
  newTask() {
    const tpl = pick(TASKS);
    const n = String(Math.floor(rand(100, 9999))).padStart(4, '0');
    const hard = this.s.player.stage >= 1 && Math.random() < 0.5;
    const code = `${tpl.p}-${n}${hard ? '-' + 'ABCDEFGH'[Math.floor(Math.random() * 8)] : ''}`;
    const title = tpl.t.replace('{n}', n).replace('{w}', pick(WERKE)).replace('{k}', pick(KUNDEN));
    this.s.task = { code, title };
  }

  submitTask(input) {
    const norm = (x) => x.toUpperCase().replace(/[\s\-–_.]/g, '');
    const p = this.s.player;
    const rush = this.s.rush;
    if (rush && norm(input) === norm(rush.codes[rush.idx].code)) {
      const value = this.taskValue() * 2;
      this.addWork(value);
      p.tasksDone++; p.streak++; p.maxStreak = Math.max(p.maxStreak || 0, p.streak);
      const done = rush.codes[rush.idx].code;
      rush.idx++;
      if (rush.idx >= rush.codes.length) this.finishRush(true);
      this.emit('change');
      return { ok: true, value, code: done, rush: true };
    }
    if (norm(input) === norm(this.s.task.code)) {
      const value = this.taskValue();
      this.addWork(value);
      p.tasksDone++;
      p.streak++;
      p.maxStreak = Math.max(p.maxStreak || 0, p.streak);
      const done = this.s.task.code;
      this.newTask();
      this.emit('change');
      return { ok: true, value, code: done };
    }
    p.streak = 0;
    return { ok: false };
  }

  // ------------------------------------------------------------ Eilaufträge
  rushReward() { return Math.round(250 * Math.pow(this.s.player.stage + 1, 1.4) / 10) * 10; }
  rushTick(dt) {
    const s = this.s;
    if (s.rush) {
      s.rush.left -= dt;
      if (s.rush.left <= 0) this.finishRush(false);
      return;
    }
    if (s.time.totalMonths < 1 || s.dialogQueue.length || this.dialogActive) return;
    // im Schnitt etwa alle anderthalb Monate
    if (Math.random() < dt / (this.monthSeconds() * 1.5)) this.startRush();
  }
  startRush() {
    const codes = [];
    for (let i = 0; i < 3; i++) {
      const tpl = pick(TASKS);
      const n = String(Math.floor(rand(100, 9999))).padStart(4, '0');
      codes.push({ code: `${tpl.p}-${n}-E`, title: tpl.t.replace('{n}', n).replace('{w}', pick(WERKE)).replace('{k}', pick(KUNDEN)) });
    }
    this.s.rush = { codes, idx: 0, left: 45, total: 45 };
    this.emit('rush', 'start');
  }
  finishRush(ok) {
    const p = this.s.player;
    if (ok) {
      const r = this.rushReward();
      p.cash = round2(p.cash + r);
      p.rushes = (p.rushes || 0) + 1;
      this.addRep(1, true);
      this.emit('toast', { text: `Eilauftrag erledigt: +${fmtDMs(r)} Sonderprämie, Ruf +1`, kind: 'good' });
    } else {
      this.emit('toast', { text: 'Eilauftrag nicht rechtzeitig fertig', kind: 'bad' });
    }
    this.s.rush = null;
    this.emit('rush', ok ? 'done' : 'fail');
    this.emit('change');
  }

  // ------------------------------------------------------------ Aktien & Shop
  stepShare() {
    const sh = this.s.shares;
    if (this.s.corp.active) {
      const target = this.s.corp.base * this.hype() * this.corpPerf();
      sh.price = round2(Math.max(5, sh.price + (target - sh.price) * 0.15 + sh.price * 0.012 * gauss()));
      sh.history.push(sh.price);
      if (sh.history.length > 72) sh.history.shift();
      return;
    }
    const drift = 0.0009 + this.s.player.rep * 0.00002;
    sh.price = round2(Math.max(18, sh.price * Math.exp(drift + 0.013 * gauss())));
    sh.history.push(sh.price);
    if (sh.history.length > 72) sh.history.shift();
  }

  shareShock(pct) {
    const sh = this.s.shares;
    sh.price = round2(sh.price * (1 + pct));
    sh.history.push(sh.price);
  }

  // Aktien: gekauft wird aus dem Streubesitz, das Geld geht an KB (Mitarbeiteraktien aus eigenem Bestand)
  totalShares() { return this.s.corp.active ? this.s.corp.shares : SHARES_OUTSTANDING; }
  freeFloatShares() {
    const total = this.totalShares(), to = this.s.takeover;
    const blocked = this.loyalBlocks().filter((b) => !b.own).reduce((a, b) => a + b.pct, 0) + (to.active ? to.orion : 0) + (to.buyback || 0);
    return Math.max(0, Math.floor((total * Math.max(0, 100 - blocked)) / 100));
  }
  buyableShares() { return Math.max(0, this.freeFloatShares() - this.s.shares.owned); }
  buyShares(n) {
    const p = this.s.player;
    const unit = this.employeePrice();
    if (n === 'max') n = Math.floor(p.cash / unit);
    n = Math.min(n, this.buyableShares());
    if (n <= 0 || p.cash < unit * n) return false;
    p.cash = round2(p.cash - unit * n);
    this.s.shares.owned += n;
    if (this.s.corp.active) { this.s.corp.cash += unit * n; this.book('Mitarbeiteraktien von dir gekauft', unit * n); }
    this.emit('change');
    return n;
  }

  // Privatdarlehen an KB: Geld aus dem Privatvermögen in die Konzernkasse, 5 % Zinsen im Jahr
  lendToKb(amount) {
    const p = this.s.player, c = this.s.corp;
    if (!c.active || amount <= 0 || p.cash < amount) return false;
    p.cash = round2(p.cash - amount);
    p.loanToKb = (p.loanToKb || 0) + amount;
    c.cash += amount;
    this.book('Privatdarlehen von dir', amount);
    this.emit('change'); this.emit('corp');
    return amount;
  }
  recallLoan(amount) {
    const p = this.s.player, c = this.s.corp;
    const v = Math.min(amount === 'all' ? Infinity : amount, p.loanToKb || 0);
    if (v <= 0 || c.cash < v) return false;
    p.loanToKb -= v; c.cash -= v;
    this.book('Privatdarlehen an dich zurück', -v);
    p.cash = round2(p.cash + v);
    this.emit('change'); this.emit('corp');
    return v;
  }
  loanInterest() { return round2(((this.s.player.loanToKb || 0) * PRIVATE_LOAN_RATE) / 12); }

  sellShares(n) {
    const sh = this.s.shares;
    if (n === 'all') n = sh.owned;
    n = Math.min(n, sh.owned);
    if (n <= 0) return false;
    sh.owned -= n;
    this.s.player.cash = round2(this.s.player.cash + n * sh.price * 0.99);
    this.emit('change');
    return n;
  }

  buyUpgrade(id) {
    const u = UPGRADES.find((x) => x.id === id);
    if (!u || this.owned(id) || u.shop === false || this.s.player.cash < u.price) return false;
    if ((u.minStage || 0) > this.s.player.stage) return false;
    this.s.player.cash = round2(this.s.player.cash - u.price);
    this.giveUpgrade(id);
    return true;
  }

  giveUpgrade(id) {
    if (this.s.upgrades[id]) return;
    this.s.upgrades[id] = true;
    const u = UPGRADES.find((x) => x.id === id);
    if (u?.rep) this.addRep(u.rep, true);
    this.emit('upgrade', id);
    this.emit('change');
  }

  addRep(n, silent = false) {
    this.s.player.rep += n;
    if (!silent) this.emit('toast', { text: `Ruf ${n > 0 ? '+' : ''}${n}`, kind: n > 0 ? 'good' : 'bad' });
  }

  // ------------------------------------------------------------ Story
  // Erfolge: Bedingungen werden jede Sekunde geprüft
  achievementDone(id) {
    const s = this.s, p = s.player, f = s.story.flags;
    switch (id) {
      case 'lohn': return s.payslips.length > 0;
      case 'note_a': return p.grades.includes('A');
      case 'serie': return (p.maxStreak || 0) >= 15;
      case 'aktie': return s.shares.owned > 0;
      case 'auftraege': return p.tasksDone >= 250;
      case 'ausstattung': return UPGRADES.filter((u) => u.shop !== false).every((u) => this.owned(u.id));
      case 'saubere_akte': return p.stage >= 3 && !p.everWarned;
      case 'pokal': return this.owned('pokal');
      case 'team': return s.team.members.length >= 8;
      case 'verkauf': return Math.max(s.product.units, Object.values(s.lines).reduce((a, l) => a + (l.units || 0), 0)) >= 100000;
      case 'forscher': return TECHS.every((t) => this.techDone(t.id));
      case 'online': return s.net.subs >= 100000;
      case 'blase': return (s.corp.sold || []).some((x) => x.got > x.paid);
      case 'krise': return !!f.crisis_survived;
      case 'millionaer': return p.cash + s.shares.owned * s.shares.price >= 1e6;
      case 'ceo': return p.stage >= 6;
      case 'unabhaengig': return !!f.takeover_won;
      case 'pacman': return !!f.orion_bought;
      case 'mischkonzern': return (s.corp.subs || []).length >= 5;
      case 'bauherr': return Object.keys(s.corp.projects || {}).length >= 5;
      case 'anleger': return s.corp.active && this.finTotal() >= 1e9;
      default: return false;
    }
  }
  checkAchievements() {
    const a = this.s.achievements;
    for (const ach of ACHIEVEMENTS) {
      if (a[ach.id] || !this.achievementDone(ach.id)) continue;
      a[ach.id] = this.dateText();
      this.emit('achievement', ach);
    }
  }

  checkSideGoals() {
    const list = SIDE_GOALS[this.s.player.stage] || [];
    for (const sg of list) {
      if (this.s.sideDone[sg.id] || !sg.check(this)) continue;
      this.s.sideDone[sg.id] = this.dateText();
      const r = sg.reward;
      if (r.cash) this.s.player.cash = round2(this.s.player.cash + r.cash);
      if (r.rep) this.addRep(r.rep, true);
      if (r.upgrade) this.giveUpgrade(r.upgrade);
      this.emit('side', sg);
    }
  }

  checkStory() {
    this.checkAchievements();
    this.checkSideGoals();
    for (const ev of EVENTS) {
      if (this.s.story.fired[ev.id] || this.s.gameOver) continue;
      if (ev.when(this)) {
        this.s.story.fired[ev.id] = true;
        ev.run(this);
      }
    }
  }

  mail(id, vars = {}) {
    const m = MAILS[id];
    const body = typeof m.body === 'function' ? m.body(this, vars) : m.body;
    const mail = {
      uid: `${id}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, id, from: typeof m.from === "function" ? m.from(this, vars) : m.from, subject: vars.subject || (typeof m.subject === "function" ? m.subject(this, vars) : m.subject), body,
      date: this.dateText(), read: false, choices: vars.choices || m.choices || null, chosen: null, meta: vars.meta || null,
    };
    this.s.mails.unshift(mail);
    if (this.s.mails.length > 80) this.s.mails.pop();
    this.emit('mail', mail);
    this.emit('change');
  }

  readMail(uid) {
    const m = this.s.mails.find((x) => x.uid === uid);
    if (m && !m.read) { m.read = true; this.emit('change'); }
  }

  chooseMail(uid, idx) {
    const m = this.s.mails.find((x) => x.uid === uid);
    if (!m || m.chosen != null || !m.choices) return;
    m.chosen = idx;
    ON_MAIL_CHOICE[m.id]?.(this, idx, m);
    this.emit('change');
  }

  dialog(id) {
    this.s.dialogQueue.push(id);
    this.emit('dialog');
  }

  // Wird von der UI aufgerufen, wenn ein Dialog beendet ist.
  finishDialog(id, idx) {
    const i = this.s.dialogQueue.indexOf(id);
    if (i >= 0) this.s.dialogQueue.splice(i, 1);
    ON_DIALOG_DONE[id]?.(this, idx);
    this.emit('change');
    if (this.s.dialogQueue.length) this.emit('dialog');
  }

  dialogLines(id) {
    const d = DIALOGS[id];
    return d.lines.map((l) => (typeof l === 'function' ? l(this) : l)).filter((l) => l != null);
  }

  // ------------------------------------------------------------ Projekte
  // Leistung wird zwischen Monatsziel und aktivem Projekt aufgeteilt.
  addWork(points) {
    const pr = this.s.projects, p = this.s.player;
    const act = pr.active;
    if (!act) { p.perf += points; return; }
    const share = pr.share;
    p.perf += points * (1 - share);
    act.pp += points * share * (1 + (act.boost || 0) + 0.15 * this.perk('projekte') + (act.id === 'hc1' ? this.creativeBonus() : 0));
    if (act.pp >= act.need) this.finishProject();
  }

  // Projektteam (Kernteam auf „Projekt“) und Entwicklung arbeiten nur am Projekt. Ohne Projekt helfen die Leute aus dem
  // Kernteam beim Monatsziel, die Entwicklung macht Wartung.
  projectBoostFor(act) { return 1 + (act.boost || 0) + 0.15 * this.perk('projekte') + (act.id === 'hc1' || act.id.startsWith('model-') ? this.creativeBonus() : 0); }
  addProjectWork(dt) {
    const act = this.s.projects.active;
    const members = this.teamRateFor('proj') * dt;
    if (!act) { this.s.player.perf += members; return; }
    const pts = (members + this.staffPPRate() * dt) * (this.s.projects.crunch ? CRUNCH_MULT : 1);
    if (pts <= 0) return;
    act.pp += pts * this.projectBoostFor(act);
    if (act.pp >= act.need) this.finishProject();
  }
  // Projektpunkte pro Monat, wenn alles so bleibt (für Planung und Restlaufzeit)
  projectPerMonth(act = this.s.projects.active) {
    const pr = this.s.projects;
    const share = act ? pr.share : (pr.share || 0.5);
    const direct = (this.teamRateFor('proj') + this.staffPPRate()) * (pr.crunch ? CRUNCH_MULT : 1);
    return this.perMonth(this.passiveRate() * share + direct) * (act ? this.projectBoostFor(act) : 1 + this.creativeBonus());
  }

  offerProject(proj) {
    const pr = this.s.projects;
    if (pr.offered.some((x) => x.id === proj.id) || pr.active?.id === proj.id || pr.done.some((d) => d.id === proj.id)) return;
    pr.offered.push({ pp: 0, boost: 0, rep: 1, ...proj });
    if (!this.offlineMode) this.emit('toast', { text: `Neues Projekt im Programm PROJ: ${proj.name}`, kind: 'mail' });
    this.emit('projects');
    this.emit('change');
  }

  startProject(id, force = false) {
    const pr = this.s.projects;
    if (pr.active && !force) return false;
    if (pr.active) { pr.offered.unshift(pr.active); pr.active = null; } // pausiert, Fortschritt bleibt
    const i = pr.offered.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const proj = pr.offered.splice(i, 1)[0];
    proj.pp = proj.pp || 0;
    proj.deadline = this.s.time.totalMonths + proj.months;
    proj.late = false;
    pr.active = proj;
    if (pr.share === 0) pr.share = 0.5;
    if (proj.exclusive) pr.offered = pr.offered.filter((x) => !proj.exclusive.includes(x.id));
    this.emit('projects');
    this.emit('change');
    return true;
  }

  setProjectShare(x) {
    this.s.projects.share = x;
    this.emit('projects');
    this.emit('change');
  }

  boostProject(amount) {
    if (this.s.projects.active) this.s.projects.active.boost = (this.s.projects.active.boost || 0) + amount;
  }

  // Monatsende im Projekt: Frist überschritten?
  checkProjectDeadline() {
    const act = this.s.projects.active;
    if (!act || act.late || this.s.time.totalMonths < act.deadline) return;
    act.late = true;
    this.addRep(-2, true);
    this.mail('project_late', { name: act.name });
  }

  finishProject() {
    const pr = this.s.projects, act = pr.active;
    pr.active = null;
    const reward = round2(act.late ? act.reward / 2 : act.reward);
    if (reward > 0) this.s.player.pendingBonus.push({ label: `Projektprämie ${act.short || act.name}`, amount: reward });
    this.addRep(act.late ? 0 : act.rep, true);
    pr.done.push({ id: act.id, name: act.name, late: act.late, date: `${MONTH_NAMES[this.s.time.month]} ${this.s.time.year}`, reward });
    if (pr.done.length > 40) pr.done.shift();
    if (!this.offlineMode) this.emit('toast', { text: `Projekt abgeschlossen: ${act.name}`, kind: 'good' });
    ON_PROJECT_DONE[act.id]?.(this, act.late);
    if (act.id.startsWith('model-')) this.modelDone(act);
    if (this.s.managers?.projekt?.on) { this.mgrProjects(); if (this.s.managers.produkt?.on && !this.s.projects.active) this.mgrProduct(); }
    if (this.s.story.flags.procedural && pr.offered.length === 0) this.generateProjects();
    this.emit('projects');
    this.emit('change');
  }

  generateProjects(n = 2) {
    const target = this.target();
    for (let i = 0; i < n; i++) {
      const tpl = pick(PROJECT_TEMPLATES);
      const w = pick(WERKE), k = pick(KUNDEN);
      const need = Math.round((target * rand(1.3, 2.4)) / 50) * 50;
      this.offerProject({
        id: `gen-${Date.now().toString(36)}-${i}-${Math.floor(Math.random() * 1e4)}`,
        name: tpl.name.replace('{w}', w).replace('{k}', k),
        desc: tpl.desc.replaceAll('{w}', w).replaceAll('{k}', k),
        sponsor: 'W. Hoff', need, months: need > target * 1.9 ? 4 : 3,
        reward: Math.round((need * 1.15) / 10) * 10, rep: 1,
      });
    }
  }

  // ------------------------------------------------------------ Team (ab Kapitel 3)
  makeMember(opt = {}) {
    const tm = this.s.team;
    const traitIds = Object.keys(TRAITS);
    const skill = opt.skill ?? Math.max(1, Math.min(5, Math.round(rand(1.2, 4.6))));
    const suits = [0x6b6f4a, 0x8a5a7a, 0x4a5a7a, 0x7a6a4a, 0x3f5a4a, 0x7a3f32, 0x5a6670, 0x8a7448];
    const hairs = [0x3a2a1a, 0x9a6a3a, 0x1f1a16, 0xb8b4aa, 0x2b1d14, 0x6a4a2a, 0xc8a060];
    const long = opt.longHair ?? Math.random() < 0.45;
    return {
      id: tm.nextId++,
      name: opt.name || `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      skill,
      salary: opt.salary ?? Math.round((1500 + skill * 430 + rand(-150, 250)) / 10) * 10,
      morale: opt.morale ?? 65,
      trait: opt.trait || pick(traitIds),
      praised: -1,
      look: opt.look || { suit: pick(suits), shirt: 0xe4ddc8, hair: pick(hairs), longHair: long, skin: Math.floor(Math.random() * 4) },
    };
  }

  refreshCandidates() {
    const tm = this.s.team;
    tm.candidates = [this.makeMember(), this.makeMember(), this.makeMember()];
  }

  memberRate(m) {
    const tr = TRAITS[m.trait] || {};
    return (m.skill * TEAM_RATE_PER_SKILL * (0.5 + m.morale / 100) * (tr.mult || 1)) / this.F();
  }
  teamRate() { return this.s.team.members.reduce((a, m) => a + this.memberRate(m), 0) * (1 + this.corpBonus('team')); }
  teamRateFor(task) { return this.s.team.members.filter((m) => (m.task || 'tag') === task).reduce((a, m) => a + this.memberRate(m), 0) * (1 + this.corpBonus('team')); }
  assign(id, task) {
    const m = this.member(id);
    if (!m || !['tag', 'proj'].includes(task)) return false;
    m.task = task;
    this.emit('team');
    this.emit('projects');
    return true;
  }
  setCrunch(on) { this.s.projects.crunch = !!on; this.emit('projects'); this.emit('team'); }
  trainingCost(m) { return Math.round((TRAINING_COST * m.skill * this.wageIndex()) / 10) * 10; }
  canTrain(m) { return m.skill < 5 && (m.trained == null || this.s.time.totalMonths - m.trained >= 6); }
  train(id) {
    const m = this.member(id), p = this.s.player;
    if (!m || !this.canTrain(m)) return false;
    const cost = this.trainingCost(m);
    if (p.stage >= 3) this.s.dept.extraCost = (this.s.dept.extraCost || 0) + cost;
    else { if (p.cash < cost) return false; p.cash = round2(p.cash - cost); }
    m.skill++;
    m.salary = Math.round((m.salary * 1.12) / 10) * 10;
    m.trained = this.s.time.totalMonths;
    this.changeMorale(m, 5);
    this.emit('team');
    this.emit('change');
    return cost;
  }

  // Belegschaft (ab Kapitel 4)
  wageIndex() { return Math.pow(1.025, Math.max(0, this.s.time.year - 1987)); }
  staffSalary(role) { return Math.round(STAFF[role].salary * this.wageIndex()); }
  staff(role) { return this.s.team.staff?.[role] || 0; }
  staffTotal() { return Object.keys(STAFF).reduce((a, r) => a + this.staff(r), 0); }
  staffPayroll() { return Object.keys(STAFF).reduce((a, r) => a + this.staff(r) * this.staffSalary(r), 0); }
  climateFactor() { return 0.5 + (this.s.team.climate ?? 65) / 100; }
  staffPPRate() { return (this.staff('entw') * STAFF_PP * this.climateFactor()) / this.monthSeconds(); }
  staffFP() { return Math.round(this.staff('labor') * STAFF_FP * this.climateFactor()); }
  salesBoost() { return STAFF_SALES_MAX * (1 - Math.exp(-this.staff('vertrieb') / STAFF_SALES_K)) * this.climateFactor(); }
  serviceMargin() { return STAFF_MARGIN_MAX * (1 - Math.exp(-this.staff('service') / STAFF_MARGIN_K)) * this.climateFactor(); }
  hireStaff(role, n) {
    const tm = this.s.team;
    if (this.s.player.stage < 3 || !STAFF[role] || n <= 0) return false;
    tm.staff = { entw: 0, vertrieb: 0, labor: 0, service: 0, ...tm.staff };
    tm.staff[role] += n;
    // sehr schnelles Wachstum kostet etwas Betriebsklima
    tm.climate = Math.max(0, (tm.climate ?? 65) - Math.max(0, n - 10) / 30);
    this.emit('team');
    this.emit('change');
    return n;
  }
  fireStaff(role, n) {
    const tm = this.s.team;
    const k = Math.min(n, this.staff(role));
    if (k <= 0) return false;
    const severance = k * this.staffSalary(role) * SEVERANCE_MONTHS;
    tm.staff[role] -= k;
    this.s.dept.extraCost = (this.s.dept.extraCost || 0) + severance;
    tm.climate = Math.max(0, (tm.climate ?? 65) - 2 - k / 8);
    this.emit('team');
    this.emit('change');
    return { n: k, severance };
  }
  // Personalbudget: Grundbudget aus der Story, ab Kapitel 4 plus Anteil am Rohertrag der letzten drei Monate
  profitBudget() {
    if (this.s.player.stage < 3) return 0;
    const h = this.s.dept.history.slice(-3);
    const gross = h.length ? h.reduce((a, x) => a + Math.max(0, x.gross), 0) / h.length : 0;
    return Math.round((gross * BUDGET_PROFIT_SHARE) / 100) * 100;
  }
  personalBudget() { return this.s.team.budget + this.profitBudget(); }
  staffMonth() {
    const tm = this.s.team;
    if (this.s.player.stage < 3) return;
    const last = this.s.dept.history.at(-1);
    let target = 60 + this.corpBonus('team') * 50;
    if (last && last.result > 0) target += 5; else if (last) target -= 5;
    if (this.payroll() > this.personalBudget()) target -= 12;
    if (this.s.projects.crunch && this.s.projects.active) target -= 10;
    tm.climate = Math.max(0, Math.min(100, (tm.climate ?? 65) + (target - (tm.climate ?? 65)) * 0.25));
  }
  creativeBonus() {
    const all = this.teamRate();
    if (!all) return 0;
    const cre = this.s.team.members.filter((m) => m.trait === 'kreativ').reduce((a, m) => a + this.memberRate(m), 0);
    return 0.3 * (cre / all);
  }
  corePayroll() { return this.s.team.members.reduce((a, m) => a + m.salary, 0); }
  payroll() { return this.corePayroll() + this.staffPayroll() + this.managerPayroll(); }

  // ------------------------------------------------------------ Berater (Vermächtnis „Unternehmensberater“)
  // Liefert Empfehlungen: { id, cat, prio, title, why, label?, run?, app? }. cat: wert, krise, abwehr, produkte, personal
  advice() {
    const g = this, s = this.s, st = s.player.stage, c = s.corp, out = [];
    const add = (a) => out.push(a);
    const money = (v) => fmtDM(v);
    // Produkte
    if (st >= 3) {
      for (const [id, def] of this.linesVisible()) {
        if (!this.lineUnlocked(id)) continue;
        const ln = s.lines[id];
        if (ln.pending) {
          const best = this.bestPrice(id, ln.pending.q, 0, ln.pending.variant, ln.marketing);
          add({ id: `launch:${id}`, cat: 'produkte', prio: 90, title: `${ln.pending.name} in den Handel bringen`, why: `Das Modell ist fertig und verdient erst im Handel Geld. Bester Preis laut Prognose: ${money(best.pr)}.`, label: `ZU ${money(best.pr)} EINFÜHREN`, run: () => this.launchModel(id, best.pr) });
          continue;
        }
        if (ln.model) {
          const cur = this.lineForecast(id, ln.model.q, ln.model.price, ln.marketing, ln.model.months, ln.model.variant, 0).contrib;
          const best = this.bestPrice(id, ln.model.q, ln.model.months, ln.model.variant, ln.marketing);
          if (best.pr !== ln.model.price && best.c - cur > Math.max(20000, Math.abs(cur) * 0.04)) {
            add({ id: `price:${id}`, cat: 'wert', prio: 60, title: `${def.name}: Preis auf ${money(best.pr)}`, why: `Bringt laut Prognose ${money(best.c - cur)} mehr Gewinn nach Werbung im Monat.`, label: 'PREIS ÄNDERN', run: () => this.setLinePrice(id, best.pr) });
          }
        }
        if (!ln.devGen && !ln.pending && (!ln.model || ln.model.months >= 5)) {
          const v = ['std', 'premium', 'spar'].map((x) => ({ x, c: this.bestPrice(id, this.variantQuality(id, x), 0, x, ln.marketing).c })).reduce((a, b) => (b.c > a.c ? b : a));
          const busy = s.projects.active?.id.startsWith('model-');
          add({ id: `dev:${id}`, cat: 'produkte', prio: ln.model ? 55 : 80, title: ln.model ? `Nachfolger für ${ln.model.name} entwickeln` : `Erstes Modell der Linie ${def.name} entwickeln`,
            why: `${ln.model ? `Das Modell ist im ${this.lifePhase(ln.model.months).name.toLowerCase()}, die Nachfrage sinkt.` : 'Die Linie ist freigeschaltet, verkauft aber noch nichts.'} Empfohlen: ${MODEL_VARIANTS[v.x].name}.${busy ? ' Achtung: Eine andere Modellentwicklung läuft noch.' : ''}`,
            label: busy ? null : 'ENTWICKLUNG STARTEN', run: busy ? null : () => this.startModel(id, v.x), app: busy ? 'proj' : null });
        }
      }
      if (!s.rd.current) {
        const t = this.researchChoice('auto');
        if (t) add({ id: 'research', cat: 'produkte', prio: 50, title: 'Forschung läuft nicht', why: 'Forschungspunkte sammeln sich, aber keine Technologie ist ausgewählt.', label: 'BESTE TECHNOLOGIE WÄHLEN', run: () => this.selectTech(t) });
      }
    }
    // Personal
    if (st >= 2 && s.team.members.length) {
      const now = s.time.totalMonths;
      if (this.avgMorale() < 50 && s.team.members.some((m) => m.praised !== now)) {
        add({ id: 'praise', cat: 'personal', prio: 45, title: 'Moral im Team ist niedrig', why: `Ø ${Math.round(this.avgMorale())} %. Unter 25 % kündigen Leute.`, label: 'ALLE LOBEN', run: () => s.team.members.forEach((m) => this.praise(m.id)) });
      }
    }
    if (st >= 3 && this.payroll() > this.personalBudget()) {
      add({ id: 'budget', cat: 'personal', prio: 70, title: 'Personalbudget überschritten', why: `Um ${money(this.payroll() - this.personalBudget())} im Monat. Das kostet jeden Monat Ruf und Betriebsklima. Mehr Verkaufsgewinn erhöht das Budget, sonst Belegschaft abbauen.`, app: 'pers', label: null });
    }
    // Krise voraus
    if (st >= 3) {
      const horizon = this.perk('fruehwarn') ? 12 : 6;
      let low = { k: 0, v: 1 };
      for (let k = 1; k <= horizon; k++) { const v = this.economyForecast(k); if (v < low.v) low = { k, v }; }
      if (low.v < 0.95) {
        add({ id: 'crisis', cat: 'krise', prio: 85, title: `Konjunktur bricht ein: in ${low.k} Monaten nur ${fmtPct(low.v)}`, why: 'Weniger Käufer für alle Produkte. Jetzt Kosten senken und Reserven bilden, keine teuren Projekte starten.', app: 'abt', label: null });
        const lines = this.linesVisible().filter(([id]) => s.lines[id].model && s.lines[id].marketing > 0);
        if (lines.length) add({ id: 'crisis-mkt', cat: 'krise', prio: 75, title: 'Werbung in der Krise zurückfahren', why: 'In schwachen Monaten bringt Werbung weniger, als sie kostet.', label: 'MARKETING AUF „KEINS“', run: () => lines.forEach(([id]) => this.setMarketing(id, 0)) });
        if (c.active && (c.assets?.fonds || 0) > 0) add({ id: 'crisis-fonds', cat: 'krise', prio: 80, title: 'Aktienfonds in Anleihen umschichten', why: `In der Krise fallen die Kurse. ${money(c.assets.fonds)} wären in Anleihen sicher.`, label: 'UMSCHICHTEN', run: () => { const v = this.divest('fonds', 'all'); if (v) this.invest('anleihen', v); return v; } });
      }
    }
    // Konzern
    if (c.active) {
      const res = c.history.at(-1)?.result || 0;
      if (c.cash < 0) {
        const fin = this.finTotal();
        add({ id: 'cash-neg', cat: 'krise', prio: 100, title: 'Konzernkasse im Minus', why: `Drei Monate im Minus kosten dich den Posten. ${c.negMonths} Monat(e) sind schon vorbei.`, label: fin > 0 ? 'ANLAGEN ABZIEHEN' : 'KREDIT AUFNEHMEN', run: fin > 0 ? () => FIN_ASSETS.forEach((a) => this.divest(a.id, 'all')) : () => this.loan(1) });
      } else if (c.cash < Math.max(50e6, -res * 3)) {
        add({ id: 'cash-low', cat: 'krise', prio: 65, title: 'Kasse ist knapp', why: 'Ein schlechter Monat reicht, und die Kasse rutscht ins Minus. Eine Reserve schützt.', label: `KREDIT ${money(CORP_LOAN_STEP)}`, run: () => this.loan(1) });
      }
      if (this.hype() > 2.2 && this.canIssue()) add({ id: 'issue', cat: 'wert', prio: 70, title: 'Börse in Euphorie: Kapitalerhöhung jetzt', why: `Neue Aktien bringen gerade besonders viel Geld (ca. ${money(this.issueValue())}). Nach dem Hype ist es viel weniger.`, label: 'KAPITALERHÖHUNG', run: () => this.capitalIncrease() });
      if (c.debt >= CORP_LOAN_STEP && c.cash > CORP_LOAN_STEP * 3) add({ id: 'repay', cat: 'wert', prio: 50, title: 'Kredit tilgen', why: `Spart ${money((CORP_LOAN_STEP * this.loanRate()) / 12)} Zinsen im Monat. Die Kasse ist gut gefüllt.`, label: `${money(CORP_LOAN_STEP)} TILGEN`, run: () => this.loan(-1) });
      const idle = c.cash - Math.max(200e6, -res * 6);
      if (idle > 100e6 && c.debt < CORP_LOAN_STEP && this.economy() >= 0.95) add({ id: 'invest', cat: 'wert', prio: 40, title: 'Geld liegt ungenutzt in der Kasse', why: `${money(idle)} könnten in Anleihen ${money(idle * (0.04 + 0.01 * this.perk('rendite')) / 12)} im Monat bringen und bleiben verfügbar.`, label: 'IN ANLEIHEN ANLEGEN', run: () => this.invest('anleihen', Math.floor(idle)) });
      const proj = CORP_PROJECTS.find((p) => this.projectAvailable(p) && c.cash - p.cost > 200e6);
      if (proj) add({ id: `project:${proj.id}`, cat: 'wert', prio: 45, title: `Konzernprojekt: ${proj.name}`, why: `${proj.bonusText}. Kosten ${money(proj.cost)}, danach bleibt genug in der Kasse.`, label: 'BAUEN', run: () => this.buildProject(proj.id) });
      for (const o of c.subs.filter((x) => x.drift < 0.85)) {
        const d = this.subDef(o.id);
        add({ id: `fix:${o.id}`, cat: 'krise', prio: 60, title: `${d.name} sanieren`, why: `Die Firma bringt nur noch ${money(this.subProfit(o))} im Monat. Eine Sanierung kostet ${money(this.subFixCost(o))}.`, label: 'SANIEREN', run: () => this.fixSubsidiary(o.id) });
      }
      // Übernahme
      const to = s.takeover;
      if (to.active && !to.done) {
        const left = to.hvMonth - s.time.totalMonths;
        add({ id: 'to-status', cat: 'abwehr', prio: 99, title: `Orion hält ${fmtPct(to.orion / 100, 1)}, Hauptversammlung in ${left} Monat(en)`, why: `Treu zu KB: ${fmtPct(this.loyalTotal() / 100, 1)}. Orion braucht 50 %. Je höher der Kurs, desto weniger verkaufen an Orion.`, app: 'abwehr' });
        if (c.cash >= this.orionTakeoverPrice()) add({ id: 'to-pacman', cat: 'abwehr', prio: 98, title: 'Gegenangebot: Orion selbst kaufen', why: 'Die Kasse reicht. Das beendet die Übernahme sofort.', label: 'ORION KAUFEN', run: () => this.pacman() });
        if (to.buybacks < TAKEOVER.maxBuybacks && c.cash >= this.buybackCost()) add({ id: 'to-buyback', cat: 'abwehr', prio: 95, title: 'Aktien zurückkaufen', why: `Nimmt ${TAKEOVER.buybackPct} % Streubesitz vom Markt, den Orion sonst kaufen könnte.`, label: `RÜCKKAUF ${money(this.buybackCost())}`, run: () => this.buyback() });
        if (to.campaignMonth !== s.time.totalMonths && c.cash >= TAKEOVER.campaignCost) add({ id: 'to-campaign', cat: 'abwehr', prio: 94, title: 'Kampagne für die Aktionäre', why: 'Stützt den Kurs diesen Monat.', label: `KAMPAGNE ${money(TAKEOVER.campaignCost)}`, run: () => this.campaign() });
        if (c.policy !== 'hoch') add({ id: 'to-div', cat: 'abwehr', prio: 80, title: 'Dividende erhöhen', why: 'Zufriedene Aktionäre verkaufen seltener an Orion.', label: 'DIVIDENDE HOCH', run: () => this.setPolicy('hoch') });
      } else if (!to.done && st >= 6 && s.time.year >= 2007) {
        add({ id: 'to-warn', cat: 'abwehr', prio: 70, title: 'Übernahmegefahr', why: 'Ein niedriger Kurs und eine volle Kasse machen KB zum Ziel. Vorsorge: hoher Kurs durch gute Ergebnisse, Reserve für Rückkäufe, treue Aktionäre.', app: 'fin' });
      }
      if (!to.active && this.canRepo() && this.mood() === 'BAISSE') add({ id: 'repo', cat: 'wert', prio: 50, title: 'Aktien billig zurückkaufen', why: 'Der Kurs ist niedrig, jede zurückgekaufte Aktie hebt den Wert der übrigen.', label: `RÜCKKAUF ${money(this.repoCost())}`, run: () => this.repurchase() });
    }
    return out.sort((a, b) => b.prio - a.prio);
  }
  applyAdvice(id) {
    const a = this.advice().find((x) => x.id === id);
    if (!a?.run) return false;
    const r = a.run();
    this.emit('product'); this.emit('corp'); this.emit('team'); this.emit('dept'); this.emit('change');
    return r !== false ? a : false;
  }

  // ------------------------------------------------------------ Manager
  managerSalary(id) { return Math.round(MANAGERS[id].salary * this.wageIndex()); }
  managerPayroll() { return Object.keys(MANAGERS).reduce((a, id) => a + (this.s.managers?.[id]?.on ? this.managerSalary(id) : 0), 0); }
  mgr(id) { return this.s.managers[id]; }
  mgrLog(who, text) {
    const log = this.s.managers.log;
    log.unshift({ who, text, date: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}` });
    if (log.length > 40) log.pop();
  }
  hireManager(id) {
    const d = MANAGERS[id], m = this.mgr(id);
    if (!d || m.on || this.s.player.stage < d.minStage) return false;
    if ((id === 'beteiligung' || id === 'finanz') && !this.s.corp.active) return false;
    m.on = true;
    this.mgrLog(id, `${d.person} hat angefangen.`);
    this.runManager(id);
    this.emit('team');
    this.emit('change');
    return true;
  }
  fireManager(id) {
    const m = this.mgr(id);
    if (!m?.on) return false;
    m.on = false;
    if ((id === 'beteiligung' || id === 'finanz') && m.pot > 0) { this.s.corp.cash += m.pot; this.book(`${MANAGERS[id].name}: Topf zurück`, m.pot); m.pot = 0; }
    this.mgrLog(id, `${MANAGERS[id].person} hat das Unternehmen verlassen.`);
    this.emit('team');
    this.emit('change');
    return true;
  }
  setManager(id, key, value) {
    const m = this.mgr(id);
    if (!m || !(key in m) || key === 'on' || key === 'pot') return false;
    m[key] = value;
    this.emit('team');
    return true;
  }
  potToCash() {
    const m = this.mgr('beteiligung');
    if (!m.pot) return 0;
    const v = m.pot;
    this.s.corp.cash += v; m.pot = 0;
    this.mgrLog('beteiligung', `Topf aufgelöst: ${fmtDM(v)} zurück in die Konzernkasse.`);
    this.emit('corp');
    return v;
  }
  // Bilanz eines Managers: Kosten, Beitrag und Ergebnis seit der Einstellung
  mgrBalance(id) {
    const m = this.mgr(id), c = this.s.corp, cost = m.cost || 0;
    const rows = [['Gehalt bisher', -cost]];
    let gain = -cost;
    if (id === 'finanz') {
      const value = m.pot + FIN_ASSETS.reduce((a, x) => a + (c.assets[x.id] || 0), 0);
      const out = (m.earned - m.taken) + (m.toCash || 0) + (m.repaidForeign || 0) + (m.projectsSpent || 0) + (m.repoSpent || 0);
      const g = value - this.mgrDebt() - m.given + out - (m.interestPaid || 0);
      rows.push(['Verwaltetes Vermögen', value], ['Eigene Kredite', -this.mgrDebt()], ['Netto von dir eingezahlt', -m.given],
        ['Erträge in die Kasse', m.earned - m.taken], ['Erweiterungen und Rückkäufe bezahlt', (m.projectsSpent || 0) + (m.repoSpent || 0)],
        ['Fremde Kredite getilgt', m.repaidForeign || 0], ['Zinsen eigener Kredite', -(m.interestPaid || 0)], ['Umsatz (gekauft und verkauft)', null, m.turnover || 0]);
      gain += g;
    } else if (id === 'beteiligung') {
      const mine = c.subs.filter((o) => (m.bought || []).includes(o.id));
      const val = mine.reduce((a, o) => a + this.subValue(o), 0);
      const g = val + m.pot + (m.sold || 0) + (m.profit || 0) - (m.in || 0);
      rows.push(['Wert seiner Töchter', val], ['Topf', m.pot], ['Gewinne seiner Töchter', m.profit || 0], ['Verkaufserlöse', m.sold || 0], ['Budget und Einzahlungen', -(m.in || 0)], ['Ausgegeben', null, m.spent || 0]);
      gain += g;
    } else if (id === 'produkt') {
      rows.push(['Modelle eingeführt', null, m.launched || 0, 'n'], ['Entwicklungen gestartet', null, m.started || 0, 'n']);
    }
    return { cost, gain, rows };
  }
  managersMonth() {
    if (!this.s.managers) return;
    for (const id of Object.keys(MANAGERS)) {
      const m = this.mgr(id);
      if (!m.on) continue;
      m.cost = (m.cost || 0) + this.managerSalary(id);
      this.runManager(id, true);
    }
  }
  runManager(id, monthly = false) {
    if (this.s.gameOver) return;
    if (id === 'forschung') this.mgrResearch();
    else if (id === 'produkt') this.mgrProduct();
    else if (id === 'projekt') this.mgrProjects();
    else if (id === 'personal') this.mgrPersonal();
    else if (id === 'beteiligung') this.mgrHoldings(monthly);
    else if (id === 'finanz') this.mgrFinance(monthly);
  }
  // Forschung: nächste Technologie nach Schwerpunkt
  researchChoice(focus) {
    const avail = this.allTechs().filter((t) => this.techAvailable(t));
    const lines = this.linesVisible().map(([id]) => id);
    if (focus === 'future' && this.futureAvailable()) return 'future';
    if (!avail.length) return this.futureAvailable() ? 'future' : null;
    const qSum = (t) => lines.reduce((a, l) => a + (t.q?.[l] || 0), 0);
    let score;
    if (focus === 'unlock') score = (t) => (t.unlock ? 1000 : 0) + qSum(t) / t.cost;
    else if (focus === 'cheap') score = (t) => -t.cost;
    else if (LINES[focus]) score = (t) => (t.unlock === focus ? 1000 : 0) + (t.q?.[focus] || 0) * 10 / t.cost - t.cost / 1e6;
    else score = (t) => (qSum(t) + (t.unlock ? 2 : 0)) / t.cost; // auto: meiste Qualität je Forschungspunkt
    return avail.reduce((a, t) => (score(t) > score(a) ? t : a), avail[0]).id;
  }
  mgrResearch() {
    const rd = this.s.rd;
    if (rd.current) return;
    const pick = this.researchChoice(this.mgr('forschung').focus);
    if (!pick) return;
    this.selectTech(pick);
    const name = pick === 'future' ? futureName(rd.futureDone || 0) : this.allTechs().find((t) => t.id === pick)?.name;
    this.mgrLog('forschung', `Forschung gestartet: ${name}.`);
  }
  // Produkte: bester Preis, bestes Marketing, Nachfolger wenn lohnend, fertige Modelle einführen
  bestPrice(id, q, months, variant, mk) {
    return this.linePrices(id).reduce((a, pr) => {
      const c = this.lineForecast(id, q, pr, mk, months, variant, 0).contrib;
      return c > a.c ? { pr, c } : a;
    }, { pr: null, c: -Infinity });
  }
  mgrProduct() {
    if (this.s.player.stage < 3) return;
    const m = this.mgr('produkt'), pr = this.s.projects;
    let started = false;
    const plans = [];
    for (const [id] of this.linesVisible()) {
      if (!this.lineUnlocked(id)) continue;
      const ln = this.s.lines[id];
      if (ln.pending) {
        const best = this.bestPrice(id, ln.pending.q, 0, ln.pending.variant, ln.marketing);
        this.launchModel(id, best.pr);
        m.launched = (m.launched || 0) + 1;
        this.mgrLog('produkt', `${ln.model.name} eingeführt zu ${fmtDM(best.pr)}.`);
        continue;
      }
      if (ln.model && m.marketing) {
        const bestMk = MARKETING.reduce((a, _, k) => {
          const c = this.lineForecast(id, ln.model.q, ln.model.price, k, ln.model.months, ln.model.variant, 0).contrib;
          return c > a.c ? { k, c } : a;
        }, { k: ln.marketing, c: -Infinity });
        if (bestMk.k !== ln.marketing) { ln.marketing = bestMk.k; this.mgrLog('produkt', `${LINES[id].name}: Marketing auf „${MARKETING[bestMk.k].label}“.`); }
      }
      if (ln.model && m.price) {
        const best = this.bestPrice(id, ln.model.q, ln.model.months, ln.model.variant, ln.marketing);
        if (best.pr != null && best.pr !== ln.model.price) { ln.model.price = best.pr; this.mgrLog('produkt', `${LINES[id].name}: Preis auf ${fmtDM(best.pr)}.`); }
      }
      // pausierte Entwicklung wieder aufnehmen
      if (ln.devGen) {
        const pid = `model-${id}-${ln.devGen}`;
        if (!pr.active && pr.offered.some((o) => o.id === pid)) { this.startProject(pid); this.mgrLog('produkt', `Entwicklung ${this.modelName(id, ln.devGen)} fortgesetzt.`); }
        continue;
      }
      if ((pr.active && !m.interrupt) || pr.active?.id.startsWith('model-')) continue;
      // Lohnt sich ein Nachfolger?
      const ppm = Math.max(1, this.projectPerMonth(null));
      const variants = m.variant === 'auto' ? Object.keys(MODEL_VARIANTS) : [m.variant];
      const cand = variants.map((v) => {
        const q = this.variantQuality(id, v), best = this.bestPrice(id, q, 0, v, ln.marketing);
        const months = Math.ceil(this.modelNeed(id, v) / ppm);
        const val = m.metric === 'umsatz' ? this.lineForecast(id, q, best.pr, ln.marketing, 0, v, 0).revenue : best.c;
        return { v, q, c: val, months, score: val / (1 + months * 0.08) };
      }).reduce((a, x) => (x.score > a.score ? x : a));
      let gain = Infinity; // neue Linie ohne Modell: höchster Vorrang
      if (ln.model) {
        const fc = this.lineForecast(id, ln.model.q, ln.model.price, ln.marketing, ln.model.months, ln.model.variant, cand.months);
        const cur = m.metric === 'umsatz' ? fc.revenue : fc.contrib;
        gain = cand.c > Math.max(0, cur) * (1 + (m.better ?? MGR_BETTER)) + 1000 ? cand.c - cur : -1;
      }
      if (gain > 0) plans.push({ id, cand, gain });
    }
    // eine Entwicklung zur Zeit: die Linie mit dem größten Gewinnsprung
    const best = plans.sort((a, b) => b.gain - a.gain)[0];
    if (!started && best && this.startModel(best.id, best.cand.v)) {
      m.started = (m.started || 0) + 1;
      const ln = this.s.lines[best.id];
      this.mgrLog('produkt', `Neues Modell in Entwicklung: ${this.modelName(best.id, ln.devGen)} (${MODEL_VARIANTS[best.cand.v].name}, Qualität ${best.cand.q}, ca. ${best.cand.months} Monate).`);
    }
  }
  // Projekte: nächstes Projekt starten, wenn keins läuft
  mgrProjects() {
    const m = this.mgr('projekt'), pr = this.s.projects;
    if (pr.active || !pr.offered.length) return;
    const isModel = (o) => o.id.startsWith('model-') || o.id === 'hc1';
    const value = (o) => (o.reward || 0) / Math.max(1, o.need - (o.pp || 0));
    const rest = (o) => o.need - (o.pp || 0);
    const sorted = [...pr.offered].sort((a, b) => {
      if (m.order === 'produkt' && isModel(a) !== isModel(b)) return isModel(a) ? -1 : 1;
      if (m.order === 'schnell') return rest(a) - rest(b);
      return value(b) - value(a) || rest(a) - rest(b);
    });
    const next = sorted[0];
    if (!this.startProject(next.id)) return;
    if (m.share !== 'keep') this.setProjectShare(Number(m.share));
    this.mgrLog('projekt', `Projekt gestartet: ${next.short || next.name}${next.reward ? ` (Prämie ${fmtDM(next.reward)})` : ''}.`);
  }
  // Personal: loben, Gehalt bei schlechter Moral, Weiterbildung, freie Stellen besetzen
  mgrPersonal() {
    const m = this.mgr('personal'), tm = this.s.team, now = this.s.time.totalMonths;
    let praised = 0;
    for (const x of tm.members) if (x.praised !== now && this.praise(x.id)) praised++;
    if (praised) m.lastPraise = { n: praised, date: `${MONTH_NAMES[this.s.time.month]} ${this.s.time.year}` };
    if (m.raise) {
      for (const x of tm.members) {
        if (x.morale < 40 && (x.raisedAt == null || now - x.raisedAt >= 6)) {
          this.raiseSalary(x.id); x.raisedAt = now;
          this.mgrLog('personal', `${x.name}: Gehalt +10 %, Moral war niedrig.`);
        }
      }
    }
    if (m.train && this.s.player.stage >= 3 && this.payroll() < this.personalBudget()) {
      const x = tm.members.filter((y) => this.canTrain(y)).sort((a, b) => a.skill - b.skill)[0];
      if (x) { const c = this.train(x.id); if (c) this.mgrLog('personal', `${x.name} in Weiterbildung (${fmtDM(c)}).`); }
    }
    if (m.hire && tm.members.length < this.teamMax() && tm.candidates.length) {
      const free = this.personalBudget() - this.payroll();
      const c = tm.candidates.filter((y) => y.salary <= free).sort((a, b) => b.skill - a.skill || a.salary - b.salary)[0];
      if (c && this.hire(c.id)) this.mgrLog('personal', `${c.name} eingestellt (${'★'.repeat(c.skill)}).`);
    }
  }
  // ------------------------------------------------------------ Vermögensverwaltung
  finWeights() {
    const m = this.mgr('finanz'), st = FIN_STRATEGIES[m.strategy] || FIN_STRATEGIES.ausgewogen;
    if (st.w) return st.w;
    // nach Börsenlage: steigt der Markt, viel Fonds, sonst sicher
    const x = this.monthIndex();
    const trend = this.interp(HYPE_POINTS, x + 3) / Math.max(0.01, this.interp(HYPE_POINTS, x)) * (this.economyForecast(6) / Math.max(0.01, this.economy()));
    // Schwelle gegen Hin und Her: umschichten erst bei deutlichem Trend
    if (trend > 1.02) m.mode = 'up'; else if (trend < 0.97) m.mode = 'down'; else if (!m.mode) m.mode = 'up';
    return m.mode === 'up' ? { anleihen: 0.15, immo: 0.25, fonds: 0.6 } : { anleihen: 0.75, immo: 0.25, fonds: 0 };
  }
  finExpected() {
    const w = this.finWeights(), b = 0.01 * this.perk('rendite');
    return w.anleihen * (FIN_EXPECTED.anleihen + b) + w.immo * (FIN_EXPECTED.immo + b) + w.fonds * FIN_EXPECTED.fonds * (this.mgr('finanz').strategy === 'auto' ? 1.2 : 1);
  }
  mgrDebt() { return this.s.corp.loans.filter((l) => l.byMgr).reduce((a, l) => a + l.amount, 0); }
  cheapestLoan(amount) {
    return LOAN_TYPES.filter((t) => this.loanTypeAvailable(t) && amount >= t.min && t.id !== 'dispo')
      .map((t) => ({ t, rate: this.loanTypeRate(t.id, this.s.corp.debt + amount) })).sort((a, b) => a.rate - b.rate)[0];
  }
  giveFinance(amount) {
    const m = this.mgr('finanz'), c = this.s.corp;
    amount = Math.round(amount);
    if (!m.on || amount <= 0 || c.cash < amount) return false;
    c.cash -= amount; m.pot += amount; m.given += amount;
    this.book('An die Vermögensverwaltung', -amount);
    this.runManager('finanz');
    this.emit('corp');
    return amount;
  }
  recallFinance(all = false) {
    const m = this.mgr('finanz'), c = this.s.corp;
    let v = m.pot;
    if (all) for (const a of FIN_ASSETS) { const got = this.divest(a.id, 'all'); if (got) v += got; }
    if (m.pot > 0) { c.cash += m.pot; this.book('Von der Vermögensverwaltung zurück', m.pot); }
    m.pot = 0;
    m.given -= v;
    this.mgrLog('finanz', `${fmtDM(v)} an die Konzernkasse zurückgegeben${all ? ', alle Anlagen verkauft' : ''}.`);
    this.emit('corp');
    return v;
  }
  mgrFinance(monthly) {
    const m = this.mgr('finanz'), c = this.s.corp;
    if (!c.active) return;
    const log = (t) => this.mgrLog('finanz', t);
    this.bookPrefix = 'Vermögensverwaltung: ';
    const spend = (cost, fn) => { if (m.pot < cost) return false; c.cash += cost; this.bookPot = true; const ok = fn(); this.bookPot = false; if (ok) m.pot -= cost; else c.cash -= cost; return ok; };
    try {
      // 1. Erträge zählen und auf Wunsch wieder anlegen (nur so viel, wie sie selbst eingebracht hat)
      if (monthly) m.earned += Math.max(0, c.lastFin || 0);
      const allow = m.earned - m.taken;
      if (m.reinvest && allow > 1e6 && c.cash - m.reserve > 0) {
        const v = Math.min(allow, c.cash - m.reserve);
        c.cash -= v; m.pot += v; m.taken += v;
        this.book('Erträge wieder angelegt', -v);
      }
      // 2. Kasse unter der Reserve: Topf und Anlagen helfen aus
      if (c.cash < m.reserve) {
        let need = m.reserve - c.cash;
        const fromPot = Math.min(m.pot, need);
        if (fromPot > 0) { m.pot -= fromPot; c.cash += fromPot; need -= fromPot; m.toCash = (m.toCash || 0) + fromPot; this.book('Reserve aus dem Topf aufgefüllt', fromPot); }
        for (const id of ['anleihen', 'fonds', 'immo']) {
          if (need <= 0) break;
          const have = c.assets[id] || 0;
          if (have > 0) { const got = this.divest(id, Math.min(have, need * 1.06)); if (got) { need -= got; m.toCash = (m.toCash || 0) + got; } }
        }
        log('Kassenreserve aufgefüllt.');
      }
      // 3. Teure Kredite tilgen (auch fremde), wenn Topf oder Kasse über der Reserve es hergeben
      if (m.repay) {
        const ret = this.finExpected();
        for (const l of [...c.loans].sort((a, b) => this.loanRateOf(b) - this.loanRateOf(a))) {
          const rate = this.loanRateOf(l), fee = LOAN_TYPES.find((x) => x.id === l.type)?.fee || 0;
          const keep = rate - fee < ret && !(l.byMgr && rate > ret); // günstiger als die Rendite: behalten
          if (keep && !(m.repayAll && !l.byMgr)) continue;
          const free = m.pot + Math.max(0, c.cash - m.reserve);
          const v = Math.min(l.amount, free / (1 + fee));
          if (v < 1e6) break;
          const fromPot = Math.min(m.pot, v * (1 + fee));
          m.pot -= fromPot; c.cash += fromPot;
          const r = this.repayLoan(l.id, v);
          if (r && !l.byMgr) m.repaidForeign = (m.repaidForeign || 0) + r.amount;
          if (r) { m.repaid = (m.repaid || 0) + r.amount; log(`${LOAN_TYPES.find((x) => x.id === l.type).name} getilgt: ${fmtDM(r.amount)} (Zins ${fmtPct(rate, 1)}).`); }
          else { c.cash -= fromPot; m.pot += fromPot; }
        }
      }
      // 4. Kredit aufnehmen, solange die Rendite nach Zinsen positiv bleibt
      if (m.debt && monthly) {
        const room = m.debtLimit - this.mgrDebt();
        if (room >= 10e6) {
          const amt = Math.min(room, Math.max(50e6, m.debtLimit / 4));
          const best = this.cheapestLoan(amt);
          if (best && best.rate < this.finExpected() - 0.01) {
            const r = this.takeLoan(best.t.id, amt, true);
            if (r) { c.cash -= amt; m.pot += amt; log(`Kredit aufgenommen: ${fmtDM(amt)} als ${best.t.name} zu ${fmtPct(best.rate, 2)} (erwartete Rendite ${fmtPct(this.finExpected(), 1)}).`); }
          }
        }
      }
      // Statistik: Zinsen der eigenen Kredite
      if (monthly) m.interestPaid = (m.interestPaid || 0) + c.loans.filter((l) => l.byMgr).reduce((a, l) => a + (l.amount * this.loanRateOf(l)) / 12, 0);
      // 4b. Aktien zurückkaufen, wenn der Kurs schwach ist
      if (m.repo && this.canRepoBase() && this.mood() !== 'EUPHORIE' && this.mood() !== 'HAUSSE') {
        const cost = this.repoCost();
        if (m.pot >= cost && spend(cost, () => this.repurchase())) { m.repoSpent = (m.repoSpent || 0) + cost; log(`Aktien zurückgekauft: ${fmtDM(cost)}.`); }
      }
      // 5. Unternehmenserweiterungen aus dem Topf
      if (m.expand) {
        for (const p of CORP_PROJECTS) {
          if (this.projectAvailable(p) && m.pot >= p.cost && spend(p.cost, () => this.buildProject(p.id))) { m.projectsSpent = (m.projectsSpent || 0) + p.cost; log(`Unternehmenserweiterung gekauft: ${p.name} (${fmtDM(p.cost)}).`); }
        }
      }
      // 6. Topf nach Strategie anlegen, Fonds und Anleihen bei großer Abweichung umschichten
      const w = this.finWeights();
      const total = m.pot + FIN_ASSETS.reduce((a, x) => a + (c.assets[x.id] || 0), 0);
      if (total > 1e6) {
        this.bookPot = true; // Verkäufe zum Umschichten gehen in den Topf, nicht in die Kasse
        if (w.fonds === 0 && (c.assets.fonds || 0) > 0 && m.strategy === 'auto') {
          const got = this.divest('fonds', 'all');
          if (got) { m.turnover = (m.turnover || 0) + got; c.cash -= got; m.pot += got; log(`Fonds verkauft, die Börse dreht nach unten (${fmtDM(got)}).`); }
        } else if ((c.assets.fonds || 0) > total * (w.fonds + 0.15)) {
          const got = this.divest('fonds', c.assets.fonds - total * w.fonds);
          if (got) { m.turnover = (m.turnover || 0) + got; c.cash -= got; m.pot += got; log(`Fonds-Gewinne gesichert: ${fmtDM(got)}.`); }
        } else if ((c.assets.fonds || 0) < total * (w.fonds - 0.15) && (c.assets.anleihen || 0) > 0) {
          // Börse steigt: Anleihen (ohne Gebühr) in Fonds umschichten
          const got = this.divest('anleihen', Math.min(c.assets.anleihen, total * w.fonds - (c.assets.fonds || 0)));
          if (got) { m.turnover = (m.turnover || 0) + got; c.cash -= got; m.pot += got; log(`Börse steigt: ${fmtDM(got)} aus Anleihen für Fonds frei gemacht.`); }
        }
        this.bookPot = false;
        if (m.pot > 1e6) {
          const gaps = FIN_ASSETS.map((x) => ({ id: x.id, gap: Math.max(0, total * w[x.id] - (c.assets[x.id] || 0)) }));
          const sum = gaps.reduce((a, x) => a + x.gap, 0) || 1;
          const pot = m.pot, parts = [];
          let all = 0;
          this.bookMute = true;
          for (const x of gaps) {
            const v = Math.floor(pot * (x.gap / sum));
            if (v > 1e5 && spend(v, () => this.invest(x.id, v))) { m.turnover = (m.turnover || 0) + v; parts.push(`${fmtDM(v)} ${FIN_ASSETS.find((a) => a.id === x.id).name}`); all += v; }
          }
          this.bookMute = false;
          if (all) { this.bookPot = true; this.book('Anlagen gekauft', -all); this.bookPot = false; }
          if (parts.length && all >= 5e6) log(`Angelegt: ${parts.join(', ')}.`);
        }
      }
    } finally {
      this.bookPrefix = ''; this.bookPot = false; this.bookMute = false;
      if (m.pot < 1) m.pot = 0;
    }
  }

  // Beteiligungen: Budget in den Topf, dann Angebote, Sanierung, Kauf und Ausbau aus dem Topf
  holdingTarget() {
    const m = this.mgr('beteiligung');
    if (m.target !== 'auto') {
      const d = this.subDef(m.target);
      return d && this.subAvailable(d) ? d : null;
    }
    const av = SUBSIDIARIES.filter((d) => this.subAvailable(d));
    if (!av.length) return null;
    // höchster Gewinn, leicht bevorzugt: Firmen mit Vorteil für KB
    return av.reduce((a, d) => (d.yield * (d.bonus.length ? 1.15 : 1) > a.yield * (a.bonus.length ? 1.15 : 1) ? d : a), av[0]);
  }
  mgrHoldings(monthly) {
    const m = this.mgr('beteiligung'), c = this.s.corp;
    if (!c.active) return;
    // Kasse im Minus: Topf hilft aus. Eingezahlt wird nur, wenn danach eine Reserve bleibt.
    if (c.cash < 0 && m.pot > 0) {
      const back = Math.min(m.pot, -c.cash + m.budget);
      m.pot -= back; c.cash += back;
      this.mgrLog('beteiligung', `Konzernkasse im Minus: ${fmtDM(back)} aus dem Topf zurückgegeben.`);
    }
    const reserve = Math.max(m.budget, 50e6);
    if (monthly && c.cash - m.budget >= reserve) { c.cash -= m.budget; m.pot += m.budget; m.in = (m.in || 0) + m.budget; this.book('Monatsbudget an das Beteiligungsmanagement', -m.budget); }
    // Gewinne der Töchter, die er gekauft hat, für seine Bilanz
    if (monthly) for (const o of c.subs) if ((m.bought || []).includes(o.id)) m.profit = (m.profit || 0) + (o.last || 0);
    const spend = (cost, fn) => {
      if (m.pot < cost) return false;
      c.cash += cost;
      this.bookPot = true;
      const ok = fn();
      this.bookPot = false;
      if (ok) { m.pot -= cost; m.spent = (m.spent || 0) + cost; } else c.cash -= cost;
      return ok;
    };
    this.bookPrefix = 'Beteiligungsmanagement: ';
    if (m.offers) {
      for (const mail of this.s.mails.filter((x) => x.id === 'sub_offer' && x.chosen == null && x.meta)) {
        const d = this.subDef(mail.meta.id);
        if (!c.subs.some((o) => o.id === mail.meta.id)) continue;
        if (m.keepBonus && d?.bonus.length) continue;
        this.chooseMail(mail.uid, 0);
        m.sold = (m.sold || 0) + mail.meta.amount;
        this.mgrLog('beteiligung', `${d.name} an Interessenten verkauft für ${fmtDM(mail.meta.amount)}.`);
      }
    }
    if (m.fix) {
      for (const o of c.subs.filter((x) => x.drift < 0.85)) {
        const cost = this.subFixCost(o);
        if (spend(cost, () => this.fixSubsidiary(o.id))) this.mgrLog('beteiligung', `${this.subDef(o.id).name} saniert (${fmtDM(cost)}).`);
      }
    }
    // sofort kaufen, solange der Topf reicht
    for (let k = 0; k < 20 && m.buy; k++) {
      const target = this.holdingTarget();
      if (!target) break;
      const price = this.subPrice(target.id);
      if (!spend(price, () => this.buySubsidiary(target.id))) break;
      m.bought = [...(m.bought || []), target.id];
      this.mgrLog('beteiligung', `${target.name} gekauft für ${fmtDM(price)}.`);
    }
    if (m.upgrade) {
      // Sparen auf die nächste Firma (optional): dann nur aus dem Überschuss ausbauen
      const reserve = m.buy && m.saveFor && this.holdingTarget() ? this.subPrice(this.holdingTarget().id) : 0;
      const ups = c.subs.filter((o) => o.level < SUB_MAX_LEVEL).sort((a, b) => this.subUpgradeCost(a) - this.subUpgradeCost(b));
      for (const o of ups) {
        const cost = this.subUpgradeCost(o);
        if (m.pot - cost < reserve && reserve > 0) continue;
        if (spend(cost, () => this.upgradeSubsidiary(o.id))) this.mgrLog('beteiligung', `${this.subDef(o.id).name} auf Stufe ${o.level} ausgebaut (${fmtDM(cost)}).`);
      }
    }
    this.bookPrefix = '';
  }
  giveHoldings(amount) {
    const m = this.mgr('beteiligung'), c = this.s.corp;
    amount = Math.round(amount);
    if (!m.on || amount <= 0 || c.cash < amount) return false;
    c.cash -= amount; m.pot += amount; m.in = (m.in || 0) + amount;
    this.book('An das Beteiligungsmanagement', -amount);
    this.mgrHoldings(false);
    this.emit('corp');
    return amount;
  }
  avgMorale() {
    const ms = this.s.team.members;
    return ms.length ? ms.reduce((a, m) => a + m.morale, 0) / ms.length : 0;
  }
  member(id) { return this.s.team.members.find((m) => m.id === id); }
  changeMorale(m, d) { m.morale = Math.max(0, Math.min(100, m.morale + d)); }

  hire(id) {
    const tm = this.s.team;
    if (tm.members.length >= this.teamMax()) return false;
    const i = tm.candidates.findIndex((c) => c.id === id);
    if (i < 0) return false;
    const m = tm.candidates.splice(i, 1)[0];
    m.since = this.s.time.totalMonths;
    tm.members.push(m);
    this.emit('team');
    this.emit('change');
    return m;
  }

  fire(id) {
    const tm = this.s.team;
    const m = this.member(id);
    if (!m) return false;
    tm.members = tm.members.filter((x) => x.id !== id);
    tm.members.forEach((x) => this.changeMorale(x, -6));
    this.addRep(-1, true);
    this.emit('team');
    this.emit('change');
    return m;
  }

  praise(id) {
    const m = this.member(id);
    if (!m || m.praised === this.s.time.totalMonths) return false;
    m.praised = this.s.time.totalMonths;
    this.changeMorale(m, 7);
    this.emit('team');
    return true;
  }

  raiseSalary(id) {
    const m = this.member(id);
    if (!m) return false;
    m.salary = Math.round((m.salary * 1.1) / 10) * 10;
    this.changeMorale(m, 15);
    this.emit('team');
    this.emit('change');
    return true;
  }

  dinnerCost() { return DINNER_COST * (this.s.team.members.length + 1); }
  dinner() {
    const tm = this.s.team, p = this.s.player;
    const cost = this.dinnerCost();
    if (!tm.members.length || tm.dinnerMonth === this.s.time.totalMonths || p.cash < cost) return false;
    tm.dinnerMonth = this.s.time.totalMonths;
    p.cash = round2(p.cash - cost);
    tm.members.forEach((m) => this.changeMorale(m, 9 * (TRAITS[m.trait]?.dinner || 1)));
    this.emit('team');
    this.emit('change');
    return cost;
  }

  // Monatsende fürs Team: Moral, Kündigungen, Budget, Bewerber
  teamMonth(grade) {
    const tm = this.s.team;
    this.staffMonth();
    if (!tm.members.length && !this.staffTotal()) return;
    const share = this.s.projects.active ? this.s.projects.share : 0;
    const crunch = this.s.projects.crunch && this.s.projects.active;
    const over = this.payroll() > this.personalBudget();
    for (const m of [...tm.members]) {
      const tr = TRAITS[m.trait] || {};
      const base = tr.drift || 60;
      let d = (base - m.morale) * 0.15;
      if (share >= 0.75) d -= 8; else if (share >= 0.5) d -= 4;
      if (grade === 'A') d += 4;
      if (grade === 'D') d -= 6;
      if (over) d -= 3;
      if (crunch && m.task === 'proj') d -= 6;
      this.changeMorale(m, d);
      if (m.morale < 25 && !tr.loyal && Math.random() < 0.5) {
        tm.members = tm.members.filter((x) => x.id !== m.id);
        tm.members.forEach((x) => this.changeMorale(x, -4));
        this.mail('team_quit', { name: m.name });
      }
    }
    if (over) {
      tm.overBudget++;
      this.addRep(-1, true);
      this.mail('team_budget', { payroll: this.payroll(), budget: this.personalBudget() });
    }
    if (tm.members.length && this.avgMorale() >= 60) tm.moraleMonths++;
    this.refreshCandidates();
    this.emit('team');
  }

  // ------------------------------------------------------------ Produkt HC-1
  specValue(key) {
    const sp = this.s.product.spec;
    return Object.entries(PRODUCT_SPEC).reduce((a, [k, def]) => a + (def.options.find((o) => o.id === sp[k])?.[key] || 0), 0);
  }
  productNeed() {
    const f = this.s.story.flags;
    const n = PRODUCT_BASE_NEED + this.specValue('need');
    return Math.round((n * (f.wb_choice === 'mikro' ? 0.85 : 1)) / 50) * 50;
  }
  productQuality() {
    const ms = this.s.team.members;
    const avgSkill = ms.length ? ms.reduce((a, m) => a + m.skill, 0) / ms.length : 2;
    const f = this.s.story.flags;
    return Math.max(1, Math.min(10, Math.round(PRODUCT_BASE_Q + this.specValue('q') + (avgSkill - 3) + (f.uwe_compromise ? 1 : 0))));
  }
  setSpec(key, id) {
    if (this.s.product.stage !== 'spec') return;
    this.s.product.spec[key] = id;
    this.emit('product');
  }
  startProduct() {
    const pd = this.s.product;
    if (pd.stage !== 'spec') return false;
    pd.stage = 'dev';
    const proj = {
      id: 'hc1', name: 'Entwicklung KB-Heimcomputer HC-1', short: 'HC-1', sponsor: 'Vorstand · H. Kessler',
      desc: 'Der erste Heimcomputer von KB. Das ganze Team arbeitet mit, sobald du Arbeitszeit ins Projekt gibst.',
      need: this.productNeed(), months: 8, reward: 0, rep: 4, pp: 0, boost: 0,
    };
    this.s.projects.offered.unshift(proj);
    this.startProject('hc1', true);
    this.emit('product');
    return true;
  }
  launchProduct(price) {
    const pd = this.s.product;
    if (pd.stage !== 'launch') return false;
    pd.price = price;
    pd.stage = 'market';
    pd.months = 0;
    this.emit('product');
    this.emit('change');
    return true;
  }
  setPrice(price) {
    if (this.s.product.stage !== 'market') return;
    this.s.product.price = price;
    this.emit('product');
  }
  attract(q, price) { return Math.pow(q / 5, 1.5) * Math.pow(1995 / price, 2); }

  marketMonth() {
    const pd = this.s.product;
    if (pd.stage !== 'market') return;
    const hype = PRODUCT_HYPE[Math.min(pd.months, PRODUCT_HYPE.length - 1)];
    const size = PRODUCT_MARKET * hype * rand(0.92, 1.08);
    const kb = this.attract(pd.quality, pd.price);
    const orion = this.s.story.flags.orion_home ? this.attract(ORION_HOME.q, ORION_HOME.price) : 0;
    const others = 0.6;
    const total = kb + orion + others;
    const units = Math.round((size * kb) / total);
    const orionUnits = Math.round((size * orion) / total);
    const revenue = units * pd.price;
    pd.units += units;
    pd.revenue += revenue;
    pd.months++;
    pd.history.push({ label: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, units, orion: orionUnits, share: units / (units + orionUnits + (size * others) / total), price: pd.price });
    if (pd.history.length > 24) pd.history.shift();
    const commission = round2(revenue * PRODUCT_COMMISSION);
    if (commission > 0) this.s.player.pendingBonus.push({ label: 'Erfolgsbeteiligung HC-1', amount: commission });
    const sh = units / (size || 1);
    this.shareShock(sh > 0.4 ? 0.015 : sh < 0.15 ? -0.015 : 0.004);
    this.emit('product');
  }

  // ------------------------------------------------------------ Kapitel 4: Abteilung
  era() { const st = this.s.player.stage; return st >= 6 ? 4 : st >= 5 ? 3 : st >= 3 ? 2 : 1; }
  teamMax() { return (TEAM_MAX_BY_STAGE[this.s.player.stage] || TEAM_MAX) + 2 * this.perk('fuehrung'); }

  // Forschung
  techDone(id) { return this.s.rd.done.includes(id); }
  allTechs() { return [...TECHS, ...ENDLESS_TECHS]; }
  techAvailable(t) {
    if (t.year && (this.s.player.stage < 6 || this.s.time.year < t.year)) return false;
    return !this.techDone(t.id) && t.req.every((r) => this.techDone(r));
  }
  setRdBudget(x) { this.s.rd.budget = x; this.emit('dept'); this.emit('change'); }
  selectTech(id) {
    if (id === 'future') {
      if (!this.futureAvailable()) return false;
      this.s.rd.current = 'future';
      this.tryResearch();
      this.emit('dept');
      return true;
    }
    const t = this.allTechs().find((x) => x.id === id);
    if (!t || !this.techAvailable(t)) return false;
    this.s.rd.current = id;
    this.tryResearch();
    this.emit('dept');
    return true;
  }
  rdPerMonth() { return Math.round((this.s.rd.budget * RD_FP_PER_DM * (1 + this.creativeBonus()) + this.staffFP()) * (1 + this.corpBonus('fp'))); }
  tryResearch() {
    const rd = this.s.rd;
    if (rd.current === 'future') {
      const n = rd.futureDone || 0, cost = futureCost(n);
      if (rd.pool < cost) return;
      rd.pool -= cost;
      rd.futureDone = n + 1;
      rd.current = null;
      this.mail('tech_done', { name: futureName(n), desc: '+1 Qualität für alle Produktlinien. Die Höchstqualität steigt ebenfalls um 1.' });
      this.emit('dept');
      return;
    }
    const t = this.allTechs().find((x) => x.id === rd.current);
    if (!t || rd.pool < t.cost) return;
    rd.pool -= t.cost;
    rd.done.push(t.id);
    rd.current = null;
    this.mail('tech_done', { name: t.name, desc: t.desc });
    this.emit('dept');
  }

  // Produktlinien
  lineUnlocked(id) { const n = LINES[id].needs; return !n || this.techDone(n); }
  techQ(id) { return this.allTechs().reduce((a, t) => a + (this.techDone(t.id) ? (t.q?.[id] || 0) : 0), 0) + (this.s.rd.futureDone || 0); }
  futureAvailable() { return this.s.player.stage >= 6; }
  qualityCap() { return 10 + (this.s.rd.futureDone || 0) + Math.floor(ENDLESS_TECHS.filter((t) => this.techDone(t.id)).length / 2); }
  linesVisible() { return Object.entries(LINES).filter(([, d]) => (d.minStage || 0) <= this.s.player.stage); }
  lineQuality(id) {
    const ms = this.s.team.members;
    const avg = ms.length ? ms.reduce((a, m) => a + m.skill, 0) / ms.length : 3;
    return Math.max(1, Math.min(this.qualityCap(), Math.round(LINES[id].baseQ + this.techQ(id) + (avg - 3) + this.corpBonus('q', id))));
  }
  modelName(id, gen) { return `${LINES[id].model} ${id === 'home' ? '-' + gen : gen}`.replace(' -', '-'); }
  modelNeed(id, variant = 'std', gen = this.s.lines[id].gen + 1) {
    return Math.round((LINES[id].devNeed * (1 + 0.2 * (gen - 1)) * MODEL_VARIANTS[variant].need) / 50) * 50;
  }
  variantQuality(id, variant = 'std') { return Math.max(1, Math.min(this.qualityCap(), this.lineQuality(id) + MODEL_VARIANTS[variant].q)); }
  lineMargin(id, variant = 'std') {
    const def = LINES[id], f = this.s.story.flags;
    return (id === 'pc' && f.pc_compat ? def.marginCompat : def.margin) + this.corpBonus('margin') + this.serviceMargin() + (MODEL_VARIANTS[variant]?.margin || 0);
  }
  linePrices(id) {
    const [a, b, c] = LINES[id].prices;
    return [a, (a + b) / 2, b, (b + c) / 2, c];
  }
  lifePhase(months) { return LIFE_PHASES.find((ph) => months < ph.until); }
  // Erwartung für einen Monat ohne Zufall: ahead = Monate ab jetzt (0 = Ende dieses Monats)
  lineForecast(id, q, price, mk, months = 0, variant = 'std', ahead = 0) {
    const def = LINES[id], f = this.s.story.flags;
    const hype = PRODUCT_HYPE[Math.min(months + ahead, PRODUCT_HYPE.length - 1)];
    const year = this.s.time.year + Math.floor((this.s.time.month + ahead) / 12);
    const size = (id === 'pc' && f.pc_compat ? def.sizeCompat : def.size) * hype * this.ecoAt(Math.floor(this.monthIndex()) + ahead)
      * this.worldFactor() * lineTrend(id, year) * (1 + this.corpBonus('size'));
    const sh = this.lineShare(id, q, price, mk);
    const units = (size * sh.kb) / sh.total;
    const revenue = units * price, gross = revenue * this.lineMargin(id, variant), mkt = MARKETING[mk].cost;
    return { units, revenue, gross, mkt, contrib: gross - mkt, share: units / size };
  }
  // Planung der Abteilung für die nächsten n Monate bei unveränderten Einstellungen
  deptForecast(n = 12) {
    const out = [], net = this.s.net.history?.at(-1);
    const netGross = net ? net.revenue - net.cost : 0;
    for (let k = 0; k < n; k++) {
      let revenue = 0, gross = 0, mkt = 0;
      for (const [id] of this.linesVisible()) {
        const ln = this.s.lines[id];
        if (!ln.model) continue;
        const fc = this.lineForecast(id, ln.model.q, ln.model.price, ln.marketing, ln.model.months, ln.model.variant, k);
        revenue += fc.revenue; gross += fc.gross; mkt += fc.mkt;
      }
      revenue += net ? net.revenue : 0;
      gross += netGross;
      const payroll = this.payroll(), rd = this.s.rd.budget;
      const m = (this.s.time.month + k) % 12, y = this.s.time.year + Math.floor((this.s.time.month + k) / 12);
      out.push({ label: `${MONTH_NAMES[m].slice(0, 3)} ${y}`, revenue, gross, payroll, rd, mkt, result: gross - payroll - rd - mkt, eco: this.economyForecast(k) });
    }
    return out;
  }
  startModel(id, variant = 'std') {
    const ln = this.s.lines[id], def = LINES[id];
    if (!this.lineUnlocked(id) || ln.devGen || ln.pending || !MODEL_VARIANTS[variant]) return false;
    const gen = ln.gen + 1;
    ln.devGen = gen;
    ln.devVariant = variant;
    const proj = {
      id: `model-${id}-${gen}`, name: `Entwicklung ${this.modelName(id, gen)}`, short: this.modelName(id, gen),
      sponsor: 'PC-Sparte', desc: `Neues Modell der Linie ${def.name}. Die Qualität hängt von den erforschten Technologien und vom Team ab.`,
      need: this.modelNeed(id, variant, gen), months: Math.round(8 * Math.max(0.75, MODEL_VARIANTS[variant].need)), reward: 0, rep: 2, pp: 0, boost: 0,
    };
    this.s.projects.offered.unshift(proj);
    this.startProject(proj.id, true);
    this.emit('product');
    return true;
  }
  modelDone(act) {
    const [, id, gen] = act.id.split('-');
    const ln = this.s.lines[id];
    if (!ln) return;
    ln.devGen = null;
    const variant = ln.devVariant || 'std';
    ln.pending = { name: this.modelName(id, Number(gen)) + (variant === 'std' ? '' : variant === 'spar' ? ' Eco' : ' Pro'), q: this.variantQuality(id, variant), gen: Number(gen), variant };
    this.mail('model_ready', { name: ln.pending.name, q: ln.pending.q });
    if (this.s.managers?.produkt?.on) this.mgrProduct(); // fertiges Modell sofort einführen
    this.emit('product');
  }
  launchModel(id, price) {
    const ln = this.s.lines[id];
    if (!ln.pending) return false;
    ln.model = { name: ln.pending.name, q: ln.pending.q, price, months: 0, variant: ln.pending.variant || 'std' };
    ln.gen = ln.pending.gen;
    ln.pending = null;
    this.emit('product');
    this.emit('change');
    return true;
  }
  setLinePrice(id, price) { const ln = this.s.lines[id]; if (ln.model) { ln.model.price = price; this.emit('product'); } }
  setMarketing(id, lvl) { this.s.lines[id].marketing = lvl; this.emit('product'); }
  orionQ(id, y = this.s.time.year) {
    const cap = 9 + Math.max(0, Math.floor((y - 2009) / 2)); // im Endlosmodus forscht auch die Konkurrenz weiter
    return Math.min(cap, LINES[id].orionQ + Math.max(0, Math.floor((y - 1987) / 2)));
  }
  orionPrice(id) {
    const f = this.s.story.flags, mid = LINES[id].prices[1];
    return Math.round(mid * (f.price_war ? 0.85 : f.rau_deal ? 1.05 : 0.95));
  }
  attractRef(q, price, ref) { return Math.pow(q / 5, 1.5) * Math.pow(ref / price, 2); }
  lineShare(id, q, price, mk) {
    const ref = LINES[id].prices[1];
    const kb = this.attractRef(q, price, ref) * (MARKETING[mk].mult + this.corpBonus('brand')) * (1 + this.salesBoost());
    const orion = this.attractRef(this.orionQ(id), this.orionPrice(id), ref) * 1.2;
    const others = id === 'pc' && this.s.story.flags.pc_compat ? 1.2 : 0.6;
    return { kb, orion, total: kb + orion + others };
  }

  // Monatsende der Abteilung: Verkäufe aller Linien, Kosten, Ergebnis
  deptMonth() {
    if (this.s.player.stage < 3) return;
    const f = this.s.story.flags, rd = this.s.rd, dept = this.s.dept;
    let revenue = 0, gross = 0, mkt = 0;
    const perLine = {};
    for (const [id, def] of Object.entries(LINES)) {
      const ln = this.s.lines[id];
      if (!ln.model) continue;
      const hype = PRODUCT_HYPE[Math.min(ln.model.months, PRODUCT_HYPE.length - 1)];
      const size = (id === 'pc' && f.pc_compat ? def.sizeCompat : def.size) * hype * this.economy() * this.worldFactor() * lineTrend(id, this.s.time.year) * (1 + this.corpBonus('size')) * rand(0.92, 1.08);
      const sh = this.lineShare(id, ln.model.q, ln.model.price, ln.marketing);
      const units = Math.round((size * sh.kb) / sh.total);
      const orionUnits = Math.round((size * sh.orion) / sh.total);
      const rev = units * ln.model.price;
      const margin = this.lineMargin(id, ln.model.variant);
      ln.units += units;
      ln.revenue += rev;
      ln.last = { units, orion: orionUnits, share: units / size, revenue: rev, gross: rev * margin };
      ln.model.months++;
      revenue += rev;
      gross += rev * margin;
      mkt += MARKETING[ln.marketing].cost;
      perLine[id] = units;
    }
    const netRes = this.netMonth();
    gross += netRes.gross;
    revenue += netRes.revenue;
    mkt += netRes.mkt;
    const payroll = this.payroll();
    const extra = dept.extraCost || 0; // einmalige Kosten oder Erlöse aus Ereignissen
    dept.extraCost = 0;
    const result = Math.round(gross - payroll - rd.budget - mkt - extra);
    rd.pool += this.rdPerMonth();
    this.tryResearch();
    dept.history.push({ label: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, revenue, gross: Math.round(gross), payroll, rd: rd.budget, mkt, result, perLine });
    if (dept.history.length > 24) dept.history.shift();
    dept.best = Math.max(dept.best, result);
    dept.posStreak = result > 0 ? dept.posStreak + 1 : 0;
    dept.maxStreak = Math.max(dept.maxStreak || 0, dept.posStreak);
    if (result > 0) this.s.player.pendingBonus.push({ label: this.s.player.stage >= 4 ? 'Erfolgsbeteiligung Geschäftsbereich' : 'Erfolgsbeteiligung PC-Sparte', amount: round2(result * DEPT_COMMISSION) });
    this.shareShock(result > 500000 ? 0.012 : result < 0 ? -0.012 : 0.003);
    this.emit('dept');
  }

  // ------------------------------------------------------------ Kapitel 5: KB-Net
  netActive() { return this.s.player.stage >= 4 && this.s.net.invest > 0 || this.s.net.nodes.length > 0; }
  adoption() {
    const t = this.s.time;
    const y = Math.min(2002, Math.max(1993, t.year));
    const a = NET_ADOPTION[y], b = NET_ADOPTION[Math.min(2002, y + 1)];
    return a + (b - a) * (t.month / 12);
  }
  netCovered() { return this.s.net.nodes.reduce((a, id) => a + (NET_CITIES.find((c) => c.id === id)?.pop || 0), 0); }
  netQuality() { return Math.min(10, Math.round(3 + this.s.net.qLevel * 1.5 + (this.techDone('lan') ? 1 : 0) + (this.s.net.qBonus || 0) + this.corpBonus('net'))); }
  netFrozen() { return this.s.time.totalMonths < this.s.net.frozenUntil; }
  buildNode(id) {
    const net = this.s.net, c = NET_CITIES.find((x) => x.id === id);
    if (!c || net.nodes.includes(id) || this.netFrozen()) return false;
    const cost = NET_NODE_COST(c.pop);
    if (net.invest < cost) return false;
    net.invest -= cost;
    net.nodes.push(id);
    this.emit('net');
    this.emit('change');
    return true;
  }
  upgradeNet() {
    const net = this.s.net, u = NET_UPGRADES[net.qLevel];
    if (!u || net.invest < u.cost || this.netFrozen()) return false;
    net.invest -= u.cost;
    net.qLevel++;
    this.emit('net');
    return true;
  }
  setTariff(x) { this.s.net.tariff = x; this.emit('net'); }
  setNetMarketing(k) { this.s.net.marketing = k; this.emit('net'); }
  netCompetitors() {
    const f = this.s.story.flags;
    return NET_COMPETITORS.filter((c) => this.s.time.year >= c.from && !(c.id === 'orionline' && f.orion_partner))
      .map((c) => ({ ...c, q: Math.min(9, c.q + Math.max(0, Math.floor((this.s.time.year - 1993) / 2))) }));
  }
  netAttract(q, tariff, brand = 1) { return Math.pow(q / 5, 1.5) * Math.pow(19.9 / tariff, 1.5) * brand; }
  netShareEstimate(tariff = this.s.net.tariff) {
    const kb = this.netAttract(this.netQuality(), tariff, MARKETING[this.s.net.marketing].mult);
    const others = this.netCompetitors().reduce((a, c) => a + this.netAttract(c.q, c.tariff, c.brand), 0);
    return kb / (kb + others);
  }
  netMonth() {
    const net = this.s.net;
    if (!net.nodes.length) return { gross: 0, revenue: 0, mkt: 0 };
    const potential = this.netCovered() * this.adoption() * this.economy();
    const target = potential * this.netShareEstimate();
    const before = net.subs;
    net.subs = Math.max(0, Math.round(net.subs + (target - net.subs) * 0.15));
    const revenue = Math.round(net.subs * net.tariff);
    const upkeep = net.nodes.length * NET_NODE_UPKEEP;
    const mkt = MARKETING[net.marketing].cost;
    net.history.push({ label: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, subs: net.subs, delta: net.subs - before, revenue, cost: upkeep + mkt, result: revenue - upkeep - mkt });
    if (net.history.length > 24) net.history.shift();
    this.emit('net');
    this.lastNetGross = revenue - upkeep - mkt;
    return { gross: revenue - upkeep, revenue, mkt };
  }

  // Abstimmung im Vorstand: Einfluss, Ruf, Erfolg des Netzes und Verbündete zählen
  voteScore(argument) {
    const s = this.s, f = s.story.flags;
    let score = Math.min(2, s.shares.owned / 100) + Math.min(2, s.player.rep / 25) + Math.min(2, s.net.subs / 8000);
    if (f.sauer_ally) score += 0.5;
    if (f.kartell_confessed) score -= 1;
    if (argument === 'zahlen' && s.net.subs >= 5000) score += 1;
    if (argument === 'vision' && f.succession_hint) score += 1;
    if (argument === 'kompromiss') score += 3;
    return score;
  }

  // ------------------------------------------------------------ Kapitel 6: Konzern
  monthIndex() { const t = this.s.time; return (t.year - 1999) * 12 + t.month + t.monthProgress / this.monthSeconds(); }
  interp(points, x) {
    if (x <= points[0][0]) return x < 0 ? 1 : points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i - 1], [x2, y2] = points[i];
      if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
    }
    return points.at(-1)[1];
  }
  hype() { return this.interp(HYPE_POINTS, this.monthIndex()); }
  // Frühwarnsystem aus dem Vermächtnis dämpft Einbrüche
  ecoAt(x) { const v = economyAt(x); return v < 1 ? 1 - (1 - v) * (1 - 0.25 * this.perk('fruehwarn')) : v; }
  economy() { return this.ecoAt(this.monthIndex()); }
  // Prognose der Wirtschaftsinstitute: je weiter voraus, desto ungenauer
  economyForecast(k) {
    const x = Math.floor(this.monthIndex());
    return this.ecoAt(x + k) * (1 + 0.012 * (k / 6) * Math.sin(x * 0.7 + k * 1.3));
  }
  mood() {
    const h = this.hype();
    return h > 2.4 ? 'EUPHORIE' : h > 1.6 ? 'HAUSSE' : h > 1.05 ? 'FREUNDLICH' : h > 0.85 ? 'NERVÖS' : 'BAISSE';
  }
  // Dividende je Aktie: Anteil am Jahresergebnis, aber höchstens eine übliche Rendite auf den Kurs
  dividendEstimate() {
    const c = this.s.corp;
    if (!c.active) return DIVIDEND_PER_SHARE;
    const hist = c.history.slice(-12);
    if (!hist.length) return 0;
    const year = (hist.reduce((a, h) => a + h.result, 0) / hist.length) * 12;
    if (year <= 0) return 0;
    const pol = this.policy();
    return round2(Math.min((year * pol.payout) / c.shares, this.s.shares.price * pol.yieldCap));
  }
  policy() { return DIVIDEND_POLICIES.find((x) => x.id === this.s.corp.policy) || DIVIDEND_POLICIES[1]; }
  corpPerf() {
    const c = this.s.corp;
    const recent = c.history.slice(-6);
    const avg = recent.length ? recent.reduce((a, h) => a + h.result, 0) / recent.length : 15e6;
    const fund = 1 + 0.5 * Math.max(-1, Math.min(1, (avg - 15e6) / 15e6));
    const net = this.hype() > 1.5 ? c.owned.length * 0.04 : 0;
    return Math.max(0.3, fund + this.policy().perf + c.perfShock + net + this.corpBonus('perf') + 0.03 * this.perk('boerse'));
  }
  startupValue(id) {
    const st = STARTUPS.find((x) => x.id === id);
    const idx = this.monthIndex();
    const boom = st.future && idx > 72 ? st.base * Math.pow((idx - 72) / 36, 2) * 20 : 0; // Smartphone-Boom
    return Math.round((st.base * Math.pow(this.hype(), 2) / 4 + boom) / 1e5) * 1e5;
  }
  startCorp() {
    const c = this.s.corp;
    if (c.active) return;
    c.active = true;
    c.cash = CORP_START_CASH + 100e6 * this.perk('reserve');
    c.base = this.s.shares.price / this.hype();
    c.startPrice = this.s.shares.price;
    c.startIdx = this.monthIndex();
    c.lastHype = this.hype();
    this.mail('corp_invest_intro');
    this.emit('corp');
  }
  setPolicy(id) { this.s.corp.policy = id; this.emit('corp'); }
  // Transferbuch: jede Bewegung der Konzernkasse (für FIN)
  book(text, amount) {
    const c = this.s.corp;
    if (!c.active || !amount || this.bookMute) return;
    if (!Array.isArray(c.ledger)) c.ledger = [];
    c.ledger.unshift({ date: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, text: (this.bookPrefix || '') + text, amount: Math.round(amount), pot: !!this.bookPot });
    if (c.ledger.length > 80) c.ledger.length = 80;
  }
  // Monatsbuch für das Programm BUCHHALTUNG: Ergebnis-Posten und Transfers nach Kategorie
  static ledgerCat(text) {
    const t = text.replace(/^(Vermögensverwaltung|Beteiligungsmanagement): /, '');
    const rules = [[/^Kredit aufgenommen/, 'kredit'], [/^Kredit getilgt/, 'tilgung'], [/^Anlagen? gekauft/, 'anlagen'], [/^Anlage verkauft/, 'anlagenVerkauf'],
      [/^Tochter (gekauft|ausgebaut|saniert)/, 'toechter'], [/^Tochter verkauft/, 'toechterVerkauf'], [/^Konzernprojekt/, 'projekte'], [/^Niederlassung/, 'regionen'],
      [/^Dividende/, 'dividende'], [/^Kapitalerhöhung/, 'kapital'], [/^Aktienrückkauf/, 'rueckkauf'], [/Privatdarlehen|Mitarbeiteraktien/, 'privat']];
    for (const [re, cat] of rules) if (re.test(t)) return cat;
    return 'umbuchung';
  }
  monthBook(parts) {
    const c = this.s.corp, d = this.s.dept.history.at(-1);
    const label = `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`;
    const mgrPay = this.managerPayroll();
    const inc = {}, exp = {};
    const add = (o, k, v) => { if (v) o[k] = (o[k] || 0) + v; };
    if (d && d.label === label) {
      const extra = d.gross - d.payroll - d.rd - d.mkt - d.result;
      add(inc, 'umsatz', d.revenue); add(exp, 'herstellung', d.revenue - d.gross);
      add(exp, 'personal', d.payroll - mgrPay); add(exp, 'manager', mgrPay);
      add(exp, 'forschung', d.rd); add(exp, 'marketing', d.mkt); if (extra > 1) add(exp, 'sonstiges', extra);
    }
    add(inc, 'stamm', Math.max(0, parts.legacy)); add(exp, 'stamm', Math.max(0, -parts.legacy));
    add(inc, 'toechterGewinn', Math.max(0, parts.subs)); add(exp, 'toechterVerlust', Math.max(0, -parts.subs));
    add(inc, 'anlagenErtrag', parts.fin); add(exp, 'zinsen', parts.interest);
    add(exp, 'startups', Math.max(0, -parts.startups));
    for (const x of (c.ledger || []).filter((e) => e.date === label && !e.pot)) {
      const cat = Game.ledgerCat(x.text);
      if (x.amount >= 0) add(inc, cat, x.amount); else add(exp, cat, -x.amount);
    }
    if (!Array.isArray(c.books)) c.books = [];
    c.books.push({ label, inc, exp, cash: c.cash });
    if (c.books.length > 120) c.books.shift();
  }
  // ------------------------------------------------------------ Bank: Kredite
  creditLimit() {
    const c = this.s.corp;
    const h = c.history.slice(-12);
    const yearly = h.length ? (h.reduce((x, y) => x + y.result, 0) / h.length) * 12 : 0;
    return Math.round(((CREDIT_BASE + Math.max(0, this.s.shares.price * c.shares) * 0.25 + Math.max(0, yearly) * 3) * (1 + 0.5 * this.perk('kredit'))) / 1e6) * 1e6;
  }
  marketRate() { return marketRateAt(this.s.time.year); }
  // Risikoaufschlag: ab der Hälfte der Bonitätsgrenze steigend, darüber immer steiler
  riskPremium(debt = this.s.corp.debt) {
    const r = debt / Math.max(1, this.creditLimit());
    return Math.max(0, r - 0.5) * 0.03 + Math.max(0, r - 1) ** 1.5 * 0.015;
  }
  rating(debt = this.s.corp.debt) {
    const r = debt / Math.max(1, this.creditLimit());
    return r < 0.25 ? 'AAA' : r < 0.5 ? 'AA' : r < 0.75 ? 'A' : r < 1 ? 'BBB' : r < 1.5 ? 'BB' : r < 2.5 ? 'B' : 'CCC';
  }
  loanTypeRate(type, debtAfter = this.s.corp.debt) {
    const t = LOAN_TYPES.find((x) => x.id === type);
    return Math.max(0.005, this.marketRate() + t.spread + this.riskPremium(debtAfter) - 0.01 * this.perk('zins'));
  }
  loanRateOf(l) { return LOAN_TYPES.find((x) => x.id === l.type)?.fixed && l.rate != null ? l.rate : this.loanTypeRate(l.type); }
  syncDebt() { const c = this.s.corp; c.debt = Math.round(c.loans.reduce((a, l) => a + l.amount, 0)); }
  loanInterestMonth() { return this.s.corp.loans.reduce((a, l) => a + (l.amount * this.loanRateOf(l)) / 12, 0); }
  loanRate() { const d = this.s.corp.debt; return d > 0 ? (this.loanInterestMonth() * 12) / d : this.loanTypeRate('variabel'); }
  loanTypeAvailable(t) { return this.s.corp.active && this.s.player.stage >= (t.minStage || 0); }
  loanQuote(type, amount) {
    const t = LOAN_TYPES.find((x) => x.id === type);
    const rate = this.loanTypeRate(type, this.s.corp.debt + amount);
    return { rate, interest: (amount * rate) / 12, principal: t.amort ? amount / t.term : 0, ok: amount >= t.min, min: t.min, t };
  }
  takeLoan(type, amount, byMgr = false) {
    const c = this.s.corp, t = LOAN_TYPES.find((x) => x.id === type);
    amount = Math.round(amount);
    if (!t || !this.loanTypeAvailable(t) || !(amount >= t.min)) return false;
    const rate = this.loanTypeRate(type, c.debt + amount);
    c.loanSeq = (c.loanSeq || 1) + 1;
    c.loans.push({ id: c.loanSeq, type, amount, orig: amount, rate: t.fixed ? rate : null, start: this.s.time.totalMonths, left: t.term, byMgr });
    c.cash += amount;
    this.book(`Kredit aufgenommen: ${t.name}`, amount);
    this.syncDebt();
    this.emit('corp'); this.emit('change');
    return { amount, rate };
  }
  repayCost(l, amount) { const t = LOAN_TYPES.find((x) => x.id === l.type); return Math.round(amount * (1 + (t?.fee || 0))); }
  repayLoan(id, amount) {
    const c = this.s.corp, l = c.loans.find((x) => x.id === id);
    if (!l) return false;
    const v = Math.min(amount === 'all' ? l.amount : Math.round(amount), l.amount);
    const cost = this.repayCost(l, v);
    if (v <= 0 || c.cash < cost) return false;
    c.cash -= cost;
    this.book(`Kredit getilgt: ${LOAN_TYPES.find((x) => x.id === l.type)?.name}${cost > v ? ' (mit Gebühr)' : ''}`, -cost);
    l.amount -= v;
    if (l.amount < 1) c.loans = c.loans.filter((x) => x !== l);
    this.syncDebt();
    this.emit('corp'); this.emit('change');
    return { amount: v, fee: cost - v };
  }
  // Monatsabschluss der Kredite: Zinsen, Raten, fällige Rückzahlungen (reicht die Kasse nicht, springt das Kontokorrent ein)
  loansMonth() {
    const c = this.s.corp;
    const interest = this.loanInterestMonth();
    for (const l of [...c.loans]) {
      const t = LOAN_TYPES.find((x) => x.id === l.type);
      if (!t?.term) continue;
      l.left--;
      let due = t.amort ? Math.min(l.amount, l.orig / t.term) : l.left <= 0 ? l.amount : 0;
      if (l.left <= 0) due = l.amount;
      if (due <= 0) continue;
      l.amount -= due;
      if (c.cash >= due) c.cash -= due;
      else {
        const gap = due - Math.max(0, c.cash);
        c.cash -= due - gap;
        c.loanSeq = (c.loanSeq || 1) + 1;
        c.loans.push({ id: c.loanSeq, type: 'dispo', amount: gap, orig: gap, rate: null, start: this.s.time.totalMonths, left: 0 });
        this.mail('loan_refi', { name: t.name, amount: gap });
      }
      if (l.amount < 1) c.loans = c.loans.filter((x) => x !== l);
    }
    this.syncDebt();
    return interest;
  }
  // ältere Knöpfe (Berater): +/− ein Standardschritt
  loan(dir) {
    if (dir > 0) return !!this.takeLoan('variabel', CORP_LOAN_STEP);
    const c = this.s.corp;
    let rest = CORP_LOAN_STEP;
    const order = [...c.loans].sort((a, b) => this.repayCost(a, 1) - this.repayCost(b, 1) || this.loanRateOf(b) - this.loanRateOf(a));
    if (c.debt < 1 || c.cash < Math.min(rest, c.debt)) return false;
    for (const l of order) { if (rest <= 0) break; const r = this.repayLoan(l.id, Math.min(rest, l.amount)); if (r) rest -= r.amount; }
    return rest < CORP_LOAN_STEP;
  }
  canIssue() { return this.s.time.totalMonths - this.s.corp.lastIssue >= 12; }
  issueValue() { return Math.round(this.s.corp.shares * 0.1) * this.s.shares.price * 0.95; }
  capitalIncrease() {
    const c = this.s.corp;
    if (!this.canIssue()) return false;
    const v = this.issueValue();
    c.shares += Math.round(c.shares * 0.1);
    c.cash += v;
    this.book('Kapitalerhöhung', v);
    c.lastIssue = this.s.time.totalMonths;
    c.perfShock -= 0.05;
    this.emit('corp');
    return v;
  }
  ipoValue() { return Math.round((Math.min(this.s.net.subs, 400000) * 600 * Math.pow(this.hype(), 1.5) * 0.49) / 1e5) * 1e5; }
  canIpo() { return !this.s.corp.ipo && this.s.net.subs > 0 && this.s.time.year <= 2001; }
  ipoNet() {
    if (!this.canIpo()) return false;
    const v = this.ipoValue();
    this.s.corp.cash += v;
    this.s.corp.ipo = true;
    this.s.story.flags.net_ipo = { value: v, hype: this.hype() };
    this.emit('corp');
    return v;
  }
  buyStartup(id) {
    const c = this.s.corp;
    if (!c.offers.includes(id) || c.owned.some((o) => o.id === id)) return false;
    const price = this.startupValue(id);
    if (c.cash < price) return false;
    c.cash -= price;
    c.owned.push({ id, paid: price });
    c.offers = c.offers.filter((x) => x !== id);
    c.perfShock += 0.03;
    this.emit('corp');
    return price;
  }
  sellStartup(id) {
    const c = this.s.corp;
    const o = c.owned.find((x) => x.id === id);
    if (!o) return false;
    const v = Math.round(this.startupValue(id) * 0.9);
    c.cash += v;
    c.owned = c.owned.filter((x) => x.id !== id);
    c.sold = [...(c.sold || []), { id, paid: o.paid, got: v }];
    this.emit('corp');
    return v;
  }
  // ------------------------------------------------------------ Konzern: Tochterfirmen, Projekte, Finanzanlagen
  // Summe der Vorteile aus Tochterfirmen und Konzernprojekten
  corpBonus(kind, line) {
    const c = this.s.corp;
    if (!c?.active) return 0;
    let v = 0;
    const add = (list) => { for (const b of list || []) if (b.kind === kind && (!b.line || b.line === line)) v += b.v; };
    for (const o of c.subs || []) add(SUBSIDIARIES.find((x) => x.id === o.id)?.bonus);
    for (const p of CORP_PROJECTS) if (c.projects?.[p.id]) add(p.bonus);
    return v;
  }
  subDef(id) { return SUBSIDIARIES.find((x) => x.id === id); }
  subAvailable(d) { return this.s.time.year >= d.year && !this.s.corp.subs.some((o) => o.id === d.id); }
  // Kaufpreis heute: Wachstum seit dem Stichjahr und Börsenstimmung
  subPrice(id) {
    const d = this.subDef(id);
    const growth = Math.pow(1.03, Math.max(0, this.s.time.year - d.year));
    return Math.round((d.price * growth * (0.75 + 0.25 * Math.min(2, this.hype()))) / 1e5) * 1e5;
  }
  subProfit(o) {
    const d = this.subDef(o.id);
    return o.profit * (1 + 0.25 * o.level) * o.drift * (1 + d.cyc * (this.economy() - 1)) * (1 + 0.1 * this.perk('rendite'));
  }
  subValue(o) {
    const d = this.subDef(o.id);
    const yearly = o.profit * 12 * (1 + 0.25 * o.level) * o.drift;
    return Math.max(0, Math.round((yearly / d.yield) * (0.75 + 0.25 * Math.min(2, this.hype())) / 1e5) * 1e5);
  }
  subUpgradeCost(o) { return Math.round((o.paid * 0.3 * (o.level + 1)) / 1e5) * 1e5; }
  subFixCost(o) { return Math.round((o.paid * 0.12) / 1e5) * 1e5; }
  buySubsidiary(id) {
    const c = this.s.corp, d = this.subDef(id);
    if (!c.active || !d || !this.subAvailable(d)) return false;
    const price = this.subPrice(id);
    if (c.cash < price) return false;
    c.cash -= price;
    this.book(`Tochter gekauft: ${d.name}`, -price);
    c.subs.push({ id, paid: price, profit: (price * d.yield) / 12, level: 0, drift: 1, since: this.s.time.totalMonths, last: 0 });
    c.perfShock += 0.01;
    this.checkAchievements();
    this.emit('corp');
    this.emit('change');
    return price;
  }
  upgradeSubsidiary(id) {
    const c = this.s.corp, o = c.subs.find((x) => x.id === id);
    if (!o || o.level >= SUB_MAX_LEVEL) return false;
    const cost = this.subUpgradeCost(o);
    if (c.cash < cost) return false;
    c.cash -= cost;
    this.book(`Tochter ausgebaut: ${this.subDef(id).name}`, -cost);
    o.level++;
    this.emit('corp');
    return cost;
  }
  fixSubsidiary(id) {
    const c = this.s.corp, o = c.subs.find((x) => x.id === id);
    if (!o || o.drift >= 0.85) return false;
    const cost = this.subFixCost(o);
    if (c.cash < cost) return false;
    c.cash -= cost;
    this.book(`Tochter saniert: ${this.subDef(id).name}`, -cost);
    o.drift = 1;
    this.emit('corp');
    return cost;
  }
  sellSubsidiary(id, price) {
    const c = this.s.corp, o = c.subs.find((x) => x.id === id);
    if (!o) return false;
    const v = Math.round(price || this.subValue(o) * SUB_SELL);
    c.cash += v;
    this.book(`Tochter verkauft: ${this.subDef(id).name}`, v);
    c.subs = c.subs.filter((x) => x !== o);
    c.subsSold = (c.subsSold || 0) + 1;
    this.emit('corp');
    this.emit('change');
    return v;
  }
  subsMonth() {
    const c = this.s.corp;
    let sum = 0;
    for (const o of c.subs) {
      const d = this.subDef(o.id);
      o.drift = Math.max(0.2, Math.min(1.6, o.drift + rand(-d.vol, d.vol) + (1 - o.drift) * 0.04));
      o.profit *= 1.0017; // etwa 2 % Wachstum im Jahr
      const months = this.s.time.totalMonths - o.since;
      const r = Math.random();
      if (months >= 3 && r < 0.015) {
        o.drift *= 0.55;
        this.mail('sub_crisis', { name: d.name, sector: d.sector });
      } else if (months >= 3 && r < 0.03) {
        o.drift = Math.min(1.6, o.drift * 1.3);
        this.mail('sub_boom', { name: d.name, sector: d.sector });
      } else if (months >= 6 && r < 0.04 && !this.s.mails.some((m) => m.id === 'sub_offer' && m.chosen == null)) {
        const amount = Math.round((this.subValue(o) * rand(1.25, 1.5)) / 1e5) * 1e5;
        this.mail('sub_offer', { name: d.name, amount, meta: { id: o.id, amount } });
      }
      o.last = Math.round(this.subProfit(o));
      sum += o.last;
    }
    c.lastSubs = sum;
    return sum;
  }
  projectAvailable(p) { const c = this.s.corp; return this.s.time.year >= p.year && !c.projects[p.id] && (!p.req || c.projects[p.req]); }
  buildProject(id) {
    const c = this.s.corp, p = CORP_PROJECTS.find((x) => x.id === id);
    if (!c.active || !p || !this.projectAvailable(p) || c.cash < p.cost) return false;
    c.cash -= p.cost;
    this.book(`Konzernprojekt: ${p.name}`, -p.cost);
    c.projects[id] = { since: this.s.time.totalMonths };
    if (p.rep) this.addRep(p.rep);
    this.checkAchievements();
    this.emit('corp');
    this.emit('team');
    this.emit('change');
    return p.cost;
  }
  finTotal() { const a = this.s.corp.assets; return (a.anleihen || 0) + (a.immo || 0) + (a.fonds || 0); }
  invest(id, amount) {
    const c = this.s.corp;
    if (!c.active || !FIN_ASSETS.some((x) => x.id === id)) return false;
    const v = amount === 'all' ? Math.max(0, c.cash) : Number(amount);
    if (v <= 0 || c.cash < v) return false;
    c.cash -= v;
    this.book(`Anlage gekauft: ${FIN_ASSETS.find((x) => x.id === id).name}`, -v);
    c.assets[id] = (c.assets[id] || 0) + v;
    if (id === 'fonds') c.fondsIn = (c.fondsIn || 0) + v;
    this.checkAchievements();
    this.emit('corp');
    return v;
  }
  divest(id, amount) {
    const c = this.s.corp, a = FIN_ASSETS.find((x) => x.id === id);
    const have = c.assets[id] || 0;
    if (!a || have <= 0) return false;
    const v = amount === 'all' ? have : Math.min(have, Number(amount));
    if (id === 'fonds') c.fondsIn = Math.max(0, (c.fondsIn || 0) * (1 - v / have));
    c.assets[id] = have - v < 1 ? 0 : have - v;
    const got = Math.round(v * (1 - a.fee));
    c.cash += got;
    this.book(`Anlage verkauft: ${a.name}`, got);
    this.emit('corp');
    return got;
  }
  // Zinsen und Miete fließen ins Ergebnis, Kursschwankungen des Fonds verändern nur dessen Wert
  finMonth() {
    const c = this.s.corp, a = c.assets;
    const h = this.hype();
    const prev = c.lastHype || h;
    c.lastHype = h;
    if (a.fonds > 0) a.fonds = Math.max(0, a.fonds * (1 + 0.0055 + 0.8 * (h / prev - 1) + rand(-0.025, 0.025)));
    const bonus = 0.01 * this.perk('rendite');
    let income = (a.anleihen || 0) * (0.04 + bonus) / 12 + (a.immo || 0) * (0.05 + bonus) / 12;
    if (a.immo > 0) a.immo *= 1 + 0.02 / 12;
    c.lastFin = Math.round(income);
    return income;
  }
  canRepoBase() { const c = this.s.corp, to = this.s.takeover; return c.active && c.repoMonth !== this.s.time.totalMonths && !(to?.active && !to.done); }
  repoCost() { const c = this.s.corp; return Math.round(c.shares * REPO_PCT) * this.s.shares.price * 1.05; }
  canRepo() {
    const c = this.s.corp, to = this.s.takeover;
    return c.active && c.repoMonth !== this.s.time.totalMonths && !(to?.active && !to.done) && c.cash >= this.repoCost();
  }
  // Aktienrückkauf: weniger Aktien, jede ist mehr wert
  repurchase() {
    const c = this.s.corp;
    if (!this.canRepo()) return false;
    const cost = this.repoCost(), n = Math.round(c.shares * REPO_PCT);
    c.cash -= cost;
    this.book('Aktienrückkauf', -cost);
    c.base *= c.shares / (c.shares - n);
    c.shares -= n;
    c.repoMonth = this.s.time.totalMonths;
    this.emit('corp');
    return cost;
  }

  corpMonth() {
    const c = this.s.corp, f = this.s.story.flags;
    if (!c.active) return;
    const months = this.monthIndex() - c.startIdx;
    this.worldMonth();
    const legacy = CORP_LEGACY_RESULT * this.economy() * Math.max(0.5, 1 - months * 0.004) + c.legacyBoost + (this.worldFactor() - 1) * 4e6;
    let bereich = this.s.dept.history.at(-1)?.result || 0;
    if (c.ipo) bereich -= 0.49 * (this.lastNetGross || 0);
    const startups = -c.owned.reduce((a, o) => a + (STARTUPS.find((x) => x.id === o.id)?.burn || 0), 0);
    const interest = this.loansMonth();
    const subs = this.subsMonth();
    const fin = this.finMonth();
    // Nach dem Crash: Wertberichtigung auf gehaltene Beteiligungen (einmalig)
    let writedown = 0;
    if (!c.writedown && this.monthIndex() >= 20) {
      c.writedown = true;
      for (const o of c.owned) {
        const v = this.startupValue(o.id);
        writedown += Math.max(0, o.paid - v);
        o.paid = Math.min(o.paid, v);
      }
      if (writedown > 0) this.mail('corp_writedown', { amount: writedown });
    }
    const result = Math.round(legacy + bereich + startups + subs + fin - interest - writedown);
    c.cash += result;
    c.perfShock *= 0.9;
    c.history.push({ label: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, legacy: Math.round(legacy), bereich: Math.round(bereich), startups: startups - writedown, subs: Math.round(subs), fin: Math.round(fin), interest: Math.round(interest), result });
    if (c.history.length > 24) c.history.shift();
    // Dividende im Dezember
    if (this.s.time.month === 11) {
      c.lastDps = this.dividendEstimate();
      c.cash -= c.lastDps * c.shares;
      this.book('Dividende an die Aktionäre', -c.lastDps * c.shares);
    }
    if (this.monthIndex() >= 27) c.posAfter = result > 0 ? c.posAfter + 1 : 0;
    this.monthBook({ legacy, subs, fin, startups: startups - writedown, interest });
    this.takeoverMonth();
    c.negMonths = c.cash < 0 ? c.negMonths + 1 : 0;
    if (c.negMonths >= 3) {
      if (this.diff.id === 'leicht') {
        c.cash += 150e6; c.negMonths = 0; this.addRep(-10, true);
        this.mail('corp_bailout');
      } else {
        this.triggerGameOver('abberufen');
      }
    } else if (c.cash < 0 && !f.cash_warned) {
      f.cash_warned = true;
      this.mail('corp_cash_warning');
    }
    this.emit('corp');
  }

  // ------------------------------------------------------------ Kapitel 7: Übernahmeschlacht
  loyalBlocks() {
    const f = this.s.story.flags, c = this.s.corp;
    const blocks = [
      { label: 'Familie Kessler', pct: 10 + (f.kartell_lied ? 0 : 6) + (f.kessler_backs ? 4 : 0) },
      { label: 'Belegschaft (Mitarbeiteraktien)', pct: 3 + (f.loyal_petra ? 4 : 0) + (f.job_cuts ? 0 : 3) + (f.salary_cut ? 2 : 0) + (f.emp_shares ? 3 : 0) },
      { label: 'KB-Pensionskasse', pct: 5 },
    ];
    if (f.knight) blocks.push({ label: 'Hayashi Denki (Weißer Ritter)', pct: 18 });
    if (f.sauer_turned) blocks.push({ label: 'Dr. Sauer und Vertraute', pct: 3 });
    if (this.perk('aktionaere')) blocks.push({ label: 'Treue Aktionäre (Vermächtnis)', pct: 4 * this.perk('aktionaere') });
    blocks.push({ own: true, label: 'Deine eigenen Aktien', pct: (this.s.shares.owned / c.shares) * 100 });
    return blocks;
  }
  loyalTotal() { return this.loyalBlocks().reduce((a, b) => a + b.pct, 0); }
  floatPct() { const to = this.s.takeover; return Math.max(0, 100 - to.orion - this.loyalTotal() - to.buyback); }
  orionBuyRate() {
    const to = this.s.takeover;
    const premium = to.offer / this.s.shares.price - 1;
    return Math.max(0.01, Math.min(0.18, 0.02 + premium * 0.2 + to.leak));
  }
  startTakeover() {
    const to = this.s.takeover;
    if (to.active) return;
    Object.assign(to, { active: true, orion: TAKEOVER.orionStart, offer: round2(this.s.shares.price * TAKEOVER.premium), startMonth: this.s.time.totalMonths, hvMonth: this.s.time.totalMonths + TAKEOVER.months });
    this.emit('takeover');
  }
  buybackCost() { return Math.max(100e6, this.s.corp.cash * 0.15); }
  buyback() {
    const to = this.s.takeover, c = this.s.corp;
    const cost = this.buybackCost();
    if (!to.active || to.done || to.buybacks >= TAKEOVER.maxBuybacks || c.cash < cost) return false;
    c.cash -= cost;
    to.buyback += TAKEOVER.buybackPct;
    to.buybacks++;
    c.perfShock += 0.03;
    this.emit('takeover');
    return cost;
  }
  campaign() {
    const to = this.s.takeover, c = this.s.corp;
    if (!to.active || to.done || to.campaignMonth === this.s.time.totalMonths || c.cash < TAKEOVER.campaignCost) return false;
    c.cash -= TAKEOVER.campaignCost;
    to.campaignMonth = this.s.time.totalMonths;
    c.perfShock += 0.08;
    this.emit('takeover');
    return true;
  }
  orionTakeoverPrice() {
    const f = this.s.story.flags;
    return TAKEOVER.orionPrice * (f.price_war ? 0.6 : 1) * (f.orion_partner ? 0.85 : 1);
  }
  pacman() {
    const to = this.s.takeover, c = this.s.corp, cost = this.orionTakeoverPrice();
    if (!to.active || to.done || c.cash < cost) return false;
    c.cash -= cost;
    this.s.story.flags.orion_bought = true;
    this.endTakeover(true);
    return cost;
  }
  endTakeover(won) {
    const to = this.s.takeover;
    to.done = true;
    to.won = won;
    this.s.story.flags.takeover_won = won;
    this.emit('takeover');
  }
  takeoverMonth() {
    const to = this.s.takeover;
    if (!to.active || to.done) return;
    const sold = this.floatPct() * this.orionBuyRate();
    to.orion = Math.min(100, to.orion + sold);
    to.history.push({ label: `${MONTH_NAMES[this.s.time.month].slice(0, 3)} ${this.s.time.year}`, orion: to.orion, loyal: this.loyalTotal(), float: this.floatPct() });
    if (to.orion >= 50) {
      if (this.diff.id === 'leicht') {
        to.orion = 49.9; this.s.story.flags.state_rescue = true;
        this.mail('c7_state_rescue');
        this.endTakeover(true);
      } else {
        this.endTakeover(false);
        this.triggerGameOver('uebernommen');
      }
    } else if (this.s.time.totalMonths + 1 >= to.hvMonth) {
      this.endTakeover(true);
    }
    this.emit('takeover');
  }

  endlessEvent() {
    const recent = this.s.mails.slice(0, 12).filter((m) => m.id === 'endless').map((m) => m.meta);
    const pool = ENDLESS_EVENTS.filter((e) => !recent.includes(e.id));
    const ev = pick(pool.length ? pool : ENDLESS_EVENTS);
    this.mail('endless', { meta: ev.id, subject: ev.subject, body: ev.body(this), choices: ev.choices(this) });
  }

  // ------------------------------------------------------------ Endlosmodus: Weltmarkt
  worldFactor() { return 1 + (this.s.world?.open || []).reduce((a, id) => a + (WORLD_REGIONS.find((r) => r.id === id)?.factor || 0), 0); }
  openRegion(id) {
    const w = this.s.world, r = WORLD_REGIONS.find((x) => x.id === id), c = this.s.corp;
    if (!r || this.s.player.stage < 6 || w.open.includes(id) || w.building.some((b) => b.id === id) || c.cash < r.cost) return false;
    c.cash -= r.cost;
    this.book(`Niederlassung: ${r.name}`, -r.cost);
    w.building.push({ id, ready: this.s.time.totalMonths + r.months });
    this.emit('world');
    return true;
  }
  worldMonth() {
    const w = this.s.world;
    for (const b of [...w.building]) {
      if (this.s.time.totalMonths + 1 < b.ready) continue;
      w.building = w.building.filter((x) => x !== b);
      w.open.push(b.id);
      const r = WORLD_REGIONS.find((x) => x.id === b.id);
      this.mail('world_open', { name: r.name, factor: r.factor });
    }
    this.emit('world');
  }

  // ------------------------------------------------------------ Nachfolge (Prestige)
  static readLegacy() {
    try { return { points: 0, perks: {}, gallery: [], ...JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}') }; }
    catch { return { points: 0, perks: {}, gallery: [] }; }
  }
  static writeLegacy(l) { try { localStorage.setItem(LEGACY_KEY, JSON.stringify(l)); } catch { /* egal */ } }
  static buyPerk(id) {
    const l = Game.readLegacy(), perk = TREE_NODES.find((x) => x.id === id);
    const lvl = l.perks[id] || 0;
    if (!perk || lvl >= perk.max || l.points < nodeCost(perk, lvl) || (perk.req && !l.perks[perk.req])) return false;
    l.points -= nodeCost(perk, lvl);
    l.perks[id] = lvl + 1;
    Game.writeLegacy(l);
    return true;
  }
  worth() { return this.s.player.cash + this.s.shares.owned * this.s.shares.price; }
  legacyPoints() {
    const s = this.s, f = s.story.flags;
    return Math.floor(Math.max(0, this.worth()) / 1e5)
      + Object.keys(s.achievements).length * 5
      + Object.keys(s.sideDone).length * 2
      + (s.world.open.length) * 4
      + (s.corp.subs || []).length * 3
      + Object.keys(s.corp.projects || {}).length * 2
      + (s.rd.futureDone || 0) * 3
      + (f.orion_bought ? 25 : f.takeover_won ? 15 : 0)
      + Math.max(0, Math.floor(s.player.rep / 5));
  }
  canRetire() { return !!this.s.story.flags.endless; }
  retire() {
    if (!this.canRetire()) return null;
    const pts = this.legacyPoints();
    const l = Game.readLegacy();
    l.points += pts;
    l.gallery.unshift({ name: this.s.player.name, until: this.s.time.year, worth: Math.round(this.worth()), points: pts, ach: Object.keys(this.s.achievements).length });
    l.gallery = l.gallery.slice(0, 12);
    Game.writeLegacy(l);
    Game.deleteSave(this.slot);
    const summary = { points: pts, total: l.points, name: this.s.player.name, worth: this.worth() };
    this.s.gameOver = { reason: 'ruhestand' };
    return summary;
  }

  promote() {
    const p = this.s.player;
    if (p.stage >= PLAYABLE_STAGES - 1) return;
    this.giveUpgrade('urkunde');
    p.stage++;
    p.goodMonths = 0;
    this.emit('promotion', this.stage);
    this.emit('change');
  }
}

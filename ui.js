(function (root) {
  'use strict';

  // The only file that touches the DOM. Pure helpers at the top are exported for Node tests;
  // init() runs only in a browser.

  var EXAMPLE_PROGRAM = [
    '; Level 1: First Steps',
    '; Drive down the corridor, turn',
    '; right, and roll into the goal.',
    'forward 200',
    'right 90',
    'forward 100',
    ''
  ].join('\n');

  var SPEEDS = [0.5, 1, 2, 4];
  var MAX_FRAME = 0.25;          // s, longest frame we simulate (hidden tabs, breakpoints)
  var MAX_STEPS_PER_FRAME = 240;

  // Fixed-timestep accumulator. Returns how many simulation steps to run this frame
  // and the time left over. The timestep never changes; speed only scales real time.
  function framePlan(acc, frameSeconds, speed, dt) {
    var f = typeof frameSeconds === 'number' && isFinite(frameSeconds) ? frameSeconds : 0;
    f = Math.max(0, Math.min(MAX_FRAME, f));
    var sp = SPEEDS.indexOf(speed) >= 0 ? speed : 1;
    var a = (typeof acc === 'number' && isFinite(acc) && acc > 0 ? acc : 0) + f * sp;
    var steps = Math.floor(a / dt + 1e-9);
    if (steps > MAX_STEPS_PER_FRAME) { steps = MAX_STEPS_PER_FRAME; a = 0; }
    else a = Math.max(0, a - steps * dt);
    return { steps: steps, acc: a };
  }

  // Scale and offset that fit a level (meters) into a canvas (CSS pixels) with padding.
  function fitTransform(worldW, worldH, canvasW, canvasH, pad) {
    var p = pad || 0;
    var s = Math.min((canvasW - 2 * p) / worldW, (canvasH - 2 * p) / worldH);
    return { s: s, ox: (canvasW - worldW * s) / 2, oy: (canvasH - worldH * s) / 2 };
  }

  // The status line under the arena. Built from the same explain() result as the
  // "Why did it fail?" panel, so both always name the same root cause.
  function statusLine(exp, fmt) {
    var f = typeof fmt === 'function' ? fmt : function (x, d) { return Number(x || 0).toFixed(d); };
    if (!exp || exp.verdict === 'RUNNING') return { kind: '', text: 'RUNNING...' };
    if (exp.verdict === 'PASS') return { kind: 'pass', text: 'PASS: ' + exp.summary };
    var root = exp.causes && exp.causes[0];
    if (!root) return { kind: 'fail', text: 'FAIL: run failed.' };
    // The one headline in DIAGNOSIS. "root cause" appears only on the cause tags, and only when
    // there is more than one cause (final polish item 2).
    return { kind: 'fail', text: 'FAIL: ' + exp.title + ' (at ' + f(root.t, 1) + ' s)' };
  }

  // Line-by-line diff for the coach view. The coach never adds or removes lines, so lines
  // pair up by number; each changed line is split into an unchanged start, the changed
  // middle, and an unchanged end, so only the edited part is highlighted.
  function lineDiff(oldText, newText) {
    var a = String(oldText === undefined || oldText === null ? '' : oldText).split('\n');
    var b = String(newText === undefined || newText === null ? '' : newText).split('\n');
    var rows = [];
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var x = i < a.length ? a[i] : '', y = i < b.length ? b[i] : '';
      if (x === y) { rows.push({ line: i + 1, changed: false, old: [x, '', ''], new: [y, '', ''] }); continue; }
      var p = 0;
      while (p < x.length && p < y.length && x[p] === y[p]) p++;
      var s = 0;
      while (s < x.length - p && s < y.length - p && x[x.length - 1 - s] === y[y.length - 1 - s]) s++;
      // Widen the changed part to whole words, so "50 -> 100" is not shown as "5 -> 10" plus "0".
      var word = function (ch) { return ch !== undefined && !/\s/.test(ch); };
      while (p > 0 && word(x[p - 1]) && (word(x[p]) || word(y[p]))) p--;
      while (s > 0 && word(x[x.length - s]) && (word(x[x.length - s - 1]) || word(y[y.length - s - 1]))) s--;
      rows.push({
        line: i + 1, changed: true,
        old: [x.slice(0, p), x.slice(p, x.length - s), x.slice(x.length - s)],
        new: [y.slice(0, p), y.slice(p, y.length - s), y.slice(y.length - s)]
      });
    }
    return rows;
  }

  // What the result panel shows for an explain() result (or null before a run / after Reset).
  // Pass: a "RESULT" banner with one line, no causes, no coach. Fail: "WHY DID IT FAIL?" with
  // just the reasons. The wording never depends on earlier runs.
  function resultView(exp, fmt) {
    var f = typeof fmt === 'function' ? fmt : function (x, d) { return Number(x || 0).toFixed(d); };
    if (!exp || (exp.verdict !== 'PASS' && exp.verdict !== 'FAIL')) {
      return { visible: false, heading: '', kind: '', line: '', causes: [], showCoach: false };
    }
    if (exp.verdict === 'PASS') {
      var s = String(exp.summary || 'Reached the goal.');
      return { visible: true, heading: 'RESULT', kind: 'pass', line: 'PASS: ' + s.charAt(0).toLowerCase() + s.slice(1), causes: [], showCoach: false };
    }
    // A single cause needs no tag: the headline already gives its name and time.
    var list = exp.causes || [];
    var causes = list.map(function (c) {
      return { root: !!c.root, text: c.text, tag: list.length > 1 ? (c.root ? 'ROOT CAUSE' : 'ALSO') + ' at ' + f(c.t, 1) + ' s' : '' };
    });
    return { visible: true, heading: 'WHY DID IT FAIL?', kind: 'fail', line: causes.length ? '' : String(exp.summary || ''), causes: causes, showCoach: true };
  }

  // Combines per-layout results: the run passes only if every layout passes. "focus" is the
  // first failing layout (the one the panel explains), or the visible one when all pass.
  function combineLayouts(names, results, visible) {
    var list = Array.isArray(results) ? results : [];
    var v = typeof visible === 'number' && visible >= 0 && visible < list.length ? visible : 0;
    var chips = list.map(function (r, i) {
      var name = (names && names[i]) || String.fromCharCode(65 + i);
      var pass = !!(r && r.status === 'pass');
      return { index: i, name: name, pass: pass, text: name + ' ' + (pass ? 'PASS' : 'FAIL'), shown: i === v };
    });
    var firstFail = -1;
    for (var i = 0; i < chips.length; i++) if (!chips[i].pass) { firstFail = i; break; }
    return { multi: chips.length > 1, pass: chips.length > 0 && firstFail < 0, focus: firstFail < 0 ? v : firstFail, chips: chips };
  }

  // Judge shortcuts: each loads a level (like the picker) and a starter program that shows that
  // chapter's lesson when it runs.
  function shortcutList(levelsApi, genApi) {
    var lv = levelsApi || (typeof module !== 'undefined' ? require('./levels.js') : root.LFR.levels);
    var gn = genApi || (typeof module !== 'undefined' ? require('./gen.js') : root.LFR.gen);
    var noPower = function (t) { return t.split('\n').filter(function (l) { return !/^\s*power\b/.test(l); }).join('\n'); };
    var halveLast = function (t) {
      var lines = t.split('\n');
      for (var i = lines.length - 1; i >= 0; i--) {
        var m = /^forward (\d+)$/.exec(lines[i]);
        if (m) { lines[i] = 'forward ' + Math.max(1, Math.round(Number(m[1]) / 2)); break; }
      }
      return lines.join('\n');
    };
    var challenge = function (seed) {
      return {
        label: 'Challenge ' + seed, key: 'c' + seed, match: { seed: seed },
        title: 'Generated level, seed ' + seed + '. Loads a program with one leg of the route too short.',
        starter: wrapComment('Challenge ' + seed + ': one leg of this route is too short.').concat(wrapComment('Run it, then press SUGGEST A FIX.')).join('\n') + '\n' + halveLast(gn.generate(seed).reference) + '\n'
      };
    };
    return [
      { label: 'Basics 1-3', key: '1', match: { chapter: 1 }, starter: EXAMPLE_PROGRAM,
        title: 'Chapter 1, levels 1 to 3. Loads level 1 with a program that reaches the goal.' },
      { label: 'Grip and Power 4-6', key: '4', match: { chapter: 2 }, starter: wrapComment('Level 4 at full power: watch the wheels slip on the ice.').concat(wrapComment('Then press SUGGEST A FIX.')).join('\n') + '\n' + noPower(lv.getLevel(4).reference) + '\n',
        title: 'Chapter 2, levels 4 to 6. Loads level 4 at full power, so the wheels slip on the ice.' },
      { label: 'Bumpers 7-9', key: '7', match: { chapter: 3 }, starter: wrapComment('Level 7 with distances measured on layout A.').concat(wrapComment('Check the layout chips after the run.')).join('\n') + '\nforward 150\nright 90\nforward 50\n',
        title: 'Chapter 3, levels 7 to 9. Loads level 7 with distances that only fit layout A.' },
      challenge(75),
      challenge(150)
    ];
  }

  // What the export dialog shows for the editor text: the code, or the first parse error.
  // target: 'cpp' (default) or 'micropython'.
  function exportView(text, title, exporter, target) {
    var ex = exporter || (typeof module !== 'undefined' ? require('./export.js') : root.LFR.exporter);
    var r = ex.exportTo ? ex.exportTo(target || 'cpp', text, { title: title }) : ex.toCpp(text, { title: title });
    if (r.ok) return { ok: true, code: r.code, status: 'Ready to copy: ' + r.code.split('\n').length + ' lines.' };
    var e = r.errors[0] || { line: 0, message: 'The program could not be exported.' };
    return { ok: false, code: '', status: 'Fix the program first. ' + (e.line > 0 ? 'Line ' + e.line + ': ' : '') + e.message };
  }

  // Which layout the arena, graph, battery and panel should all show after a run: the first
  // failing layout, or the slowest one when every layout passes. runs: [{ result, state }].
  function layoutToShow(names, runs, visible) {
    var list = Array.isArray(runs) ? runs : [];
    if (!list.length) return 0;
    for (var i = 0; i < list.length; i++) if (!(list[i] && list[i].result && list[i].result.status === 'pass')) return i;
    var slowest = typeof visible === 'number' && list[visible] ? visible : 0;
    for (var j = 0; j < list.length; j++) {
      if (list[j].state.t > list[slowest].state.t) slowest = j;
    }
    return slowest;
  }

  // ---- level picker helpers (pure) -------------------------------------
  var CHALLENGE_VALUE = 'challenge';

  // Option groups for the level <select>: one per chapter, then "Challenge".
  function levelOptions(chapters, defs) {
    var byId = {};
    (defs || []).forEach(function (d) { byId[d.id] = d; });
    var groups = (chapters || []).map(function (ch) {
      return {
        label: 'Chapter ' + ch.id + ': ' + ch.name,
        options: ch.levels.filter(function (id) { return byId[id]; }).map(function (id) {
          return { value: String(id), label: id + '. ' + byId[id].name };
        })
      };
    });
    groups.push({ label: 'Challenge', options: [{ value: CHALLENGE_VALUE, label: 'Challenge 1-150' }] });
    return groups;
  }

  // What a picker value or a #level= hash value means.
  function parseLevelKey(value, seed) {
    if (value === CHALLENGE_VALUE || /^c\d+$/i.test(String(value))) {
      var s = value === CHALLENGE_VALUE ? seed : String(value).slice(1);
      var n = Math.round(Number(s));
      if (!isFinite(n)) n = 1;
      return { kind: 'challenge', seed: Math.max(1, Math.min(150, n)) };
    }
    var id = Math.round(Number(value));
    return { kind: 'level', id: isFinite(id) && id >= 1 ? id : 1 };
  }

  // Title line, objective and hint shown above the arena. The title line is the header, plus the
  // generated facts for challenge levels (for example 'Challenge 97 (seed 97): 7 turns, 1 icy patch').
  function objectiveView(level) {
    if (!level) return { title: '', objective: '', hint: '' };
    var title = headerText(level);
    if (level.chapter === 'challenge' && typeof level.title === 'string') {
      var facts = level.title.replace(/^Challenge \d+:\s*/, '');
      if (facts) title += ': ' + facts;
    }
    return { title: title, objective: level.objective || '', hint: level.hint || '' };
  }

  function headerText(level) {
    if (!level) return '';
    if (level.chapter === 'challenge') return 'Challenge ' + level.seed + ' (seed ' + level.seed + ')';
    return 'Level ' + level.id + ': ' + level.name;
  }

  // The rows the coach diff shows: changed lines plus `context` unchanged lines on each side.
  // Runs of other unchanged lines become one { gap: true, count } row.
  function diffWindow(rows, context) {
    var list = Array.isArray(rows) ? rows : [];
    var c = typeof context === 'number' && context >= 0 ? Math.floor(context) : 1;
    var keep = list.map(function () { return false; });
    list.forEach(function (r, i) {
      if (!r.changed) return;
      for (var k = Math.max(0, i - c); k <= Math.min(list.length - 1, i + c); k++) keep[k] = true;
    });
    var out = [], gap = 0;
    list.forEach(function (r, i) {
      if (keep[i]) {
        if (gap) { out.push({ gap: true, count: gap }); gap = 0; }
        out.push(r);
      } else gap++;
    });
    if (gap) out.push({ gap: true, count: gap });
    return out;
  }

  // ---- status line (R15.2) ----------------------------------------------
  // The one line under the arena: time, one state word, and slips so far in this run.
  // phase: 'ready' (before a run), 'running', or 'ended'.
  // rootType (optional): the root cause type from explain(). When given, a failed run's word
  // names that cause, so the status line and DIAGNOSIS never disagree (for example a stall that
  // later drained the battery reads STALLED, not OUT OF BATTERY).
  var ROOT_WORD = { stall: 'STALLED', slip: 'SLIPPING', battery_flat: 'OUT OF BATTERY', timeout: 'TIMEOUT', bump_timeout: 'STOPPED', program_ended: 'STOPPED' };
  function statusStrip(state, events, result, phase, stallTime, rootType) {
    var st = state || {};
    var evs = Array.isArray(events) ? events : [];
    var slips = 0, stalled = false;
    for (var i = 0; i < evs.length; i++) {
      if (!evs[i]) continue;
      if (evs[i].type === 'slip') slips++;
      if (evs[i].type === 'stall') stalled = true;
    }
    var word;
    if (phase === 'ready') word = 'READY';
    else if (phase === 'running') {
      word = (st.stallTime || 0) >= (stallTime || 0.5) ? 'STALLED' : (st.slipL || st.slipR) ? 'SLIPPING' : 'RUNNING';
    } else {
      var r = (result && result.reason) || '';
      word = result && result.status === 'pass' ? 'GOAL'
        : ROOT_WORD[rootType] ? ROOT_WORD[rootType]
        : r === 'battery_flat' ? 'OUT OF BATTERY'
        : r === 'timeout' ? 'TIMEOUT'
        : stalled ? 'STALLED' : 'STOPPED';
    }
    var t = typeof st.t === 'number' && isFinite(st.t) ? st.t : 0;
    return { word: word, slips: slips, text: 't ' + t.toFixed(1) + ' s  |  ' + word + '  |  slips so far: ' + slips };
  }

  // The one guide line above the editor (R15.9). phase: 'ready', 'running', 'fail', 'pass',
  // 'fix' (a suggested fix is on screen) or 'applied' (the fix is in the editor, not yet run).
  var GUIDE = {
    ready: 'Write a program, then press RUN',
    running: 'Running...',
    fail: 'It failed. See DIAGNOSIS, or try SUGGEST A FIX',
    pass: 'Passed. Try the next level or export the code',
    fix: 'Check the dashed path, then press APPLY FIX.',
    applied: 'Fix applied. Press RUN.'
  };
  function guideText(phase) { return GUIDE[phase] || GUIDE.ready; }

  // ---- Watch demo: the tour script, as data ------------------------------
  // Each step runs one existing UI action, shows its caption in the guide line, optionally waits
  // for the run or the coach to finish, then holds for `hold` ms. The tour runs at 4x speed.
  var TOUR_SPEED = 4;
  var TOUR_WAIT_LIMIT_MS = 20000;      // the coach wait; a run waits for its own time at 4x plus 5 s
  var TOUR_TARGET_MS = 40000;          // the tour aims to finish within about this
  var TOUR_COACH_BUDGET_MS = 3000;     // planning allowance for the coach search
  var TOUR_ACTIONS = ['load', 'run', 'diagnosis', 'cause', 'suggest', 'apply', 'pass', 'end'];
  var TOUR_CAPTIONS = {
    run: 'RUN: watch the robot drive',
    runInstant: 'RUN, shown at once to keep the demo short',
    diagnosis: 'It fails. DIAGNOSIS says why',
    cause: 'A cause marks where it happened on the map',
    suggest: 'SUGGEST A FIX tries small changes',
    apply: 'The dashed path passes, so APPLY FIX',
    again: 'RUN again',
    pass: 'It passes: TELEMETRY shows speed, current and battery',
    end: 'Fixed. Try the next level.',
    starterPasses: 'This starter already passes, so here is the level\'s own solution',
    noFix: 'The coach found no small fix, so here is the level\'s own solution',
    endReference: 'That is a working program. Try the next level.'
  };
  // Upper estimate of the tour length in ms: every hold, plus each animated run at TOUR_SPEED and
  // a budget for the coach. runSeconds: simulated seconds of the runs, in order. Runs shown at once
  // (instant) take no time.
  function tourEstimate(steps, runSeconds, coachMs) {
    var list = Array.isArray(steps) ? steps : [], runs = Array.isArray(runSeconds) ? runSeconds.slice() : [];
    var ms = 0;
    list.forEach(function (s) {
      ms += Math.max(0, Number(s && s.hold) || 0);
      if (s && s.wait === 'run') { var t = Number(runs.shift()) || 0; if (!s.instant) ms += 1000 * t / TOUR_SPEED + 300; }
      if (s && s.wait === 'coach') ms += Number(coachMs) || 0;
    });
    return ms;
  }

  // The Watch demo script for one level (final polish B1). The tour always stays on this level.
  // level: the built level (a challenge with seed and chapter); layouts: its layouts (or [level]).
  // Returns { mode, steps, fallback, estimateMs, runSeconds }:
  // - mode 'fix': load the starter (it fails), RUN, DIAGNOSIS, mark the first cause, SUGGEST A FIX,
  //   APPLY FIX, RUN, the pass. `fallback` holds the steps to use if the coach finds no fix.
  // - mode 'reference': the starter does not fail, so the level's reference program is run instead.
  // Nothing is faked: every result comes from running the real simulation in the page.
  function tourScript(level, layouts, mods) {
    var m = mods || starterMods();
    var list = Array.isArray(layouts) && layouts.length ? layouts : [level];
    var starter = starterProgram(level);
    var reference = level && typeof level.reference === 'string' ? level.reference : '';
    var simOf = function (text) {
      var p = m.lang.parse(text);
      return p.ok ? list.map(function (l) { return m.sim.runToEnd(l, p.program); }) : null;
    };
    var starterRuns = simOf(starter), refRuns = simOf(reference);
    var maxT = function (runs) { return runs ? Math.max.apply(null, runs.map(function (r) { return r.state.t; })) : 0; };
    var starterFails = !!starterRuns && starterRuns.some(function (r) { return r.result.status !== 'pass'; });
    var goal = objectiveView(level).objective;
    var refSteps = function (why) {
      return [
        { action: 'load', text: reference, caption: why, hold: 2200 },
        { action: 'run', caption: TOUR_CAPTIONS.run, wait: 'run', hold: 400 },
        { action: 'pass', caption: TOUR_CAPTIONS.pass, hold: 2000 },
        { action: 'end', caption: TOUR_CAPTIONS.endReference, hold: 2400 }
      ];
    };
    // The first run animates on the visible layout (A); the fixed run is estimated by the reference.
    var t1 = starterRuns ? starterRuns[0].state.t : 0, t2 = maxT(refRuns);
    var steps = [
      { action: 'load', text: starter, caption: 'Starter with a small bug. Goal: ' + goal, hold: 2400 },
      { action: 'run', caption: TOUR_CAPTIONS.run, wait: 'run', hold: 400 },
      { action: 'diagnosis', caption: TOUR_CAPTIONS.diagnosis, hold: 1800 },
      { action: 'cause', caption: TOUR_CAPTIONS.cause, hold: 1800 },
      { action: 'suggest', caption: TOUR_CAPTIONS.suggest, wait: 'coach', hold: 2000 },
      { action: 'apply', caption: TOUR_CAPTIONS.apply, hold: 1600 },
      { action: 'run', caption: TOUR_CAPTIONS.again, wait: 'run', hold: 400 },
      { action: 'pass', caption: TOUR_CAPTIONS.pass, hold: 2000 },
      { action: 'end', caption: TOUR_CAPTIONS.end, hold: 2400 }
    ];
    if (!starterFails) {
      var only = refSteps(TOUR_CAPTIONS.starterPasses);
      return { mode: 'reference', steps: only, fallback: null, runSeconds: [t2], estimateMs: tourEstimate(only, [t2], 0) };
    }
    // On long levels the first RUN is shown at once (and the caption says so), to stay near 40 s.
    if (tourEstimate(steps, [t1, t2], TOUR_COACH_BUDGET_MS) > TOUR_TARGET_MS) {
      steps[1] = { action: 'run', caption: TOUR_CAPTIONS.runInstant, wait: 'run', instant: true, hold: 1200 };
    }
    return {
      mode: 'fix', steps: steps, fallback: refSteps(TOUR_CAPTIONS.noFix), runSeconds: [t1, t2],
      estimateMs: tourEstimate(steps, [t1, t2], TOUR_COACH_BUDGET_MS)
    };
  }
  // The store the tour uses: reads go through, writes do nothing, so the tour never writes to
  // browser storage.
  function readOnlyStore(store) {
    var s = store || {};
    var get = function (name) { return function (k) { return typeof s[name] === 'function' ? s[name](k) : null; }; };
    return {
      getProgram: get('getProgram'), getLastLevel: get('getLastLevel'),
      getPassed: function () { return typeof s.getPassed === 'function' ? s.getPassed() : []; },
      getSeen: function () { return typeof s.getSeen === 'function' ? s.getSeen() : []; },
      setProgram: function () { return false; }, setLastLevel: function () { return false; },
      addPassed: function () { return false; }, addSeen: function () { return false; }
    };
  }

  // ---- recording a run (pure; shared by the live run, Run instantly and replays) ----------
  // Advances a sim by one step and records what the arena and graph draw into rec
  // ({ sim, tel, stepIndex, trail, skids, slipSeen, track }). C is the sim's constants.
  function recordStep(rec, C) {
    var sim = rec.sim;
    sim.step();
    rec.stepIndex++;
    rec.tel.record(sim.state, rec.stepIndex);
    var st = sim.state;
    if (rec.stepIndex % 3 === 0) {
      rec.trail.push({ x: st.x, y: st.y, t: st.t, v: st.v });   // v: the trail is brighter where it was faster (R17.7)
      if (rec.trail.length > 900) rec.trail.shift();
      // The whole run, kept for cause markers and the suggested-path ghost (R15.11).
      if (rec.track) rec.track.push({ x: st.x, y: st.y, t: st.t });
    }
    var slips = [st.slipL, st.slipR];
    for (var i = 0; i < 2; i++) {
      if (!slips[i]) continue;
      rec.slipSeen[i] = st.t;
      var side = i === 0 ? 1 : -1;
      rec.skids.push({
        x: st.x - Math.sin(st.theta) * side * C.TRACK / 2,
        y: st.y + Math.cos(st.theta) * side * C.TRACK / 2,
        theta: st.theta, t: st.t
      });
      if (rec.skids.length > 600) rec.skids.shift();
    }
  }

  // Records a whole run the way the UI does. stepsPerFrame(frameIndex) says how many steps one
  // animation frame runs (the live run, from framePlan); without it every step runs at once
  // (Run instantly). Returns the record.
  function recordRun(level, program, stepsPerFrame, mods) {
    var m = mods || (typeof module !== 'undefined' ? { sim: require('./sim.js'), telemetry: require('./telemetry.js') } : root.LFR);
    var C = m.sim.C;
    var rec = {
      sim: m.sim.createSim(level, program), tel: m.telemetry.createTelemetry(),
      stepIndex: 0, trail: [], skids: [], slipSeen: [-1e9, -1e9], track: []
    };
    rec.tel.record(rec.sim.state, 0);
    rec.track.push({ x: rec.sim.state.x, y: rec.sim.state.y, t: 0 });
    var guard = Math.ceil(((level && level.timeLimit) || 60) / C.DT) + 240;
    for (var frame = 0; rec.stepIndex < guard && rec.sim.result.status === 'running'; frame++) {
      var n = typeof stepsPerFrame === 'function' ? stepsPerFrame(frame) : guard;
      for (var i = 0; i < n && rec.stepIndex < guard && rec.sim.result.status === 'running'; i++) recordStep(rec, C);
      if (frame > 1e6) break;
    }
    return rec;
  }

  // What a finished run shows: result, time, charge used, events, and how much was drawn.
  function runSummary(rec) {
    var s = rec && rec.sim;
    if (!s) return null;
    return {
      status: s.result.status, reason: s.result.reason, t: s.state.t, used: s.capacity - s.state.charge,
      events: JSON.stringify(s.events), trail: rec.trail.length, track: rec.track.length,
      skids: rec.skids.length, samples: rec.tel.samples.length, steps: rec.stepIndex
    };
  }

  // Which right-hand tab to show (R15.8): TELEMETRY while running; DIAGNOSIS when a run ends, which
  // shows WHY DID IT FAIL? on a failure and the RESULT banner with Next level on a pass (final polish
  // B2: the Next level button must be visible after a pass); before a run whatever tab is selected.
  function tabForState(phase, current) {
    if (phase === 'running') return 'telemetry';
    if (phase === 'fail' || phase === 'pass') return 'diagnosis';
    return current === 'telemetry' ? 'telemetry' : 'diagnosis';
  }

  // Where the robot was at time t, from trail points { x, y, t } in time order. Linear between
  // the two points around t, clamped to the first and last point; null for an empty trail.
  function positionAt(trail, t) {
    if (!Array.isArray(trail)) return null;
    var pts = trail.filter(function (p) {
      return p && isFinite(p.x) && isFinite(p.y) && isFinite(p.t);
    });
    if (!pts.length) return null;
    var tt = Number(t);
    if (!isFinite(tt) || tt <= pts[0].t) return { x: pts[0].x, y: pts[0].y, t: pts[0].t };
    var last = pts[pts.length - 1];
    if (tt >= last.t) return { x: last.x, y: last.y, t: last.t };
    var lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (pts[mid].t <= tt) lo = mid; else hi = mid; }
    var a = pts[lo], b = pts[hi];
    var k = b.t > a.t ? (tt - a.t) / (b.t - a.t) : 0;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, t: tt };
  }

  // The numbers behind a slip cause: the largest force the wheels asked for and the grip limit
  // at that moment, from the same peak slip event the explanation quotes. null without slips.
  function slipBar(events, fmt) {
    var f = typeof fmt === 'function' ? fmt : function (x, d) { return Number(x || 0).toFixed(d); };
    var peak = null;
    (Array.isArray(events) ? events : []).forEach(function (e) {
      if (e && e.type === 'slip' && isFinite(e.peak) && isFinite(e.limit) && (!peak || e.peak > peak.peak)) peak = e;
    });
    if (!peak) return null;
    var asked = Number(peak.peak), limit = Number(peak.limit);
    var scale = Math.max(asked, limit) || 1;
    return {
      asked: asked, limit: limit,
      askedPct: Math.round(100 * asked / scale), limitPct: Math.round(100 * limit / scale),
      text: 'asked for ' + f(asked, 2) + ' N, grip limit ' + f(limit, 2) + ' N'
    };
  }

  // The slip cause as DIAGNOSIS shows it: the force numbers move to the bar caption under it, so
  // each number is shown once (final polish item 7). Other text is returned unchanged.
  function slipCauseText(text) {
    return String(text === undefined || text === null ? '' : text).replace(
      /They asked the floor for up to [\d.]+ N, but the grip limit was [\d.]+ N \(friction ([\d.]+)\)\./,
      'They asked the floor for more force than its grip allows (friction $1).');
  }

  // Export code is enabled exactly when the editor program parses (R15.6), also while running.
  function exportState(text, langApi) {
    var lg = langApi || (typeof module !== 'undefined' ? require('./lang.js') : root.LFR.lang);
    var ok = false;
    try { ok = lg.parse(String(text === undefined || text === null ? '' : text)).ok === true; } catch (e) { ok = false; }
    return { enabled: ok, title: ok ? 'Turn this program into microcontroller code' : 'Fix the program first: it must run before it can be exported' };
  }

  // The detail line in the TELEMETRY tab: speed, current, sensor distance, power and the bumper (R9.8).
  function telemetryDetail(state, fmt) {
    var st = state || {}, f = typeof fmt === 'function' ? fmt : function (x, d) { return Number(x || 0).toFixed(d); };
    var num = function (x) { return typeof x === 'number' && isFinite(x) ? x : 0; };
    var power = typeof st.power === 'number' && isFinite(st.power) ? st.power : 1;
    return 'speed ' + f(Math.abs(num(st.v)), 2) + ' m/s   current ' + f(num(st.current), 2) + ' A\n' +
      'sensor ' + f(num(st.sensor) * 100, 0) + ' cm   power ' + f(power * 100, 0) + '%' + (st.bumper ? '   BUMPER PRESSED' : '');
  }

  // The level after this one (final polish B2): levels 1 to 9 in order, then Challenge seed 1; on a
  // challenge seed the next seed; null after seed 150 (the last level, so no button).
  function nextLevelKey(level) {
    if (!level) return null;
    if (level.chapter === 'challenge') {
      var s = Number(level.seed);
      return isFinite(s) && s >= 1 && s < 150 ? { kind: 'challenge', seed: Math.floor(s) + 1 } : null;
    }
    var id = Number(level.id);
    if (!isFinite(id) || id < 1) return null;
    return id < 9 ? { kind: 'level', id: id + 1 } : { kind: 'challenge', seed: 1 };
  }
  // The button text for a next-level key, for example 'Next level: Level 2: Staircase'.
  function nextLevelLabel(key, levelsApi) {
    if (!key) return '';
    if (key.kind === 'challenge') return 'Next level: Challenge ' + key.seed;
    var lv = levelsApi || starterMods().levels;
    var def = lv.getLevel(key.id);
    return 'Next level: Level ' + key.id + (def && def.name ? ': ' + def.name : '');
  }

  // The coach progress bar (B4): changes tried out of the search cap, as text and as a bar.
  function coachProgressView(progress) {
    var p = progress || {};
    var cap = typeof p.cap === 'number' && p.cap > 0 ? p.cap : 1;
    var tried = typeof p.tried === 'number' && p.tried > 0 ? Math.min(p.tried, cap) : 0;
    return { value: tried, max: cap, pct: Math.round(100 * tried / cap), text: 'Trying changes... ' + tried + ' / ' + cap };
  }

  // Legend word for the level's slippery floor: 'ice' (grip below 0.2), 'slick floor', or null
  // when the level has none, so the legend never names a floor the arena does not draw.
  function floorLegend(level) {
    if (!level || !Array.isArray(level.slick) || level.slick.length === 0) return null;
    return typeof level.slickMu === 'number' && level.slickMu < 0.2 ? 'ice' : 'slick floor';
  }

  // ---- UX helpers (pure) -------------------------------------------------

  // Storage key for a built level: '1' to '9', or 'c75' for a challenge seed.
  function levelKeyString(level) {
    if (!level) return '1';
    return level.chapter === 'challenge' ? 'c' + level.seed : String(level.id);
  }

  // Comment lines of at most COMMENT_MAX characters ("; " included), split at spaces, so starter
  // comments fit the editor at 1366x768 without being cut off (final polish item 5).
  var COMMENT_MAX = 36;
  function wrapComment(text, max) {
    var limit = Math.max(8, max || COMMENT_MAX) - 2;
    var words = String(text === undefined || text === null ? '' : text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      while (w.length > limit) {                 // a word longer than a line is split
        if (cur) { lines.push(cur); cur = ''; }
        lines.push(w.slice(0, limit));
        w = w.slice(limit);
      }
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= limit) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    });
    if (cur || !lines.length) lines.push(cur);
    return lines.map(function (l) { return ('; ' + l).replace(/\s+$/, ''); });
  }

  // Starter text for a level: a comment block (the bug note, the title, the goal) and the
  // reference program with one number made smaller, so the first run fails.
  function starterProgram(level) {
    if (!level) return EXAMPLE_PROGRAM;
    var v = objectiveView(level);
    var body = buggyStarter(level);
    var head = ['; starter: has a small bug'].concat(wrapComment(v.title), wrapComment('Goal: ' + v.objective));
    return head.join('\n') + '\n' + (body ? body + '\n' : '');
  }

  // The level's reference program with the number of its last numeric command reduced, so the
  // first Run fails (R15.5). Distances and waits are halved, turns lose 45 degrees; if that still
  // passes every layout, a quarter is tried, then 1. Returns '' if no reduction fails.
  function buggyStarter(level) {
    try {
      var ref = level && typeof level.reference === 'string' ? level.reference : '';
      var re = /\b(forward|back|left|right|wait)\s+(\d+(?:\.\d+)?)/g, m, cmds = [];
      while ((m = re.exec(ref))) cmds.push({ index: m.index, cmd: m[1], num: Number(m[2]), len: m[0].length });
      var mods = starterMods();
      var layouts = level.chapter !== 'challenge' && mods.levels.getLayouts
        ? mods.levels.getLayouts(level.id) : [level];
      if (!layouts || !layouts.length) layouts = [level];
      // The last numeric command first. On a few generated levels the robot already reaches the
      // goal before that command runs, so then the command before it is tried, and so on.
      for (var c = cmds.length - 1; c >= 0; c--) {
        var last = cmds[c];
        var turn = last.cmd === 'left' || last.cmd === 'right';
        var tries = turn
          ? [last.num - 45, Math.round(last.num / 4), 1]
          : [Math.round(last.num / 2), Math.round(last.num / 4), 1];
        for (var i = 0; i < tries.length; i++) {
          var n = Math.max(1, tries[i]);
          if (n >= last.num) continue;
          var text = ref.slice(0, last.index) + last.cmd + ' ' + n + ref.slice(last.index + last.len);
          var parsed = mods.lang.parse(text);
          if (!parsed.ok) continue;
          var allPass = layouts.every(function (l) { return mods.sim.runToEnd(l, parsed.program).result.status === 'pass'; });
          if (!allPass) return text;
        }
      }
    } catch (e) { /* fall through */ }
    return '';
  }
  function starterMods() {
    if (typeof module !== 'undefined') return { lang: require('./lang.js'), sim: require('./sim.js'), levels: require('./levels.js') };
    return { lang: root.LFR.lang, sim: root.LFR.sim, levels: root.LFR.levels };
  }

  // A small wrapper around localStorage. Every access is inside try/catch: storage can be
  // missing, blocked (privacy settings, file:// in some browsers) or full, and the page must
  // keep working. getStorage is a function because even reading window.localStorage can throw.
  var STORE_PREFIX = 'lfr.';
  function createStore(getStorage) {
    function s() { try { return getStorage(); } catch (e) { return null; } }
    function get(k) { try { var st = s(); return st ? st.getItem(STORE_PREFIX + k) : null; } catch (e) { return null; } }
    function set(k, v) { try { var st = s(); if (st) st.setItem(STORE_PREFIX + k, v); return !!st; } catch (e) { return false; } }
    return {
      getProgram: function (key) { return get('program.' + key); },
      setProgram: function (key, text) { return set('program.' + key, String(text)); },
      getLastLevel: function () { return get('lastLevel'); },
      setLastLevel: function (key) { return set('lastLevel', String(key)); },
      // Progress marks (final polish B3): the keys of levels passed, as a JSON list.
      getPassed: function () { return parsePassed(get('passed')); },
      addPassed: function (key) {
        var k = String(key), list = parsePassed(get('passed'));
        if (list.indexOf(k) >= 0) return true;
        return set('passed', JSON.stringify(list.concat([k])));
      },
      // Component cards seen (R17.5): a JSON list of mechanic ids.
      getSeen: function () { return parseSeen(get('seen')); },
      addSeen: function (id) {
        var k = String(id), list = parseSeen(get('seen'));
        if (list.indexOf(k) >= 0) return true;
        return set('seen', JSON.stringify(list.concat([k])));
      }
    };
  }

  // The stored list of passed level keys: only well-formed keys ('1' to '9', 'c1' to 'c150'), each
  // once. Anything else (missing, corrupt JSON, wrong types, a huge value) gives an empty or cleaned list.
  function parsePassed(raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return [];
    var v;
    try { v = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (k) {
      if (typeof k === 'string' && /^([1-9]|c([1-9]\d?|1[0-4]\d|150))$/.test(k) && out.indexOf(k) < 0) out.push(k);
    });
    return out;
  }

  // A picker label with its progress mark: '1. First Steps' or '1. First Steps \u2713 passed'.
  function progressLabel(label, passed) { return String(label) + (passed ? ' \u2713 passed' : ''); }
  // The closed level picker is as wide as its selected label (monospace, so 1ch per character), plus
  // room for padding, borders and the arrow, so a "\u2713 passed" mark is never clipped.
  function pickerWidth(label) { return 'calc(' + String(label).length + 'ch + 34px)'; }

  // What the seed field means, and a message when the typed value had to be changed.
  function seedInput(raw) {
    var text = String(raw === undefined || raw === null ? '' : raw).trim();
    var n = Number(text);
    var valid = text !== '' && /^\d+$/.test(text) && n >= 1 && n <= 150;
    var seed = Math.round(n);
    if (!isFinite(seed) || text === '') seed = 1;
    seed = Math.max(1, Math.min(150, seed));
    return { seed: seed, message: valid ? '' : 'Seeds go from 1 to 150, so this is seed ' + seed + '.' };
  }

  // Status line for a program that does not parse.
  function parseErrorStatus(errors) {
    var e = errors && errors[0];
    if (e && e.line === 0 && /^Nothing to run/.test(e.message)) {
      return { kind: 'fail', text: 'NOTHING TO RUN. Type a command, for example forward 50.' };
    }
    return { kind: 'fail', text: 'PROGRAM ERROR. Fix the line shown on the left.' };
  }

  // Which jump-to button matches the current level: same chapter, or the same challenge seed.
  function jumpActiveIndex(list, level) {
    if (!level || !Array.isArray(list)) return -1;
    for (var i = 0; i < list.length; i++) {
      var m = list[i].match || {};
      if (level.chapter === 'challenge' ? m.seed === level.seed : m.chapter === level.chapter) return i;
    }
    return -1;
  }

  // One short sentence that explains layouts, for levels that have several. It goes inside the hint
  // (final polish item 6), so the layouts are otherwise named only by the chips.
  function layoutNote(level) {
    var n = level && level.layoutCount > 1 ? level.layoutCount : 0;
    if (!n) return '';
    var names = [];
    for (var i = 0; i < n; i++) names.push(String.fromCharCode(65 + i));
    return n + ' layouts (' + names.join(', ') + '): your program must pass all of them.';
  }

  // The hint text: the level's hint, plus the layout sentence on multi-layout levels.
  function hintText(level) {
    var hint = level && typeof level.hint === 'string' ? level.hint : '';
    var note = layoutNote(level);
    return note ? (hint ? hint + ' ' : '') + note.charAt(0).toUpperCase() + note.slice(1) : hint;
  }

  // ---- chapter themes, component cards and arena polish (R17, pure) -------
  // Each chapter's accent (7:1 or better as text on the panel background, checked by a test).
  var CHAPTER_THEMES = {
    basics: { id: 'basics', name: 'Basics', accent: '#33ff66' },
    grip: { id: 'grip', name: 'Grip and Power', accent: '#5ce1ff' },
    bumpers: { id: 'bumpers', name: 'Bumpers', accent: '#ffb000' },
    challenge: { id: 'challenge', name: 'Challenge', accent: '#d9a0ff' }
  };
  function chapterTheme(level) {
    if (level && level.chapter === 'challenge') return CHAPTER_THEMES.challenge;
    var ch = level ? level.chapter : 1;
    return ch === 2 ? CHAPTER_THEMES.grip : ch === 3 ? CHAPTER_THEMES.bumpers : CHAPTER_THEMES.basics;
  }
  // How many of the 9 handpicked levels are in the passed list.
  function passedCount(passed) {
    var list = Array.isArray(passed) ? passed : [];
    var n = 0;
    for (var i = 1; i <= 9; i++) if (list.indexOf(String(i)) >= 0) n++;
    return n;
  }
  function passedText(n) { return 'Levels passed ' + n + '/9'; }

  // The mechanics a component card introduces, in order. Every example line parses (tested).
  var MECHANICS = [
    { id: 'motors', name: 'Motors and battery', title: 'MOTORS AND BATTERY',
      sentence: 'Motors lose torque as they speed up, a stalled motor draws its maximum current, and the battery sags under load and runs flat.',
      example: 'forward 100' },
    { id: 'ice', name: 'Ice patches', title: 'ICE PATCHES',
      sentence: 'Ice grips the wheels weakly, so wheels driven too hard spin and the robot slides instead of going where the program expects.',
      example: 'power 60' },
    { id: 'power', name: 'The power command', title: 'THE POWER COMMAND',
      sentence: 'power N drives at N percent from that line on (10 to 100), and lower power asks the floor for less force, so the wheels keep their grip.',
      example: 'power 70' },
    { id: 'wall-ahead', name: 'The wall-ahead sensor', title: 'THE WALL-AHEAD SENSOR',
      sentence: 'The distance sensor looks straight ahead, and if wall-ahead runs its block only when a wall is less than 35 cm away.',
      example: 'if wall-ahead [ left 90 ]' },
    { id: 'bumper', name: 'The bumper', title: 'THE BUMPER',
      sentence: 'The front bumper closes when the robot touches a wall, so until-bump can drive forward without knowing how far the wall is.',
      example: 'until-bump' },
    { id: 'layouts', name: 'Layouts A, B and C', title: 'LAYOUTS A, B AND C',
      sentence: 'This level comes in three layouts with different lengths, and the program must pass all of them, so a measured distance is not enough.',
      example: 'back 15' },
    { id: 'challenge', name: 'Generated levels', title: 'GENERATED CHALLENGE LEVELS',
      sentence: 'Challenge levels are made from a seed from 1 to 150, each built together with a solution along the same path, so every seed can be solved.',
      example: 'forward 50' }
  ];
  var MECHANIC_IDS = MECHANICS.map(function (m) { return m.id; });
  function mechanicById(id) {
    for (var i = 0; i < MECHANICS.length; i++) if (MECHANICS[i].id === id) return MECHANICS[i];
    return null;
  }
  // What a level uses, read from its map and its reference program, in MECHANICS order.
  function mechanicsOf(level, layouts) {
    if (!level) return [];
    var ref = String(level.reference || '').replace(/;[^\n]*/g, '').toLowerCase();
    var multi = (Array.isArray(layouts) && layouts.length > 1) || level.layoutCount > 1;
    var icy = floorLegend(level) === 'ice' || (Array.isArray(layouts) && layouts.some(function (l) { return floorLegend(l) === 'ice'; }));
    var has = {
      motors: true,
      ice: icy,
      power: /(^|\s)power\s/.test(ref),
      'wall-ahead': /wall-ahead/.test(ref),
      bumper: /until-bump|(^|\s)bumped(\s|$)/.test(ref),
      layouts: multi,
      challenge: level.chapter === 'challenge'
    };
    return MECHANIC_IDS.filter(function (id) { return has[id]; });
  }
  // The mechanics a level introduces: what it uses that no earlier handpicked level used. A challenge
  // seed introduces "challenge". levels: { getLevel, getLayouts }.
  function newMechanics(level, layouts, levels) {
    if (!level) return [];
    if (level.chapter === 'challenge') return ['challenge'];
    var before = {};
    for (var id = 1; id < level.id; id++) {
      var l = levels.getLevel(id);
      mechanicsOf(l, levels.getLayouts(id)).forEach(function (m) { before[m] = true; });
    }
    return mechanicsOf(level, layouts).filter(function (m) { return !before[m]; });
  }
  function introQueue(newOnes, seen) {
    var s = Array.isArray(seen) ? seen : [];
    return (Array.isArray(newOnes) ? newOnes : []).filter(function (m) { return s.indexOf(m) < 0; });
  }
  // The stored list of seen cards: known ids only, each once; anything else gives an empty or cleaned list.
  function parseSeen(raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return [];
    var v;
    try { v = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(v)) return [];
    var out = [];
    v.forEach(function (k) { if (typeof k === 'string' && MECHANIC_IDS.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function bannerText(id) { var m = mechanicById(id); return m ? 'New: ' + m.name : ''; }
  // "Try this line": the program with the line added at the end, on a line of its own.
  function appendLine(text, line) {
    var t = typeof text === 'string' ? text : '';
    var l = String(line);
    if (t === '' || /\n$/.test(t)) return t + l;
    return t + '\n' + l;
  }

  // Arena decoration: one small shape per chapter, never diagonal hatching (that is ice and slick floor)
  // and never a short bar (that is the skid-mark swatch). Bumpers get small caution triangles.
  function marginPattern(themeId) {
    return { basics: 'dots', grip: 'plus', bumpers: 'triangles', challenge: 'rings' }[themeId] || 'dots';
  }
  // Centres for the margin pattern: a grid of step px over the canvas, keeping only points whose whole
  // mark (radius r) stays at least gap px outside the maze rectangle. rect: { x, y, w, h } in CSS px.
  function marginPoints(canvasW, canvasH, rect, step, r, gap) {
    var out = [];
    var s = step > 0 ? step : 18, rad = r || 0, g = gap || 0;
    for (var y = s / 2; y < canvasH; y += s) {
      for (var x = s / 2; x < canvasW; x += s) {
        var outside = x + rad + g < rect.x || x - rad - g > rect.x + rect.w || y + rad + g < rect.y || y - rad - g > rect.y + rect.h;
        if (outside && x - rad >= 0 && y - rad >= 0 && x + rad <= canvasW && y + rad <= canvasH) out.push({ x: x, y: y });
      }
    }
    return out;
  }
  // The shell glow follows the battery: bright when full, faint when nearly flat.
  function shellGlow(chargeFraction) {
    var f = Math.max(0, Math.min(1, Number(chargeFraction) || 0));
    return { blur: 2 + 12 * f, alpha: 0.25 + 0.75 * f };
  }
  // Trail brightness follows speed: faster segments are brighter.
  function trailAlpha(speed, maxSpeed) {
    var f = maxSpeed > 0 ? Math.max(0, Math.min(1, Math.abs(Number(speed) || 0) / maxSpeed)) : 0;
    return 0.2 + 0.8 * f;
  }
  // Pass celebration: fixed directions, speeds and sizes from a seeded generator (no Math.random).
  var BURST_MS = 1200;
  function burstParticles(seed, n) {
    var a = (seed >>> 0) || 1, out = [];
    var rnd = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (var i = 0; i < n; i++) out.push({ angle: (i + rnd()) / n * Math.PI * 2, speed: 0.4 + 0.6 * rnd(), size: 1.5 + 2 * rnd() });
    return out;
  }
  // Where the burst is at elapsed ms: distance as a fraction of its reach, and its opacity. Still under
  // reduced motion (a fixed frame), and over after BURST_MS.
  function burstState(elapsedMs, reduced) {
    if (reduced) return { on: true, reach: 0.7, alpha: 0.8 };
    if (!(elapsedMs >= 0) || elapsedMs > BURST_MS) return { on: false, reach: 0, alpha: 0 };
    var f = elapsedMs / BURST_MS;
    return { on: true, reach: 1 - Math.pow(1 - f, 2), alpha: 1 - f };
  }

  var ARENA_PAD = 14;        // CSS px between the canvas edge and the level drawing
  var ARENA_MIN_H = 270;   // low enough that level 7's layout chips fit at 1366x768

  // Canvas height for the arena: tall enough to draw the level at the full column width,
  // but no taller (that would only add empty bands) and no taller than the space available.
  function arenaHeight(canvasW, levelW, levelH, availH) {
    var s = (canvasW - 2 * ARENA_PAD) / levelW;
    var needed = Math.ceil(levelH * s + 2 * ARENA_PAD);
    var room = typeof availH === 'number' && isFinite(availH) ? availH : needed;
    return Math.max(ARENA_MIN_H, Math.min(needed, Math.floor(room)));
  }

  var api = {
    EXAMPLE_PROGRAM: EXAMPLE_PROGRAM,
    SPEEDS: SPEEDS,
    ARENA_PAD: ARENA_PAD,
    ARENA_MIN_H: ARENA_MIN_H,
    framePlan: framePlan,
    fitTransform: fitTransform,
    statusLine: statusLine,
    resultView: resultView,
    levelOptions: levelOptions,
    combineLayouts: combineLayouts,
    layoutToShow: layoutToShow,
    parseLevelKey: parseLevelKey,
    headerText: headerText,
    objectiveView: objectiveView,
    exportView: exportView,
    shortcutList: shortcutList,
    levelKeyString: levelKeyString,
    statusStrip: statusStrip,
    floorLegend: floorLegend,
    coachProgressView: coachProgressView,
    parsePassed: parsePassed,
    progressLabel: progressLabel,
    pickerWidth: pickerWidth,
    CHAPTER_THEMES: CHAPTER_THEMES,
    chapterTheme: chapterTheme,
    passedCount: passedCount,
    passedText: passedText,
    MECHANICS: MECHANICS,
    mechanicsOf: mechanicsOf,
    newMechanics: newMechanics,
    introQueue: introQueue,
    parseSeen: parseSeen,
    bannerText: bannerText,
    appendLine: appendLine,
    marginPattern: marginPattern,
    marginPoints: marginPoints,
    shellGlow: shellGlow,
    trailAlpha: trailAlpha,
    BURST_MS: BURST_MS,
    burstParticles: burstParticles,
    burstState: burstState,
    nextLevelKey: nextLevelKey,
    nextLevelLabel: nextLevelLabel,
    recordStep: recordStep,
    recordRun: recordRun,
    runSummary: runSummary,
    exportState: exportState,
    telemetryDetail: telemetryDetail,
    tourScript: tourScript,
    TOUR_CAPTIONS: TOUR_CAPTIONS,
    TOUR_TARGET_MS: TOUR_TARGET_MS,
    TOUR_ACTIONS: TOUR_ACTIONS,
    TOUR_SPEED: TOUR_SPEED,
    TOUR_WAIT_LIMIT_MS: TOUR_WAIT_LIMIT_MS,
    tourEstimate: tourEstimate,
    readOnlyStore: readOnlyStore,
    slipCauseText: slipCauseText,
    wrapComment: wrapComment,
    COMMENT_MAX: COMMENT_MAX,
    positionAt: positionAt,
    slipBar: slipBar,
    guideText: guideText,
    tabForState: tabForState,
    buggyStarter: buggyStarter,
    starterProgram: starterProgram,
    createStore: createStore,
    seedInput: seedInput,
    parseErrorStatus: parseErrorStatus,
    jumpActiveIndex: jumpActiveIndex,
    layoutNote: layoutNote,
    hintText: hintText,
    CHALLENGE_VALUE: CHALLENGE_VALUE,
    arenaHeight: arenaHeight,
    lineDiff: lineDiff,
    diffWindow: diffWindow,
    COACH_FRAME_MS: 12
  };

  if (typeof module !== 'undefined') {
    module.exports = api;
    return;
  }
  root.LFR = root.LFR || {};
  root.LFR.ui = api;
  if (typeof document === 'undefined') return;

  // ===================================================================
  // Browser only below this line.
  // ===================================================================

  var L = root.LFR;
  var C = L.sim.C;
  var COLORS = {
    bg: '#030603', grid: '#0c2412', wallFill: '#0f3d1c', wallEdge: '#33ff66',
    fg: '#33ff66', dim: '#1a7a33', warn: '#ffb000', fail: '#ff3b30',
    slick: '#0d2e3a', slickLine: '#1d5f75', iceLine: '#5fb8d0', ghost: '#9fe8b4', goal: 'rgba(51,255,102,0.16)'
  };

  var $ = function (id) { return document.getElementById(id); };
  // prefers-reduced-motion (defect D6): no goal pulse and no stall blink on the canvases; a stall
  // then shows as a steady red outline, and the text labels still name it.
  var motionQuery = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reducedMotion() { return !!(motionQuery && motionQuery.matches); }
  var el = {};
  var app = {
    level: null, levelId: 1, sim: null, tel: null, speed: 1,
    running: false, acc: 0, stepIndex: 0, lastTime: 0,
    trail: [], skids: [], slipSeen: [-1e9, -1e9], ended: false, errorLines: [],
    lastRunText: '', coach: null, fixLines: []
  };

  // ---- options from the URL hash (for demos and screenshots) -----------
  function hashOptions() {
    var out = {};
    var h = (root.location && root.location.hash || '').replace(/^#/, '');
    h.split('&').forEach(function (part) {
      if (!part) return;
      var i = part.indexOf('=');
      var k = i < 0 ? part : part.slice(0, i);
      var v = i < 0 ? '' : part.slice(i + 1);
      try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
    });
    return out;
  }

  // ---- canvas helpers ---------------------------------------------------
  function canvasDpr() { return Math.max(1, Math.min(3, root.devicePixelRatio || 1)); }
  function setupCanvas(canvas, cssW, cssH) {
    var dpr = canvasDpr();
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    return { ctx: canvas.getContext('2d'), w: cssW, h: cssH, dpr: dpr };
  }

  // ---- editor -----------------------------------------------------------
  function updateGutter() {
    var n = el.code.value.split('\n').length;
    var bad = {}, fixed = {};
    app.errorLines.forEach(function (l) { bad[l] = true; });
    app.fixLines.forEach(function (l) { fixed[l] = true; });
    var html = '';
    for (var i = 1; i <= n; i++) {
      var cls = bad[i] ? 'err' : fixed[i] ? 'fix' : '';
      html += (cls ? '<span class="' + cls + '">' + i + '</span>' : String(i)) + (i < n ? '\n' : '');
    }
    el.gutter.innerHTML = html;
    el.gutter.scrollTop = el.code.scrollTop;
  }

  function selectLine(line) {
    var lines = el.code.value.split('\n');
    if (line < 1 || line > lines.length) return;
    var start = 0;
    for (var i = 0; i < line - 1; i++) start += lines[i].length + 1;
    el.code.focus();
    el.code.setSelectionRange(start, start + lines[line - 1].length);
  }

  function showErrors(errors) {
    el.messages.textContent = '';
    app.errorLines = [];
    errors.forEach(function (e) {
      var div = document.createElement('div');
      div.className = 'error';
      div.textContent = (e.line > 0 ? 'Line ' + e.line + ': ' : '') + e.message;
      if (e.line > 0) {
        app.errorLines.push(e.line);
        div.title = 'Go to line ' + e.line;
        div.addEventListener('click', function () { selectLine(e.line); });
      }
      el.messages.appendChild(div);
    });
    updateGutter();
  }

  function showMessage(text) {
    el.messages.innerHTML = '';
    app.errorLines = [];
    if (text) {
      var div = document.createElement('div');
      div.className = 'ok';
      div.textContent = text;
      el.messages.appendChild(div);
    }
    updateGutter();
  }

  function lockEditor(locked) {
    el.code.readOnly = locked;
    el.run.disabled = locked;
    el.runInstant.disabled = locked || !!app.tour;
    el.level.disabled = locked;
    // Watch demo: not during a run or a coach search, except as the Stop button of a playing tour.
    var demo = $('demo');
    if (demo) demo.disabled = !app.tour && (locked || coachBusy());
    // The seed controls change level too, so they lock with the picker (defect D3).
    ['seed', 'seed-prev', 'seed-next'].forEach(function (id) { var n = $(id); if (n) n.disabled = locked; });
    updateCardButtons();                     // Try this line and UNDO wait for the run or search too
  }

  // ---- simulation control ----------------------------------------------
  // key: { kind: 'level', id } or { kind: 'challenge', seed }
  // options.text: put this text in the editor instead of the remembered program or the starter.
  function loadLevel(key, options) {
    if (typeof key !== 'object' || !key) key = parseLevelKey(key);
    app.applied = false;
    // No save here: the editor saves on every edit (input), and APPLY and UNDO save explicitly. Saving on
    // leave would also store text the user never wrote, such as a JUMP TO starter (defect D2).
    if (key.kind === 'challenge') {
      var def = L.gen.generate(key.seed);
      // Built levels do not carry the seed; keep it for the header.
      app.level = Object.assign(L.levels.buildLevel(def), { seed: def.seed, chapter: 'challenge', facts: def.facts });
      app.layouts = [app.level];
      app.seed = def.seed;
      el.seed.value = String(def.seed);
      el.level.value = CHALLENGE_VALUE;
    } else {
      app.level = L.levels.getLevel(key.id);
      app.layouts = L.levels.getLayouts(app.level.id);
      el.level.value = String(app.level.id);
    }
    app.levelId = app.level.id;
    app.visibleLayout = 0;
    el.seedRow.hidden = key.kind !== 'challenge';
    var view = objectiveView(app.level);
    el.levelTitle.textContent = view.title;
    el.levelObjective.textContent = view.objective;
    el.hintBox.open = false;
    el.hint.textContent = hintText(app.level);
    var floor = floorLegend(app.level);
    $('legend-floor').hidden = !floor;
    $('legend-floor-text').textContent = floor || '';
    $('legend-floor-sw').className = 'sw ' + (floor === 'ice' ? 'ice' : 'slick');
    el.seedNote.textContent = '';
    app.levelKey = levelKeyString(app.level);
    refreshProgress();
    app.store.setLastLevel(app.levelKey);
    var text = options && typeof options.text === 'string' ? options.text : app.store.getProgram(app.levelKey);
    el.code.value = typeof text === 'string' ? text : starterProgram(app.level);
    updateExportButton();
    app.errorLines = [];
    app.fixLines = [];
    app.undoText = null;
    updateGutter();
    showMessage('');
    app.lineUndo = null;                    // "Try this line" UNDO belongs to the level it was used on
    updateIntroBanner();
    markJump();
    app.arena = null;
    sizeArena();
    reset();
  }

  // Progress marks (B3): a check mark on passed levels in the picker, and next to the seed field for a
  // passed challenge seed. Storage that fails gives no marks; it never breaks the page.
  function refreshProgress() {
    var passed = [];
    try { passed = app.store && app.store.getPassed ? app.store.getPassed() : []; } catch (e) { passed = []; }
    Array.prototype.forEach.call(el.level.options, function (o) {
      var base = o.getAttribute('data-base');
      if (base && /^[1-9]$/.test(o.value)) o.textContent = progressLabel(base, passed.indexOf(o.value) >= 0);
    });
    var sp = $('seed-passed');
    if (sp) sp.textContent = app.level && app.level.chapter === 'challenge' && passed.indexOf('c' + app.level.seed) >= 0 ? '\u2713 passed' : '';
    var sel = el.level.options[el.level.selectedIndex];
    if (sel) el.level.style.width = pickerWidth(sel.textContent);
    updateChapterUI();
  }

  // Highlights the jump-to button for the current chapter or challenge seed.
  function markJump() {
    var i = jumpActiveIndex(app.shortcuts || [], app.level);
    Array.prototype.forEach.call(document.querySelectorAll('#shortcuts .btn'), function (b, k) {
      b.classList.toggle('active', k === i);
      b.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    });
  }

  function reset() {
    app.running = false;
    app.ended = false;
    app.acc = 0;
    app.stepIndex = 0;
    app.sim = L.sim.createSim(app.level, []);
    app.tel = L.telemetry.createTelemetry();
    app.trail = [];
    app.track = [];
    app.burst = null;                       // the pass celebration (R17.8)
    clearMarker();
    clearGhost();
    app.skids = [];
    app.slipSeen = [-1e9, -1e9];
    app.coach = null;                       // Reset cancels a coach search in progress
    if (el.chips) renderChips(null);
    lockEditor(false);
    app.verdictLine = null;
    app.combined = null;
    app.rootType = null;
    if (el.firstSteps) el.firstSteps.hidden = false;   // "No run yet." until the next run ends
    if (el.teleEmpty) el.teleEmpty.hidden = false;     // and the same empty state in TELEMETRY (B5)
    el.status.setAttribute('data-verdict', '');
    setGuide();
    selectTab(tabForState('ready', app.tab));
    renderWhy(null);
    updateReadout();
    draw();
  }

  // Runs the editor program. On levels with layouts, layoutIndex picks the layout shown in the
  // arena (A by default); the other layouts are simulated instantly when the run ends.
  function run(layoutIndex) {
    if (app.running || coachBusy()) return false;
    var li = typeof layoutIndex === 'number' && app.layouts && app.layouts[layoutIndex] ? layoutIndex : 0;
    app.visibleLayout = li;
    if (app.layouts && app.layouts[li]) app.level = app.layouts[li];
    var parsed = L.lang.parse(el.code.value);
    if (!parsed.ok) {
      showErrors(parsed.errors);
      // The headline goes above the line-numbered errors; the status line stays time/state/slips.
      var pe = parseErrorStatus(parsed.errors);
      var head = document.createElement('div');
      head.className = 'error headline';
      head.textContent = pe.text;
      el.messages.insertBefore(head, el.messages.firstChild);
      return false;
    }
    app.applied = false;
    reset();
    showMessage('');
    app.lastRunText = el.code.value;        // the coach fixes the program that actually ran
    app.lastProgram = parsed.program;
    app.sim = L.sim.createSim(app.level, parsed.program);
    app.tel.record(app.sim.state, 0);
    app.track.push({ x: app.sim.state.x, y: app.sim.state.y, t: 0 });
    app.running = true;
    app.lastTime = 0;
    lockEditor(true);
    updateReadout();
    el.firstSteps.hidden = true;            // "No run yet." is for before a run
    el.teleEmpty.hidden = true;
    setGuide();
    selectTab(tabForState('running', app.tab));
    return true;
  }

  function stepOnce() {
    recordStep(app, C);
    if (app.sim.result.status !== 'running') finishRun();
  }

  // Run instantly (close-out item 3): the same run() and stepOnce() as a live run, stepped to the
  // end within this call instead of a few steps per animation frame. The simulation's own end
  // conditions (goal, timeout, flat battery, program end, the 17 s until-bump limit) stop it; the
  // step guard is only a safety net. Disabled while Watch demo plays.
  function runInstantly(byTour) {
    if ((app.tour && !byTour) || app.running || coachBusy()) return false;
    if (!run()) return false;
    var guard = Math.ceil(((app.level && app.level.timeLimit) || 60) / C.DT) + 240;
    for (var i = 0; i < guard && app.running; i++) stepOnce();
    draw();
    return true;
  }

  // Simulates a layout to the end while recording telemetry and the trail, so it can be shown
  // in the arena and graph. The simulation is deterministic, so this equals a live run.
  function simulateRecorded(level, program) {
    var rec = {
      sim: L.sim.createSim(level, program), tel: L.telemetry.createTelemetry(),
      stepIndex: 0, trail: [], skids: [], slipSeen: [-1e9, -1e9], track: []
    };
    rec.tel.record(rec.sim.state, 0);
    rec.track.push({ x: rec.sim.state.x, y: rec.sim.state.y, t: 0 });
    var limit = Math.ceil(((level && level.timeLimit) || 60) / C.DT) + 240;
    for (var i = 0; i < limit && rec.sim.result.status === 'running'; i++) recordStep(rec, C);
    return rec;
  }

  function finishRun() {
    app.running = false;
    app.ended = true;
    lockEditor(false);
    showMessage('');
    var layouts = app.layouts && app.layouts.length ? app.layouts : [app.level];
    // The visible layout ran in the arena; the others run instantly (about 1 ms each).
    var sims = layouts.map(function (l, i) {
      return i === app.visibleLayout ? app.sim : L.sim.runToEnd(l, app.lastProgram);
    });
    var names = layouts.map(function (l) { return l.layout; });
    var results = sims.map(function (s) { return s.result; });
    // The layout the panel talks about: the first failing one, or the slowest when all pass.
    var show = layoutToShow(names, sims, app.visibleLayout);
    if (show !== app.visibleLayout) {
      // Show that layout in the arena, graph and battery too, so all of them agree.
      var rec = simulateRecorded(layouts[show], app.lastProgram);
      app.sim = rec.sim; app.tel = rec.tel; app.stepIndex = rec.stepIndex;
      app.trail = rec.trail; app.skids = rec.skids; app.slipSeen = rec.slipSeen; app.track = rec.track;
      app.level = layouts[show];
      app.visibleLayout = show;
      sims[show] = rec.sim;
    }
    var combined = combineLayouts(names, results, show);
    // Progress mark (B3). During Watch demo the store is read-only, so the tour never marks a level.
    if (combined.pass && app.store.addPassed) { app.store.addPassed(levelKeyString(app.level)); refreshProgress(); }
    // A short burst inside the goal zone (R17.8); drawArena keeps it to BURST_MS, or still under reduced motion.
    if (combined.pass) app.burst = { t0: Date.now(), parts: burstParticles(app.stepIndex + 1, 28) };
    var sim = sims[combined.focus], level = layouts[combined.focus];
    // One explanation feeds both the status line and the panel.
    var exp = L.explain.explain({ result: sim.result, events: sim.events, state: sim.state, level: level });
    app.rootType = exp.causes && exp.causes[0] ? exp.causes[0].type : null;   // status word follows DIAGNOSIS
    var line = statusLine(exp, L.explain.fmt);
    // Layouts are named only by the chips and their "showing B" label (final polish item 6).
    if (combined.multi && combined.pass) line.text = line.text.replace(/^PASS: /, 'PASS on all ' + combined.chips.length + ' layouts. Slowest: ');
    // The verdict sentence heads the result panel; the status line stays time/state/slips.
    app.verdictLine = { kind: line.kind, text: line.text };
    el.status.setAttribute('data-verdict', app.verdictLine.text);   // for the browser check scripts
    updateReadout();
    renderChips(combined);
    app.combined = combined;
    setGuide();
    selectTab(tabForState(currentPhase(), app.tab));
    renderWhy(sim, exp);
  }

  function renderChips(combined) {
    var box = el.chips;
    box.textContent = '';
    box.hidden = !combined || !combined.multi;
    if (box.hidden) return;
    var lab = document.createElement('span');
    lab.className = 'label';
    lab.textContent = 'LAYOUTS';
    box.appendChild(lab);
    combined.chips.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small chip ' + (c.pass ? 'pass' : 'fail') + (c.shown ? ' shown' : '');
      b.textContent = c.text;
      b.title = 'Replay layout ' + c.name + ' in the arena';
      b.addEventListener('click', function () { run(c.index); });
      box.appendChild(b);
    });
    var shown = combined.chips.filter(function (c) { return c.shown; })[0];
    if (shown) {
      var note = document.createElement('span');
      note.className = 'label chips-shown';
      note.textContent = 'showing ' + shown.name;
      box.appendChild(note);
    }
  }

  // 'ready', 'running', 'pass' or 'fail', for the guide line and the tabs.
  function currentPhase() {
    if (app.running) return 'running';
    if (app.applied) return 'applied';
    if (app.ended && app.combined) {
      if (app.combined.pass) return 'pass';
      return app.coach && app.coach.result && app.coach.result.found ? 'fix' : 'fail';
    }
    return 'ready';
  }

  function setGuide() {
    // During Watch demo the guide line (an aria-live region) carries the tour caption.
    if (app.tour) {
      if (el.guide.textContent !== app.tour.caption) el.guide.textContent = app.tour.caption;
      el.guide.className = 'guide tour';
      return;
    }
    var phase = currentPhase();
    el.guide.textContent = guideText(phase);
    el.guide.className = 'guide' + (phase === 'fail' ? ' fail' : phase === 'pass' ? ' pass' : '');
  }

  function selectTab(name, focus) {
    app.tab = name === 'telemetry' ? 'telemetry' : 'diagnosis';
    [['diagnosis', el.tabDiagnosis, el.panelDiagnosis], ['telemetry', el.tabTelemetry, el.panelTelemetry]].forEach(function (t) {
      var on = t[0] === app.tab;
      t[1].setAttribute('aria-selected', on ? 'true' : 'false');
      t[1].tabIndex = on ? 0 : -1;
      t[2].hidden = !on;
      if (on && focus) t[1].focus();
    });
  }

  // Export is enabled whenever the editor program parses (R15.6), also while a run is going.
  function updateExportButton() {
    var s = exportState(el.code.value, L.lang);
    el.exportBtn.disabled = !s.enabled;
    el.exportBtn.title = s.title;
  }

  function setStatus(kind, text) {
    el.status.textContent = '';
    var span = document.createElement('span');
    if (kind) span.className = kind;
    span.textContent = text;
    el.status.appendChild(span);
  }

  // The one status line under the arena (R15.2): time, one state word, slips so far.
  var STATUS_KIND = { GOAL: 'pass', SLIPPING: 'warn', STALLED: 'fail', 'OUT OF BATTERY': 'fail', TIMEOUT: 'fail', STOPPED: 'fail' };
  function updateReadout() {
    var phase = app.running ? 'running' : app.ended ? 'ended' : 'ready';
    var s = statusStrip(app.sim.state, app.sim.events, app.sim.result, phase, C.STALL_TIME, phase === 'ended' ? app.rootType : null);
    if (el.status.textContent !== s.text) setStatus(STATUS_KIND[s.word] || '', s.text);
    // The detailed numbers live in the TELEMETRY tab, not under the arena.
    if (!el.panelTelemetry.hidden) {
      var detail = telemetryDetail(app.sim.state, L.explain.fmt);
      if (el.teleDetail.textContent !== detail) el.teleDetail.textContent = detail;
    }
  }

  // ---- main loop --------------------------------------------------------
  function frame(now) {
    if (app.running) {
      var seconds = app.lastTime ? (now - app.lastTime) / 1000 : 0;
      var plan = framePlan(app.acc, seconds, app.speed, C.DT);
      app.acc = plan.acc;
      for (var i = 0; i < plan.steps && app.running; i++) stepOnce();
    }
    if (coachBusy()) stepCoach();
    app.lastTime = now;
    updateReadout();
    draw();
    root.requestAnimationFrame(frame);
  }

  function draw() {
    fitCanvases();
    drawArena();
    drawGraph();
    updateBattery();
  }

  // ---- arena drawing ----------------------------------------------------
  function drawArena() {
    var A = app.arena, ctx = A.ctx, lvl = app.level, st = app.sim.state;
    var T = fitTransform(lvl.width, lvl.height, A.w, A.h, ARENA_PAD);
    var px = 1 / T.s;                       // one CSS pixel in meters
    ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, A.w, A.h);
    drawMarginPattern(ctx, A, { x: T.ox, y: T.oy, w: lvl.width * T.s, h: lvl.height * T.s }, chapterTheme(lvl));
    // world transform: meters, y-up
    ctx.setTransform(T.s * A.dpr, 0, 0, -T.s * A.dpr, T.ox * A.dpr, (T.oy + lvl.height * T.s) * A.dpr);

    // floor grid every 0.25 m
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = px;
    ctx.beginPath();
    for (var gx = 0; gx <= lvl.width + 1e-9; gx += 0.25) { ctx.moveTo(gx, 0); ctx.lineTo(gx, lvl.height); }
    for (var gy = 0; gy <= lvl.height + 1e-9; gy += 0.25) { ctx.moveTo(0, gy); ctx.lineTo(lvl.width, gy); }
    ctx.stroke();

    // slick floor: hatched
    lvl.slick.forEach(function (r) {
      ctx.fillStyle = COLORS.slick;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.clip();
      // Ice uses a lighter hatch so it matches the "ice" legend entry.
      ctx.strokeStyle = floorLegend(lvl) === 'ice' ? COLORS.iceLine : COLORS.slickLine;
      ctx.lineWidth = 2 * px;
      ctx.beginPath();
      for (var d = -r.h; d < r.w; d += 0.06) { ctx.moveTo(r.x + d, r.y); ctx.lineTo(r.x + d + r.h, r.y + r.h); }
      ctx.stroke();
      ctx.restore();
    });

    // goal: filled cell with a target
    var g = lvl.goal;
    var pulse = reducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(Date.now() / 300);
    ctx.fillStyle = COLORS.goal;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.strokeStyle = COLORS.fg;
    ctx.lineWidth = 2 * px;
    ctx.strokeRect(g.x + 2 * px, g.y + 2 * px, g.w - 4 * px, g.h - 4 * px);
    ctx.globalAlpha = 0.35 + 0.4 * pulse;
    ctx.beginPath();
    ctx.arc(g.x + g.w / 2, g.y + g.h / 2, g.w * 0.28, 0, Math.PI * 2);
    ctx.moveTo(g.x + g.w / 2 + g.w * 0.12, g.y + g.h / 2);
    ctx.arc(g.x + g.w / 2, g.y + g.h / 2, g.w * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawBurst(ctx, g, px);

    drawWalls(ctx, lvl, px);

    // skid marks fade over 4 s of simulated time
    app.skids.forEach(function (k) {
      var age = st.t - k.t;
      if (age > 4) return;
      ctx.globalAlpha = 0.75 * (1 - age / 4);
      ctx.strokeStyle = COLORS.warn;
      ctx.lineWidth = 5 * px;
      ctx.beginPath();
      ctx.moveTo(k.x - Math.cos(k.theta) * 0.03, k.y - Math.sin(k.theta) * 0.03);
      ctx.lineTo(k.x + Math.cos(k.theta) * 0.03, k.y + Math.sin(k.theta) * 0.03);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // fading trail: older points are dimmer
    var tr = app.trail;
    ctx.strokeStyle = COLORS.fg;
    ctx.lineWidth = 2 * px;
    ctx.lineCap = 'round';
    for (var i = 1; i < tr.length; i++) {
      ctx.globalAlpha = (0.06 + 0.6 * (i / tr.length)) * trailAlpha(tr[i].v, C.V_NL);
      ctx.beginPath();
      ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
      ctx.lineTo(tr[i].x, tr[i].y);
      ctx.stroke();
    }
    if (tr.length) {
      ctx.globalAlpha = 0.66;
      ctx.beginPath();
      ctx.moveTo(tr[tr.length - 1].x, tr[tr.length - 1].y);
      ctx.lineTo(st.x, st.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Suggested path from the coach: dashed, dim, under the robot (legend: "suggested path").
    var gh = app.ghost;
    if (gh && gh.length > 1) {
      ctx.save();
      ctx.strokeStyle = COLORS.ghost;
      ctx.lineWidth = 2 * px;
      ctx.setLineDash([7 * px, 5 * px]);
      ctx.beginPath();
      ctx.moveTo(gh[0].x, gh[0].y);
      for (var g = 1; g < gh.length; g++) ctx.lineTo(gh[g].x, gh[g].y);
      ctx.stroke();
      ctx.restore();
    }

    drawRay(ctx, st, px);
    drawRobot(ctx, st, px);

    // Ring at a clicked cause (its time label is in the legend, not on the maze).
    if (app.marker) {
      ctx.save();
      ctx.strokeStyle = app.marker.kind === 'warn' ? COLORS.warn : COLORS.fail;
      ctx.lineWidth = 3 * px;
      ctx.beginPath();
      ctx.arc(app.marker.x, app.marker.y, 0.13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5 * px;
      ctx.beginPath();
      ctx.arc(app.marker.x, app.marker.y, 0.17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWalls(ctx, lvl, px) {
    var cell = lvl.cell, solid = {};
    var key = function (cx, cy) { return cx + ',' + cy; };
    lvl.walls.forEach(function (r) { solid[key(Math.round(r.x / cell), Math.round(r.y / cell))] = true; });
    ctx.fillStyle = COLORS.wallFill;
    lvl.walls.forEach(function (r) { ctx.fillRect(r.x, r.y, r.w, r.h); });
    // outline only the edges that face open floor
    ctx.strokeStyle = COLORS.wallEdge;
    ctx.lineWidth = 2 * px;
    ctx.shadowColor = COLORS.fg;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    lvl.walls.forEach(function (r) {
      var cx = Math.round(r.x / cell), cy = Math.round(r.y / cell);
      var inside = function (x, y) { return x >= 0 && y >= 0 && x * cell < lvl.width - 1e-9 && y * cell < lvl.height - 1e-9; };
      if (inside(cx - 1, cy) && !solid[key(cx - 1, cy)]) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); }
      if (inside(cx + 1, cy) && !solid[key(cx + 1, cy)]) { ctx.moveTo(r.x + r.w, r.y); ctx.lineTo(r.x + r.w, r.y + r.h); }
      if (inside(cx, cy - 1) && !solid[key(cx, cy - 1)]) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.w, r.y); }
      if (inside(cx, cy + 1) && !solid[key(cx, cy + 1)]) { ctx.moveTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w, r.y + r.h); }
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function drawRay(ctx, st, px) {
    var dx = Math.cos(st.theta), dy = Math.sin(st.theta);
    var close = st.sensor < C.WALL_AHEAD_DIST;
    var start = 0.09;
    ctx.strokeStyle = close ? COLORS.warn : COLORS.fg;
    ctx.globalAlpha = close ? 0.95 : 0.55;
    ctx.lineWidth = 1.5 * px;
    ctx.setLineDash([5 * px, 4 * px]);
    ctx.beginPath();
    ctx.moveTo(st.x + dx * start, st.y + dy * start);
    ctx.lineTo(st.x + dx * Math.max(start, st.sensor), st.y + dy * Math.max(start, st.sensor));
    ctx.stroke();
    ctx.setLineDash([]);
    if (st.sensor < C.SENSOR_RANGE) {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(st.x + dx * st.sensor, st.y + dy * st.sensor, 3.5 * px, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A small turtle-style robot: shell, head, and two visible wheels.
  function drawRobot(ctx, st, px) {
    var stalled = st.stallTime >= C.STALL_TIME;
    var blink = reducedMotion() || Math.floor(Date.now() / 150) % 2 === 0;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.theta);

    // wheels (left is +y in the robot frame)
    var wheelLen = 2 * C.WHEEL_R + 0.012, wheelW = 0.026;
    [1, -1].forEach(function (side, i) {
      var slipping = (i === 0 ? st.slipL : st.slipR) || st.t - app.slipSeen[i] < 0.3;
      var cy = side * (C.TRACK / 2 + 0.004);
      ctx.fillStyle = slipping ? COLORS.warn : '#0b1f10';
      ctx.strokeStyle = slipping ? COLORS.warn : COLORS.fg;
      ctx.shadowColor = slipping ? COLORS.warn : COLORS.fg;
      ctx.shadowBlur = slipping ? 14 : 4;
      ctx.lineWidth = 1.5 * px;
      ctx.fillRect(-wheelLen / 2, cy - wheelW / 2, wheelLen, wheelW);
      ctx.strokeRect(-wheelLen / 2, cy - wheelW / 2, wheelLen, wheelW);
      // tread lines
      ctx.shadowBlur = 0;
      ctx.strokeStyle = slipping ? '#5a3a00' : COLORS.dim;
      ctx.beginPath();
      for (var k = -2; k <= 2; k++) {
        ctx.moveTo(k * wheelLen / 6, cy - wheelW / 2);
        ctx.lineTo(k * wheelLen / 6, cy + wheelW / 2);
      }
      ctx.stroke();
    });

    // front bumper: an arc ahead of the head, amber while pressed
    ctx.shadowBlur = st.bumper ? 12 : 0;
    ctx.shadowColor = COLORS.warn;
    ctx.strokeStyle = st.bumper ? COLORS.warn : COLORS.dim;
    ctx.lineWidth = (st.bumper ? 3 : 2) * px;
    ctx.beginPath();
    ctx.arc(0, 0, C.BODY_R - 1.5 * px, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // head
    ctx.shadowColor = COLORS.fg;
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#0f3d1c';
    ctx.strokeStyle = COLORS.fg;
    ctx.lineWidth = 2 * px;
    ctx.beginPath();
    ctx.arc(0.082, 0, 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // eyes
    ctx.fillStyle = COLORS.fg;
    ctx.beginPath();
    ctx.arc(0.092, 0.011, 2 * px, 0, Math.PI * 2);
    ctx.arc(0.092, -0.011, 2 * px, 0, Math.PI * 2);
    ctx.fill();

    // shell: its glow follows the battery charge (R17.7), bright when full and faint when nearly flat
    var glow = shellGlow(app.sim && app.sim.capacity > 0 ? st.charge / app.sim.capacity : 1);
    ctx.fillStyle = '#0f3d1c';
    ctx.strokeStyle = stalled && blink ? COLORS.fail : COLORS.fg;
    ctx.shadowColor = stalled && blink ? COLORS.fail : 'rgba(51, 255, 102, ' + glow.alpha.toFixed(2) + ')';
    ctx.shadowBlur = glow.blur;
    ctx.lineWidth = 2.5 * px;
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.074, 0.062, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // shell pattern: a hexagon and spokes
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.2 * px;
    ctx.beginPath();
    for (var h = 0; h <= 6; h++) {
      var a = h * Math.PI / 3;
      var hx = Math.cos(a) * 0.03, hy = Math.sin(a) * 0.026;
      if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    for (var s = 0; s < 6; s++) {
      var b = s * Math.PI / 3;
      ctx.moveTo(Math.cos(b) * 0.03, Math.sin(b) * 0.026);
      ctx.lineTo(Math.cos(b) * 0.066, Math.sin(b) * 0.055);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---- telemetry graph --------------------------------------------------
  // Three stacked strips (speed, current, battery). Labels live in the left and bottom
  // margins, so no text is drawn over the plotted lines.
  var GRAPH = { left: 92, right: 10, top: 8, bottom: 26, gap: 12, font: '14px ' + 'Consolas, "Cascadia Mono", "Courier New", monospace' };

  function niceStep(span) {
    var raw = span / 5;
    var p = Math.pow(10, Math.floor(Math.log10(raw)));
    var m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  }

  function drawGraph() {
    var G = app.graph, ctx = G.ctx;
    var samples = app.tel.samples;
    var b = L.telemetry.plotBounds(samples);
    // Use the level time limit as the time axis so the graph shows the whole time budget.
    var tMin = 0, tMax = Math.max(app.level.timeLimit || 0, b.tMax);
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, G.w, G.h);
    ctx.font = GRAPH.font;
    ctx.textBaseline = 'middle';

    var x0 = GRAPH.left, x1 = G.w - GRAPH.right;
    var stripH = (G.h - GRAPH.top - GRAPH.bottom - 2 * GRAPH.gap) / 3;
    var X = function (t) { return x0 + (t - tMin) / (tMax - tMin) * (x1 - x0); };
    var stalledNow = app.sim.state.stallTime >= C.STALL_TIME && app.running;
    var blink = reducedMotion() || Math.floor(Date.now() / 160) % 2 === 0;

    var strips = [
      { name: 'SPEED', unit: 'm/s', key: 'speed', max: b.speedMax, color: COLORS.fg, digits: 1 },
      { name: 'CURRENT', unit: 'A', key: 'current', max: b.currentMax, color: COLORS.warn, digits: 1,
        alarm: stalledNow && blink },
      { name: 'BATTERY', unit: '%', key: 'charge', max: 1, color: COLORS.fg, dashed: true, digits: 0, scale: 100 }
    ];

    strips.forEach(function (s, idx) {
      var top = GRAPH.top + idx * (stripH + GRAPH.gap), bottom = top + stripH;
      var Y = function (v) { return bottom - Math.max(0, Math.min(1, v / s.max)) * stripH; };

      // frame and a faint middle line
      ctx.strokeStyle = s.alarm ? COLORS.fail : COLORS.dim;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, stripH - 1);
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(x0 + 1, Math.round((top + bottom) / 2) + 0.5);
      ctx.lineTo(x1 - 1, Math.round((top + bottom) / 2) + 0.5);
      ctx.stroke();

      // labels in the left margin: name, unit, and the axis range
      ctx.textAlign = 'left';
      ctx.fillStyle = s.alarm ? COLORS.fail : s.color;
      ctx.fillText(s.name, 4, top + 9);
      ctx.fillStyle = '#7fd99a';
      ctx.fillText(s.unit, 4, top + 27);
      ctx.textAlign = 'right';
      ctx.fillText(L.explain.fmt(s.max * (s.scale || 1), s.digits), x0 - 6, top + 9);
      ctx.fillText('0', x0 - 6, bottom - 8);

      // the series, clipped to the strip
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 1, top + 1, x1 - x0 - 2, stripH - 2);
      ctx.clip();
      if (s.key === 'speed') {
        // amber ticks along the bottom where a wheel slipped
        ctx.fillStyle = COLORS.warn;
        samples.forEach(function (p) { if (p.slip) ctx.fillRect(X(p.t) - 1, bottom - 7, 3, 6); });
      }
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.setLineDash(s.dashed ? [6, 4] : []);
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 4;
      // Draw runs of same-coloured samples as one path, so dashes stay continuous.
      // The motor-current line turns red while the robot is stalled, and flashes while it lasts.
      var colorOf = function (p) { return s.key === 'current' && (p.stall || s.alarm) ? COLORS.fail : s.color; };
      var i = 1;
      while (i < samples.length) {
        var col = colorOf(samples[i]);
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.beginPath();
        ctx.moveTo(X(samples[i - 1].t), Y(samples[i - 1][s.key]));
        while (i < samples.length && colorOf(samples[i]) === col) {
          ctx.lineTo(X(samples[i].t), Y(samples[i][s.key]));
          i++;
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.setLineDash([]);
    });

    // time axis in the bottom margin
    var axisY = G.h - GRAPH.bottom + 6;
    var step = niceStep(tMax - tMin);
    ctx.fillStyle = '#7fd99a';
    ctx.strokeStyle = COLORS.dim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var t = 0; t <= tMax + 1e-9; t += step) {
      var x = Math.round(X(t)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, axisY - 6);
      ctx.lineTo(x, axisY - 2);
      ctx.stroke();
      if (x < x1 - 20) ctx.fillText(String(Math.round(t)), x, axisY);
    }
    ctx.textAlign = 'right';
    ctx.fillText('s', x1, axisY);
    ctx.textAlign = 'left';
    ctx.fillText('time', 4, axisY);
  }

  // ---- battery gauge ----------------------------------------------------
  function updateBattery() {
    var st = app.sim.state;
    var pct = Math.max(0, Math.min(1, st.soc)) * 100;
    var kind = pct < 10 ? 'fail' : pct < 30 ? 'warn' : '';
    el.batteryFill.style.width = pct.toFixed(1) + '%';
    el.batteryFill.className = 'battery-fill' + (kind ? ' ' + kind : '');
    el.batteryPct.className = 'battery-pct' + (kind ? ' ' + kind : '');
    el.batteryPct.textContent = (kind === 'fail' ? 'LOW ' : kind === 'warn' ? 'WARN ' : '') +
      L.explain.fmt(pct, 0) + '%  ' + L.explain.fmt(st.Vt, 2) + ' V';
  }

  // ---- result panel ("RESULT" on pass, "WHY DID IT FAIL?" on failure) ------
  function renderWhy(sim, exp) {
    var box = el.why;
    box.textContent = '';
    box.classList.remove('flash', 'flash-pass');
    var r = sim ? (exp || L.explain.explain({ result: sim.result, events: sim.events, state: sim.state, level: app.level })) : null;
    var view = resultView(r, L.explain.fmt);
    el.resultPanel.hidden = !view.visible;
    if (!view.visible) return;
    el.resultHead.textContent = view.heading;
    el.resultPanel.className = 'result-panel ' + view.kind;
    if (view.kind === 'fail' && app.verdictLine && app.verdictLine.kind === 'fail') {
      var verdict = document.createElement('p');
      verdict.className = 'verdict fail';
      verdict.textContent = app.verdictLine.text;
      box.appendChild(verdict);
    }
    if (view.kind === 'pass') {
      var line = document.createElement('p');
      line.className = 'verdict pass';
      // Multi-layout pass: "PASS on all 3 layouts. Slowest: ..." (the chips say which one is shown).
      line.textContent = app.combined && app.combined.multi && app.verdictLine ? app.verdictLine.text : view.line;
      box.appendChild(line);
      // Next level (B2): a normal button, so Tab and Enter reach it; after it loads the next level,
      // focus goes to the editor, where the next thing to do is.
      var next = nextLevelKey(app.level);
      if (next) {
        var nb = document.createElement('button');
        nb.type = 'button';
        nb.id = 'next-level';
        nb.className = 'btn primary next-level';
        nb.textContent = nextLevelLabel(next, L.levels);
        nb.title = 'Load the next level';
        nb.addEventListener('click', function () {
          if (app.running || coachBusy() || app.tour) return;
          loadLevel(next);
          el.code.focus();
        });
        box.appendChild(nb);
      }
    } else if (view.causes.length) {
      var ol = document.createElement('ol');
      if (view.causes.length === 1) ol.className = 'single';   // one cause: no number, no tag
      view.causes.forEach(function (c, i) {
        var cause = r.causes[i] || {};
        var li = document.createElement('li');
        // Each cause is a button: clicking it rings the robot's position at that moment (R15.11).
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cause';
        btn.title = 'Show where the robot was at ' + L.explain.fmt(cause.t, 1) + ' s';
        if (c.tag) {
          var tag = document.createElement('span');
          tag.className = c.root ? 'root' : 'tag';
          tag.textContent = c.tag;
          btn.appendChild(tag);
        }
        var bar = cause.type === 'slip' ? slipBar(sim.events, L.explain.fmt) : null;
        btn.appendChild(document.createTextNode(bar ? slipCauseText(c.text) : c.text));
        btn.addEventListener('click', function () { markCause(cause, btn); });
        li.appendChild(btn);
        if (bar) li.appendChild(slipBarView(bar));   // the numbers, shown once
        ol.appendChild(li);
      });
      box.appendChild(ol);
    } else {
      var only = document.createElement('p');
      only.textContent = view.line;
      box.appendChild(only);
    }
    if (view.showCoach && app.lastRunText) addCoachButton(box);
    void box.offsetWidth; // restart the highlight animation
    box.classList.add(r.verdict === 'PASS' ? 'flash-pass' : 'flash');
  }

  // Rings the robot's position at the cause's time in the arena. The time label sits in the
  // legend under the arena, so no text is drawn over the maze.
  var CAUSE_WORD = { stall: 'STALL', slip: 'SLIP', battery_flat: 'BATTERY FLAT', timeout: 'TIMEOUT', bump_timeout: 'NO BUMP', program_ended: 'STOPPED' };
  function markCause(cause, btn) {
    var pos = positionAt(app.track, cause.t);
    if (!pos) return;
    app.marker = { x: pos.x, y: pos.y, t: cause.t, kind: cause.type === 'slip' ? 'warn' : 'fail' };
    Array.prototype.forEach.call(el.why.querySelectorAll('.cause'), function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    $('legend-marker').hidden = false;
    $('legend-marker-sw').className = 'sw ring ' + app.marker.kind;
    $('legend-marker-text').textContent = (CAUSE_WORD[cause.type] || 'EVENT') + ' at ' + L.explain.fmt(cause.t, 1) + ' s';
  }
  function clearMarker() {
    app.marker = null;
    var m = $('legend-marker');
    if (m) m.hidden = true;
  }

  // "asked for X N, grip limit Y N" with two bars on the same scale.
  function slipBarView(bar) {
    var wrap = document.createElement('div');
    wrap.className = 'slip-bar';
    [['asked', 'ASKED', bar.askedPct], ['limit', 'GRIP', bar.limitPct]].forEach(function (row) {
      var line = document.createElement('div');
      line.className = 'slip-row';
      var lab = document.createElement('span');
      lab.className = 'slip-label';
      lab.textContent = row[1];
      var track = document.createElement('span');
      track.className = 'slip-track';
      var fill = document.createElement('span');
      fill.className = 'slip-fill ' + row[0];
      fill.style.width = row[2] + '%';
      track.appendChild(fill);
      line.appendChild(lab);
      line.appendChild(track);
      wrap.appendChild(line);
    });
    var text = document.createElement('p');
    text.className = 'slip-text';
    text.textContent = bar.text;
    wrap.appendChild(text);
    return wrap;
  }

  // The suggested fix's path, re-simulated with trail recording (the simulator is unchanged).
  function setGhost(program) {
    var parsed = L.lang.parse(program);
    app.ghost = parsed.ok ? simulateRecorded(app.level, parsed.program).track : null;
    $('legend-ghost').hidden = !app.ghost;
  }
  function clearGhost() {
    app.ghost = null;
    var g = $('legend-ghost');
    if (g) g.hidden = true;
  }

  // ---- Watch demo: the runner -------------------------------------------
  // Plays the level's tourScript() with the same functions the buttons call. While it plays the rest of the page
  // is inert, a capture-phase guard drops every other click, change, input and key event (Esc
  // stops the tour), and storage is read-only. Afterwards the user's level, program text, tab and
  // speed are put back.
  var TOUR_INERT = ['header.top', '#arena-panel', '#info-panel', '#editor-panel .editor', '#editor-panel .controls',
    '#messages', '#commands-btn', '#components-btn', '#export', '#commands-pop'];

  function tourDo(fn) {
    var t = app.tour;
    if (!t) return;
    t.internal = true;
    try { fn(); } finally { if (app.tour === t) { t.internal = false; t.code = el.code.value; } }
  }

  var TOUR_RUN = {
    // The tour stays on the user's level: it reloads that same level with the step's program text.
    load: function (step) { loadLevel(app.tour.saved.key, { text: step.text }); },
    run: function (step) { if (step.instant) runInstantly(true); else run(); },
    diagnosis: function () { selectTab('diagnosis'); },
    cause: function () { var b = el.why.querySelector('.cause'); if (b) b.click(); },
    suggest: function () { startCoach(); },
    apply: function () { if (app.coach && app.coach.result && app.coach.result.found) applyFix(app.coach.result); },
    pass: function () { selectTab('telemetry'); },
    end: function () {}
  };

  function setTourLock(on) {
    TOUR_INERT.forEach(function (sel) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (n) {
        if (on) n.setAttribute('inert', ''); else n.removeAttribute('inert');
      });
    });
    el.runInstant.disabled = on || app.running;      // never during Watch demo
    var b = $('demo');
    b.textContent = on ? 'Stop demo' : 'Watch demo';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? 'Stop the demo (Esc) and get your program back' : 'Play a tour of this level (up to about 40 s): its buggy starter, the diagnosis and the coach\'s fix. Your program stays.';
    b.classList.toggle('stop', on);
    updateCardButtons();
  }

  function startTour() {
    // Not during a run or a coach search (defect D5); Run instantly is synchronous, so it cannot overlap.
    if (app.tour || app.running || coachBusy()) return;
    if (app.setCommands) app.setCommands(false);
    var dlg = $('export-dialog');
    if (dlg && dlg.open && typeof dlg.close === 'function') dlg.close();
    var cdlg = $('components-dialog');
    if (cdlg && cdlg.open && typeof cdlg.close === 'function') cdlg.close();
    app.tour = {
      i: -1, caption: '', timer: null, poll: null, internal: false, store: app.store,
      saved: { key: parseLevelKey(levelKeyString(app.level)), text: el.code.value, tab: app.tab, speed: app.speed }
    };
    app.tour.script = tourScript(app.level, app.layouts, { lang: L.lang, sim: L.sim, levels: L.levels });
    app.tour.steps = app.tour.script.steps;
    app.store = readOnlyStore(app.tour.store);
    setTourLock(true);
    tourDo(function () { app.setSpeed(TOUR_SPEED); });
    nextTourStep();
  }

  function nextTourStep() {
    var t = app.tour;
    if (!t) return;
    t.i++;
    var step = t.steps[t.i];
    if (!step) { endTour(); return; }
    t.caption = step.caption;
    setGuide();
    tourDo(function () { TOUR_RUN[step.action](step); });
    var started = Date.now();
    // A run waits for its own length at 4x plus 5 s (defect D7); the coach waits up to TOUR_WAIT_LIMIT_MS.
    var limit = step.wait === 'run' ? 1000 * ((app.level && app.level.timeLimit) || 60) / TOUR_SPEED + 5000 : TOUR_WAIT_LIMIT_MS;
    var done = function () {
      if (step.wait === 'run') return !app.running && app.ended;
      if (step.wait === 'coach') return !!(app.coach && app.coach.search.done);
      return true;
    };
    t.poll = setInterval(function () {
      if (app.tour !== t) { clearInterval(t.poll); return; }
      if (done()) {
        clearInterval(t.poll); t.poll = null;
        // The coach found no fix: switch, honestly, to running the level's own solution.
        if (step.wait === 'coach' && !(app.coach && app.coach.result && app.coach.result.found) && t.script.fallback) {
          t.steps = t.script.fallback; t.i = -1;
        }
        t.caption = step.caption; setGuide(); t.timer = setTimeout(nextTourStep, step.hold);
      }
      else if (Date.now() - started > limit) { clearInterval(t.poll); endTour(); }
    }, 100);
  }

  // Ends the tour (finished, Stop, Esc or a wait that took too long) and restores the user's state.
  function endTour() {
    var t = app.tour;
    if (!t) return;
    clearTimeout(t.timer);
    clearInterval(t.poll);
    app.tour = null;
    reset();                                          // stops a run or a coach search in progress
    loadLevel(t.saved.key, { text: t.saved.text });   // still with the read-only store
    app.store = t.store;
    app.setSpeed(t.saved.speed);
    selectTab(t.saved.tab);
    setTourLock(false);
    setGuide();
    $('demo').focus();
  }

  // Capture-phase guard: while the tour plays, only the Stop button and Esc get through.
  function tourGuard(e) {
    var t = app.tour;
    if (!t || t.internal) return;
    if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); endTour(); return; }
    var demo = $('demo');
    if (e.target === demo) return;
    if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // A script may have changed a control's value before the event: put it back.
    if (e.target === el.level) el.level.value = app.level.chapter === 'challenge' ? CHALLENGE_VALUE : String(app.level.id);
    if (e.target === el.seed) el.seed.value = String(app.seed);
    if (e.target === el.code && typeof t.code === 'string') el.code.value = t.code;
  }

  // ---- chapter themes, component cards and arena polish (R17) -------------
  // Decoration in the arena margin only: never on floor cells and never hatching. The points are
  // cached per canvas size and maze rectangle; data-margin-clear records the smallest gap in CSS px
  // between a drawn mark and the maze (the visual audit checks it).
  var MARGIN_STEP = 14, MARGIN_R = 3, MARGIN_GAP = 2;
  function drawMarginPattern(ctx, A, rect, theme) {
    var key = A.w + 'x' + A.h + ':' + [rect.x, rect.y, rect.w, rect.h].map(function (v) { return Math.round(v * 10); }).join(',');
    if (!A.margin || A.margin.key !== key) {
      var pts = marginPoints(A.w, A.h, rect, MARGIN_STEP, MARGIN_R, MARGIN_GAP);
      var clear = Infinity;
      pts.forEach(function (p) {
        var dx = Math.max(rect.x - p.x, p.x - (rect.x + rect.w), 0), dy = Math.max(rect.y - p.y, p.y - (rect.y + rect.h), 0);
        clear = Math.min(clear, Math.max(dx, dy) - MARGIN_R);
      });
      A.margin = { key: key, pts: pts };
      el.arena.setAttribute('data-margin-clear', pts.length ? clear.toFixed(1) : 'none');
    }
    var shape = marginPattern(theme.id);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = theme.accent;
    ctx.fillStyle = theme.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    A.margin.pts.forEach(function (p) {
      if (shape === 'dots') { ctx.moveTo(p.x + 1.2, p.y); ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2); }
      else if (shape === 'plus') { ctx.moveTo(p.x - 2.5, p.y); ctx.lineTo(p.x + 2.5, p.y); ctx.moveTo(p.x, p.y - 2.5); ctx.lineTo(p.x, p.y + 2.5); }
      else if (shape === 'triangles') { ctx.moveTo(p.x, p.y - 2.6); ctx.lineTo(p.x + 3, p.y + 2.2); ctx.lineTo(p.x - 3, p.y + 2.2); ctx.closePath(); }
      else { ctx.moveTo(p.x + 2.5, p.y); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); }
    });
    if (shape === 'dots') ctx.fill(); else ctx.stroke();
    ctx.restore();
  }
  // The pass burst, clipped to the goal rectangle (R17.8). g: the goal in meters; px: 1 CSS px in meters.
  function drawBurst(ctx, g, px) {
    if (!app.burst) return;
    var bs = burstState(Date.now() - app.burst.t0, reducedMotion());
    if (!bs.on) { app.burst = null; return; }
    var accent = chapterTheme(app.level).accent;
    var cx = g.x + g.w / 2, cy = g.y + g.h / 2, reach = Math.min(g.w, g.h) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.x, g.y, g.w, g.h);
    ctx.clip();
    ctx.globalAlpha = bs.alpha;
    app.burst.parts.forEach(function (q, i) {
      var d = reach * bs.reach * q.speed;
      ctx.fillStyle = i % 2 ? COLORS.fg : accent;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(q.angle) * d, cy + Math.sin(q.angle) * d, q.size * px, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  // Header and theme: data-chapter on <body> picks the CSS accent; the badge names the chapter in text.
  function updateChapterUI() {
    var th = chapterTheme(app.level);
    document.body.setAttribute('data-chapter', th.id);
    var badge = $('chapter-badge');
    if (badge) badge.textContent = th.name.toUpperCase();
    var pc = $('passed-count');
    if (pc) {
      var passed = [];
      try { passed = app.store && app.store.getPassed ? app.store.getPassed() : []; } catch (e) { passed = []; }
      pc.textContent = passedText(passedCount(passed));
    }
  }
  // Seen cards: browser storage plus this session's list, so the banners work without storage (R17.5).
  function seenCards() {
    var s = [];
    try { s = app.store && app.store.getSeen ? app.store.getSeen() : []; } catch (e) { s = []; }
    return s.concat(app.seenSession || []);
  }
  function markSeen(id) {
    if (app.tour) return;                       // Watch demo never marks a card seen
    app.seenSession = (app.seenSession || []).concat([id]);
    try { if (app.store && app.store.addSeen) app.store.addSeen(id); } catch (e) { /* storage is optional */ }
  }
  // The "New: ..." banner: the first unseen mechanic this level introduces. Hidden during Watch demo.
  function updateIntroBanner() {
    var banner = $('intro-banner');
    if (!banner) return;
    var q = app.tour ? [] : introQueue(newMechanics(app.level, app.layouts, L.levels), seenCards());
    var was = banner.hidden;
    app.introId = q[0] || null;
    banner.hidden = !app.introId;
    $('intro-text').textContent = app.introId ? bannerText(app.introId) : '';
    if (was !== banner.hidden && app.arena) sizeArena();
  }
  function cardBusy() { return !!(app.running || coachBusy() || app.tour); }
  function updateCardButtons() {
    var tryBtn = $('comp-try'), undoBtn = $('comp-undo');
    if (!tryBtn) return;
    tryBtn.disabled = cardBusy();
    undoBtn.hidden = !app.lineUndo;
    undoBtn.disabled = cardBusy();
  }
  // Puts text in the editor the way typing does: the input listener saves it and updates the gutter.
  function setEditorText(text) {
    el.code.value = text;
    el.code.dispatchEvent(new Event('input'));
  }
  function showCard(id) {
    var m = mechanicById(id) || MECHANICS[0];
    app.cardId = m.id;
    $('comp-title').textContent = m.title;
    $('comp-sentence').textContent = m.sentence;
    $('comp-example').textContent = m.example;
    $('comp-status').textContent = '';
    Array.prototype.forEach.call(document.querySelectorAll('#comp-list [data-mech]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mech') === m.id ? 'true' : 'false');
    });
    drawMechanic($('comp-diagram'), m.id);
    updateCardButtons();
  }
  function openComponents(id, from) {
    var dlg = $('components-dialog');
    if (!dlg || app.tour) return;
    if (app.setCommands) app.setCommands(false);
    app.cardReturn = from || $('components-btn');
    showCard(id);
    if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
    var tryBtn = $('comp-try');
    (tryBtn.disabled ? $('components-close') : tryBtn).focus();
  }
  function setupComponents() {
    var dlg = $('components-dialog'), list = $('comp-list');
    if (!dlg || !list) return;
    MECHANICS.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small';
      b.textContent = m.name;
      b.setAttribute('data-mech', m.id);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { showCard(m.id); });
      list.appendChild(b);
    });
    $('components-btn').addEventListener('click', function () { openComponents(app.cardId || app.introId || 'motors'); });
    $('components-close').addEventListener('click', function () { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); });
    dlg.addEventListener('close', function () {
      var back = app.cardReturn && document.body.contains(app.cardReturn) && !app.cardReturn.closest('[hidden]') ? app.cardReturn : $('components-btn');
      back.focus();
    });
    // Keep Tab inside the open dialog, as in the export dialog.
    dlg.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var items = Array.prototype.filter.call(dlg.querySelectorAll('button'), function (n) { return !n.disabled && !n.hidden && n.getClientRects().length > 0; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (items.indexOf(document.activeElement) < 0) { e.preventDefault(); first.focus(); }
    });
    $('comp-try').addEventListener('click', function () {
      if (cardBusy()) return;
      var m = mechanicById(app.cardId) || MECHANICS[0];
      app.lineUndo = { text: el.code.value, key: app.levelKey };
      setEditorText(appendLine(el.code.value, m.example));
      updateCardButtons();
      $('comp-status').textContent = 'Added "' + m.example + '" as the last line of your program. UNDO puts it back as it was.';
    });
    $('comp-undo').addEventListener('click', function () {
      if (cardBusy() || !app.lineUndo || app.lineUndo.key !== app.levelKey) return;
      setEditorText(app.lineUndo.text);
      app.lineUndo = null;
      updateCardButtons();
      $('comp-status').textContent = 'Your program is back as it was.';
      $('comp-try').focus();
    });
    $('intro-more').addEventListener('click', function () {
      var id = app.introId;
      if (!id) return;
      markSeen(id);
      updateIntroBanner();
      openComponents(id, $('components-btn'));
    });
    $('intro-dismiss').addEventListener('click', function () {
      if (!app.introId) return;
      markSeen(app.introId);
      updateIntroBanner();
      ($('intro-banner').hidden ? el.code : $('intro-dismiss')).focus();
    });
  }
  // The card diagram: shapes only, no text (R17.4). 160 x 90 CSS px, sharp on high-DPI screens.
  function drawMechanic(canvas, id) {
    if (!canvas || !canvas.getContext) return;
    var dpr = canvasDpr(), W = 160, H = 90;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.fg;
    ctx.fillStyle = COLORS.fg;
    var robot = function (x, y, wheel) {
      ctx.save();
      ctx.strokeStyle = COLORS.fg;
      ctx.fillStyle = '#0f3d1c';
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = wheel || COLORS.fg;
      ctx.fillRect(x - 8, y - 16, 16, 4); ctx.fillRect(x - 8, y + 12, 16, 4);
      ctx.restore();
    };
    var wall = function (x, y, w, h) { ctx.save(); ctx.fillStyle = COLORS.wallFill; ctx.strokeStyle = COLORS.wallEdge; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); ctx.restore(); };
    var arrow = function (x1, y1, x2, y2, color) {
      ctx.save(); ctx.strokeStyle = color || COLORS.fg; ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      var a = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 7 * Math.cos(a - 0.5), y2 - 7 * Math.sin(a - 0.5)); ctx.lineTo(x2 - 7 * Math.cos(a + 0.5), y2 - 7 * Math.sin(a + 0.5)); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    if (id === 'motors') {
      // a battery two-thirds full, wired to a motor that turns a wheel
      ctx.strokeRect(14, 28, 40, 34); ctx.fillRect(54, 38, 4, 14);
      ctx.fillRect(18, 32, 22, 26);
      ctx.beginPath(); ctx.moveTo(58, 45); ctx.lineTo(86, 45); ctx.stroke();
      ctx.beginPath(); ctx.arc(108, 45, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(108, 45, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(108, 45, 27, -1.2, 0.6); ctx.stroke();
      arrow(108 + 27 * Math.cos(0.3), 45 + 27 * Math.sin(0.3), 108 + 27 * Math.cos(0.6), 45 + 27 * Math.sin(0.6));
    } else if (id === 'ice') {
      // an icy floor (the arena's ice hatch), a robot with spinning amber wheels, sliding sideways
      ctx.save(); ctx.fillStyle = COLORS.slick; ctx.fillRect(10, 20, 140, 56);
      ctx.beginPath(); ctx.rect(10, 20, 140, 56); ctx.clip(); ctx.strokeStyle = COLORS.iceLine; ctx.lineWidth = 1.5; ctx.beginPath();
      for (var d = -56; d < 140; d += 10) { ctx.moveTo(10 + d, 20); ctx.lineTo(10 + d + 56, 76); }
      ctx.stroke(); ctx.restore();
      robot(52, 48, COLORS.warn);
      arrow(70, 48, 100, 48, COLORS.fg);
      arrow(70, 58, 96, 72, COLORS.warn);
    } else if (id === 'power') {
      // a drive-power gauge with 6 of 10 segments lit
      for (var s = 0; s < 10; s++) {
        ctx.save(); ctx.fillStyle = s < 6 ? COLORS.fg : '#0c2412'; ctx.fillRect(16 + s * 13, 34, 10, 22); ctx.restore();
      }
      ctx.strokeRect(12, 30, 134, 30);
      arrow(96, 74, 96, 62, COLORS.fg);
    } else if (id === 'wall-ahead') {
      // a robot whose sensor ray reaches a wall a short way ahead
      robot(34, 45);
      wall(128, 12, 14, 66);
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = COLORS.warn; ctx.beginPath(); ctx.moveTo(48, 45); ctx.lineTo(128, 45); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.fillStyle = COLORS.warn; ctx.beginPath(); ctx.arc(128, 45, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (id === 'bumper') {
      // a robot pressed against a wall, its front bumper amber
      wall(118, 12, 14, 66);
      robot(100, 45);
      ctx.save(); ctx.strokeStyle = COLORS.warn; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(100, 45, 16, -1, 1); ctx.stroke(); ctx.restore();
      arrow(30, 45, 70, 45, COLORS.fg);
    } else if (id === 'layouts') {
      // three corridors of different lengths, each ending in a goal
      [0.55, 0.78, 1].forEach(function (f, i) {
        var y = 14 + i * 26, len = 120 * f;
        ctx.strokeRect(12, y, len, 16);
        ctx.save(); ctx.fillStyle = COLORS.goal; ctx.fillRect(12 + len - 16, y, 16, 16); ctx.restore();
        ctx.strokeRect(12 + len - 14, y + 2, 12, 12);
      });
    } else {
      // a generated winding path from a start dot to a goal square
      var accent = CHAPTER_THEMES.challenge.accent;
      ctx.save(); ctx.strokeStyle = accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(18, 72); ctx.lineTo(18, 22); ctx.lineTo(62, 22); ctx.lineTo(62, 62); ctx.lineTo(104, 62); ctx.lineTo(104, 22); ctx.lineTo(140, 22); ctx.lineTo(140, 60); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(18, 72, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeRect(131, 60, 18, 18);
      ctx.restore();
    }
  }

  // ---- Auto-Fix Coach -----------------------------------------------------
  // The coach tries small changes to the numbers in the program and simulates each one.
  function coachBusy() { return !!(app.coach && !app.coach.search.done); }

  function addCoachButton(box) { box.appendChild(coachStartBox()); }
  // The coach area before a search: SUGGEST A FIX and one line about what it does.
  function coachStartBox() {
    var wrap = document.createElement('div');
    wrap.className = 'coach';
    wrap.id = 'coach';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = 'SUGGEST A FIX';
    btn.addEventListener('click', startCoach);
    var note = document.createElement('p');
    note.className = 'coach-note';
    note.textContent = 'The coach tries small changes to your distances, turns and waits, and simulates each one.';
    wrap.appendChild(btn);
    wrap.appendChild(note);
    return wrap;
  }

  // Cancel (B4): drop the search and put SUGGEST A FIX back. The run's result, the editor text and
  // the arena are left exactly as they were; nothing was applied.
  function cancelCoach() {
    if (!coachBusy()) return;
    app.coach = null;
    var box = coachBox();
    var fresh = coachStartBox();
    if (box) box.parentNode.replaceChild(fresh, box);
    lockEditor(false);
    setGuide();
    fresh.querySelector('button').focus();
  }

  function startCoach() {
    if (app.running || coachBusy() || !app.lastRunText) return;
    // Multi-layout levels: a fix must pass every layout (R8.16).
    var target = app.layouts && app.layouts.length > 1 ? app.layouts : app.level;
    app.coach = { search: L.coach.createSearch(target, app.lastRunText), text: app.lastRunText };
    lockEditor(true);
    renderCoachProgress();
    if (app.coach.search.done) finishCoach();   // parse errors and "nothing to change" end at once
  }

  // Runs as many candidates as fit in about 12 ms, so the page stays responsive.
  function stepCoach() {
    var search = app.coach.search;
    var t0 = root.performance.now();
    do { search.step(1); } while (!search.done && root.performance.now() - t0 < api.COACH_FRAME_MS);
    if (search.done) finishCoach();
    else renderCoachProgress();
  }

  function coachBox() { return $('coach'); }

  function renderCoachProgress() {
    var box = coachBox();
    if (!box) return;
    var v = coachProgressView(app.coach.search.progress);
    // Built once per search, then only the numbers change (so focus on Cancel is kept).
    var bar = box.querySelector('progress');
    if (!bar) {
      box.textContent = '';
      var line = document.createElement('p');
      line.className = 'coach-progress';
      bar = document.createElement('progress');
      bar.className = 'coach-bar';
      bar.setAttribute('aria-label', 'Coach search progress');
      var cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.id = 'coach-cancel';
      cancel.className = 'btn small';
      cancel.textContent = 'Cancel';
      cancel.title = 'Stop the search; nothing is changed';
      cancel.addEventListener('click', cancelCoach);
      box.appendChild(line);
      box.appendChild(bar);
      box.appendChild(cancel);
    }
    box.querySelector('.coach-progress').textContent = v.text;
    bar.max = v.max;
    bar.value = v.value;
  }

  function finishCoach() {
    lockEditor(false);
    showMessage('');
    var result = app.coach.search.result();
    app.coach.result = result;
    renderCoachResult(result, app.coach.text);
    setGuide();
  }

  function renderCoachResult(r, original) {
    var box = coachBox();
    if (!box || !r) return;
    box.textContent = '';
    var head = document.createElement('p');
    head.className = 'coach-head ' + (r.found ? 'found' : 'none');
    head.textContent = r.found ? 'SUGGESTED FIX' : 'NO FIX FOUND';
    box.appendChild(head);

    if (r.found) box.appendChild(diffView(original, r.program));
    if (r.found) setGhost(r.program);   // dashed suggested path in the arena, before APPLY FIX

    // Explanation lines, with the "Before:", "Change:", ... label set apart.
    r.explanation.split('\n').forEach(function (text) {
      var p = document.createElement('p');
      p.className = 'coach-line';
      var m = /^([A-Z][A-Za-z ]{1,12}):\s/.exec(text);
      if (m) {
        var lab = document.createElement('span');
        lab.className = 'coach-label';
        lab.textContent = m[1] + ': ';
        p.appendChild(lab);
        p.appendChild(document.createTextNode(text.slice(m[0].length)));
      } else {
        p.textContent = text;
      }
      box.appendChild(p);
    });

    if (r.found) {
      var apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'btn primary';
      apply.textContent = 'APPLY FIX';
      apply.addEventListener('click', function () { applyFix(r, apply); });
      box.appendChild(apply);
    }
  }

  // Original and suggested program side by side. Rows stay aligned when long lines wrap;
  // changed lines carry "-" and "+" markers as well as colour.
  function diffView(original, fixed) {
    var grid = document.createElement('div');
    grid.className = 'diff';
    grid.setAttribute('role', 'table');
    grid.setAttribute('aria-label', 'Your program and the suggested fix');
    function cell(cls, parts, marker) {
      var d = document.createElement('div');
      d.className = cls;
      d.setAttribute('role', 'cell');
      if (marker) {
        var mk = document.createElement('span');
        mk.className = 'mark';
        mk.textContent = marker + ' ';
        d.appendChild(mk);
      }
      d.appendChild(document.createTextNode(parts[0]));
      if (parts[1]) {
        var hi = document.createElement(marker === '-' ? 'del' : 'ins');
        hi.textContent = parts[1];
        d.appendChild(hi);
      }
      d.appendChild(document.createTextNode(parts[2]));
      return d;
    }
    [['', 'YOUR PROGRAM', 'SUGGESTED']].forEach(function (h) {
      h.forEach(function (t, i) {
        var d = document.createElement('div');
        d.className = 'diff-head' + (i === 0 ? ' num' : '');
        d.setAttribute('role', 'columnheader');
        d.textContent = t;
        grid.appendChild(d);
      });
    });
    // Only the changed lines and one line of context; the rest folds into "N lines unchanged".
    diffWindow(lineDiff(original, fixed), 1).forEach(function (row) {
      if (row.gap) {
        var g = document.createElement('div');
        g.className = 'diff-gap';
        g.setAttribute('role', 'cell');
        g.textContent = row.count + (row.count === 1 ? ' line' : ' lines') + ' unchanged';
        grid.appendChild(g);
        return;
      }
      var num = document.createElement('div');
      num.className = 'num' + (row.changed ? ' changed' : '');
      num.textContent = String(row.line);
      grid.appendChild(num);
      grid.appendChild(cell('code old' + (row.changed ? ' changed' : ''), row.old, row.changed ? '-' : ''));
      grid.appendChild(cell('code new' + (row.changed ? ' changed' : ''), row.new, row.changed ? '+' : ''));
    });
    return grid;
  }

  // Puts the fix in the editor, clears the old result (it belonged to the old program), and
  // offers UNDO to bring the previous program back.
  function applyFix(r) {
    app.undoText = el.code.value;
    reset();
    app.applied = true;          // guide line: "Fix applied. Press RUN." until the next run
    setGuide();
    el.code.value = r.program;
    updateExportButton();
    app.store.setProgram(app.levelKey, r.program);
    app.errorLines = [];
    app.fixLines = r.edits.map(function (e) { return e.line; });
    updateGutter();
    var lines = app.fixLines.filter(function (l, i, a) { return a.indexOf(l) === i; });
    el.messages.textContent = '';
    var div = document.createElement('div');
    div.className = 'ok';
    div.textContent = 'Fix applied to line' + (lines.length > 1 ? 's ' : ' ') + lines.join(' and ') + '.';
    var undo = document.createElement('button');
    undo.type = 'button';
    undo.id = 'undo-fix';
    undo.className = 'btn small undo-btn';
    undo.textContent = 'UNDO';
    undo.title = 'Put the previous program back';
    undo.addEventListener('click', function () {
      if (app.running || app.undoText === null) return;
      el.code.value = app.undoText;
      updateExportButton();
      app.store.setProgram(app.levelKey, app.undoText);
      app.undoText = null;
      app.fixLines = [];
      clearGhost();
      app.applied = false;
      setGuide();
      showMessage('Previous program restored.');
      el.code.focus();
    });
    div.appendChild(document.createTextNode(' '));
    div.appendChild(undo);
    el.messages.appendChild(div);
    el.code.focus();
  }

  // Keeps canvas pixel sizes matched to their containers (layout can change after load).
  function fitCanvases() {
    var gw = el.graph.parentNode.clientWidth;
    // Rebuild on a size change or a pixel-ratio change (a window moved to a high-DPI screen; defect D4).
    if (gw && (Math.abs(gw - app.graph.w) > 0.5 || app.graph.dpr !== canvasDpr())) app.graph = setupCanvas(el.graph, gw, app.graph.h);
    sizeArena();
  }

  // Sizes the arena canvas to the column width and the free space down to the bottom of
  // the window, keeping room for the legend and status line below it.
  function sizeArena() {
    var screen = el.arena.parentNode, panel = $('arena-panel');
    var w = screen.clientWidth || 600;
    var screenRect = screen.getBoundingClientRect();
    var below = panel.getBoundingClientRect().bottom - screenRect.bottom;  // legend and status line
    var top = screenRect.top + (root.scrollY || 0);
    var avail = (root.innerHeight || 900) - top - below - 16;   // body bottom padding 12 px, borders
    var h = arenaHeight(w, app.level.width, app.level.height, avail);
    if (!app.arena || Math.abs(w - app.arena.w) > 0.5 || Math.abs(h - app.arena.h) > 0.5 || app.arena.dpr !== canvasDpr()) {
      app.arena = setupCanvas(el.arena, w, h);
    }
  }

  // ---- boot animation ---------------------------------------------------
  function boot(skip) {
    var overlay = $('boot'), text = $('boot-text');
    var title = 'LOGO FOR ROBOTS';
    var done = false, timer = null, i = 0;
    function finish() {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      text.textContent = title;
      overlay.classList.add('done');
      setTimeout(function () { overlay.style.display = 'none'; }, 300);
    }
    var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (skip || reduced) { finish(); return; }
    overlay.addEventListener('click', finish);
    root.addEventListener('keydown', finish, { once: true });
    // 15 characters at 75 ms = 1.1 s, then a 0.45 s hold: 1.6 s in total.
    (function type() {
      text.textContent = title.slice(0, i);
      if (i++ < title.length) timer = setTimeout(type, 75);
      else timer = setTimeout(finish, 450);
    })();
  }

  // ---- wiring -------------------------------------------------------------
  function init() {
    ['code', 'gutter', 'run', 'reset', 'messages', 'level', 'arena', 'graph', 'status', 'why']
      .forEach(function (id) { el[id] = $(id); });
    el.hint = $('level-hint');
    el.resultPanel = $('result-panel');
    el.resultHead = $('result-head');
    el.batteryFill = $('battery-fill');
    el.batteryPct = $('battery-pct');

    app.store = createStore(function () { return root.localStorage; });
    el.seed = $('seed');
    el.seedNote = $('seed-note');
    el.seedRow = $('seed-row');
    el.levelTitle = $('level-title');
    el.chips = $('layout-chips');
    el.levelObjective = $('level-objective');
    el.hintBox = $('hint-box');
    el.runInstant = $('run-instant');
    el.guide = $('guide');
    el.exportBtn = $('export');
    el.firstSteps = $('first-steps');
    el.tabDiagnosis = $('tab-diagnosis');
    el.tabTelemetry = $('tab-telemetry');
    el.panelDiagnosis = $('panel-diagnosis');
    el.panelTelemetry = $('panel-telemetry');
    el.teleDetail = $('telemetry-detail');
    el.teleEmpty = $('telemetry-empty');
    app.tab = 'diagnosis';

    var opts = hashOptions();
    levelOptions(L.levels.CHAPTERS, L.levels.ALL_LEVELS).forEach(function (g) {
      var og = document.createElement('optgroup');
      og.label = g.label;
      g.options.forEach(function (op) {
        var o = document.createElement('option');
        o.value = op.value;
        o.textContent = op.label;
        o.setAttribute('data-base', op.label);
        og.appendChild(o);
      });
      el.level.appendChild(og);
    });
    app.seed = 1;
    function loadSeed(s) {
      if (app.running || coachBusy()) return;   // locked like the level picker (defect D3)
      loadLevel({ kind: 'challenge', seed: L.gen.clampSeed(s) });
    }
    el.seed.addEventListener('change', function () {
      var si = seedInput(el.seed.value);
      loadSeed(si.seed);
      el.seedNote.textContent = si.message;
    });
    $('seed-prev').addEventListener('click', function () { loadSeed(app.seed <= 1 ? 150 : app.seed - 1); });
    $('seed-next').addEventListener('click', function () { loadSeed(app.seed >= 150 ? 1 : app.seed + 1); });
    app.loadSeed = loadSeed;

    el.code.value = typeof opts.code === 'string' ? opts.code : EXAMPLE_PROGRAM;
    el.code.addEventListener('input', function () {
      app.errorLines = []; app.fixLines = []; updateGutter();
      if (app.levelKey) app.store.setProgram(app.levelKey, el.code.value);   // remember per level
      updateExportButton();
    });
    el.code.addEventListener('scroll', function () { el.gutter.scrollTop = el.code.scrollTop; });
    el.code.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
      else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); runInstantly(); }
    });
    updateGutter();

    el.run.addEventListener('click', function () { run(); });
    el.runInstant.addEventListener('click', function () { runInstantly(); });

    // Judge shortcuts: load the level the same way the picker does, plus a starter program.
    var sc = $('shortcuts');
    app.shortcuts = shortcutList(L.levels, L.gen);
    app.shortcuts.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small';
      b.textContent = s.label;
      b.title = s.title;
      b.addEventListener('click', function () {
        if (app.running || coachBusy()) return;
        // Shows the lesson starter without overwriting the saved program for that level (defect D2).
        loadLevel(parseLevelKey(s.key), { text: s.starter });
      });
      sc.appendChild(b);
    });

    // Export dialog: plain C++ for the program in the editor, with a Copy button.
    var dlg = $('export-dialog'), exCode = $('export-code'), exStatus = $('export-status'), exCopy = $('export-copy');
    var exTarget = $('export-target');
    function fillExport() {
      var v = exportView(el.code.value, headerText(app.level), null, exTarget.value);
      exCode.value = v.code;
      exCode.hidden = !v.ok;
      exCopy.disabled = !v.ok;
      exStatus.textContent = v.status;
      exStatus.className = 'export-status' + (v.ok ? '' : ' error');
      return v;
    }
    exTarget.addEventListener('change', fillExport);
    $('export').addEventListener('click', function () {
      var v = fillExport();
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      (v.ok ? exCopy : $('export-close')).focus();
    });
    // Keep Tab and Shift+Tab inside the open dialog. Esc closes it (native), and focus goes
    // back to the export button.
    dlg.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var items = Array.prototype.filter.call(dlg.querySelectorAll('button, textarea, select, summary, [tabindex]'), function (n) {
        return !n.disabled && !n.hidden && n.getClientRects().length > 0 && n.tabIndex >= 0;
      });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (items.indexOf(document.activeElement) < 0) { e.preventDefault(); first.focus(); }
    });
    dlg.addEventListener('close', function () { $('export').focus(); });
    $('export-close').addEventListener('click', function () {
      if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
    });
    exCopy.addEventListener('click', function () {
      function selected() {
        exCode.focus();
        exCode.select();
        var ok = false;
        try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; }
        exStatus.textContent = ok ? 'Copied to the clipboard.' : 'The code is selected. Press Ctrl+C to copy it.';
      }
      if (root.navigator && root.navigator.clipboard && root.isSecureContext) {
        root.navigator.clipboard.writeText(exCode.value).then(function () {
          exStatus.textContent = 'Copied to the clipboard.';
        }, selected);
      } else {
        selected();
      }
    });
    el.reset.addEventListener('click', function () { app.applied = false; reset(); showMessage(''); });
    el.level.addEventListener('change', function () { loadLevel(parseLevelKey(el.level.value, app.seed)); });

    var speedButtons = document.querySelectorAll('[data-speed]');
    function setSpeed(v) {
      app.speed = SPEEDS.indexOf(v) >= 0 ? v : 1;
      Array.prototype.forEach.call(speedButtons, function (b) {
        var on = +b.getAttribute('data-speed') === app.speed;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    Array.prototype.forEach.call(speedButtons, function (b) {
      b.addEventListener('click', function () { setSpeed(+b.getAttribute('data-speed')); });
    });
    setSpeed(opts.speed ? +opts.speed : 1);
    app.setSpeed = setSpeed;

    // Watch demo: the button starts the tour and, while it plays, stops it.
    $('demo').addEventListener('click', function () { if (app.tour) endTour(); else startTour(); });
    ['click', 'change', 'input', 'keydown', 'keyup', 'submit'].forEach(function (type) { document.addEventListener(type, tourGuard, true); });

    // Right-hand tabs: click, or Left/Right/Home/End while a tab has focus.
    [el.tabDiagnosis, el.tabTelemetry].forEach(function (tab) {
      tab.addEventListener('click', function () { selectTab(tab === el.tabTelemetry ? 'telemetry' : 'diagnosis'); });
      tab.addEventListener('keydown', function (e) {
        var to = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') to = app.tab === 'diagnosis' ? 'telemetry' : 'diagnosis';
        if (e.key === 'Home') to = 'diagnosis';
        if (e.key === 'End') to = 'telemetry';
        if (to) { e.preventDefault(); selectTab(to, true); }
      });
    });

    // Commands popover: the button toggles it; Esc or a click outside closes it and focus goes
    // back to the button.
    var cmdBtn = $('commands-btn'), cmdPop = $('commands-pop');
    function setCommands(open, refocus) {
      cmdPop.hidden = !open;
      cmdBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && refocus) cmdBtn.focus();
    }
    cmdBtn.addEventListener('click', function () { setCommands(cmdPop.hidden); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !cmdPop.hidden) { e.preventDefault(); setCommands(false, true); }
    });
    document.addEventListener('mousedown', function (e) {
      if (!cmdPop.hidden && !cmdPop.contains(e.target) && e.target !== cmdBtn) setCommands(false, false);
    });
    app.setCommands = setCommands;

    setupComponents();
    app.graph = setupCanvas(el.graph, el.graph.parentNode.clientWidth || 380, 320);
    // Start level: #level=4, #level=challenge&seed=75 or #level=c75; otherwise the last level
    // used (remembered in localStorage); otherwise level 1. #code= overrides the editor text.
    var startLevel = opts.level || app.store.getLastLevel() || '1';
    loadLevel(parseLevelKey(startLevel, opts.seed), typeof opts.code === 'string' ? { text: opts.code } : undefined);

    boot('autorun' in opts || 'skipboot' in opts);
    if ('autorun' in opts && run()) {
      // Optional fast-forward for screenshots: #autorun&t=SECONDS
      var until = +opts.t || 0;
      while (app.running && app.sim.state.t < until) stepOnce();
    }
    root.requestAnimationFrame(frame);
    document.body.setAttribute('data-ready', '1');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof self !== 'undefined' ? self : this);

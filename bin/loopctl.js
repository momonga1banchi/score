#!/usr/bin/env node
// @ts-check
'use strict';
/**
 * SCORE — State-machine / Contracts / Orchestration / Review / Enforcement
 * loopctl: SCOREプロトコルの実行器(依存ゼロ単一ファイル)。
 *
 * 設計: オーケストレーターは「エージェントを所有するプロセス」ではなく「ディスク上の状態機械」。
 * どのエージェント(Claude Desktop / Codex Desktop / Claude Code / Codex CLI / 人間)でも、
 *   next(プロンプト合成) → 作業 → report保存 → submit(契約検証+ゲート+遷移)
 * を繰り返せばワークフローが進む。状態はすべて .loop/ にあり、セッションを跨いで再開できる。
 *
 * loopctlが強制すること(エージェントの善意に依存しない):
 *  - 出力契約: front-matter(step/decision/summary)と必須セクション
 *  - decision: 現在ステップのrulesに定義されたidのみ受理
 *  - quality gates: コマンド実行でexit codeを照合(expect: pass|fail)
 *  - finding台帳: new/persists/resolvedの整合(存在しないIDのresolve等を拒否)
 *  - ループ監視: 同一findingの持続・サイクル超過で自動エスカレーション
 *  - 人間ゲート: approve/rejectが記録されるまで遷移しない
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// ---------------------------------------------------------------- utilities
function die(msg, code = 1) { console.error(`[loopctl] ERROR: ${msg}`); process.exit(code); }
function say(msg) { console.log(`[loopctl] ${msg}`); }
function readJson(f) { return JSON.parse(fs.readFileSync(f, 'utf8')); }
function writeJson(f, obj) { fs.writeFileSync(f, JSON.stringify(obj, null, 2) + '\n'); }
function nowIso() { return new Date().toISOString(); }

/** モデル混成(docs/04-model-mixing.md): stepのtierと推奨実行者の説明 */
const TIER_HINTS = {
  design: '設計・判定tier — 高能力モデル推奨(例: Claude Fable 5)。仕様・設計・レビュー・受け入れ判定',
  impl: '実装tier — 実装特化モデルで可(例: GPT-5.5 / Codex)。設計書とテストの範囲内で作業',
  any: '任意'
};

/** fs.cpSyncはマウントFSでmode保存に失敗することがあるため、素朴な再帰コピーを使う */
function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s2 = path.join(src, e.name), d2 = path.join(dest, e.name);
    if (e.isDirectory()) copyTree(s2, d2);
    else fs.writeFileSync(d2, fs.readFileSync(s2));
  }
}

/** .loop/ をcwdから上方向に探す。なければスクリプト位置(.loop/bin)から推定。 */
function findLoopDir() {
  let dir = process.cwd();
  for (;;) {
    const cand = path.join(dir, '.loop');
    if (fs.existsSync(path.join(cand, 'state.json'))) return cand;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const fromScript = path.resolve(__dirname, '..');
  if (path.basename(fromScript) === '.loop' && fs.existsSync(path.join(fromScript, 'state.json'))) return fromScript;
  return null;
}

class Ctx {
  constructor(loopDir) {
    this.loopDir = loopDir;
    this.projectRoot = path.dirname(loopDir);
    this.statePath = path.join(loopDir, 'state.json');
    this.state = readJson(this.statePath);
  }
  save() { writeJson(this.statePath, this.state); }
  journal(event) {
    const entry = { ts: nowIso(), ...event };
    fs.appendFileSync(path.join(this.loopDir, 'journal.jsonl'), JSON.stringify(entry) + '\n');
  }
  workflow(name) {
    const f = path.join(this.loopDir, 'workflows', `${name}.json`);
    if (!fs.existsSync(f)) die(`workflow定義がない: ${f}`);
    return readJson(f);
  }
  step() {
    const wf = this.workflow(this.state.workflow);
    const st = wf.steps.find((s) => s.name === this.state.step);
    if (!st) die(`workflow ${wf.name} にステップ ${this.state.step} がない`);
    return { wf, st };
  }
  facet(kind, name) {
    const f = path.join(this.loopDir, 'facets', kind, `${name}.md`);
    if (!fs.existsSync(f)) die(`facetがない: facets/${kind}/${name}.md`);
    return fs.readFileSync(f, 'utf8').trim();
  }
  gatesConfig() { return readJson(path.join(this.loopDir, 'gates.json')); }
}

// ---------------------------------------------------------------- init
function cmdInit(args) {
  const target = args[0] ? path.resolve(args[0]) : die('usage: loopctl init <projectDir> [--workflow name]');
  const wfName = args.includes('--workflow') ? args[args.indexOf('--workflow') + 1] : 'greenfield';
  const fwRoot = path.resolve(__dirname, '..'); // フレームワークリポジトリのルート
  const fwDir = path.join(fwRoot, 'framework');
  if (!fs.existsSync(fwDir)) die(`frameworkディレクトリが見つからない: ${fwDir}(フレームワークのbin/から実行すること)`);
  const loopDir = path.join(target, '.loop');
  if (fs.existsSync(path.join(loopDir, 'state.json'))) die(`既に初期化済み: ${loopDir}`);

  fs.mkdirSync(path.join(loopDir, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(loopDir, 'reports'), { recursive: true });
  copyTree(path.join(fwDir, 'facets'), path.join(loopDir, 'facets'));
  copyTree(path.join(fwDir, 'workflows'), path.join(loopDir, 'workflows'));
  fs.writeFileSync(path.join(loopDir, 'bin', 'loopctl.js'), fs.readFileSync(__filename));

  const wf = readJson(path.join(loopDir, 'workflows', `${wfName}.json`));
  writeJson(path.join(loopDir, 'gates.json'), {
    '//': 'quality gates。foundationステップでプロジェクト実態に合わせて整備する。コマンドはプロジェクトルートで実行される。',
    quick: [],
    full: []
  });
  writeJson(path.join(loopDir, 'state.json'), {
    workflow: wfName,
    step: wf.initial_step,
    status: 'running',           // running | awaiting_human | complete | aborted
    stepIterations: { [wf.initial_step]: 1 },
    totalSubmits: 0,
    stack: [],                   // subworkflowの戻り先 [{workflow, returnRules}]
    vars: {},                    // set_* front-matterで更新される文脈変数(slice等)
    findings: { open: {}, resolved: {} },
    cycles: {},                  // loop_monitor用カウンタ
    pendingReport: null,
    awaitingNote: null
  });
  fs.writeFileSync(path.join(loopDir, 'PROTOCOL.md'), PROTOCOL_MD);
  say(`初期化完了: ${loopDir} (workflow: ${wfName})`);
  say(`次の一手: cd ${target} && node .loop/bin/loopctl.js next`);
}

// ---------------------------------------------------------------- status
function cmdStatus(ctx) {
  const s = ctx.state;
  const open = Object.keys(s.findings.open);
  console.log(`workflow : ${s.workflow}${s.stack.length ? `(stack depth ${s.stack.length})` : ''}`);
  const curStep = (() => { try { return ctx.step().st; } catch { return null; } })();
  console.log(`step     : ${s.step} (iteration ${s.stepIterations[s.step] || 1})`);
  if (curStep && curStep.kind !== 'human') console.log(`tier     : ${curStep.tier || 'any'} — ${TIER_HINTS[curStep.tier || 'any'] || ''}`);
  console.log(`status   : ${s.status}${s.awaitingNote ? ` — ${s.awaitingNote}` : ''}`);
  console.log(`vars     : ${JSON.stringify(s.vars)}`);
  console.log(`findings : open ${open.length}${open.length ? ` [${open.join(', ')}]` : ''} / resolved ${Object.keys(s.findings.resolved).length}`);
  console.log(`submits  : ${s.totalSubmits}`);
  if (s.status === 'awaiting_human') {
    console.log(`\n人間の操作待ち。承認: node .loop/bin/loopctl.js approve --note "..."`);
    console.log(`             差戻し: node .loop/bin/loopctl.js reject --note "..."`);
  } else if (s.status === 'running') {
    console.log(`\n次の一手: node .loop/bin/loopctl.js next`);
  }
}

// ---------------------------------------------------------------- prompt合成
function reportPathFor(ctx, stepName) {
  const seq = String(ctx.state.totalSubmits + 1).padStart(3, '0');
  const iter = ctx.state.stepIterations[stepName] || 1;
  return path.join('.loop', 'reports', `${seq}-${stepName}-i${iter}.md`);
}

function renderContext(ctx, st) {
  const parts = [];
  const items = st.context || [];
  const v = ctx.state.vars;
  const tryRead = (rel, label) => {
    const f = path.join(ctx.projectRoot, rel);
    if (fs.existsSync(f)) parts.push(`### ${label}(${rel})\n\n${fs.readFileSync(f, 'utf8').trim()}`);
    else parts.push(`### ${label}\n\n(まだ存在しない: ${rel})`);
  };
  for (const item of items) {
    if (item === 'brief') tryRead('docs/product/brief.md', 'プロダクト概要');
    else if (item === 'backlog') tryRead('docs/product/backlog.md', 'バックログ');
    else if (item === 'spec') {
      if (v.slice) tryRead(`docs/specs/${v.slice}.md`, `現在のスライス仕様(${v.slice})`);
      else parts.push('### 現在のスライス仕様\n\n(sliceが未選択)');
    } else if (item === 'last_report') {
      const last = ctx.state.lastReportPath;
      if (last && fs.existsSync(path.join(ctx.projectRoot, last))) {
        parts.push(`### 直前のレポート(${last})\n\n${fs.readFileSync(path.join(ctx.projectRoot, last), 'utf8').trim()}`);
      }
    } else if (item === 'design') {
      if (v.slice) tryRead(`docs/specs/${v.slice}-design.md`, `実装設計書(${v.slice})`);
      else parts.push('### 実装設計書\n\n(sliceが未選択)');
    } else if (item === 'standards') {
      tryRead('docs/standards/coding-standards.md', 'プロジェクト・コーディング規約');
    } else if (item === 'open_findings') {
      const open = Object.entries(ctx.state.findings.open);
      parts.push('### 未解消finding\n\n' + (open.length
        ? open.map(([id, f]) => `- ${id} [${f.severity || '-'}] ${f.title}(初出: ${f.firstStep} i${f.firstIteration}, 持続${f.persistCount}回)`).join('\n')
        : '(なし)'));
    } else if (item === 'gates') {
      const g = ctx.gatesConfig();
      parts.push('### quality gates定義(.loop/gates.json)\n\n```json\n' + JSON.stringify({ quick: g.quick, full: g.full }, null, 2) + '\n```');
    } else if (item === 'journal_tail') {
      const jf = path.join(ctx.loopDir, 'journal.jsonl');
      const lines = fs.existsSync(jf) ? fs.readFileSync(jf, 'utf8').trim().split('\n').slice(-8) : [];
      parts.push('### 直近のjournal\n\n```\n' + lines.join('\n') + '\n```');
    }
  }
  return parts.join('\n\n');
}

function composePrompt(ctx) {
  const { wf, st } = ctx.step();
  if (st.kind === 'human') {
    return null; // 人間ゲートはnextでは合成しない
  }
  const iter = ctx.state.stepIterations[st.name] || 1;
  const reportRel = reportPathFor(ctx, st.name);
  const subst = (text) => text
    .replaceAll('{step_iteration}', String(iter))
    .replaceAll('{slice}', ctx.state.vars.slice || '(未選択)')
    .replaceAll('{report_path}', reportRel);

  const sections = [];
  sections.push(`<!-- loopctl composed prompt | workflow: ${wf.name} | step: ${st.name} | iteration: ${iter} -->`);
  sections.push(`# ステップ: ${st.name}(${wf.name} / iteration ${iter})`);
  sections.push(`> **推奨実行者tier: ${st.tier || 'any'}** — ${TIER_HINTS[st.tier || 'any'] || ''}\n> 異なるtierのモデルで実行する場合、レポートのfront-matterに \`executor: <モデル名>\` を記録すること。`);
  sections.push(`## あなたの役割(Persona)\n\n${subst(ctx.facet('personas', st.persona))}`);
  for (const k of st.knowledge || []) sections.push(`## 参照知識: ${k}(Knowledge)\n\n${subst(ctx.facet('knowledge', k))}`);
  const ctxMd = renderContext(ctx, st);
  if (ctxMd) sections.push(`## 文脈(Context)\n\n${ctxMd}`);
  sections.push(`## このステップでやること(Instruction)\n\n${subst(ctx.facet('instructions', st.instruction))}`);
  for (const p of st.policies || []) sections.push(`## 守ること: ${p}(Policy)\n\n${subst(ctx.facet('policies', p))}`);
  sections.push(`## 出力契約(Output Contract)\n\n${subst(ctx.facet('output-contracts', st.output_contract))}`);

  const rules = st.rules.map((r) => `| \`${r.id}\` | ${r.when} |`).join('\n');
  sections.push(`## decision候補(この中から1つをfront-matterのdecisionに書く)\n\n| decision | 条件 |\n|---|---|\n${rules}`);
  sections.push([
    '## プロトコル(必ず守る)',
    '',
    `1. 上記の指示に従って作業する。作業ディレクトリはこのプロジェクトのルート。`,
    `2. レポートを出力契約の形式で **${reportRel}** に保存する。`,
    `3. \`node .loop/bin/loopctl.js submit\` を実行する。検証・quality gates・状態遷移はloopctlが行う。`,
    `4. submitが拒否されたら、拒否理由を直してから再submitする(契約やdecisionを偽らない)。`,
    `5. このステップの範囲外の作業をしない。判断に迷う場合はdecisionで該当する分岐を選び、レポートに理由を書く。`
  ].join('\n'));
  return sections.join('\n\n');
}

function cmdNext(ctx, args) {
  const s = ctx.state;
  if (s.status === 'complete') { say('ワークフローは完了済み。'); return; }
  if (s.status === 'aborted') { say('ワークフローはabort済み。journalを確認。'); return; }
  if (s.status === 'awaiting_human') { cmdStatus(ctx); return; }
  const { st } = ctx.step();
  if (st.kind === 'human') { // humanステップに到達したら待ち状態へ
    s.status = 'awaiting_human';
    s.awaitingNote = st.note || `${st.name}: 人間の承認待ち`;
    ctx.save();
    ctx.journal({ event: 'await_human', step: st.name, note: s.awaitingNote });
    cmdStatus(ctx);
    return;
  }
  const prompt = composePrompt(ctx);
  const out = path.join(ctx.loopDir, 'current-prompt.md');
  fs.writeFileSync(out, prompt + '\n');
  s.pendingReport = reportPathFor(ctx, st.name);
  ctx.save();
  if (args.includes('--print')) console.log(prompt);
  else {
    say(`プロンプトを合成した: ${path.relative(process.cwd(), out)}`);
    say(`実行者はこのファイルの指示に従い、レポートを ${s.pendingReport} に保存してsubmitすること。`);
  }
}

// ---------------------------------------------------------------- report解析
function parseReport(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return { error: 'front-matter(--- ... ---)がない' };
  /** @type {Record<string,string>} */
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  const findings = [];
  for (const line of raw.split('\n')) {
    const f = line.match(/^\|\s*(F-[A-Za-z0-9-]+)\s*\|\s*(new|persists|resolved)\s*\|\s*([^|]*)\|\s*([^|]*)\|\s*([^|]*)\|/);
    if (f) findings.push({ id: f[1], status: f[2], severity: f[3].trim(), evidence: f[4].trim(), title: f[5].trim() });
  }
  return { raw, fm, findings };
}

function requiredSections(contractMd) {
  const m = contractMd.match(/<!--\s*required-sections:\s*([^>]*?)-->/);
  if (!m) return [];
  return m[1].split(',').map((s) => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- gates
function runGates(ctx, gatesSpec, label) {
  if (!gatesSpec) return { ok: true, results: [] };
  const cfg = ctx.gatesConfig();
  const list = Array.isArray(gatesSpec) ? gatesSpec
    : gatesSpec.inline ? gatesSpec.inline
    : cfg[gatesSpec] || [];
  if (!Array.isArray(list)) die(`gates定義が不正: ${JSON.stringify(gatesSpec)}`);
  const results = [];
  let ok = true;
  for (const g of list) {
    const t0 = Date.now();
    const r = spawnSync('bash', ['-lc', g.cmd], { cwd: ctx.projectRoot, encoding: 'utf8', timeout: (g.timeout_sec || 300) * 1000 });
    const expectFail = g.expect === 'fail';
    const passed = expectFail ? r.status !== 0 : r.status === 0;
    ok = ok && passed;
    results.push({ name: g.name, cmd: g.cmd, expect: g.expect || 'pass', exit: r.status, passed, ms: Date.now() - t0 });
    const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-12).join('\n');
    console.log(`[gate:${label}] ${passed ? 'PASS' : 'FAIL'} ${g.name} (exit ${r.status}${expectFail ? ', expected fail' : ''}, ${Date.now() - t0}ms)`);
    if (!passed && tail) console.log(tail.split('\n').map((l) => `    ${l}`).join('\n'));
  }
  return { ok, results };
}

function cmdGate(ctx, args) {
  const profile = args[0] || 'full';
  const { ok } = runGates(ctx, profile, profile);
  process.exit(ok ? 0 : 1);
}

// ---------------------------------------------------------------- findings台帳
function applyFindings(ctx, st, findings) {
  const errors = [];
  const open = ctx.state.findings.open;
  const resolved = ctx.state.findings.resolved;
  const iter = ctx.state.stepIterations[st.name] || 1;
  const seen = new Set();
  for (const f of findings) {
    if (seen.has(f.id)) { errors.push(`finding重複: ${f.id}`); continue; }
    seen.add(f.id);
    if (f.status === 'new') {
      if (open[f.id] || resolved[f.id]) errors.push(`finding ${f.id} は既出。newではなくpersists/resolvedを使う`);
      else open[f.id] = { title: f.title, severity: f.severity, evidence: f.evidence, firstStep: st.name, firstIteration: iter, persistCount: 0 };
    } else if (f.status === 'persists') {
      if (!open[f.id]) errors.push(`finding ${f.id} はopenに存在しないのでpersists不可`);
      else { open[f.id].persistCount += 1; open[f.id].lastEvidence = f.evidence; }
    } else if (f.status === 'resolved') {
      if (!open[f.id]) errors.push(`finding ${f.id} はopenに存在しないのでresolved不可`);
      else { resolved[f.id] = { ...open[f.id], resolvedAt: nowIso(), resolveEvidence: f.evidence }; delete open[f.id]; }
    }
  }
  return errors;
}

// ---------------------------------------------------------------- 遷移
function enterStep(ctx, stepName) {
  const s = ctx.state;
  s.step = stepName;
  s.stepIterations[stepName] = (s.stepIterations[stepName] || 0) + 1;
  s.pendingReport = null;
}

function advance(ctx, rule, reportRel) {
  const s = ctx.state;
  let next = rule.next;

  // loop monitor: 戻りエッジの監視
  const { wf, st } = ctx.step();
  const mon = wf.loop_monitors || [];
  for (const m of mon) {
    const key = m.cycle.join('>');
    // 降下エッジ(cycle[0]→cycle[1])のみをサイクル1回と数える
    if (st.name === m.cycle[0] && next === m.cycle[1]) {
      s.cycles[key] = (s.cycles[key] || 0) + 1;
      const persistMax = Math.max(0, ...Object.values(s.findings.open).map((f) => f.persistCount));
      if (s.cycles[key] >= m.max_cycles || persistMax >= m.persist_threshold) {
        const reason = s.cycles[key] >= m.max_cycles
          ? `サイクル${key}が${s.cycles[key]}回(上限${m.max_cycles})`
          : `findingが${persistMax}回持続(上限${m.persist_threshold})`;
        ctx.journal({ event: 'loop_monitor_escalation', cycle: key, reason });
        say(`loop monitor発動: ${reason} → ${m.escalate_to}`);
        next = m.escalate_to;
        s.cycles[key] = 0;
      }
    } else if (m.reset_on && m.reset_on === rule.id) {
      s.cycles[key] = 0;
    }
  }

  if (next === 'COMPLETE') {
    if (s.stack.length > 0) { // subworkflowから親へ復帰
      const frame = s.stack.pop();
      s.workflow = frame.workflow;
      const ret = frame.returnRules.find((r) => r.id === 'complete') || die('親workflowにcomplete戻り規則がない');
      ctx.journal({ event: 'subworkflow_complete', resume: frame.workflow });
      enterStep(ctx, ret.next);
    } else {
      s.status = 'complete';
      ctx.journal({ event: 'workflow_complete' });
      say('ワークフロー完了。');
    }
  } else if (next === 'ABORT') {
    if (s.stack.length > 0) {
      const frame = s.stack.pop();
      s.workflow = frame.workflow;
      const ret = frame.returnRules.find((r) => r.id === 'aborted') || frame.returnRules.find((r) => r.id === 'escalated');
      if (ret) { enterStep(ctx, ret.next); } else { s.status = 'aborted'; }
    } else s.status = 'aborted';
    ctx.journal({ event: 'abort', report: reportRel });
  } else {
    // subworkflow呼び出しステップへの遷移か?
    const wfNow = ctx.workflow(s.workflow);
    const target = wfNow.steps.find((x) => x.name === next);
    if (!target) die(`遷移先ステップがない: ${next}`);
    if (target.kind === 'subworkflow') {
      s.stack.push({ workflow: s.workflow, returnRules: target.rules });
      const sub = ctx.workflow(target.workflow);
      s.workflow = target.workflow;
      ctx.journal({ event: 'subworkflow_enter', workflow: target.workflow });
      enterStep(ctx, sub.initial_step);
    } else {
      enterStep(ctx, next);
    }
  }
  ctx.save();
}

// ---------------------------------------------------------------- submit
function cmdSubmit(ctx, args) {
  const s = ctx.state;
  if (s.status !== 'running') die(`submit不可(status: ${s.status})`);
  const { st } = ctx.step();
  if (st.kind === 'human') die('humanステップはapprove/rejectで進める');
  const reportRel = args[0] || s.pendingReport;
  if (!reportRel) die('レポートパス不明。先に next を実行すること');
  const reportAbs = path.join(ctx.projectRoot, reportRel);
  if (!fs.existsSync(reportAbs)) die(`レポートがない: ${reportRel}`);

  const rep = parseReport(reportAbs);
  if (rep.error) die(`レポート不正: ${rep.error}`);
  const fm = rep.fm;

  // 1) front-matter検証
  for (const key of ['step', 'decision', 'summary']) {
    if (!fm[key]) die(`front-matterに ${key} がない`);
  }
  if (fm.step !== st.name) die(`front-matterのstep(${fm.step})が現在のステップ(${st.name})と不一致`);
  const rule = st.rules.find((r) => r.id === fm.decision);
  if (!rule) die(`decision「${fm.decision}」は許可されていない。候補: ${st.rules.map((r) => r.id).join(', ')}`);

  // 2) 出力契約の必須セクション
  const contract = ctx.facet('output-contracts', st.output_contract);
  const missing = requiredSections(contract).filter((sec) => !new RegExp(`^##\\s+${sec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm').test(rep.raw));
  if (missing.length) die(`出力契約の必須セクション欠落: ${missing.join(', ')}`);

  // 3) findings台帳
  const fErrors = applyFindings(ctx, st, rep.findings);
  if (fErrors.length) die(`findings不整合:\n  - ${fErrors.join('\n  - ')}`);

  // 4) decision別の追加要求(ルールにgatesがあれば実行して強制)
  const gatesSpec = rule.gates !== undefined ? rule.gates : st.gates;
  const gateRun = runGates(ctx, gatesSpec, st.name);
  if (!gateRun.ok) {
    ctx.journal({ event: 'submit_rejected', step: st.name, decision: fm.decision, reason: 'gates_failed', gates: gateRun.results, report: reportRel });
    die('quality gatesが通っていないため遷移しない。赤を修正して再submitすること');
  }

  // 5) rejectデシジョンにはfindingsが必要(空rejectの禁止)
  if (rule.requires_findings && !rep.findings.some((f) => f.status === 'new' || f.status === 'persists')) {
    die(`decision「${fm.decision}」にはnew/persistsのfindingが最低1件必要(根拠なきrejectの禁止)`);
  }

  // 6) set_* 変数
  for (const [k, v] of Object.entries(fm)) {
    if (k.startsWith('set_')) s.vars[k.slice(4)] = v;
  }

  s.totalSubmits += 1;
  s.lastReportPath = reportRel;
  ctx.journal({ event: 'submit', step: st.name, iteration: s.stepIterations[st.name] || 1, decision: fm.decision, summary: fm.summary, executor: fm.executor || null, report: reportRel, gates: gateRun.results.map((g) => `${g.name}:${g.passed ? 'pass' : 'fail'}`), findings: rep.findings.map((f) => `${f.id}:${f.status}`) });
  say(`受理: step=${st.name} decision=${fm.decision}`);
  advance(ctx, rule, reportRel);
  if (ctx.state.status === 'running') {
    say(`次のステップ: ${ctx.state.step} → node .loop/bin/loopctl.js next`);
  }
}

// ---------------------------------------------------------------- human gate
function cmdHumanDecision(ctx, decision, args) {
  const s = ctx.state;
  const { st } = ctx.step();
  if (s.status !== 'awaiting_human') {
    if (st.kind === 'human') { s.status = 'awaiting_human'; } else die(`人間ゲート待ちではない(status: ${s.status}, step: ${s.step})`);
  }
  const noteIdx = args.indexOf('--note');
  const note = noteIdx >= 0 ? args[noteIdx + 1] : '';
  const rule = st.rules.find((r) => r.id === decision);
  if (!rule) die(`このゲートに ${decision} 分岐がない。候補: ${st.rules.map((r) => r.id).join(', ')}`);
  s.status = 'running';
  s.awaitingNote = null;
  ctx.journal({ event: `human_${decision}`, step: st.name, note });
  say(`人間の${decision}を記録した${note ? `: ${note}` : ''}`);
  advance(ctx, rule, null);
  if (ctx.state.status === 'running') say(`次のステップ: ${ctx.state.step} → node .loop/bin/loopctl.js next`);
}

// ---------------------------------------------------------------- start(新しいランを開始)
function cmdStart(ctx, args) {
  const wfName = args[0] || die('usage: loopctl start <workflow>(例: evolution)');
  const force = args.includes('--force');
  const s = ctx.state;
  if (!['complete', 'aborted'].includes(s.status) && !force) {
    die(`現在のラン(${s.workflow}/${s.step}, ${s.status})が終わっていない。完了させるか --force を付けること`);
  }
  const openCount = Object.keys(s.findings.open).length;
  if (openCount > 0 && !force) die(`open findingが${openCount}件残っている。解消するか --force を付けること`);
  const wf = ctx.workflow(wfName); // 存在検証
  ctx.journal({ event: 'run_start', workflow: wfName, previous: { workflow: s.workflow, step: s.step, status: s.status } });
  s.workflow = wfName;
  s.step = wf.initial_step;
  s.status = 'running';
  s.stepIterations = { [wf.initial_step]: 1 };
  s.stack = [];
  s.vars = {};
  s.cycles = {};
  s.pendingReport = null;
  s.awaitingNote = null;
  // findings.resolved・journal・reports・totalSubmitsは資産として継続する
  ctx.save();
  say(`新しいラン開始: ${wfName}(initial: ${wf.initial_step})`);
  say(`次の一手: node .loop/bin/loopctl.js next`);
}

// ---------------------------------------------------------------- journal
function cmdJournal(ctx, args) {
  const n = Number(args[0] || 20);
  const jf = path.join(ctx.loopDir, 'journal.jsonl');
  if (!fs.existsSync(jf)) return say('journalはまだ空');
  const lines = fs.readFileSync(jf, 'utf8').trim().split('\n').slice(-n);
  for (const l of lines) {
    const e = JSON.parse(l);
    console.log(`${e.ts}  ${e.event.padEnd(26)} ${e.step || ''} ${e.decision || ''} ${e.note || e.reason || ''}`.trimEnd());
  }
}

// ---------------------------------------------------------------- PROTOCOL.md(initで配布)
const PROTOCOL_MD = `# SCORE プロトコル(エージェント向けクイックリファレンス)

このプロジェクトはSCORE(実行器: loopctl)でオーケストレーションされている。
SCORE = State-machine / Contracts / Orchestration / Review / Enforcement。どのAIエージェント/人間でも:

1. \`node .loop/bin/loopctl.js status\` — 現在地を確認
2. \`node .loop/bin/loopctl.js next\` — 現在ステップのプロンプトを .loop/current-prompt.md に合成
3. current-prompt.md の指示通りに作業し、レポートを指定パスに保存
4. \`node .loop/bin/loopctl.js submit\` — 検証・quality gates・遷移はloopctlが強制する
5. 繰り返し。人間ゲートでは approve / reject を人間が実行する

ランが complete になった後の追加開発は \`node .loop/bin/loopctl.js start evolution\` で新しいランを始める。

ルール: submitを飛ばして作業を進めない。decisionを偽らない。ゲートが赤なら直す。
状態は .loop/state.json、履歴は .loop/journal.jsonl にあり、どのセッションからでも再開できる。
`;

// ---------------------------------------------------------------- main
function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'init') return cmdInit(args);
  if (!cmd || cmd === 'help') {
    console.log('usage: loopctl <init|status|next|submit|approve|reject|gate|journal|start> [args]');
    console.log('  init <dir>        新規プロジェクトに .loop/ を作る(最初の一歩はこれ)');
    console.log('  start <workflow>  完了済みプロジェクトで新しいランを開始(例: start evolution)');
    return;
  }
  const loopDir = findLoopDir() || die('.loop/ が見つからない(loopctl init <dir> で初期化)');
  const ctx = new Ctx(loopDir);
  if (cmd === 'status') return cmdStatus(ctx);
  if (cmd === 'next') return cmdNext(ctx, args);
  if (cmd === 'submit') return cmdSubmit(ctx, args);
  if (cmd === 'approve') return cmdHumanDecision(ctx, 'approve', args);
  if (cmd === 'reject') return cmdHumanDecision(ctx, 'reject', args);
  if (cmd === 'gate') return cmdGate(ctx, args);
  if (cmd === 'journal') return cmdJournal(ctx, args);
  if (cmd === 'start') return cmdStart(ctx, args);
  die(`未知のコマンド: ${cmd}`);
}
main();

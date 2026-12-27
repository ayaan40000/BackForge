// Expert Panel UI (v4.11): prepare packet for Muse, record the verdict,
// attach marked-up images, accept/dismiss the bounded focus plan.
// All panel text renders as text (htm interpolation), never as HTML.
import { html, useState, useEffect } from '../../vendor/htm-preact.mjs';
import { Icon } from '../ui/icons.js';
import { Sheet } from '../ui/kit.js';
import { state, update } from '../store.js';
import { lib, ctx, savedMoves } from '../data.js';
import { dayStr } from '../engine/dates.js';
import { VIEWS, PHOTO_LABEL } from '../engine/photo.js';
import { buildPanelRequest, parsePanelResult, acceptPlan, dismissPlan, activePanelPlan, EXPERTS } from '../engine/panel.js';
import * as media from '../media.js';

const nameOf = id => lib().get(id)?.name || savedMoves().find(e => e.id === id)?.n || id;

export function PanelSection({ cap, prev, ready, refresh }) {
  const S = state();
  const [sheet, setSheet] = useState(false), [msg, setMsg] = useState(''), [urls, setUrls] = useState({});
  const res = (S.panel?.results || []).at(-1);
  const plan = activePanelPlan(S, dayStr());
  useEffect(() => {
    (async () => {
      const o = {};
      for (const id of Object.values(res?.annotated || {})) o[id] = await media.url(id);
      setUrls(o);
    })();
  }, [JSON.stringify(res?.annotated || {})]);

  const prepare = async () => {
    const req = buildPanelRequest({ capture: cap, prevCapture: prev, S: state(), today: dayStr(), lib: lib(), ctx: ctx(), saved: savedMoves() });
    update(x => {
      x.panel.requests.push({ requestId: req.requestId, date: dayStr(), views: Object.keys(cap.views || {}) });
      const c = x.posture.captures.find(y => y.id === cap.id);
      if (c) c.panelRequestId = req.requestId;
    });
    const files = [new File([JSON.stringify(req, null, 1)], 'backforge-panel-request.json', { type: 'application/json' })];
    for (const v of VIEWS) { const id = cap.views[v.id]; if (id) files.push(new File([await media.get(id)], v.id + '.jpg', { type: 'image/jpeg' })); }
    if (prev) for (const v of VIEWS) { const id = prev.views?.[v.id]; if (id) { const b = await media.get(id); if (b) files.push(new File([b], 'prev-' + v.id + '.jpg', { type: 'image/jpeg' })); } }
    let copied = false;
    try { await navigator.clipboard?.writeText(req.prompt); copied = true; } catch {}
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files, title: 'BackForge expert panel review', text: req.prompt });
        setMsg('Shared with the panel prompt. Muse returns the debate, marked-up images, report, plan and one JSON block — record that JSON here.');
        refresh(); return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); await new Promise(r => setTimeout(r, 250)); }
    setMsg(`Downloaded ${files.length} files${copied ? ' and copied the panel prompt' : ''}. Paste the prompt into Muse chat, attach the files, then record the JSON Muse returns.`);
    refresh();
  };

  const attach = async fileList => {
    if (!res || !fileList?.length) return;
    let n = 0;
    for (const f of fileList) {
      try {
        const norm = await media.normalise(f);
        const m = /annotated-(side-right|side-left|front|back)/i.exec(f.name);
        const view = m ? m[1].toLowerCase() : `unassigned-${Date.now().toString(36)}-${n}`;
        const pid = 'ann-' + Date.now().toString(36) + '-' + view;
        await media.put(pid, norm.blob);
        update(x => { const r = x.panel.results.at(-1); if (r) r.annotated = { ...(r.annotated || {}), [view]: pid }; });
        n++;
      } catch {}
    }
    setMsg(n ? `${n} marked-up image${n > 1 ? 's' : ''} attached to the panel verdict.` : 'Could not attach those images.');
    refresh();
  };

  return html`<section class="card glass">
    <div class="kicker">Expert panel review</div>
    <div class="headline mt-1">Three experts, one verdict</div>
    <p class="callout mt-2">A physiotherapist (safety veto), a posture specialist and an exercise specialist debate your photos, mark them up, and build a plan from your safe catalogue only. BackForge is a static page with no server, so it cannot message Muse directly — one tap copies the full panel prompt and shares/downloads the packet and photos; you paste and attach in Muse chat, and Muse does the rest.</p>
    ${cap ? html`
      <button class="btn primary big mt-3" disabled=${!ready} onClick=${prepare}><${Icon} n="spark" s=${18} /> Expert panel review — prepare for Muse</button>
      <p class="caption mt-2">${ready
        ? `Packet: backforge-panel-request.json (assessment, safety rules, safe catalogue, landmark spec) + ${Object.keys(cap.views || {}).length} photo${Object.keys(cap.views || {}).length > 1 ? 's' : ''}${prev ? ' + previous set' : ''}. Nothing leaves this device until you share or attach it.`
        : 'Needs the front view and at least one side view first.'}</p>
      <div class="row wrap mt-3"><button class="btn ghost" onClick=${() => setSheet(true)}>Record panel verdict</button></div>`
    : html`<p class="caption mt-2">Start a photo check above, then prepare the panel packet here.</p>
      <div class="row wrap mt-3"><button class="btn ghost" onClick=${() => setSheet(true)}>Record panel verdict</button></div>`}
    ${msg && html`<p class="caption mt-2" role="status">${msg}</p>`}
    ${res && html`<div class="mt-4">
      <div class="kicker">Latest panel verdict · ${res.date}${res.decision === 'accepted' ? ' · focus plan accepted' : res.decision === 'dismissed' ? ' · dismissed' : ''}</div>
      ${res.summary && html`<p class="mt-2">${res.summary}</p>`}
      ${Object.keys(res.patterns || {}).length > 0 && html`<div class="chips mt-3">${Object.entries(res.patterns).map(([k, p]) => html`<span class="chip sm">${PHOTO_LABEL[k] || k}: ${p?.grade || '—'}</span>`)}</div>`}
      ${(res.priorities || []).length > 0 && html`<div class="kicker mt-4 mb-2">Priorities</div><ol class="callout" style="padding-left:18px">${res.priorities.map(p => html`<li>${p}</li>`)}</ol>`}
      ${(res.plan?.micro || []).length > 0 && html`<div class="kicker mt-4 mb-2">Micro first (~2 min — counts as done)</div>
        <div class="list">${res.plan.micro.map(x => html`<div><span class="grow"><span class="t">${nameOf(x.id)}</span><br/><span class="d">${x.dose}${x.why ? ' — ' + x.why : ''}</span></span></div>`)}</div>`}
      ${(res.plan?.daily || []).length > 0 && html`<details class="more mt-3"><summary>Daily block (${res.plan.daily.length} moves)</summary>
        <div class="list mt-2">${res.plan.daily.map(x => html`<div><span class="grow"><span class="t">${nameOf(x.id)}</span><br/><span class="d">${x.dose}${x.why ? ' — ' + x.why : ''}</span></span></div>`)}</div></details>`}
      ${res.plan?.weekly && html`<p class="callout mt-3"><strong>Weekly shape:</strong> ${res.plan.weekly}</p>`}
      ${(res.plan?.avoid || []).length > 0 && html`<p class="callout mt-2"><strong>Avoid:</strong> ${res.plan.avoid.join('; ')}</p>`}
      <p class="caption mt-2">Retest in ${res.plan?.retestWeeks || 4} weeks. Photos are observations — your assessed plan changes only from your own tests.</p>
      ${(res.debate || []).length > 0 && html`<details class="more mt-3"><summary>Panel debate (${res.debate.length} turns)</summary>
        <div class="list mt-2">${res.debate.map(d => html`<div style="align-items:flex-start"><span class="grow"><span class="t">${EXPERTS[d.expert] || d.expert}</span><br/><span class="d">${d.text}</span></span></div>`)}</div></details>`}
      ${Object.keys(res.annotated || {}).length > 0 && html`<div class="photo-grid mt-3">${Object.entries(res.annotated).map(([view, id]) => html`
        <figure class="photo-cell glass-thin"><div class="photo-frame">${urls[id] && html`<img src=${urls[id]} alt=${'Marked-up ' + view + ' photo'} />`}</div><figcaption class="caption">${view}</figcaption></figure>`)}</div>`}
      <div class="row wrap mt-4" style="gap:8px">
        <label class="btn ghost">Attach marked-up images<input type="file" accept="image/*" multiple hidden onChange=${e => { attach([...e.target.files]); e.target.value = ''; }} /></label>
        ${res.decision !== 'accepted' && ((res.plan?.micro || []).length || (res.plan?.daily || []).length) > 0 && html`<button class="btn primary" onClick=${() => { update(x => acceptPlan(x, dayStr())); setMsg('Focus plan accepted for 28 days: it weights Most Impactful and shows on Today. Your assessed plan is untouched.'); refresh(); }}>Accept focus plan (28 days)</button>`}
        ${plan && html`<a class="btn primary" href="#/live/play?mins=2&energy=ok&variant=panel"><${Icon} n="play" s=${18} /> Start panel micro</a>`}
        ${res.decision !== 'dismissed' && html`<button class="btn text" onClick=${() => { update(x => dismissPlan(x)); setMsg('Panel plan dismissed.'); refresh(); }}>Dismiss</button>`}
      </div>
    </div>`}
    <${Sheet} open=${sheet} onClose=${() => setSheet(false)} label="Record the panel verdict">
      <${ImportPanel} capId=${cap?.id} onDone=${t => { setSheet(false); setMsg(t); refresh(); }} />
    </${Sheet}>
  </section>`;
}

function ImportPanel({ onDone, capId }) {
  const [txt, setTxt] = useState(''), [err, setErr] = useState('');
  const save = raw => {
    try {
      const r = parsePanelResult(raw, dayStr(), { lib: lib(), ctx: ctx(), S: state(), saved: savedMoves() });
      let placed = 0;
      update(x => {
        x.panel.results.push(r);
        const c = x.posture.captures.find(y => r.requestId && (y.panelRequestId === r.requestId || y.requestId === r.requestId))
          || x.posture.captures.find(y => y.id === capId);
        if (!c) return;
        for (const [view, v] of Object.entries(r.views || {})) {
          if (!c.views?.[view] || !Object.keys(v.landmarks).length) continue;
          if (c.marks?.[view] && c.marks[view].by !== 'ai') continue;
          c.marks = { ...(c.marks || {}), [view]: { points: v.landmarks, w: c.viewMeta?.[view]?.widthPx || v.imageSize?.w || 900, h: c.viewMeta?.[view]?.heightPx || v.imageSize?.h || 1200, by: 'ai', at: new Date().toISOString() } };
          placed++;
        }
      });
      const bits = [];
      if (r.droppedPlan?.n) bits.push(`${r.droppedPlan.n} plan item${r.droppedPlan.n > 1 ? 's' : ''} dropped (not in your safe catalogue${r.droppedPlan.ids.length ? ': ' + r.droppedPlan.ids.join(', ') : ''})`);
      if (r.droppedPlan?.doseFixed) bits.push(`${r.droppedPlan.doseFixed} dose${r.droppedPlan.doseFixed > 1 ? 's' : ''} replaced with the catalogue dose`);
      if (r.dropped) bits.push(`${r.dropped} pattern${r.dropped > 1 ? 's' : ''} with unknown grades dropped`);
      if (r.droppedDebate) bits.push(`${r.droppedDebate} debate turn${r.droppedDebate > 1 ? 's' : ''} dropped`);
      onDone(`Panel verdict recorded${placed ? ` — landmarks placed on ${placed} photo${placed > 1 ? 's' : ''}` : ''}${bits.length ? ' (' + bits.join('; ') + ')' : ''}. Review it, then Accept or Dismiss the focus plan.`);
    } catch (e) { setErr(e.message); }
  };
  return html`<h2 class="title2">Record the panel verdict</h2>
    <p class="callout mt-2">Paste the backforge-panel-result JSON from the end of Muse's panel reply, or pick the file. Plan items outside your safe catalogue are dropped and counted — never silently kept.</p>
    <textarea class="mt-3" rows="8" placeholder='{"kind":"backforge-panel-result","version":1,...}' value=${txt} onInput=${e => setTxt(e.target.value)}></textarea>
    ${err && html`<p class="caption mt-2" style="color:var(--c-attention)">${err}</p>`}
    <div class="row wrap mt-3"><button class="btn primary" onClick=${() => save(txt)}>Save verdict</button>
      <label class="btn ghost">Pick file<input type="file" accept="application/json,.json,.txt" hidden onChange=${async e => { const f = e.target.files?.[0]; if (f) save(await f.text()); }} /></label></div>`;
}

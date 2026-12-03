// Measure a posture photo: place or adjust landmarks, see the lines and angles live.
// Route: #/checkup/measure/<captureId>/<view>. Landmarks placed by the physio AI arrive
// pre-filled; anything you move is marked as adjusted by you.
import { html, useState, useEffect } from '../../vendor/htm-preact.mjs';
import { Icon } from '../ui/icons.js';
import { PhotoMarks } from '../ui/overlay.js';
import { state, update } from '../store.js';
import { route, go } from '../router.js';
import { VIEWS } from '../engine/photo.js';
import { landmarksFor, measure, METRIC } from '../engine/landmarks.js';
import * as media from '../media.js';

const GTAG = { clear: 'good', mild: 'calm', moderate: 'warn', marked: 'att' };
export const GradeTag = ({ g }) => (g ? html`<span class=${`tag ${GTAG[g] || ''}`}>${g}</span>` : html`<span class="tag">info</span>`);

export function Measure() {
  const [, , capId, view] = route().parts;
  const S = state(), cap = S.posture.captures.find(c => c.id === capId);
  const v = VIEWS.find(x => x.id === view);
  const [url, setUrl] = useState(null);
  const saved = cap?.marks?.[view];
  const [pts, setPts] = useState(() => ({ ...(saved?.points || {}) }));
  const [dims, setDims] = useState(() => ({ w: saved?.w || cap?.viewMeta?.[view]?.widthPx || 900, h: saved?.h || cap?.viewMeta?.[view]?.heightPx || 1200 }));
  const L = landmarksFor(view);
  const [sel, setSel] = useState(() => L.find(l => !saved?.points?.[l.id])?.id || L[0]?.id);
  const [lines, setLines] = useState(true), [ai, setAi] = useState(true);
  useEffect(() => { (async () => { const id = cap?.views?.[view]; if (!id) return; const u = await media.url(id); setUrl(u);
    if (!cap.viewMeta?.[view]?.widthPx && u) { const im = new Image(); im.onload = () => setDims({ w: im.naturalWidth, h: im.naturalHeight }); im.src = u; } })(); }, [capId, view]);
  if (!cap || !v) return html`<header class="screen-head"><div><div class="sub"><a href="#/checkup/photos">Photo check</a></div><h1>Photo not found</h1></div></header><a class="btn ghost" href="#/checkup/photos">Back</a>`;

  const persist = next => update(x => {
    const c = x.posture.captures.find(y => y.id === capId); if (!c) return;
    const was = c.marks?.[view]?.by;
    c.marks = { ...(c.marks || {}), [view]: { points: next, w: dims.w, h: dims.h, by: was === 'ai' || was === 'ai+you' ? 'ai+you' : 'you', at: new Date().toISOString() } };
  });
  const place = (id, p) => { const next = { ...pts, [id]: p.map(n => Math.round(n * 10000) / 10000) }; setPts(next); persist(next); const nx = L.find(l => !next[l.id] && !l.optional); if (nx && !pts[id]) setSel(nx.id); };
  const moveTo = (id, p) => setPts(o => ({ ...o, [id]: p.map(n => Math.round(n * 10000) / 10000) }));
  const nudge = (dx, dy) => { if (!pts[sel]) return; const p = [Math.min(1, Math.max(0, pts[sel][0] + dx)), Math.min(1, Math.max(0, pts[sel][1] + dy))]; place(sel, p); };
  const remove = () => { const next = { ...pts }; delete next[sel]; setPts(next); persist(next); };
  const mk = { points: pts, w: dims.w, h: dims.h };
  const ms = measure(view, mk);
  const lm = L.find(l => l.id === sel);
  const annotations = (S.posture.assessments || []).filter(a => a.requestId && a.requestId === cap.requestId).at(-1)?.views?.[view]?.annotations || [];
  const others = VIEWS.filter(x => cap.views?.[x.id] && x.id !== view);
  const st = 0.004;
  return html`<header class="screen-head"><div><div class="sub"><a href="#/checkup/photos">Photo check</a> · ${new Date(cap.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</div><h1>Measure · ${v.label}</h1></div></header>
  <div class="grid-2"><div class="col">
    <section class="card glass" style="padding:12px">
      <${PhotoMarks} src=${url} view=${view} mark=${mk} annotations=${annotations} lines=${lines} ai=${ai} editable selected=${sel} onPlace=${place} onMove=${moveTo} onDragEnd=${() => persist(pts)} label=${v.label + ' photo'} />
      <div class="row between wrap mt-3">
        <div class="chips"><button class="chip sm" aria-pressed=${lines} onClick=${() => setLines(!lines)}>Lines</button>${annotations.length > 0 && html`<button class="chip sm" aria-pressed=${ai} onClick=${() => setAi(!ai)}>Physio drawings</button>`}</div>
        <span class="caption">${saved?.by === 'ai' ? 'Placed by the physio AI' : saved?.by === 'ai+you' ? 'Physio AI, adjusted by you' : saved ? 'Placed by you' : 'Not measured yet'}</span>
      </div></section>
    <section class="card glass">
      <div class="kicker">Placing</div><div class="headline mt-1">${lm?.label || '—'}${pts[sel] ? '' : ' · tap the photo'}</div><p class="caption mt-1">${lm?.hint || ''}</p>
      <div class="nudge mt-3" aria-label="Fine-tune the selected point">
        <button class="icon-btn glass-thin" aria-label="Move up" disabled=${!pts[sel]} onClick=${() => nudge(0, -st)}><${Icon} n="chevron" s=${20} class="rot-up" /></button>
        <button class="icon-btn glass-thin" aria-label="Move left" disabled=${!pts[sel]} onClick=${() => nudge(-st, 0)}><${Icon} n="chevron" s=${20} class="rot-left" /></button>
        <button class="icon-btn glass-thin" aria-label="Move right" disabled=${!pts[sel]} onClick=${() => nudge(st, 0)}><${Icon} n="chevron" s=${20} /></button>
        <button class="icon-btn glass-thin" aria-label="Move down" disabled=${!pts[sel]} onClick=${() => nudge(0, st)}><${Icon} n="chevron" s=${20} class="rot-down" /></button>
        <button class="btn text" disabled=${!pts[sel]} onClick=${remove}>Remove point</button>
      </div>
      <div class="chips mt-3" role="radiogroup" aria-label="Landmarks">${L.map(l => html`<button class="chip sm" role="radio" aria-checked=${l.id === sel} onClick=${() => setSel(l.id)}>${pts[l.id] ? html`<${Icon} n="check" s=${14} />` : ''}${l.label}${l.optional ? ' (opt.)' : ''}</button>`)}</div>
    </section>
  </div><div class="col">
    <section class="card glass"><div class="kicker mb-3">Measurements</div>
      ${ms.length ? html`<div class="list">${ms.map(m => html`<div style="align-items:flex-start"><span class="grow"><span class="t">${m.label}</span><br/><span class="d">${m.text} · reference ${METRIC[m.id].normal}</span></span><${GradeTag} g=${m.grade} /></div>`)}</div>`
        : html`<p class="callout">Place the landmarks and the angles appear here. ${VIEWS.find(x => x.id === view) && view.startsWith('side') ? 'Start with the ear and the base of the neck — that gives the head angle.' : 'Start with both shoulder tips — that gives shoulder level.'}</p>`}
      <p class="caption mt-3">Screening, not diagnosis. Stance, clothes and camera height move these numbers by a degree or two, so compare photo sets taken the same way. Photos never change your plan — only your tests do.</p></section>
    ${others.length > 0 && html`<section class="card glass-thin"><div class="kicker mb-2">Other views in this set</div><div class="chips">${others.map(x => html`<a class="chip" href=${`#/checkup/measure/${capId}/${x.id}`}>${x.label}${cap.marks?.[x.id] ? html` <${Icon} n="check" s=${14} />` : ''}</a>`)}</div></section>`}
    <button class="btn primary big" onClick=${() => { persist(pts); go('/checkup/photos'); }}>Done</button>
  </div></div>`;
}

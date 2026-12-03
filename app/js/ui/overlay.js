// Photo + measurement overlay: landmarks, plumb line, angle lines, labels, and the
// physio AI's own drawings as a separate layer. Editable mode: tap to place the
// selected landmark, drag any point to move it. Geometry comes from engine/landmarks.js.
import { html, useRef, useState } from '../../vendor/htm-preact.mjs';
import { overlay } from '../engine/landmarks.js';

const GCOL = { clear: 'var(--c-good)', mild: 'var(--c-calm)', moderate: 'var(--c-warn)', marked: 'var(--c-attention)' };

export function PhotoMarks({ src, view, mark, annotations = [], lines = true, ai = true, editable = false, selected = null, onPlace, onMove, onDragEnd, label = 'Posture photo', compact = false }) {
  const ref = useRef(); const [drag, setDrag] = useState(null);
  const w = mark?.w || 900, h = mark?.h || 1200;
  const o = overlay(view, { ...mark, w, h, points: mark?.points || {} });
  const u = Math.max(w, h) / 1000; // stroke and text scale with the photo
  const toNorm = e => { const r = ref.current.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const down = (e, id) => {
    if (!editable) return;
    e.preventDefault(); e.stopPropagation();
    if (id) { setDrag(id); ref.current.setPointerCapture?.(e.pointerId); return; }
    if (selected) onPlace?.(selected, toNorm(e));
  };
  const move = e => { if (drag) onMove?.(drag, toNorm(e)); };
  const up = () => { if (drag) { onDragEnd?.(drag); setDrag(null); } };
  const P = ([x, y]) => [x * w, y * h];
  return html`<div class=${`mark-frame${compact ? ' compact' : ''}`} style=${`aspect-ratio:${w} / ${h};width:min(100%, calc(${compact ? 46 : 72}dvh * ${(w / h).toFixed(4)}))`}>
    ${src ? html`<img src=${src} alt=${label} draggable="false" />` : html`<div class="mark-empty caption">No photo</div>`}
    <svg ref=${ref} viewBox=${`0 0 ${w} ${h}`} preserveAspectRatio="none" class=${editable ? 'editable' : ''} role="img" aria-label=${`${label} with measurement lines`}
      onPointerDown=${e => down(e, null)} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
      ${lines && o.lines.map(l => html`<line class=${`ov-${l.k}`} x1=${l.a[0]} y1=${l.a[1]} x2=${l.b[0]} y2=${l.b[1]} stroke-width=${(l.k === 'plumb' ? 2 : l.k === 'ref' ? 1.6 : 3) * u} stroke-dasharray=${l.k === 'ref' || l.k === 'plumb' ? `${8 * u} ${6 * u}` : undefined} />`)}
      ${ai && annotations.map(a => html`<g class="ov-ai">${
        a.type === 'line' || a.type === 'arrow' ? html`<line x1=${P(a.from)[0]} y1=${P(a.from)[1]} x2=${P(a.to)[0]} y2=${P(a.to)[1]} stroke-width=${2.5 * u} stroke-dasharray=${`${10 * u} ${6 * u}`} />${a.type === 'arrow' && html`<circle cx=${P(a.to)[0]} cy=${P(a.to)[1]} r=${6 * u} />`}`
        : a.type === 'angle' ? html`<polyline fill="none" points=${[a.a, a.vertex, a.b].map(p => P(p).join(',')).join(' ')} stroke-width=${2.5 * u} />`
        : html`<circle cx=${P(a.at)[0]} cy=${P(a.at)[1]} r=${a.type === 'point' ? 9 * u : 0} fill="none" stroke-width=${2.5 * u} />`}
        ${a.label && !compact && html`<text x=${P(a.at || a.to || a.vertex)[0] + 10 * u} y=${P(a.at || a.to || a.vertex)[1] + 26 * u} font-size=${22 * u} stroke-width=${5 * u}>${a.label}</text>`}</g>`)}
      ${lines && !compact && o.labels.map(t => html`<text class="ov-label" x=${Math.min(w - 260 * u, Math.max(6 * u, t.at[0]))} y=${t.at[1]} font-size=${24 * u} stroke-width=${6 * u} fill=${GCOL[t.grade] || 'var(--c-ink)'}>${t.text}</text>`)}
      ${o.points.map(({ id, p }) => html`<g class=${`ov-pt${id === selected ? ' sel' : ''}`} onPointerDown=${e => down(e, id)}>
        ${editable && html`<circle cx=${p[0]} cy=${p[1]} r=${26 * u} class="hit" />`}
        <circle cx=${p[0]} cy=${p[1]} r=${(id === selected ? 9 : 6.5) * u} stroke-width=${2.5 * u} /></g>`)}
    </svg></div>`;
}

// Saved Moves + Most Impactful UI (v4.11). All imported/creator text renders
// as text (htm interpolation), never as HTML.
import { html, useState, useMemo } from '../../vendor/htm-preact.mjs';
import { Icon } from '../ui/icons.js';
import { Seg } from '../ui/kit.js';
import { lib, ctx, savedMoves } from '../data.js';
import { state, update } from '../store.js';
import { go } from '../router.js';
import { dayStr } from '../engine/dates.js';
import { VERDICT_LABEL, REVIEW_STATE_LABEL, REVIEW_STATE_WHY, REVIEW_STATES, savedStatus, savedEligible } from '../engine/saved.js';
import { JANUARY_MICRO_GATE } from '../engine/impactful.js';
import { rankImpactful, buildImpactful } from '../engine/impactful.js';
import { activePanelPlan } from '../engine/panel.js';
import { flareActive } from '../engine/plan.js';

const tagClass = v => v === 'safe' ? 'tag good' : v === 'modify' ? 'tag warn' : 'tag';

export function SavedSegment() {
  const [filter, setFilter] = useState('all');
  const S = state(), entries = savedMoves();
  const counts = v => entries.filter(e => e.verdict === v).length;
  const shown = entries.filter(e =>
    (filter === 'all' || e.verdict === filter) &&
    !(S.saved.hideAvoid && e.verdict === 'avoid'));
  const row = e => {
    const st = savedStatus(S, e.id);
    const dim = e.verdict === 'avoid' || e.verdict === 'unreviewed' || st.dismissed;
    return html`<a href=${`#/moves/saved/${e.id}`} style=${dim ? 'opacity:.55' : ''}>
      <span class="glyph"><${Icon} n=${e.verdict === 'avoid' ? 'lock' : e.verdict === 'unreviewed' ? 'info' : 'star'} s=${20} /></span>
      <span class="grow"><span class="t">${e.n}</span><br/>
      <span class="d">${e.creator} · ${e.source}${e.dose && e.dose !== '—' ? ' · ' + e.dose : ''}${e.reviewState ? ' · ' + REVIEW_STATE_LABEL[e.reviewState] : ''}${st.dismissed ? ' · dismissed' : st.tried ? ' · tried' : ''}</span>
      ${(e.verdict === 'avoid' || e.verdict === 'unreviewed') && html`<br/><span class="d">${e.verdictWhy}</span>`}</span>
      <span class=${tagClass(e.verdict)}>${VERDICT_LABEL[e.verdict]}</span>
      <${Icon} n="chevron" s=${16} /></a>`;
  };
  return html`
    <p class="callout">Exercises from your saved Instagram and Facebook posts, reviewed against your safety rules before any of them can be prescribed. ${counts('modify')} to do with modifications, ${counts('avoid')} to avoid, ${counts('unreviewed')} not yet reviewed (the drill is inside the video — not watched yet, so not prescribed). Last sweep ${S.saved.lastSweepAt}.</p>
    <div class="mt-3"><${Seg} fit label="Saved verdict filter" value=${filter} onChange=${setFilter}
      options=${[['all', `All ${entries.length}`], ['modify', `Modify ${counts('modify')}`], ['avoid', `Avoid ${counts('avoid')}`], ['unreviewed', `Unreviewed ${counts('unreviewed')}`]]} /></div>
    <label class="row mt-3" style="gap:8px"><input type="checkbox" checked=${S.saved.hideAvoid}
      onChange=${e => update(s => { s.saved.hideAvoid = e.target.checked; })} /> Hide the avoid ones</label>
    ${filter === 'unreviewed'
      ? REVIEW_STATES.map(rs => { const g = shown.filter(e => e.reviewState === rs); return g.length ? html`<div class="kicker mt-4">${REVIEW_STATE_LABEL[rs]} · ${g.length}</div><p class="caption mt-1">${REVIEW_STATE_WHY[rs]}</p><div class="list mt-2">${g.map(row)}</div>` : ''; })
      : html`<div class="list mt-3">${shown.map(row)}</div>`}
    ${!shown.length && html`<p class="caption mt-3">Nothing in this filter.</p>`}`;
}

export function SavedDetail({ id }) {
  const S = state(), e = savedMoves().find(x => x.id === id);
  const [note, setNote] = useState(savedStatus(S, id).note || '');
  const noteTimer = { current: null };
  if (!e) return html`<p>Not found.</p>`;
  const st = savedStatus(S, id), sub = e.substituteId ? lib().get(e.substituteId) : null;
  const set = patch => update(s => { s.saved.status[id] = { ...(s.saved.status[id] || {}), ...patch }; });
  return html`
    <div class="kicker">${e.creator} · ${e.source} · saved post</div>
    <h2 class="title2">${e.n}</h2>
    <div class="banner mt-3"><span class=${tagClass(e.verdict)}>${VERDICT_LABEL[e.verdict]}</span>${e.reviewState ? html` <span class="tag">${REVIEW_STATE_LABEL[e.reviewState]}</span>` : ''} ${e.verdictWhy}${e.reviewState ? html`<br/><span class="d">${REVIEW_STATE_WHY[e.reviewState]}</span>` : ''}</div>
    ${e.verdict === 'modify' && html`<div class="card glass mt-3"><div class="kicker">Do it this way</div><p class="callout mt-1">${e.modification}</p>
      <p class="callout mt-2"><strong>${e.dose}</strong></p>
      <ul class="callout" style="padding-left:18px">${(e.cues || []).map(x => html`<li>${x}</li>`)}</ul>
      <p class="caption mt-2">Easier: ${e.reg}</p></div>`}
    ${e.claim && html`<p class="caption mt-3">Creator's claim — not evidence: “${e.claim}”</p>`}
    ${e.duplicateOf && html`<p class="caption mt-2">You already have this movement in your library.</p>`}
    <div class="row wrap mt-4" style="gap:8px">
      ${savedEligible(e) && !st.dismissed && html`<button class="btn primary" onClick=${() => { go(`/live/play?mins=2&energy=ok&variant=custom&ids=${e.id}&title=${encodeURIComponent(e.n)}`); }}><${Icon} n="play" s=${18} /> Try it (1 set)</button>`}
      ${sub && html`<a class="btn ghost" href=${`#/moves/${sub.id}`}>Do this instead: ${sub.name}</a>`}
      <a class="btn ghost" href=${/^https:\/\/(www\.)?(instagram|facebook)\.com\//.test(e.url || '') ? e.url : '#'} target="_blank" rel="noopener"><${Icon} n="video" s=${18} /> Watch the saved post</a>
    </div>
    ${(e.verdict === 'avoid' || e.verdict === 'unreviewed') && html`<p class="caption mt-3">This one never enters a workout or a panel plan — no override. If you watch it and want it re-reviewed, ask Muse in chat.</p>`}
    <div class="row wrap mt-4" style="gap:8px">
      <button class="chip" aria-pressed=${!!st.tried} onClick=${() => set({ tried: !st.tried })}>${st.tried ? 'Tried' : 'Mark tried'}</button>
      <button class="chip" aria-pressed=${!!st.dismissed} onClick=${() => set({ dismissed: !st.dismissed })}>${st.dismissed ? 'Dismissed — tap to restore' : 'Dismiss'}</button>
    </div>
    <label class="d mt-4" style="display:block">Your note
      <textarea value=${note} rows="2" style="width:100%" placeholder="How did it feel?"
        onInput=${ev => { const v = ev.target.value; setNote(v); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => set({ note: v.slice(0, 300) }), 400); }} onChange=${() => set({ note: note.slice(0, 300) })}></textarea></label>`;
}

export function ImpactfulSegment() {
  const S = state(), c = ctx();
  const ranked = rankImpactful(lib(), c, S, savedMoves());
  const flare = flareActive(c);
  return html`
    <p class="callout">Ranked for today's findings: assessment patterns first, then your posture-check grades, what your own log says helps or hurts, panel focus, and how long since you did it. Scores shown — no black box.</p>
    ${flare && html`<div class="banner mt-3">Pain is at flare level today: the most impactful thing is relief only. <a href="#/live/play?mins=5&energy=flare&variant=impactful">Start relief</a></div>`}
    <div class="list mt-3">${ranked.slice(0, 12).map((r, i) => html`
      <a href=${r.saved ? `#/moves/saved/${r.id}` : `#/moves/${r.id}`}>
        <span class="glyph"><${Icon} n=${i === 0 ? 'target' : 'moves'} s=${20} /></span>
        <span class="grow"><span class="t">${i + 1}. ${r.name}</span>${r.saved && html` <span class="tag">saved post</span>`}<br/>
        <span class="d">${r.dose} · score ${r.score} — ${r.whyParts.slice(0, 2).join('; ') || 'highest ranked for your findings'}</span></span>
        <${Icon} n="chevron" s=${16} /></a>`)}</div>
    <div class="row wrap mt-4" style="gap:8px">
      <a class="btn primary" href="#/live/play?mins=2&energy=ok&variant=janmicro"><${Icon} n="play" s=${18} /> January micro · ~2 min · 3 moves</a>
      <a class="btn ghost" href="#/live/play?mins=2&energy=ok&variant=impactful">Impactful micro · 1 move</a>
      ${[5, 10, 20].map(m => html`<a class="btn ghost" href=${`#/live/play?mins=${m}&energy=ok&variant=impactful`}>${m} min</a>`)}
    </div>
    <p class="caption mt-3">The January micro (figure-4, single knee-to-chest, bird-dog) counts as done. Pain 7+ turns it into relief only. ${JANUARY_MICRO_GATE} Avoid/unreviewed/dismissed saved moves are never ranked.</p>`;
}

/** Today card: micro headline + sizes. */
export function ImpactfulCard() {
  const S = state(), c = ctx();
  const w = buildImpactful(lib(), c, S, { mins: 2, saved: savedMoves() });
  const top = w.sections[0]?.items[0];
  const flare = w.kind === 'flare';
  return html`<section class="card glass">
    <div class="kicker">Most impactful</div>
    <div class="headline mt-1">${flare ? 'Today: relief only' : `Micro · ~2 min · ${top?.name || ''}`}</div>
    <p class="callout mt-1">${w.reasons[0] || ''}</p>
    <div class="row wrap mt-3" style="gap:8px">
      <a class="btn primary" href=${`#/live/play?mins=2&energy=${flare ? 'flare' : 'ok'}&variant=impactful`}><${Icon} n="play" s=${18} /> ${flare ? 'Start relief' : 'Start micro'}</a>
      ${!flare && [5, 10, 20].map(m => html`<a class="btn ghost" href=${`#/live/play?mins=${m}&energy=ok&variant=impactful`}>${m} min</a>`)}
      <a class="btn ghost" href="#/moves/impactful">Full ranking</a>
    </div>
    <p class="caption mt-2">The micro version counts as done.</p>
  </section>`;
}

/** Today card for an accepted panel focus plan (28-day bounded effect). */
export function FocusCard() {
  const S = state(), c = ctx();
  const plan = activePanelPlan(S, c.today);
  if (!plan) return null;
  const nameOf = id => lib().get(id)?.name || savedMoves().find(e => e.id === id)?.n || id;
  return html`<section class="card glass">
    <div class="kicker">Expert panel focus · until ${plan.expiresAt}</div>
    ${(plan.priorities || []).map(p => html`<p class="callout mt-1">${p}</p>`)}
    <p class="caption mt-2">Micro: ${(plan.micro || []).map(x => nameOf(x.id)).join(' · ') || '—'}</p>
    <div class="row wrap mt-3" style="gap:8px">
      <a class="btn primary" href="#/live/play?mins=2&energy=ok&variant=panel"><${Icon} n="play" s=${18} /> Start panel micro</a>
      <a class="btn ghost" href="#/checkups">Panel verdict</a>
    </div>
  </section>`;
}

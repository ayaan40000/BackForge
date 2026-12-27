// Photos for your physical therapist. Route: #/checkup/pt. Stays on this device until shared.
import { html, useState, useEffect } from '../../vendor/htm-preact.mjs';
import { Icon } from '../ui/icons.js';
import { state, update } from '../store.js';
import { PT_SETUP, PT_VIDEOS, ptGroups } from '../engine/pt-shots.js';
import { dayStr } from '../engine/dates.js';
import * as media from '../media.js';

const EMPTY = { shots: {}, videos: {}, notes: '' };

export function PtPhotos() {
  const S = state(), pt = { ...EMPTY, ...(S.posture.pt || {}) };
  const [, force] = useState(0);
  const [urls, setUrls] = useState({}); const [msg, setMsg] = useState('');
  const groups = ptGroups(S.profile?.extIntolerant);
  const shots = groups.flatMap(g => g.shots);
  const have = shots.filter(x => pt.shots[x.id]);
  const mut = fn => { update(x => { x.posture.pt = { ...EMPTY, ...(x.posture.pt || {}) }; fn(x.posture.pt); }); force(n => n + 1); };
  useEffect(() => { (async () => { const o = {}; for (const v of Object.values(pt.shots)) o[v.pid] = await media.url(v.pid).catch(() => null); setUrls(o); })(); }, [JSON.stringify(pt.shots)]);

  const onFile = async (id, file) => {
    if (!file) return;
    try {
      const n = await media.normalise(file), pid = 'pt-' + Date.now().toString(36) + '-' + id;
      await media.put(pid, n.blob);
      const old = state().posture.pt?.shots?.[id]?.pid;
      mut(p => { p.shots = { ...p.shots, [id]: { pid, date: dayStr() } }; });
      if (old) await media.del(old);
      setMsg('Photo saved on this device.');
    } catch (e) { setMsg('Could not save that photo: ' + e.message); }
  };
  const clear = async () => {
    if (!confirm('Delete all PT photos and notes from this device?')) return;
    for (const v of Object.values(pt.shots)) await media.del(v.pid);
    update(x => { delete x.posture.pt; }); setUrls({}); setMsg('Deleted.');
  };
  const share = async () => {
    const files = [];
    for (const [i, x] of shots.entries()) { const v = pt.shots[x.id]; const b = v && await media.get(v.pid); if (b) files.push(new File([b], `${String(i + 1).padStart(2, '0')}-${x.id}.jpg`, { type: 'image/jpeg' })); }
    const list = shots.filter(x => pt.shots[x.id]).map(x => `- ${x.label} (${pt.shots[x.id].date}): ${x.hint}`).join('\n');
    files.push(new File([`Notes for my physical therapist\n\n${pt.notes || '(none)'}\n\nPhotos\n${list || '(none)'}\n`], 'pt-notes.txt', { type: 'text/plain' }));
    if (navigator.canShare?.({ files })) { try { await navigator.share({ files, title: 'Photos for my PT' }); return setMsg('Shared.'); } catch (e) { if (e.name === 'AbortError') return; } }
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); await new Promise(r => setTimeout(r, 250)); }
    setMsg(`Downloaded ${files.length} files.`);
  };

  return html`<header class="screen-head"><div><div class="sub"><a href="#/checkup">Check-ups</a></div><h1>PT photos</h1></div></header>
  <div class="grid-2"><div class="col">
    <section class="card glass"><div class="headline">Before you start</div><ul class="callout mt-2" style="padding-left:18px">${PT_SETUP.map(x => html`<li>${x}</li>`)}</ul>
      <p class="caption mt-2">Photos are re-encoded on this device (location and camera data removed) and never leave it unless you share them. They are not measured or graded.</p></section>
    ${groups.map(g => html`<section class="card glass"><div class="kicker">${g.title}</div>
      <div class="photo-grid mt-3">${g.shots.map(x => { const v = pt.shots[x.id]; return html`<div class="photo-cell glass-thin">
        <div class="photo-frame">${v && urls[v.pid] ? html`<img src=${urls[v.pid]} alt=${x.label + ' photo'} />` : html`<${Icon} n="you" s=${40} />`}</div>
        <b>${x.label}</b><p class="caption mt-1">${x.hint}</p>
        <label class="btn ghost mt-2" style="min-height:44px;font-size:14px">${v ? 'Retake' : 'Add photo'}<input type="file" accept="image/*" hidden onChange=${e => { onFile(x.id, e.target.files?.[0]); e.target.value = ''; }} /></label>
      </div>`; })}</div></section>`)}
  </div><div class="col">
    <section class="card glass"><div class="kicker">Short videos</div><p class="caption mt-1">Record these with your camera app and tick them off. They are not stored here.</p>
      <div class="mt-2">${PT_VIDEOS.map(x => html`<label class="row callout" style="gap:10px;min-height:44px"><input type="checkbox" checked=${!!pt.videos[x.id]} onChange=${e => mut(p => { p.videos = { ...p.videos, [x.id]: e.target.checked }; })} /><span><b>${x.label}.</b> ${x.hint}</span></label>`)}</div></section>
    <section class="card glass"><div class="kicker">Notes for your PT</div>
      <p class="caption mt-1">Where it hurts, what makes it worse or better, any tingling or weakness, old scans.</p>
      <textarea class="mt-2" rows="8" style="width:100%" aria-label="Notes for your PT" value=${pt.notes} onChange=${e => mut(p => { p.notes = e.target.value.slice(0, 2000); })}></textarea></section>
    <section class="card glass"><div class="headline">${have.length} of ${shots.length} photos</div>
      ${msg && html`<p class="caption mt-2" role="status">${msg}</p>`}
      <button class="btn primary big mt-3" disabled=${!have.length && !pt.notes} onClick=${share}>Share with your PT</button>
      <button class="btn text mt-2" style="color:var(--c-attention)" onClick=${clear}>Delete PT photos</button></section>
  </div></div>`;
}

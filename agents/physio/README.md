# BackForge Posture Physio — an agent any AI can become

This folder turns any capable vision AI (Muse, Claude, ChatGPT, Gemini, a local model) into
**the BackForge Posture Physio**: a careful musculoskeletal physiotherapist who screens your
standing posture photos, places anatomical landmarks, draws what it sees, and tracks change
between photo sets. BackForge then measures the angles itself from those landmarks, so the
numbers are the same whichever AI placed the points — and you can drag any point to correct it.

| File | What it is |
|---|---|
| `PROMPT.md` | The full role and protocol. Generated from `app/js/engine/physio.js` (`node tools/physio_agent.mjs --write`); never edit by hand. |
| `PROTOCOL.md` | Why each landmark and measurement is used, the reference values and where they come from. |
| `result.schema.json` | JSON Schema for the reply (`backforge-posture-result`, version 3). |
| `example-result.json` | A complete, valid reply (the tests import it). |

## How to run a review (any AI)

1. In BackForge: **Check-ups → Photo check**. Take the four photos (side right, side left, front, back).
2. Tap **Send for physio review**. On a phone, the share sheet sends `backforge-posture-request.json`
   plus the photos (and your previous set as `prev-*.jpg`). On a computer they download, and the prompt is copied.
3. Open your AI of choice and start a **new chat**:
   - Paste the contents of `PROMPT.md` as the first message (or set it as the system prompt / custom instructions / a project instruction).
     The request file also carries the same prompt in its `prompt` field, so an AI that reads attachments can follow it directly.
   - Attach the request file and all photos. Say: *"Run this BackForge posture review."*
4. Copy the JSON reply. In BackForge tap **Record physio result** and paste it (or pick the saved file).
5. Open each photo's **Measure** screen: the physio's landmarks are already placed; the app draws the
   plumb line, head and shoulder angles, pelvic tilt and level lines, and shows the grades. Drag any point
   that looks off — the measurement updates and is marked "adjusted by you".
6. Every photo set you measure joins **Progress → Posture**: head angle, shoulder angle, pelvic tilt and
   level lines over time, and a side-by-side then-vs-now with the overlays.

## Rules the agent follows (summary — `PROMPT.md` is authoritative)

- Screening only: describe patterns, never diagnose; never "fix / cure / heal / treat".
- Never invent measurements: it places points, BackForge computes the numbers.
- A landmark it cannot see is left out; a pattern it cannot judge is `not-assessable`.
- Photos never change the training plan — only the user's own tests do.
- Anything that needs a clinician is flagged in `notes` with see-a-professional advice.

## For maintainers

- Change landmarks or metrics in `app/js/engine/landmarks.js`; change the persona in `app/js/engine/physio.js`;
  then run `node tools/physio_agent.mjs --write` and `npm test` (the test fails if `PROMPT.md` is stale).
- Never rename a landmark id or metric id: they are stored in the user's photo history.

# Walk and Roll Lakoya RSVP Site: Design and Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A one-page phone-first event site at `lakoyawalkandroll.com` with an RSVP form whose entries land in a private Google Sheet that totals RSVPs and head count.

**Architecture:** Static page (HTML/CSS/JS, no build step) on GitHub Pages from a public repo. The form POSTs `application/x-www-form-urlencoded` to a Google Apps Script web app bound to a private Sheet; the script validates, dedupes and appends. No RSVP data ever touches the repo or the public page.

**Tech Stack:** Plain HTML/CSS/JS; Google Apps Script (V8); Google Sheets; GitHub Pages; Porkbun DNS; Node `node --test` for the server validation tests; Playwright (installed Chrome) for page checks.

**Spec:** the brief Davey pasted on 2026-12-21 (event facts, page outline, form rules, look, done-when list), plus the flyer `~/Downloads/Walk and Roll Lakoya 2026.pdf`.

## Decisions (Davey, 2026-12-21)

- Domain: `lakoyawalkandroll.com`, bought by Davey on Porkbun (registry: registered 2026-12-22T02:18Z UTC, Porkbun nameservers).
- Hosting: GitHub Pages, public repo `dghiles/lakoya-walk-and-roll`. Chosen over Vercel (CLI signed out) and a hosted form service (no head-count sum, free-plan caps).
- RSVP store: private Google Sheet in Davey's account, shared with Jim (`jimhilesmail@yahoo.com`) as viewer after Davey confirms the share.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| GitHub Pages + Apps Script Sheet | Free, already signed in, Sheet sums itself; code is public, one Google permission prompt | Picked |
| Vercel + Sheet | Private code, faster certs; needs Vercel sign-in and a Google service account | Not picked |
| Hosted form service | Least code; no head-count total, submission caps, weaker server rules | Not picked |

## Global Constraints

- Event facts verbatim: "Walk and Roll Lakoya 2026"; "Saturday, December 26, 2026"; "9:00 a.m."; "Vivaldi Court"; laps "around the Lakoya circle"; "Jog, walk, bike, roller skate, anything without a motor"; prize "Best decorated wagon, bike, costume, roller skates or otherwise"; provided "Starting line, water, beverages and snacks at the refreshment tent"; contact "Jim Hiles, jimhilesmail@yahoo.com". Add nothing else (no cutoff, prize value, judging time or rain plan).
- Form fields: Name (text, required, 1 to 100 chars); Head count (whole number, required, 1 to 20, default 1, hint "includes you"); Email or phone (optional, label "Only used for event updates"); "Entering the decorating contest?" (checkbox, default off). Button "Send RSVP".
- Success text exactly: "Thanks, you're on the list. See you Saturday, December 26 at 9:00 a.m. on Vivaldi Court."
- Colors: red `#D93F1C` headings, navy `#1B2A5B` text, teal `#0F7F79` buttons/panels, yellow `#FFC52E`, light blue `#B9DCEF`. Fonts: Poppins bold italic headings, Barlow Condensed bold details. White background.
- Works at 375 px with no sideways scroll; every field has a visible label and works by keyboard.
- Never show names or contact details on the public page.

## Review Focus

1. Double tap or slow network: one tap makes one row. Button disables while sending; each submit carries a random `rid`; server ignores a repeated `rid` for 10 minutes.
2. Spreadsheet formula injection: a name like `=HYPERLINK(...)` or `+1 555` must be stored as text, not run. Server prefixes values that start with `= + - @` with `'`.
3. Head count typed as `2.5`, `0`, `21`, `two` or blank: browser blocks it; server rejects with a message naming the field; typed values stay in the form.
4. Name that is only spaces, or 101+ chars: rejected on both sides after trimming.
5. Bot fills the hidden `website` field: server returns success but writes nothing.

---

### Task 1: Apps Script RSVP endpoint and Sheet

**Files:**
- Create: `apps-script/Code.gs`
- Test: `tests/validate.test.mjs`

**Interfaces:**
- Produces: web app URL (`.../exec`). POST fields `name`, `headcount`, `contact`, `contest` (`"yes"` or absent), `website` (honeypot), `rid`. Response JSON `{ok:true}` or `{ok:false, field:"name"|"headcount"|"contact", error:"<what to fix>"}`.
- `validateRsvp(params) -> {ok, field?, error?, row?}` pure function; `row` = `[name, headcount, contact, contestBool]` with formula-safe text.

- [ ] Step 1: Write `tests/validate.test.mjs` loading `Code.gs` with `node:vm` and asserting: valid `{name:" Ann ", headcount:"3"}` gives row `["Ann",3,"",false]`; `headcount` `"0"`, `"21"`, `"2.5"`, `"two"`, `""` give `field:"headcount"`; name `"   "` and 101 chars give `field:"name"`; name `"=1+1"` gives `"'=1+1"`; contact over 200 chars gives `field:"contact"`; `contest:"yes"` gives `true`.
- [ ] Step 2: Run `node --test tests/` and see it fail (no `validateRsvp`).
- [ ] Step 3: Implement `validateRsvp` and `doPost(e)` in `apps-script/Code.gs`: honeypot check, `CacheService` rid dedupe, `LockService` around `appendRow([new Date(), ...row])` on sheet `RSVPs`; `ContentService` JSON out.
- [ ] Step 4: Run `node --test tests/` and see it pass.
- [ ] Step 5: In Davey's Google account, create Sheet "Walk and Roll Lakoya 2026 RSVPs": tab `RSVPs` headers `Timestamp, Name, Head count, Email or phone, Contest`; tab `Totals` with `RSVPs =COUNTA(RSVPs!B2:B)`, `Total head count =SUM(RSVPs!C2:C)`, `Contest entries =COUNTIF(RSVPs!E2:E,TRUE)`. Paste `Code.gs` into Extensions > Apps Script, deploy as web app (execute as me, access anyone). Davey clicks the Google permission prompt.
- [ ] Step 6: `curl` a test POST and an invalid POST; see one row added and the error JSON. Delete the test row.
- [ ] Step 7: Commit.

### Task 2: The page

**Files:**
- Create: `index.html`, `style.css`, `rsvp.js`, `assets/*` (crops of the flyer art), `CNAME` (`lakoyawalkandroll.com`)
- Test: `tests/page.check.mjs` (Playwright, installed Chrome, sandbox on)

**Interfaces:**
- Consumes: Task 1 web app URL as `ENDPOINT` constant in `rsvp.js`.

- [ ] Step 1: Write `tests/page.check.mjs` that loads `index.html` at 375 px wide and asserts: `scrollWidth <= 375`; every input has a `<label>`; Tab reaches name, head count, contact, contest, button in order; facts text matches the constraints above; with `ENDPOINT` routed to a stub, one click sends one request, button is disabled during it, success text matches exactly; a stub error keeps typed values and shows the message.
- [ ] Step 2: Run it and see it fail.
- [ ] Step 3: Build the page: header (flyer ring art, date, time, place, "RSVP" link to `#rsvp`), What it is, Win a prize, We provide, RSVP form, Questions (`mailto:` link). Light strings and snowflakes from the flyer art.
- [ ] Step 4: Run the check and see it pass.
- [ ] Step 5: Commit.

### Task 3: Publish and connect the domain

- [ ] Step 1: Create public repo `dghiles/lakoya-walk-and-roll`, push, enable Pages from `main` root, custom domain `lakoyawalkandroll.com`.
- [ ] Step 2: Porkbun DNS: delete default parking records; add `A @` to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; `AAAA @` to `2606:50c0:8000::153` through `2606:50c0:8003::153`; `CNAME www` to `dghiles.github.io`.
- [ ] Step 3: When GitHub issues the certificate, turn on Enforce HTTPS. Check `curl -I` on `http://`, `https://`, `https://www.` all end at `https://lakoyawalkandroll.com/`.
- [ ] Step 4: Phone-width test RSVP on the live site, then a second one; Totals shows 2 RSVPs and the right head count; delete both rows.
- [ ] Step 5: Share the Sheet with Jim as viewer (after Davey's yes). Give Davey the address for the flyer.

## Open for the organizers (not on the page until answered)

RSVP cutoff; what the prize is and when it is judged; rain plan.

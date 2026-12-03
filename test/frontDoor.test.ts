/**
 * THE FRONT DOOR, tgif.html. One tile, three doors, and the door for today
 * is the black one. The rule for which door is today's is the only arithmetic
 * on the page, so it is the thing tested hardest.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL("../" + f, import.meta.url));
const PAGE = read("tgif.html").toString();
const SCRIPT = PAGE.match(/<script>([\s\S]*?)<\/script>/)![1];
const P = new Function(SCRIPT.replace('"use strict";', "") +
  "\nreturn {liveDoor, todayLine, FRIDAY_TURNS, FORM_FRAME, FORM_OPEN, whichPhone, keepSteps, isQuiet, QUIET_UNTIL, QUIET_SAYS};")
  .call(undefined) as any;

function pngSize(f: string): [number, number] {
  const b = read(f);
  assert.equal(b.toString("latin1", 1, 4), "PNG", f + " is not a PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test("today's door follows the week as Rob runs it", () => {
  const SUN = 0, MON = 1, TUE = 2, WED = 3, THU = 4, FRI = 5, SAT = 6;
  // The round is Friday morning: the board is what a man wants.
  assert.equal(P.liveDoor(FRI, 7), "scores");
  assert.equal(P.liveDoor(FRI, 12), "scores");
  assert.equal(P.liveDoor(FRI, P.FRIDAY_TURNS - 1), "scores");
  // Friday afternoon the next invitation is out, through Monday.
  assert.equal(P.liveDoor(FRI, P.FRIDAY_TURNS), "playing");
  for (const d of [SAT, SUN, MON]) for (const h of [0, 9, 23]) assert.equal(P.liveDoor(d, h), "playing");
  // Picks are Tuesday to Thursday night. Never Monday: the field is not set.
  for (const d of [TUE, WED, THU]) for (const h of [0, 9, 23]) assert.equal(P.liveDoor(d, h), "picks");
  assert.notEqual(P.liveDoor(MON, 12), "picks");
});

test("every hour of the week has exactly one live door, and it is a real one", () => {
  const ids = [...PAGE.matchAll(/data-door="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(ids.slice().sort(), ["picks", "playing", "scores"]);
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) assert.ok(ids.includes(P.liveDoor(d, h)));
});

test("the day is said in words, so the black door has a reason", () => {
  assert.equal(P.todayLine(2, "picks"), "Tuesday. Picks are open.");
  assert.equal(P.todayLine(5, "scores"), "Friday. It's game day.");
  assert.equal(P.todayLine(6, "playing"), "Saturday. Are you in for Friday?");
  // Colour is never the only signal: the live door carries a line of words too.
  assert.equal((PAGE.match(/<span class="flag">TAP HERE TODAY<\/span>/g) || []).length, 3);
  assert.match(PAGE, /\.door\.live \.flag\{display:block;\}/);
});

test("the doors lead to the same two pages and Rob's own form", () => {
  assert.match(PAGE, /<a class="door" id="doorPicks" data-door="picks" href="picks\.html">/);
  assert.match(PAGE, /<a class="door" id="doorScores" data-door="scores" href="score\.html">/);
  assert.match(P.FORM_FRAME, /^https:\/\/docs\.google\.com\/forms\/d\/[\w-]+\/viewform\?embedded=true$/);
  assert.equal(P.FORM_OPEN, "https://tinyurl.com/tgifplay");
  // The form is only fetched when asked for, so the page opens with no signal.
  assert.doesNotMatch(PAGE, /<iframe[^>]*\ssrc=/);
});

test("a man who goes through a door can get back", () => {
  assert.match(PAGE, /<button id="formBack">/);
  assert.match(read("score.html").toString(), /<p id="homeBar"><a class="wide plain" href="tgif\.html">TGIF home<\/a><\/p>/);
  assert.match(read("picks.html").toString(), /<a id="homeLink" href="tgif\.html">/);
});

test("tgif.html is TGIF on the home screen, with its own picture", () => {
  assert.match(PAGE, /<meta name="apple-mobile-web-app-title" content="TGIF">/);
  // The picture rides inside the page, so a slow phone cannot fail to fetch it,
  // and it is the same picture as the file, byte for byte.
  const inl = PAGE.match(/<link rel="apple-touch-icon" sizes="180x180" href="data:image\/png;base64,([A-Za-z0-9+\/=]+)">/);
  assert.ok(inl, "the tile picture is not written into the page");
  assert.deepEqual(Buffer.from(inl![1], "base64"), read("icon-tgif-blue-180.png"));
  assert.equal((PAGE.match(/rel="apple-touch-icon"/g) || []).length, 1, "one picture, not two");
  assert.match(PAGE, /<link rel="manifest" href="tgif\.webmanifest">/);
  const m = JSON.parse(read("tgif.webmanifest").toString());
  assert.equal(m.short_name, "TGIF");
  assert.equal(m.start_url, "tgif.html");
  for (const i of m.icons) {
    const [w, h] = pngSize(i.src);
    assert.equal(i.sizes, w + "x" + h, i.src);
  }
  assert.notDeepEqual(read("icon-tgif-blue-180.png"), read("icon-scores-180.png"));
  assert.notDeepEqual(read("icon-tgif-blue-180.png"), read("icon-picks-180.png"));
});

test("nothing on the front door is under 18px of type", () => {
  const css = PAGE.match(/<style>([\s\S]*?)<\/style>/)![1].replace(/\/\*[\s\S]*?\*\//g, "");
  const small = [...css.matchAll(/font(?:-size)?:[^;}]*?(\d+)px/g)].map(m => +m[1]).filter(n => n < 18);
  assert.deepEqual(small, []);
});

/* ---------- "keep this on your phone" ---------- */

const UA = {
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  googleIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/343.0.695551749 Mobile/15E148 Safari/604.1",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]",
  android: "Mozilla/5.0 (Linux; Android 14; SM-S911U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
};

test("each man is shown the steps for the phone in his hand", () => {
  assert.equal(P.whichPhone(UA.safari, false), "iphone");
  assert.equal(P.whichPhone(UA.android, false), "android");
  // Chrome on an iPhone makes the tile too. It is never sent away to Safari:
  // Rob's own phone opens links in Chrome, and the first version did that to him.
  assert.equal(P.whichPhone(UA.chromeIos, false), "chrome");
  // Inside another app's browser the tile may not be on offer: send him out.
  for (const ua of [UA.googleIos, UA.facebookIos]) assert.equal(P.whichPhone(ua, false), "elsewhere");
  // A laptop has nothing to install, and an unknown thing is not guessed at.
  assert.equal(P.whichPhone(UA.mac, false), "other");
  assert.equal(P.whichPhone("", false), "other");
  assert.equal(P.whichPhone(undefined, false), "other");
});

test("the iPhone steps are the four taps Rob made on a real phone", () => {
  for (const k of ["iphone", "chrome"]) {
    const s = P.keepSteps(k);
    assert.equal((s.match(/<li>/g) || []).length, 4, k + " should have four steps");
    assert.match(s, /<svg[^>]*aria-label="Share"/);
    // "View More" hides Add to Home Screen on a newer iPhone. Without this
    // line a man opens the Share list, does not see it, and stops.
    assert.match(s, /If you see <b>View More<\/b>, tap it\./);
    assert.ok(s.indexOf("View More") < s.indexOf("Add to Home Screen"), k + ": View More comes first");
    assert.match(s, /Tap <b>Add<\/b>\./);
  }
  // Where the Share button is differs, and each is told his own.
  assert.match(P.keepSteps("iphone"), /at the bottom of the screen/);
  assert.match(P.keepSteps("chrome"), /at the top of the screen, beside the address/);
  assert.doesNotMatch(P.keepSteps("chrome"), /Safari/);
});

test("a man already in the tile is never asked to install it", () => {
  for (const ua of Object.values(UA)) assert.equal(P.whichPhone(ua, true), "tile");
  assert.equal(P.keepSteps("tile"), "");
  assert.equal(P.keepSteps("other"), "");
});

test("the steps name the real buttons, and the tile he will get", () => {
  const ios = P.keepSteps("iphone"), and = P.keepSteps("android"), els = P.keepSteps("elsewhere");
  assert.match(ios, /Add to Home Screen/);
  assert.match(ios, /<svg[^>]*aria-label="Share"/);          // the mark, not just its name
  assert.match(and, /Add to Home screen/);                     // Android spells it with a small s
  assert.match(and, /id="keepInstall"/);
  assert.match(els, /Safari/);
  assert.match(els, /id="keepCopy"/);
  for (const s of [ios, and]) assert.match(s, /blue tile with a yellow flag/);
});

test("the box can be put away and brought back, and never blocks a door", () => {
  assert.match(PAGE, /<button id="keepShow" class="hide">/);
  assert.match(PAGE, /id="keepLater">Hide this<\/button>/);
  // The box sits above the doors but is not one of them and covers nothing.
  assert.doesNotMatch(PAGE, /#keep\{[^}]*position:\s*(fixed|absolute)/);
  // Storage that throws must not take the page down with it.
  assert.match(PAGE, /function keepHidden\(\)\{ try\{/);
  assert.match(PAGE, /function setKeepHidden\(v\)\{ try\{/);
});

/* ---------- a week with no round ---------- */

test("a quiet week points at no door, and ends by itself", () => {
  const at = (iso: string) => new Date(iso).getTime();
  assert.equal(P.isQuiet(at("2026-12-03T10:00:00"), "2026-12-04T15:00:00"), true);
  assert.equal(P.isQuiet(at("2026-12-04T14:59:00"), "2026-12-04T15:00:00"), true);
  // From that moment the ordinary week is back, with nothing to undo.
  assert.equal(P.isQuiet(at("2026-12-04T15:00:00"), "2026-12-04T15:00:00"), false);
  assert.equal(P.isQuiet(at("2026-12-08T10:00:00"), "2026-12-04T15:00:00"), false);
  // Blank, or nonsense, is a normal week. Never quiet by accident.
  assert.equal(P.isQuiet(at("2026-12-03T10:00:00"), ""), false);
  assert.equal(P.isQuiet(at("2026-12-03T10:00:00"), "soon"), false);
  // While quiet, draw() asks liveDoor for nothing.
  assert.match(SCRIPT, /var door=quiet\?null:liveDoor\(now\.getDay\(\),now\.getHours\(\)\);/);
});

test("the quiet setting in the page is a real moment, or blank", () => {
  if (P.QUIET_UNTIL !== "") assert.ok(!isNaN(new Date(P.QUIET_UNTIL).getTime()), "QUIET_UNTIL is not a date");
  assert.ok(P.QUIET_SAYS.length > 0);
});

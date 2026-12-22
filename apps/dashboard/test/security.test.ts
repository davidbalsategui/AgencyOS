import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePrefs } from "../lib/prefs.ts";
import { contentSecurityPolicy, requestProblem } from "../lib/security.ts";

test("solo se aceptan hosts locales", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3000", "localhost"]) {
    assert.equal(requestProblem("GET", host, null), null);
  }
  for (const host of [null, "", "evil.test", "localhost.evil.test", "127.0.0.1.nip.io:3000", "0.0.0.0:3000", "a@localhost"]) {
    assert.equal(requestProblem("GET", host, null), "Host no permitido", String(host));
  }
});

test("las mutaciones exigen un Origin igual al Host", () => {
  assert.equal(requestProblem("POST", "localhost:3000", "http://localhost:3000"), null);
  for (const origin of [null, "null", "https://evil.test", "http://localhost:4000", "http://127.0.0.1:3000"]) {
    assert.equal(requestProblem("POST", "localhost:3000", origin), "Origen no permitido", String(origin));
  }
});

test("la CSP impide enmarcar y solo permite eval en desarrollo", () => {
  assert.match(contentSecurityPolicy("abc", false), /frame-ancestors 'none'/);
  assert.doesNotMatch(contentSecurityPolicy("abc", false), /unsafe-eval/);
  assert.match(contentSecurityPolicy("abc", true), /unsafe-eval/);
});

test("una cookie manipulada vuelve a valores seguros", () => {
  const defaults = parsePrefs(undefined);
  for (const raw of ["{", "null", "5", '{"theme":"x","defaultMode":"gratis","animations":"no"}']) {
    assert.deepEqual(parsePrefs(raw), defaults);
  }
  assert.equal(parsePrefs('{"theme":"light"}').theme, "light");
});

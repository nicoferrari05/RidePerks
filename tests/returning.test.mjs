import assert from "node:assert/strict";
import { test } from "node:test";
import { mailbox, personMarks, phoneKey } from "../lib/platform/returning.ts";

process.env.ADMIN_SESSION_SECRET = "clave-solo-para-pruebas-0123456789abcdef";

test("one mailbox and one phone, however they are written", () => {
  assert.equal(mailbox(" Ana.Ruiz+taxi@Gmail.com"), "anaruiz@gmail.com");
  assert.equal(mailbox("anaruiz@googlemail.com"), "anaruiz@gmail.com");
  assert.equal(mailbox("ana.ruiz+x@empresa.com"), "ana.ruiz@empresa.com");
  for (const phone of ["61112222", "6111-2222", "+507 6111-2222", "(507) 61112222"])
    assert.equal(phoneKey(phone), "61112222");
  assert.equal(phoneKey("12-34"), "");
});

test("the marks say nothing by themselves and need the server's secret", () => {
  const marks = personMarks({ email: "ana@prueba.test", phone: "+507 6111-2222" });
  assert.equal(marks.length, 2);
  for (const m of marks) assert.match(m, /^[0-9a-f]{64}$/);
  assert.deepEqual(personMarks({ email: "ANA@prueba.test", phone: "61112222" }), marks);
  assert.deepEqual(personMarks({ email: null, phone: "" }), []);
  const secret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET = secret + "x";
  assert.notDeepEqual(personMarks({ email: "ana@prueba.test", phone: "61112222" }), marks);
  delete process.env.ADMIN_SESSION_SECRET;
  assert.deepEqual(personMarks({ email: "ana@prueba.test" }), []);
  process.env.ADMIN_SESSION_SECRET = secret;
});

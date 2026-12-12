import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
// catalog-validation imports "./validation" without an extension, as Next
// allows; Node needs it spelled out.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (/^\.{1,2}\//.test(specifier)) return next(specifier + ".ts", context);
      throw e;
    }
  },
});
const { merchantInfoSchema } = await import("../lib/platform/catalog-validation.ts");
const form = {
  name: "Auto Centro",
  description: "Taller",
  address: "Vía España",
  phone: "6616-0666",
  category: "mantenimiento",
};
test("a merchant's Información only carries its five fields", () => {
  assert.deepEqual(merchantInfoSchema.parse(form), form);
  // Anything else in a tampered request is dropped: branches and the map
  // point would reach drivers without review.
  assert.deepEqual(
    merchantInfoSchema.parse({
      ...form,
      latitude: "8.98",
      longitude: "-79.5",
      branches: '[{"label":"Falsa","address":"Sin aprobar"}]',
      owner_user_id: "11111111-1111-4111-8111-111111111111",
      is_active: "true",
    }),
    form,
  );
});

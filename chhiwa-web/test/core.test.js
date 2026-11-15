import { test } from "node:test";
import assert from "node:assert/strict";
import {
  escape,
  safeCart,
  changeQuantity,
  basketItems,
  readJson,
  nextStatus,
} from "../src/core.js";
test("escapes server/user content instead of trusting HTML", () => {
  assert.equal(
    escape('<img onerror="alert(1)">&'),
    "&lt;img onerror=&quot;alert(1)&quot;&gt;&amp;",
  );
});
test("rejects corrupted persisted baskets", () => {
  assert.deepEqual(safeCart(null), []);
  assert.deepEqual(safeCart([{ quantity: -1 }]), []);
  assert.deepEqual(
    safeCart([
      { name: "x", menuItemId: "id", quantity: 99, excludedIngredientIds: [] },
    ]),
    [],
  );
});
test("quantity remains bounded and zero removes a line", () => {
  const cart = [{ key: "x", quantity: 20 }];
  assert.equal(changeQuantity(cart, "x", 1)[0].quantity, 20);
  assert.deepEqual(changeQuantity([{ key: "x", quantity: 1 }], "x", -1), []);
});
test("checkout never sends local prices or labels", () => {
  assert.deepEqual(
    basketItems([
      {
        menuItemId: "id",
        quantity: 2,
        price: "0.01",
        name: "forged",
        notes: "",
        excludedIngredientIds: [],
      },
    ]),
    [{ menuItemId: "id", quantity: 2 }],
  );
});
test("corrupt storage recovers without crashing", () => {
  assert.deepEqual(readJson({ getItem: () => "{bad" }, "x", []), []);
});
test("completed and cancelled orders have no forward action", () => {
  assert.equal(nextStatus("COMPLETED"), undefined);
  assert.equal(nextStatus("CANCELLED"), undefined);
  assert.equal(nextStatus("PREPARING"), "READY");
});

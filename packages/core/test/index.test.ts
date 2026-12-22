import assert from "node:assert/strict";
import { test } from "node:test";
import { PRODUCT_NAME } from "@agencyos/core";

test("el workspace core se resuelve por su nombre", () => {
  assert.equal(PRODUCT_NAME, "AgencyOS");
});

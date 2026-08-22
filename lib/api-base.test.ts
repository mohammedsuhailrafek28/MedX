import test from "node:test";
import assert from "node:assert/strict";
import { normalizeApiBase } from "@/lib/api-base";

test("normalizeApiBase trims shell-introduced whitespace and trailing slashes", () => {
  assert.equal(normalizeApiBase(" http://127.0.0.1:8000/ \r\n"), "http://127.0.0.1:8000");
});

test("normalizeApiBase falls back to the canonical local backend when unset or empty", () => {
  assert.equal(normalizeApiBase(undefined), "http://127.0.0.1:8000");
  assert.equal(normalizeApiBase("   "), "http://127.0.0.1:8000");
});

"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  validateAnalyzePayload,
  validateLookupPayload,
  ValidationError,
} = require("../src/validator");
const { createServer } = require("../src/server");

const VALID_PNG_B64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
]).toString("base64");

test("validateLookupPayload accepts trimmed city and item name", () => {
  const result = validateLookupPayload(JSON.stringify({
    city: "  Seattle ",
    itemName: "  AA battery  ",
  }));
  assert.equal(result.city, "Seattle");
  assert.equal(result.itemName, "AA battery");
});

test("validateLookupPayload rejects control characters", () => {
  assert.throws(
    () => validateLookupPayload(JSON.stringify({ city: "Seattle", itemName: "AA\x00battery" })),
    ValidationError
  );
});

test("POST /api/analyze preserves fields and forwards recommendedBin", async () => {
  const calls = [];
  const mockFetch = async (url) => {
    calls.push(url);
    if (url.endsWith("/detect")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          labels: [{ name: "Bottle", confidence: 95, parents: ["Plastic"] }],
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        itemName: "Clean PET plastic bottle",
        isRecyclable: true,
        recyclability: "recyclable",
        recommendedBin: "blue bin / recycling",
        advice: "Rinse and place in the blue recycling bin.",
      }),
    };
  };

  const server = createServer({
    visionUrl: "http://vision.local",
    advisorUrl: "http://advisor.local",
    fetchImpl: mockFetch,
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: "Austin",
        mimeType: "image/png",
        imageBase64: VALID_PNG_B64,
      }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.recommendedBin, "blue bin / recycling");
    assert.equal(body.requestId.length, 36);
    assert.equal(body.location.city, "Austin");
    assert.equal(body.labels[0].name, "Bottle");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("POST /api/lookup calls only advisor and returns 200", async () => {
  const calls = [];
  const mockFetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      status: 200,
      json: async () => ({
        itemName: "AA battery",
        isRecyclable: false,
        recyclability: "not_recyclable",
        recommendedBin: "e-waste / hazardous collection",
        advice: "Take it to an e-waste collection point.",
      }),
    };
  };

  const server = createServer({
    visionUrl: "http://vision.invalid",
    advisorUrl: "http://advisor.invalid",
    fetchImpl: mockFetch,
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "Seattle", itemName: "AA battery" }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.recommendedBin, "e-waste / hazardous collection");
    assert.equal(body.labels.length, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "http://advisor.invalid/advise");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("lookup returns 400 for invalid input", async () => {
  const server = createServer({ fetchImpl: async () => ({ ok: true, json: async () => ({}) }) });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "", itemName: "battery" }),
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).requestId.length, 36);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("lookup returns 413 for oversized payload", async () => {
  const server = createServer({ fetchImpl: async () => ({ ok: true, json: async () => ({}) }) });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "Seattle", itemName: "x".repeat(8 * 1024 * 1024) }),
    });
    assert.equal(response.status, 413);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("lookup returns 502 and never calls vision on advisor failure", async () => {
  let visionCalled = false;
  const mockFetch = async (url) => {
    if (url.includes("vision")) visionCalled = true;
    return { ok: false, status: 503, json: async () => ({ error: "unavailable" }) };
  };
  const server = createServer({
    visionUrl: "http://vision.invalid",
    advisorUrl: "http://advisor.invalid",
    fetchImpl: mockFetch,
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "Seattle", itemName: "coffee cup" }),
    });
    assert.equal(response.status, 502);
    assert.equal(visionCalled, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("OPTIONS /api/lookup returns CORS preflight", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/lookup`, { method: "OPTIONS" });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

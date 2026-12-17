"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { validateAnalyzePayload, ValidationError } = require("../src/validator");
const { createServer } = require("../src/server");

const VALID_PNG_B64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
]).toString("base64");

test("validateAnalyzePayload accepts valid PNG and city", () => {
  const result = validateAnalyzePayload(
    JSON.stringify({
      city: "Bengaluru",
      mimeType: "image/png",
      imageBase64: VALID_PNG_B64,
      userItemName: "Plastic bottle",
    })
  );
  assert.equal(result.city, "Bengaluru");
  assert.equal(result.extension, "png");
  assert.equal(result.userItemName, "Plastic bottle");
});

test("validateAnalyzePayload rejects invalid MIME mismatch", () => {
  assert.throws(
    () =>
      validateAnalyzePayload(
        JSON.stringify({
          city: "Seattle",
          mimeType: "image/jpeg",
          imageBase64: VALID_PNG_B64,
        })
      ),
    ValidationError
  );
});

test("GET /api/version returns service metadata and security headers", async () => {
  let upstreamCalls = 0;
  const server = createServer({
    fetchImpl: async () => {
      upstreamCalls += 1;
      throw new Error("Version route must not call upstream services.");
    },
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/version`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      service: "analyze-api",
      version: "1.0.0",
    });
    assert.match(response.headers.get("content-type"), /^application\/json; charset=utf-8$/);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type,X-Api-Key,x-api-key");
    assert.equal(response.headers.get("access-control-allow-methods"), "OPTIONS,POST,GET");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(upstreamCalls, 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("GET /api/version accepts query parameters but rejects trailing slashes and other methods", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const queryResponse = await fetch(`http://127.0.0.1:${port}/api/version?build=test`);
    assert.equal(queryResponse.status, 200);
    assert.deepEqual(await queryResponse.json(), {
      service: "analyze-api",
      version: "1.0.0",
    });

    const trailingSlashResponse = await fetch(`http://127.0.0.1:${port}/api/version/`);
    assert.equal(trailingSlashResponse.status, 404);
    assert.deepEqual(await trailingSlashResponse.json(), {
      error: "Not found. Use POST /api/analyze or GET /healthz.",
    });

    const unsupportedMethodResponse = await fetch(`http://127.0.0.1:${port}/api/version`, {
      method: "POST",
    });
    assert.equal(unsupportedMethodResponse.status, 404);
    assert.deepEqual(await unsupportedMethodResponse.json(), {
      error: "Not found. Use POST /api/analyze or GET /healthz.",
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("POST /api/analyze orchestrates vision-service and advisor-service", async () => {
  const mockFetch = async (url) => {
    if (url.endsWith("/detect")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ labels: [{ name: "Bottle", confidence: 95, parents: ["Plastic"] }] }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        itemName: "Clean PET plastic bottle",
        isRecyclable: true,
        recyclability: "recyclable",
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
    const resp = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: "Austin",
        mimeType: "image/png",
        imageBase64: VALID_PNG_B64,
      }),
    });
    assert.equal(resp.status, 200);
    const body = await resp.json();
    assert.equal(body.recyclability, "recyclable");
    assert.equal(body.location.city, "Austin");
    assert.equal(body.labels[0].name, "Bottle");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

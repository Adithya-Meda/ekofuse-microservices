"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  normalizeAdvice,
  extractBinFromAdvice,
  getRecyclingAdvice,
} = require("../src/advisor");
const { createServer } = require("../src/server");

test("normalizeAdvice includes a valid recommendedBin", () => {
  const result = normalizeAdvice(
    {
      itemName: "Pizza box",
      isRecyclable: false,
      recyclability: "not_recyclable",
      advice: "Dispose of the greasy box in the general waste bin.",
    },
    [{ name: "Cardboard", confidence: 90, parents: [] }],
    "Bengaluru"
  );
  assert.equal(result.recommendedBin, "black bin / general waste");
});

test("hazardous item classification takes precedence over recycling wording", () => {
  const result = normalizeAdvice(
    {
      itemName: "AA battery",
      isRecyclable: true,
      recyclability: "recyclable",
      advice: "Recycle the battery through the blue recycling bin.",
    },
    [{ name: "Battery", confidence: 99, parents: [] }],
    "Seattle"
  );
  assert.equal(result.recommendedBin, "e-waste / hazardous collection");
});

test("extractBinFromAdvice recognizes all supported bin classes", () => {
  assert.equal(extractBinFromAdvice("Place in the blue recycling bin"), "blue bin / recycling");
  assert.equal(extractBinFromAdvice("Add to compost or green bin"), "green bin / compost");
  assert.equal(extractBinFromAdvice("Put in general waste"), "black bin / general waste");
  assert.equal(extractBinFromAdvice("Take to hazardous collection"), "e-waste / hazardous collection");
  assert.equal(extractBinFromAdvice("Ask your municipal provider"), "check local rules");
});

test("POST /advise returns recommendedBin in deterministic fallback", async () => {
  const server = createServer({ apiKey: "" });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/advise`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: "Seattle",
        labels: [],
        userItemName: "AA battery",
      }),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.recyclability, "not_recyclable");
    assert.equal(data.recommendedBin, "e-waste / hazardous collection");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

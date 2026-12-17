"use strict";

const SYSTEM_PROMPT = `You are ekoFuse, a global recycling and waste-disposal advisor with expertise in local municipal solid waste rules and household item classification.
Respond with ONLY a single JSON object using exact keys: itemName, isRecyclable, recyclability ("recyclable" | "conditionally_recyclable" | "not_recyclable"), advice.`;

const ALLOWED_BINS = new Set([
  "blue bin / recycling",
  "green bin / compost",
  "black bin / general waste",
  "e-waste / hazardous collection",
  "check local rules",
]);

function buildUserPrompt({ labels, city, userItemName }) {
  const labelLines = (labels || [])
    .map(
      (label) =>
        `- ${label.name} (${label.confidence}%)${
          label.parents?.length ? ` parents: ${label.parents.join(", ")}` : ""
        }`
    )
    .join("\n");
  const userHintLine = userItemName
    ? `\n[USER PROVIDED ITEM NAME - PRIMARY SOURCE]: "${userItemName}"\nUse this as the definitive item identification.`
    : "";
  return `City: ${city}${userHintLine}\n\nDetected labels:\n${labelLines || "- (none)"}`;
}

function extractJsonObject(text) {
  if (!text || typeof text !== "string") return null;
  const stripped = text.replace(/
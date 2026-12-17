## Requirement Research Summary — Issue #20
- **Work Type & Target Branch:** `feature` -> `feature_v1.0.0` -> `main`
- **Risk Level:** `MEDIUM` — this spans three services and adds browser-side persistence and input handling.
- **Instruction Source:** `central_agent_fallback`

### Impacted Components
- `services/advisor-service/src/advisor.js`: `extractBinFromAdvice` currently checks recycling/compost/general-waste terms before hazardous terms, returns `"unknown"` for empty advice, and `normalizeAdvice` does not expose `recommendedBin`.
- `services/advisor-service/src/server.js`: `POST /advise` returns the advisor result; its test coverage is in `services/advisor-service/test/advisor-service.test.js`.
- `services/analyze-api/src/validator.js`: contains `CITY_PATTERN` and JSON-body validation patterns, but does not export `CITY_PATTERN` or validate a text-lookup item name.
- `services/analyze-api/src/server.js`: currently routes `/api/analyze` and `/analyze`, forwards advice fields except `recommendedBin`, and limits request bodies with `MAX_REQUEST_BYTES`. Its CORS preflight currently covers only analyze paths.
- `services/analyze-api/test/analyze-api.test.js`: current gateway integration tests; add coverage for lookup validation, upstream failures, response fields, and ensuring vision is not called.
- `services/web-ui/src/index.html` and `services/web-ui/src/app.js`: contain the existing photo form, submission flow, and result renderer. The item-name input is currently optional, submission requires a selected image, and there is no recommended-bin badge or history panel.
- `services/web-ui/src/`: modular lookup assets can be added here and linked from `index.html`. The web UI Dockerfile copies `src/`, so new static assets are included by the existing build.
- `services/web-ui/nginx.conf` and `services/web-ui/ecs-nginx.conf`: both already proxy relative `/api/` paths to analyze-api, covering `/api/lookup`.

### Acceptance Criteria
1. `POST /api/analyze` preserves `requestId`, `itemName`, `isRecyclable`, `recyclability`, `advice`, `labels`, and `location`, and adds a valid `recommendedBin`.
2. `POST /api/lookup` validates a JSON object, validates `city` against the existing city pattern, and requires a trimmed 1–80-character `itemName` without ASCII control characters. It returns `400` for invalid input, `413` for oversized bodies, and `502` for advisor failures.
3. A valid lookup calls advisor-service with `{ labels: [], city, userItemName: itemName }` and never calls vision-service. The response includes the required result fields and `recommendedBin`.
4. Hazardous/e-waste classification takes precedence when advice mentions both a hazardous item/collection and recycling guidance. The enum is limited to the five values in the issue description.
5. The web UI provides accessible Photo Scan and Quick Text Lookup modes; text lookup requires city and item name, works without an image, and submits through relative `/api/lookup`.
6. Both photo and text results display a color-coded recommended-bin badge.
7. Up to five recent results persist in localStorage without image data; entries restore results when selected, and Clear history removes them. History strings are rendered using safe DOM APIs, not `innerHTML`.
8. Existing photo flow continues to work, with no console or CSP violations. `npm test` passes in both `services/advisor-service` and `services/analyze-api`.

### Non-Functional & Security Constraints
- Keep request and response behavior backward-compatible for photo scans; preserve all existing analyze response fields.
- Never send lookup requests to vision-service. Use relative `/api/...` paths so both existing nginx proxies work.
- Do not persist raw base64 image data. Treat localStorage contents as untrusted and render user/API strings as text.
- On advisor failure, return only `{ error, requestId }`; log structured error information without secrets or internal upstream URLs.
- The requested self-only CSP prohibits inline scripts and external CDNs. The existing HTML also has a more permissive CSP meta policy and loads Google Fonts; both nginx CSP headers currently allow Google Fonts. This differs from the self-only policy stated in the issue.
- Existing image limits and root/tag constraints should remain unchanged.

### Edge Cases & Failure Modes
- Reject missing, malformed, non-object JSON; missing/invalid city; blank or overlong item names; and item names containing ASCII control characters.
- Verify the body-size limit for requests at and above the limit, including whether the current `readRawBody` overflow path (`req.destroy()`) still allows the client to receive the required `413`.
- Handle advisor timeout, non-success response, malformed JSON, and network failure without leaking upstream details.
- Return a valid bin classification for empty or unrecognized advice; `"unknown"` is not in the allowed enum.
- Ensure hazardous terms win over recycling terms, including advice that mentions both.
- Handle empty labels in lookup results and malformed/unavailable localStorage history safely.
- Keep image data out of persisted history even when adding a photo result.

### Open Questions / Decisions Needed
- **CSP scope:** Should this change align existing UI assets with the stated strict `style-src 'self'` policy (including the current Google Fonts links and inline style attributes), or should the CSP constraint apply only to newly added frontend code? The repository's nginx CSP headers permit Google Fonts, while the issue describes a stricter policy.
- Issue labels were not included in the supplied context. The work type and target branch above follow the supplied issue title, requirements, and resolved branch.

## Requirement Research Summary — Issue #15
- **Work Type & Target Branch:** `feature` -> `feature_v1.0.0` -> `main`
- **Risk Level:** `LOW`
- **Instruction Source:** `central_agent_fallback`

### Impacted Components
- `services/analyze-api/src/server.js`: Add a GET route for `/api/version` using the existing JSON response and security-header helpers.
- `services/analyze-api/test/analyze-api.test.js`: Add a unit test that verifies status, JSON body, and security headers.
- `services/analyze-api/package.json`: No change required; existing version `1.0.0` is consistent.

### Acceptance Criteria
1. Given a running server, `GET /api/version` responds with HTTP `200`.
2. The JSON response is exactly `{ "service": "analyze-api", "version": "1.0.0" }`.
3. The response uses `securityHeaders()`, including JSON content type, CORS headers, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.
4. Query parameters do not alter routing to `/api/version`.
5. The existing test suite includes a passing test for the endpoint.
6. Existing health, analysis, OPTIONS, and not-found behavior remains unchanged.

### Non-Functional & Security Constraints
- Avoid vision/advisor service calls.
- Reuse `sendJson` and `securityHeaders`.
- Do not expose credentials, upstream URLs, environment values, or request IDs.
- Preserve no-store caching and JSON-only behavior.
- Follow the existing Node.js `node:test` HTTP test pattern.

### Edge Cases & Failure Modes
- `/api/version/` should remain unmatched unless explicitly supported.
- Unsupported methods on `/api/version` should follow existing 404 behavior unless OPTIONS handling is requested.
- Extra query strings should not alter the fixed response payload.
- Test servers must close even if assertions or fetches fail.

### Open Questions / Decisions Needed
- None — ready for `/design`.

## Requirement Research Summary — Issue #15
- **Work Type & Target Branch:** `feature` -> `feature_v1.0.0` -> `main`
- **Risk Level:** `LOW`
- **Instruction Source:** `central_agent_fallback`

### Impacted Components
- `services/analyze-api/src/server.js`: Add a read-only `GET /api/version` route before the existing analyze POST routing, returning the fixed service name and version with the shared JSON/security header helper.
- `services/analyze-api/test/analyze-api.test.js`: Add a unit test that starts the server, requests `GET /api/version`, and verifies HTTP 200, the exact JSON payload, and security headers.
- `services/analyze-api/package.json`: No change expected; the existing `npm test` script already runs `test/*.test.js`.
- `.github/sdlc-config.yml`: No change expected; analyze-api is already registered with `npm test`.

### Acceptance Criteria
1. Given a running analyze-api server, when a client sends `GET /api/version`, then the server responds with HTTP 200.
2. The response body is exactly JSON `{ "service": "analyze-api", "version": "1.0.0" }`.
3. The response uses the analyze-api JSON content type and existing security headers, including `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
4. Query parameters on `/api/version` are tolerated consistently with existing path routing if the implementation normalizes `req.url` as the server already does.
5. Requests for `/api/version` using methods other than `GET` follow the existing method routing behavior and do not return the version payload.
6. The unit test in `services/analyze-api/test/analyze-api.test.js` verifies status, payload, and security headers.
7. The analyze-api unit suite passes without changing existing `/healthz` or `/api/analyze` behavior.

### Non-Functional & Security Constraints
- Keep the endpoint lightweight and side-effect free; it must not invoke vision/advisor services or perform network I/O.
- Return an immutable application version declared by the issue; do not derive or expose deployment secrets or environment variables.
- Reuse `sendJson` and `securityHeaders` so CORS, content-type, cache, and nosniff behavior remain consistent.
- Preserve backward compatibility for existing `/healthz`, `/api/analyze`, `/analyze`, and OPTIONS behavior.
- The route must not enable state-changing operations or authentication bypass; no auth data is requested or returned.
- Use the existing Node test server pattern and close it in a `finally` block.

### Edge Cases & Failure Modes
- `/api/version` should be recognized before the generic method/path 404 branch.
- `/api/version/` and unknown paths are not part of the requirement and should remain unmatched rather than aliasing the endpoint.
- Missing or unsupported HTTP methods must not receive the version payload.
- A query string, if present, should not prevent matching the normalized path.
- The unit test must avoid external network dependencies and use the ephemeral listening port.

### Open Questions / Decisions Needed
- None — ready for `/design`.

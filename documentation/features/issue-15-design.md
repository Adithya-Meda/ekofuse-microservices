## Technical Design Spec — Issue #15
- **Architecture Summary:** Add a read-only `GET /api/version` route to the existing `analyze-api` HTTP server. It will return a fixed service name and version using `sendJson` and `securityHeaders`, with no upstream service calls.
- **Branch Strategy:** `feature_v1.0.0` targeting `main` (`commit_style`: conventional)

### File-by-File Implementation Plan
| Component / File | Action | Purpose |
| :--- | :--- | :--- |
| `services/analyze-api/src/server.js` | Modify | Add an exact-match `GET /api/version` branch before existing `/api/analyze` routing. Return `{ "service": "analyze-api", "version": "1.0.0" }` through `sendJson` with HTTP 200. |
| `services/analyze-api/test/analyze-api.test.js` | Modify | Test status, exact payload, security headers, query parameters, trailing slash, unsupported methods, and server cleanup. |
| `services/analyze-api/package.json` | No change | Already declares version `1.0.0`. |
| `services/analyze-api/Dockerfile` | No change | Existing image and runtime controls are compatible. |
| `deploy/ecs/task-definition.tpl.json` | No change | No environment, IAM, port, or task-definition change required. |
| `deploy/helm/ekofuse/` | No change | No Kubernetes resource or Helm value change required. |

### API / Data / Infrastructure Contracts
- **Method:** `GET`
- **Path:** `/api/version`
- **Success:** HTTP `200`
- **Body:** `{"service":"analyze-api","version":"1.0.0"}`
- Strip query parameters before exact path matching; `/api/version?build=test` must return the fixed payload.
- `/api/version/` and unsupported methods remain unmatched and return the existing 404 JSON response.
- Preserve existing health, analyze, OPTIONS, and not-found behavior.
- No database, migration, container, ECS, IAM, Helm, or Kubernetes contract changes.

### Security & Reliability Controls
- Reuse `sendJson` and `securityHeaders`.
- Preserve JSON content type, CORS headers, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.
- Do not expose credentials, upstream URLs, environment values, or request IDs.
- Do not call vision or advisor services.
- Exact-match routing must reject trailing slashes unless explicitly added in future scope.

### Test & Verification Matrix
- Unit HTTP test for status, exact body, and security headers.
- Unit HTTP test for `/api/version?build=test`.
- Boundary tests for `/api/version/` and unsupported methods.
- Run `npm test` in `services/analyze-api`.
- Build and smoke-test the existing container.
- Run Trivy and gitleaks managed scans.
- Optionally smoke-test the staging ECS or Helm deployment.

Test servers must close in `try/finally`, including assertion and fetch failures.

### Rollback Strategy
- Revert the feature commit or redeploy the previously verified analyze-api image tag.
- ECS: restore the previous task-definition revision.
- Helm: execute `helm rollback <release> <previous_revision>`.
- No database rollback is required.

### Next Gate
- Run `design-review` / human `/approve` before `/implement`.

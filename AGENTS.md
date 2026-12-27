# Engineering rules

## Stack and boundaries

- Keep the root applications in `backend/`, `website/`, and `mobile/`. Each owns its dependencies, lockfiles, configuration, and builds. Exchange data through versioned APIs. Do not add shared packages or cross-application imports.
- Backend: Python, FastAPI, Pydantic, SQLAlchemy, Alembic, Neon PostgreSQL, PostGIS, and Cloudflare R2. Expose REST/JSON to clients and use async gRPC for server-side Google Routes calls.
- Website: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, and TanStack React Query. Use shadcn/ui for website interface primitives. Keep interface copy short and action-oriented. Omit decorative badges, repeated headings, and filler text.
- Mobile: React Native, Expo, TypeScript, React Navigation, and Google Maps on both platforms.

## Organization and naming

- Organize backend code by feature. Split HTTP handlers, services, repositories, schemas, and integrations where each has a distinct responsibility. Keep business logic out of handlers and integration clients.
- In Next.js, place page-specific UI and hooks beside the route in `_components/` and `_hooks/`. Install shadcn primitives and any UI dependencies in the owning route or layout. Keep layouts' UI within their own route subtree.
- In mobile, each screen owns its `components/` and `hooks/` when needed. Keep navigation registration separate. Do not add application-wide `components/` or `hooks/` directories. API clients, providers, styles, and runtime configuration may live at the application level.
- On the website, use route-local `useQuery` and `useMutation` hooks for remote data. Include request parameters in query keys and invalidate affected queries after writes. Keep query caching in React Query and HTTP transport in the API client.
- Use `snake_case` for Python modules, functions, database fields, and REST query parameters; `PascalCase` for classes and React components; `camelCase` for TypeScript functions; and `use…` for hooks. Use plural, lowercase resource paths and kebab-case for multiword URL segments.

## API and verification rules

- Give managed resources list, detail, create, update, and delete or archive operations where their lifecycle supports them. Use explicit endpoints for transitions and commands. Apply server-side permissions, input validation, stable pagination, and allowlisted sorting and filters. Preserve audit and financial history.
- Do not run test suites after each edit or execution. Run tests when explicitly requested or as part of a separately scheduled release check. Use focused inspection for documentation-only changes.

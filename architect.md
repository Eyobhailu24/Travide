# Travide architecture and implementation plan

## 1. Product and launch scope

Travide helps residents and newcomers in Addis Ababa find where to catch a shared minibus taxi or a bus. A passenger enters a destination, compares direct and multi-transfer journeys, and sees where to board, which direction to travel, the expected fare, and when service usually runs. Travide provides journey information. It does not book vehicles, sell transport tickets, guarantee seats, or report live arrivals without an actual data source.

- **Launch:** Build Android and iOS together for all of Addis Ababa. The admin decides when coverage is sufficient for release based on verified routes, terminals, and gaps by subcity. Tulu Dimtu, Haile Garment, and Lebu illustrate the workflow. Their route order, service, and example fare require field verification.
- **Languages:** Amharic, English, and Afaan Oromoo for the passenger app and public landing page. Keep local names, alternate spellings, and transliterations searchable. Store operating windows in Addis Ababa local time and label estimates clearly.
- **Transport:** A bus boards and drops off only at designated stops, including intermediate stops. A minibus can use terminals and approved roadside points or sections where stopping is allowed. Show the direction and side of the road. Boarding depends on available space.
- **Experience:** Lead with `Where to?`, current location with manual origin entry as a fallback, and a map with a short results list. Use the supplied screenshots as interaction references and give Travide its own light and dark visual identity. Place clearly labeled, admin-uploaded local sponsor ads at the bottom of the passenger home screen.
- **Website scope:** Publish an app information and download landing page, the protected admin portal, and the app's privacy and subscription terms. Passengers use the Android or iOS app.

## 2. Stack and application boundaries

| Application | Stack | Responsibility |
| --- | --- | --- |
| `backend/` | FastAPI, Python, Pydantic, SQLAlchemy, Alembic, Neon PostgreSQL, PostGIS, Cloudflare R2 | API, identity, permissions, versions and approval, journey planning, media, billing, and administration. |
| `website/` | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, TanStack React Query | Animated app landing page, download links, privacy and subscription terms, and protected admin portal. |
| `mobile/` | React Native, Expo, TypeScript, React Navigation, `react-native-maps` with Google Maps on Android and iOS | Passenger and guider workflows. |

Exactly three application folders. Each owns its dependencies, lockfile, configuration, build and deployment. There is no shared package, root package workspace, cross-application source import, or global frontend components or hooks folder. Each frontend may independently generate types or its own client from the backend's OpenAPI contract. Share published data and configuration through APIs, not source files.

FastAPI exposes versioned REST/JSON to both frontends and uses async gRPC for its Google Routes integration. Keep the journey planner in the backend application, with clear boundaries between the planner, persistence, and Google. Use Google Places for destination lookup, Google Maps for visualization, and approved Travide records for transit legs. Any licensed external transit feed is an optional survey source. Record its provenance, check attribution obligations, and keep unverified imports out of published search results. Keep Google-derived data within the applicable Google Maps usage and storage rules.

## 3. Accounts, permissions, and billing

- **Signup and profile:** Offer email, phone, and password registration plus Google, Facebook, and Telegram sign-in. Social accounts verify both email and phone before signup is complete. Persist the provider's stable account identifier and require an authenticated, verified linking flow for existing accounts. Support profile edits, contact changes with reverification, password reset or change, account recovery, and account deletion. Apple sign-in is not supported.
- **Sessions:** Use secure web sessions with suitable CSRF protection and platform-secure storage on mobile. Rate-limit login, verification, and recovery. Keep admin permissions and account status checked on the server and require strong authentication for privileged accounts.
- **Permission model:** Adapt the reference project at `C:\Users\eyoba\Documents\WEB PROJECTS\e-scholar\backend`. Use a permission catalog, protected built-in roles, custom roles, reusable role templates, multi-role assignment and revocation, server-side permission checks, and audit records. Start with Passenger, Guider, and Admin. Reviewer is a permission set an admin can grant. Separate submission, reviewing, publishing, role definition, role assignment, billing, ads, and appearance. Prevent self-escalation and removal of the last active admin.
- **Trial and paywall:** Start one seven-day trial at account creation. Contact verification is still required to use passenger features and never restarts or extends the trial. Legacy profiles without a trial start use the profile creation date when verification completes. Ask for payment after expiry, with no charge at trial end. Expired passengers go directly to the subscription screen when entering protected passenger features. FastAPI rejects search and other gated journey requests even if called directly. Keep account, billing, and sign-out controls accessible from the paywall.
- **Subscription:** Default to **100 ETB/month**. If a native store cannot offer exactly that price, an authorized admin can approve the closest supported price for that store. Display the actual storefront amount before purchase. Use the platform-approved checkout, verify purchases server-side, restore access, and reconcile renewals, refunds, cancellations, and expirations through provider events. Keep plan settings, provider transactions, and app access grants separate. Applying the trial across devices does not depend on installing a new copy of the app.
- **Release checks:** Validate actual store availability, merchant eligibility, product price, purchase, and restore using the intended publisher accounts and representative Addis passenger accounts. Confirm native distribution for the intended passenger accounts and display the selected price and terms in the applicable app store checkout.

## 4. Transit data, fieldwork, and journey search

### Data and publishing

Use relational records for users, identities, roles, permissions, operators, stops, terminals, aliases, routes, route directions, revisions, route points and permitted boarding segments, service windows, segment fares, transfer links, media, reviews, sponsor placements, appearance versions, subscriptions, and audit events. Use PostGIS points and route geometry with spatial indexes. Keep ordering and direction explicit. Store money as integer minor units with currency, and preserve whether a fare is fixed, a range, estimated, or unknown.

1. A guider starts at a real terminal or pickup area, captures GPS, confirms the pin and correct side of the road, selects the destination, and records GPS geometry or ordered waypoints. They supply landmark instructions, pickup and drop-off rules, fares, operating days and windows, and a clear terminal photo when adding a terminal.
2. The app compresses the photo to at most **3 MB**. FastAPI checks bytes, file type, and image dimensions, re-encodes supported images as needed, strips unnecessary metadata, and stores the result privately in R2. Staff can preview pending photos. Publish only the approved version. Expire abandoned uploads according to the retention settings.
3. A new submission or change becomes a draft revision and enters a review queue on submission. Reviewers see the prior version, changed fields, route geometry, and media. Approval, request for changes, rejection, and withdrawal are explicit state transitions with audit records. Reviewers approve every new route and every route change. An approved snapshot stays active while an edit is pending. Apply approval, publication, and route-graph updates without exposing a partially updated route.
4. The admin coverage map tracks verified services, terminals, and gaps across the city. Show passengers the last verification date. Passenger ratings and written notes attach to a terminal or route and can be reported or moderated. A rider report can trigger a recheck without directly modifying routing data.

### Journey planning

1. Read the passenger's current or manually selected origin and their destination. Resolve local aliases and landmarks and use Google Places where appropriate. Allow a map pin when search does not resolve a destination.
2. Use PostGIS to shortlist nearby eligible boarding and exit points. Build a directed graph from approved route versions and permitted transfer links. A trip must board before it exits in the same direction. Bus legs use designated stops. Minibus legs use approved boardable locations or segments, excluding restricted locations. Calibrate transfer search bounds with field observations, without limiting launch to a single transfer.
3. Search for direct and multi-transfer options. Respect service windows, allow walking between eligible transfer points, and penalize excessive walking and changes. Call Google only for shortlisted walking legs or comparisons. A straight-line distance can shortlist candidates but cannot confirm a walkable transfer.
4. Return board and exit locations, map geometry, transfer instructions, per-leg fare and total where known, operating windows with their confidence, and verification dates. If a fare, exact wait, or travel time is unknown, say so. Prefer a clear coverage message to inventing a route.

### Launch gRPC integration

Use the official Google Routes Python async client with `grpc_asyncio`. Create a reusable client per FastAPI worker and close it with the application lifespan. Use `ComputeRoutes` for walking directions and `ComputeRouteMatrix` for shortlisted comparisons. Process streamed matrix elements by their origin and destination indexes, handle item-level failures, and bound concurrent work. Use deadlines, field masks, structured provider error handling, and limited retries for transient failures. Keep keys on the correct client or server with platform-specific restrictions.

Streaming lets the backend process matrix results as they arrive. It does not change the transit data or the route algorithm. Track route-matrix pair counts because Google bills by matrix element, as well as timeouts and latency. If Google walking requests fail, show otherwise valid results with independently verified transfers and label unavailable walking details. Suppress options whose connection cannot be verified.

## 5. API contracts and resource coverage

Use `/api/v1` and generated OpenAPI documentation. Implement **list, detail, create, update, and guarded permanent delete** for managed resources wherever the lifecycle allows. Decide the full resource contract before building its admin page. Use `POST` for creation, `PATCH` for partial edits, and `DELETE` only where deletion semantics are safe and clear. Use explicit actions for transitions, transactions, and integrations.

| Resource | Operations and lifecycle |
| --- | --- |
| Users and profiles | Staff list and detail. Users update their own allowed fields. Staff can administer status, and users can request account deletion. Signup, contact verification, password reset, suspension, and reactivation are actions. |
| Roles, templates, assignments | Manage custom roles and templates with CRUD. List the permission catalog. Grant and revoke assignments. Built-in roles stay protected. |
| Operators, terminals, stops, aliases, and transit routes | Permission-scoped list and detail. Create drafts, edit revisions, and permanently delete unused records with their intrinsic revision data. Passenger reads expose published data. Block deletion of referenced transport records and explain the dependencies. |
| Route directions, boarding points, fares, and service windows | Manage as scoped resources or revision data. Support create, read, edit, and remove within the draft lifecycle. Publish them together with their route revision. |
| Revisions and moderation | List and read revision history. Create and update drafts and discard eligible drafts. Submit, approve, request changes, reject, and withdraw through explicit actions. Published revisions remain traceable. |
| Reviews and reports | List and read. Passengers post, edit, or withdraw their own reviews. Authorized staff resolve reports or moderate visibility. |
| Media | Initiate upload, read metadata where authorized, publish an approved asset, and remove unreferenced media. Use short-lived access for private previews. |
| Sponsor ads and appearance | Create, read, edit in place, publish, schedule, and permanently delete unused records. Activate saved appearance presets explicitly or reset to default appearance; do not clone presets. |
| Plans and billing | Admin list, read, create, edit, and permanently delete unused plan configuration. Disable Chapa checkout on plans retained for payment history. Expose the real storefront offer. Start checkout, restore, and reconcile provider events through explicit actions. Payment history and provider events are append-only. |
| Audit events and journey search | Audit log is read-only. Journey search is a rate-limited, entitlement-checked query such as `POST /api/v1/journeys/search`, with ranked and bounded results. Authentication callbacks and payment webhooks are command endpoints. |

### List and query conventions

- Use cursor pagination on resource collections, with `limit`, opaque `cursor`, `sort`, and typed resource-specific filters. Start with a default limit of 25 and a maximum of 100. Return `items`, `next_cursor`, and `has_more`. Exact counts are optional and requested separately where they help the UI.
- Use explicit allowlists for sortable fields, such as `sort=-updated_at` or `sort=name`. Add a unique ID as a tie-breaker. A cursor represents a specific filter and sort order. Changing either starts at the first page. Index frequent filters and ordering together. Use specialized distance or rank ordering for map and journey queries.
- Support appropriate filters, for example `status`, `transport_mode`, `subcity_id`, review date ranges, and `q` for searchable collections. Scope permission and visibility checks before returning items, counts, or cursor data. Bound map queries by geographic area and result count.
- Debounce text search on the website and keep list state in URL parameters for admin pages. The admin UI supports next and previous navigation without fetching the whole collection.

### Writes, errors, and operational behavior

- Use typed inputs and outputs, a consistent JSON problem format, and stable error codes such as `subscription_required` and `revision_conflict`. Return field validation details and a request ID where applicable. Use appropriate HTTP status codes and give the client a predictable way to handle access, conflicts, throttling, and temporary dependencies.
- Use resource versions or conditional requests for edits that can conflict. Return a conflict response instead of overwriting another reviewer's work. Make publication, role changes, and entitlement updates transactional.
- Make retried consequential writes idempotent, including upload completion and payment events. Verify provider webhook signatures, correlate provider events, and guard against repeat or out-of-order updates. Preserve audit and financial history, block deletion of referenced records, and enforce ownership and permissions on every endpoint.
- Restrict CORS, separate credentials by environment and client type, and keep secrets in deployment configuration. Log request IDs, timing, and dependency failures. Keep precise passenger location, passwords, verification codes, and session or payment tokens out of logs. Track search failures, provider latency, and route matrix usage.

## 6. Website and mobile implementation

### Website

The public site includes a short animated trip example, the primary call to action, and access to a dedicated `/admin/sign-in` route. Use shadcn/ui as the only UI component system. Use page-owned markup, a restrained visual design, and CSS motion that respects reduced-motion preferences. Keep copy focused on what a person needs to decide or do. The admin portal covers users, permissions, transit data, review queues, reviews and reports, sponsor ads, plans, and appearance.

Use **TanStack React Query (`@tanstack/react-query`)** for API-backed reads and mutations. Mount a QueryClient provider in the appropriate website layout. Keep `useQuery`, `useMutation`, `useInfiniteQuery` when needed, and their query keys in the owning route's `_hooks/`. Include params such as filters, sort, and cursor in keys. Retain the previous list while appropriate page results load. Invalidate only affected detail and list keys after a mutation. If authenticated server prefetch is used, create the query client per request and hydrate it into React Query. Clear private cached data on account changes or sign-out. Keep the low-level request client in the website's `api/` directory. Public static content needs no API request.

Give admins versioned appearance presets with preview, colors, activation schedules, seasonal effects such as snow or falling leaves, and rollback. Ship supported effects in the clients and publish configuration through FastAPI. Support three-language local sponsor creatives with placement, scheduling, and hide controls.

The landing page explains mobile journey search and links to configured Android and iOS listings. It reads published appearance and plan information through dedicated public GET endpoints. The staff portal uses its authenticated API proxy.

### Mobile

Use React Navigation with passenger, guider, sign-in, and subscription flows. Each screen owns its components, hooks, and API orchestration. Passenger screens include Home, destination search, journey results and detail, route and terminal reviews, profile and subscription. Guider screens include terminal capture, route capture, fare and window editing, photo preview, and submission history. Present Google Maps in light and dark themes and prompt for GPS access in context. Users can continue with manual origin entry when location is unavailable.

## 7. Folder layout

The examples show ownership and where dedicated files belong. Only create a directory when it has a responsibility and files to hold.

```text
Travide/
├── backend/
│   ├── pyproject.toml
│   ├── alembic.ini
│   ├── migrations/
│   └── app/
│       ├── main.py
│       ├── api/{router.py,dependencies/}
│       ├── core/{config.py,database.py,logging.py}
│       ├── integrations/
│       │   ├── google_routes/{client.py,walking_directions.py,route_matrix.py}
│       │   ├── r2/
│       │   ├── identity_providers/
│       │   └── payment_providers/
│       └── modules/
│           ├── accounts/
│           ├── access/
│           ├── terminals/
│           ├── transit_routes/
│           │   ├── routes/{list_routes.py,get_route.py,create_route.py,update_route.py,delete_route.py}
│           │   ├── services/{create_revision.py,validate_boarding_points.py}
│           │   ├── repositories/
│           │   ├── schemas/
│           │   └── models/
│           ├── moderation/
│           │   ├── routes/{list_pending.py,approve_revision.py,request_changes.py}
│           │   └── services/
│           ├── journey_search/
│           │   ├── routes/search_journeys.py
│           │   ├── services/{find_candidates.py,plan_transfers.py,estimate_walking.py,rank_journeys.py}
│           │   └── repositories/
│           ├── reviews/
│           ├── media/
│           ├── subscriptions/
│           ├── sponsor_ads/
│           ├── appearance/
│           └── audit/
├── website/
│   ├── package.json
│   ├── next.config.ts
│   ├── components.json
│   ├── public/
│   └── src/
│       ├── app/
│       │   ├── {layout.tsx,globals.css}
│       │   ├── (marketing)/{page.tsx,_components/,_hooks/}
│       │   ├── (staff-auth)/admin/sign-in/{page.tsx,_components/,_hooks/}
│       │   ├── (staff)/admin/
│       │   │   ├── {layout.tsx,page.tsx,_components/,_providers/}
│       │   │   ├── routes/{page.tsx,_components/ui/,_hooks/}
│       │   │   ├── submissions/[submissionId]/{page.tsx,_components/,_hooks/}
│       │   │   ├── {users,roles,terminals,reviews,subscriptions}/
│       │   │   └── {sponsor-ads,appearance}/
│       │   └── api/{public,session,staff}/
│       ├── api/
│       └── i18n/{am.json,en.json}
└── mobile/
    ├── package.json
    ├── app.config.ts
    ├── eas.json
    ├── assets/
    └── src/
        ├── App.tsx
        ├── navigation/{RootNavigator.tsx,PassengerNavigator.tsx,GuiderNavigator.tsx}
        ├── api/
        ├── session/
        ├── i18n/{am.json,en.json}
        └── screens/
            ├── {sign-in,sign-up,verify-contact}/
            ├── home/{HomeScreen.tsx,components/,hooks/}
            ├── destination-search/
            ├── journey-results/{JourneyResultsScreen.tsx,components/,hooks/}
            ├── {journey-details,route-review,terminal-review,subscription,profile}/
            └── guider/{dashboard,capture-terminal,capture-route,edit-fares-and-hours,submission-status}/
```

Keep each website page's shadcn files and their UI dependencies in that route or in the nearest owning layout when they belong to the layout itself. Keep mobile screen hooks and components inside that screen. Project-level styling tokens, runtime configuration, navigation, API transport, and providers are infrastructure, not UI libraries shared between applications.

## 8. Delivery sequence and verification

The implementation includes passenger accounts and contact verification, entitlement checks, native billing adapters, guider route and standalone terminal submissions, reviewer approval, direct and multi-transfer search, reviews and reports, staff controls, coverage sign-off, and the public app landing page. Real credentials and approved storefront products are required for live delivery and purchases. The [release handoff](#10-release-handoff) separates what can be run locally from the launch checks still owed. The milestone descriptions remain the acceptance criteria for a citywide release.

Routine edits and executions do not trigger test suites. Use focused inspection while implementing. Run tests only when explicitly requested or as part of a separately scheduled release check. Documentation edits need only document verification.

### Running the first milestone locally

Local development uses SQLite and private disk storage when deployment services are unconfigured. Terminal name, coordinates, and photo are captured in the route revision. Approval projects each boarding point into the canonical location directory, and guiders can reuse a published stop. PostgreSQL migrations enable PostGIS and index boarding coordinates. The Google gRPC adapter and the R2 storage integration are configured through backend environment settings.

In `backend/` with Python 3.12 on Windows:

```powershell
py -3.12 -m venv .venv
& ./.venv/Scripts/python.exe -m pip install -r requirements.lock -e .
& ./.venv/Scripts/python.exe -m alembic upgrade head
& ./.venv/Scripts/python.exe -m app.commands.seed_development
& ./.venv/Scripts/python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The local-only seed command creates admin, guider, and passenger accounts with verified demo contacts, reserved fictional phone numbers, and an initialized seven-day trial. Rerunning it repairs missing demo profiles without resetting existing trial dates or passwords. It writes the generated credentials to `backend/.data/dev-accounts.txt`, which is ignored by Git. The seed command is restricted to the local development database. Local signup can use delivery codes from `backend/.data/verification.txt` when SMTP and SMS delivery are unconfigured. These files are for local development only. Replace local persistence with Neon and R2 using `backend/.env.example` when configuring a deployment environment.

In `website/`, run `npm ci` and `npm run dev`, then open `/admin/sign-in` on port 3000. The backend URL defaults to `http://127.0.0.1:8000`. Staff sessions stay in an HTTP-only cookie. The reviewer can filter the queue, inspect a terminal photo and route points, approve a route, or return it for changes.

In `mobile/`, copy `.env.example` to `.env`, set `EXPO_PUBLIC_API_URL` to the backend address reachable from the device, then run `npm ci` and `npm run android` or `npm run ios` on the appropriate native toolchain. For an Android emulator, use `http://10.0.2.2:8000/api/v1`. Use a development build with restricted Android and iOS Google Maps keys for map picking. Manual coordinates and foreground GPS capture remain available when map picking is unconfigured. The guider signs in, captures the route and photo, and submits it. After web approval, the same revision appears in the published routes view.

### Passenger and staff appearance

- Mobile and web define their own white and charcoal palettes with the same blue location colors and semantic roles. Mobile supports System, Light and Dark per device. The web uses a single sun/moon toggle, initially following the system and then saving the explicit browser preference. The app landing page and staff portal use the same web theme.
- The passenger flow opens on destination search, collects a starting point and destination, then shows Google Maps with journey options and the selected itinerary. The phone results screen displays an expandable journey sheet over the map. Taxi and bus options show boarding points, transfers, reported hours and fares when available.
- Native Maps keys belong in the mobile environment, and backend Places and Routes keys stay server-side. The mobile written itinerary works when map rendering is unavailable.
- The appearance editor previews both modes and seasonal effects. Published accents apply when they provide readable contrast against the mode's surface. Location and route colors remain legible and stable. Seasonal effects respect reduced motion.
- The mobile home, destination search, and journey results use separate native navigation screens. Persistent Home, Routes, My pass, and Account navigation appears on the main passenger screens. Recent destinations are saved per account on the device. Results use a map with an expandable journey sheet and retain the verified boarding and fare information.
- The main passenger navbar floats in a centered white or charcoal capsule with a soft shadow, subtle outline, and an animated selected pill. Its width, height, and bottom position adapt to screen size, font scale, and safe areas. A navigation-owned layout provider supplies matching scroll-content clearance to Home, Routes, My pass, and Account. The navbar hides while the keyboard is open and on secondary screens; reduced motion disables the sliding animation.
- Account settings open dedicated native screens for personal details, email and phone verification, appearance and language, password changes, linked sign-in methods, and account management. Each screen has its own form state and back navigation. The account overview returns to the previous screen or the current access entry screen. Eligible passengers enter Home, unverified passengers enter Verification, and expired passengers enter Subscription. Changing the signed-in account or its access entry resets navigation history so settings cannot remain the initial screen.
- The public landing page and mobile passenger screens use original Addis transit and vehicle artwork. Default controls are monochrome with blue location indicators. The admin workspace follows the owner's Schoaid navigation conventions with a sidebar, permission-aware destinations, live review summaries, and subcity coverage. Dashboard counts come from the API.

### Running journey search locally

- Apply migration `0002` with `alembic upgrade head` before starting the backend. It backfills boarding locations from existing approved revisions.
- In the mobile app, open **Where to?**. Choose from published locations by name or use coordinates. When Google Maps is configured on the device, the same screen supports map pins and an itinerary map. Guider capture supports reusing stops and adding fares for specific boarding and exit points.
- The backend exposes `GET /api/v1/boarding-locations` and `POST /api/v1/journeys/search`. It supports direct rides and multiple transfers through a shared boarding location or direction-specific, reviewer-verified walking links. Staff can manage those links at `/admin/transfers`. Reversing the walk requires a separately verified link. Segment fares apply to their matching boarding and exit points. The full-route fare applies only from first to last point.
- Set `GOOGLE_ROUTES_API_KEY` to enable live gRPC walking comparisons and selected walking paths. Set `GOOGLE_PLACES_API_KEY` for address autocomplete and resolution. Without those services, passengers can still search Travide's directory or use coordinates and pins. Unverified walking information is labeled unavailable, and field-verified transfer instructions remain visible.

## 9. Remaining delivery roadmap

### Milestone 1 — Set up staging and prove a real trip

- Provision separate staging and production settings for the three applications. Apply existing migrations to a staging Neon database with PostGIS, verify indexed location searches, and exercise private upload and review previews in staging R2. Preserve the local workflow for development. Set up scoped Google Maps, Places, and Routes credentials, budgets, and provider error reporting.
- Add Google Places autocomplete to destination and manual origin search alongside Travide's own sefer names, aliases, and confirmed stops. Let users select a map pin when a name is unavailable. Use the existing gRPC matrix adapter to compare shortlisted walking legs and `ComputeRoutes` to show the walking path for a selected itinerary. Keep field-verified transfer instructions as the reference for a transfer where Google walking data is unavailable.
- On a real device, capture and approve representative bus and minibus routes, then follow a direct trip and a trip involving transfers. Confirm permitted pickup areas, direction and road side, designated bus stops, photo clarity and the 3 MB limit, fare ranges, operating windows, and what the app shows when data is missing. The field walkthrough is a validation checkpoint for the later citywide launch.

**Done when** a passenger can start from GPS, find a named destination, and follow a reviewed trip on a real device. Staging Neon, R2, and live gRPC calls work, and loss of location or walking data leaves a clear fallback.

### Milestone 2 — Complete accounts, permissions, and coverage operations

- Replace development-only onboarding with email, phone, and password signup, email and phone verification, sign-in recovery, profile editing, contact reverification, password reset or change, and account deletion. Add Google, Facebook, and Telegram sign-in with both contact methods verified, plus an equivalent iOS sign-in option where required. Finish account linking, session revocation, and strong staff sign-in. Keep a single account identity across web and mobile.
- Add paginated admin screens and APIs for users, permission assignments, custom roles and templates, standalone terminals and boarding locations, and audit events. Complete route review with a before-and-after map, private photo previews, rejection or correction, and withdrawal. Keep the last approved version visible while an edit is under review. Guard permanent deletion using reference checks and preserve audit history. Use existing CRUD and status-action conventions, stable sorting, and typed filters.
- Add the subcity coverage dashboard with approved routes and stops, draft and review backlogs, unverified areas, and records needing a recheck. Onboard guiders and reviewers and start citywide field collection alongside the remaining app work. The admin sets the coverage checklist and signs off on it before release.

**Done when** an admin can invite or authorize a guider, assign reviewer permissions to a custom role, follow the full route approval workflow, and see what still needs field verification in every launch area. New passengers can complete account verification without development credentials.

### Milestone 3 — Implement the trial and paid access

- Start one seven-day trial at completed signup. Store trial and subscription access separately from roles and provider records. Check the entitlement on the backend for passenger journey search and other gated transport views. On expiry, send the passenger to the subscription page. Preserve access to account, billing, support, and sign-out controls from that page.
- Set the default to **100 ETB/month**. Verify publishing and merchant accounts, storefront availability, and supported price points early. Where the exact price is unavailable, let authorized staff approve the closest storefront-supported price and show the real amount before payment. The mobile checkout follows the approved native storefront flow.
- Implement platform-appropriate checkout, receipt or purchase verification, restore, access across devices, and an auditable subscription history. Process renewals, cancellations, refunds, and duplicate or out-of-order events safely. Give staff a view of plan settings and payment status. Design the purchase and restore flow around one Travide account to avoid duplicate subscriptions.

**Done when** a newly verified passenger can search during the trial, is redirected and blocked at the API after expiry, and regains access after a verified sandbox purchase or restore. Repeated event delivery cannot duplicate an entitlement.

### Milestone 4 — Finish the passenger experience and public website

- Complete the three-language Amharic, English, and Afaan Oromoo experience, light and dark modes, location and search states, route details, and the subscription experience. Verify local names and translations with people familiar with Addis routes. Keep the home screen focused on **Where to?**, useful transport information, and the sponsor area.
- Add route and terminal ratings, written notes, user edit and withdrawal, issue reports, and the staff moderation queue. Turn reports of changed fares, hours, or pickup points into guider rechecks. Passenger feedback never updates published transit records directly.
- Build sponsor-ad CRUD and scheduling for admin-uploaded local ads, as well as versioned appearance controls with color palettes, seasonal effects, preview, scheduling, and rollback. Apps consume the published configuration. Respect device reduced-motion settings.
- Replace the website root redirect with the public landing page, an animated journey example, and the appropriate access or download links. Keep `/admin/sign-in` separate. Use shadcn/ui, route-owned components and hooks, and TanStack React Query for website API calls. Publish app download links as each native listing becomes available.

**Done when** all three languages and themes work through the passenger flow, admins can moderate feedback and remotely publish sponsor ads and appearance settings, and the landing page directs passengers to a verified download or web access path.

### Milestone 5 — Release across Addis Ababa

- Deploy production migrations and apps with backups and a verified restore procedure, secure credentials, privacy-safe logs, limits on expensive provider calls, service monitoring, and clear incident and rollback steps. Document who handles reviews, reports, coverage gaps, payment support, and provider outages after launch.
- Use a scheduled release check for Android and iOS, Amharic, English, and Afaan Oromoo, accessibility, local account download, real-route search, trial expiry, mobile purchases and restoration, and behavior during a Maps or billing outage. Validate native iPhone installation and storefront checkout using the intended passenger accounts.
- Review the coverage dashboard with the admin. Resolve launch-blocking route gaps and unverified entries. Confirm store approvals, final subscription pricing, and the local iPhone distribution decision. The admin approves the public release after the coverage and release checks.

**Done when** people in Addis have a verified local access path, can discover reviewed journeys in all three languages, and the team can operate route updates, payments, and support after launch.

**Run in parallel from the start:** provider and merchant onboarding, obtaining representative devices, citywide route collection and reviewer staffing, Amharic and Afaan Oromoo copy review, and preparing the sponsor and landing-page content. Plan local implementation around the confirmed storefront decision and the admin's coverage sign-off. Keep API work versioned with permissions, validation, and paginated and sortable lists where needed. Use focused checks during development and reserve broader testing for the scheduled field and release milestones.

## 10. Release handoff

### What is available locally

- The app landing page is at `/`. The admin entry is at `/admin/sign-in`, with coverage, terminals, users, roles, templates, reports, sponsors, appearance, billing, and audit under `/admin/manage`.
- Guiders can capture a route or submit a standalone terminal. Published records are available to eligible passengers after approval. Use the terminal submission tab to review or safely delete an unused standalone terminal and the boarding directory to manage aliases.
- Signup, trial eligibility, payment verification, and access gating are handled by the backend. Local verification uses the development delivery file. Real checkout and store restoration require configured payment accounts and products.
- Use `alembic upgrade head` to apply the migrations through `0009`. The website has a standalone Next.js Docker build and the mobile app has EAS development, preview, and production profiles. A JavaScript bundle check does not build or sign a native app.

### Configure environments

1. **Backend.** Configure staging and production separately with `APP_ENV=production`, HTTPS `PUBLIC_API_ORIGIN` and `WEBSITE_ORIGIN`, a Neon connection, a private R2 bucket, and a randomly generated verification secret. For staging use sandbox store accounts and a staging database. Run migrations as a release job and use `python -m app.commands.bootstrap_admin` to initialize an empty environment. Keep the local seed command and its credentials out of production. Log requests without OAuth query strings or precise passenger locations. Use `/health` for liveness and `/ready` for the database readiness check.
2. **Identity.** Set SMTP STARTTLS and Twilio Verify settings, and confirm that messages arrive at representative Addis numbers and email providers. Register the exact provider callback for each configured sign-in method at `PUBLIC_API_ORIGIN/api/v1/social/{provider}/callback`. Only Google, Facebook, and Telegram are enabled as social sign-in providers. Staging should prove an admin can complete the email confirmation and a passenger cannot reach search before both contact channels are verified.
3. **Maps and website.** Configure restricted Google Places and Routes credentials for the backend and separate Maps keys bound to the approved Android and iOS app identifiers. Set website `BACKEND_URL`, `WEBSITE_ORIGIN`, `PUBLIC_API_ORIGIN`, and `SUPPORT_EMAIL`. Add Android and iOS listing links only after the listing and download paths are verified. Serve the website and app download links over HTTPS. Review the privacy and subscription copy against the actual operator and support details before release.
4. **Billing.** Set approved store product IDs and price labels in admin billing. On Android, provide secured Google Application Default Credentials with publisher access and configure authenticated Play Pub/Sub notifications at `/api/v1/billing/notifications/google`. On iOS, configure the App Store key, bundle identifier, Apple app ID and root certificates, environment, and signed notifications at `/api/v1/billing/notifications/apple`. Configure Chapa and its callback reachability for the hosted checkout opened from My Pass. Native store billing remains separately configured; confirm store distribution requirements before release. Confirm the real amount before buying. Verify a sandbox purchase, restore, access after trial expiry, an entitlement renewal, and a refund or revocation for each enabled provider.
5. **Operations.** Deploy the backend and website behind HTTPS, use the platform secret store, and set ingress limits for sign-in, verification, and expensive Maps calls before scaling. Set alerts for API readiness, delivery or payment failures, route search, and provider quota. Take a database backup before release migration, rehearse recovery on staging, and retain prior deploy artifacts for rollback. Configure and sign release builds in EAS with the organization's actual package and bundle IDs. Test native installs on Android and iOS. Confirm native iPhone distribution before launch.

### External release gates

Provider credentials and account approval, native device walkthroughs, Addis route and transfer field verification, citywide coverage, and production deployment must be verified in their real environments. Use the admin coverage dashboard to record the actual sign-off only after reviewers and guiders have checked coverage. Local samples are excluded from launch coverage. Review Amharic and Afaan Oromoo passenger flows with an Addis speaker, including provider and fallback messages, before calling localization complete.

## References

- [Addis Ababa minibus taxi research](https://pmc.ncbi.nlm.nih.gov/articles/PMC10658377/) and [DigitalTransport4Africa dataset and license](https://gitlab.com/digitaltransport/data/africa/addis-ababa/-/blob/master/Addis%20Ababa%20GTFS_2023/README.md).
- [Google Routes Python client](https://googleapis.dev/python/routing/latest/routing_v2/routes.html), [gRPC matrix streaming](https://developers.google.com/maps/documentation/routes/compute_route_matrix), [billing](https://developers.google.com/maps/documentation/routes/usage-and-billing), and [data policies](https://developers.google.com/maps/documentation/routes/policies).
- [Neon PostGIS](https://neon.com/docs/extensions/postgis), [Cloudflare R2 uploads](https://developers.cloudflare.com/r2/objects/upload-objects/), and [HTTP Problem Details](https://www.rfc-editor.org/rfc/rfc9457).
- [Next.js project structure](https://nextjs.org/docs/app/getting-started/project-structure), [shadcn CLI](https://ui.shadcn.com/docs/cli), [TanStack React Query pagination](https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries).
- [Apple storefront availability](https://support.apple.com/en-us/118205), [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/), [Google Play merchant eligibility](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en), and [Google Play billing policy](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en).


## 11. Admin polish and passenger notifications

The admin follows the local Schoaid reference for transparent card borders, soft shadows, surface-blended scrollbars, spacing, and interaction states while retaining Travide’s white, charcoal, and blue location palette. Its desktop sidebar collapses to an icon rail with tooltips and persists the preference; narrow layouts use a drawer. The header links to the signed-in staff profile and includes one light/dark toggle. Admin profile sections cover personal details, verified contacts, password changes, active-session revocation, linked-provider visibility, and local theme preference. Staff social linking remains restricted by the existing password-and-email sign-in policy.

Admin lists use `/api/v1/admin/tables/{resource}` with validated `page`, `page_size`, `q`, `status`, `mode`, and an allowlisted `sort`. Each resource requires its server-side permission. Counts and page ranges reflect the same filtered SQL statement; sorting has a primary-key tie-breaker. Requests beyond the last page return the current last page. Existing cursor-based mobile endpoints remain unchanged. Resource-specific editors and details sit beside the management route; shadcn dialogs, action menus, focus handling, loading/empty/error states, and explicit destructive confirmations apply across management and review workflows. Subscription and audit records remain history; route/terminal withdrawal follows the existing permission and review lifecycle.

Passenger notifications have both a durable inbox and optional native push delivery. **Every active passenger receives every approved route update**, including newly published routes and approved changes to fares, paths, boarding points, destinations, or service hours. Approved standalone terminal changes and published service withdrawal also notify passengers. Draft, rejected, and unpublished withdrawn submissions generate no passenger route alert. Account verification and subscription state changes create targeted account notices. Admins with `notifications.manage` create and edit three-language announcement drafts, preview all three languages, publish immediately or schedule, and cancel unsent announcements. Published messages remain immutable history. Announcement links support app-release notices and configured store links.

`backend/app/modules/notifications/` owns models, schemas, repositories, HTTP routes, event creation, device registration, and dispatch. Route approval and its notification event commit in one transaction. The worker atomically publishes due events, materializes passenger recipients, and creates per-device deliveries. Database-backed jobs survive restart. PostgreSQL workers claim batches with row locks and `SKIP LOCKED`; use a single worker with local SQLite. Deduplication keys and delivery primary keys reduce repeat jobs. Provider delivery remains at least once, so an ambiguous network failure can produce a duplicate push. Provider receipt acceptance is displayed separately from user reading and is not proof of device display.

The worker sends through Expo Push Service, retries transient errors with bounded backoff, polls receipts, and retires invalid tokens. Device bindings include the registering account session; expired, revoked, inactive, or reassigned bindings are skipped. Logout detaches the installation, and permission/token rotation triggers registration refresh. Push payloads contain a notification ID and localized selected text, with no auth tokens or precise passenger location. Inbox authorization always checks the recipient account. Push preferences affect routes, announcements, and account alerts; disabling push or denying OS permission does not remove inbox messages.

Mobile owns `notifications/notification-provider.tsx` for foreground refresh, unread badges, native registration, response handling, and pending notification links. Dedicated screens own inbox, notification details, preferences, published route details, and terminal details with their own loading hooks. Notification links preserve sign-in, verification, and subscription gates; archived or unavailable targets show an explanation and current alternatives. Preview environments keep native push imports unloaded and retain the HTTP inbox.

### Running and release checks

1. Apply migrations through `0008` with `python -m alembic upgrade head` before starting the updated API. Migration `0006` creates notification storage and grants the built-in admin the `notifications.manage` permission; custom roles receive it through normal role administration. Migration `0007` binds devices to sessions.
2. The API runs the database worker when `NOTIFICATION_WORKER_ENABLED=true` (default). For a separate process, set that flag to false in the API and run `python -m app.commands.notification_worker`. Do not run both on SQLite. No Redis service is required.
3. Inbox delivery works with `PUSH_DELIVERY_ENABLED=false` (default). To enable native delivery, configure the EAS project, Apple APNs and Android FCM credentials, set `EAS_PROJECT_ID` for the mobile build, rebuild with the notifications plugin, then enable `PUSH_DELIVERY_ENABLED` on the backend. If Expo enhanced push security is enabled, configure `EXPO_PUSH_ACCESS_TOKEN` on the backend only.
4. Native push requires the configured development/release build; Expo Go shows a clear preview fallback. Verify foreground, background, cold-start, permission denial, token rotation, logout/account switching, duplicate approvals, scheduled cancellation, expired access, and unavailable targets on real Android and iOS devices before release. Check Amharic and Afaan Oromoo wording with an Addis speaker.
5. Review light/dark admin layouts, expanded/collapsed navigation, narrow screens, dialogs, sorting, filtered totals, pagination after deletion, dependency conflicts, and permission denial in a browser. Routine implementation does not run test suites; these walkthroughs and native delivery checks remain part of the separately scheduled release check.


## 12. Theme controls, Afaan Oromoo, branded mail, and icons

### Website controls

Every website form uses the same neutral input, textarea, and shadcn Select treatment. Light mode uses white and soft gray; dark mode uses charcoal surfaces with subtle neutral borders. Hover and keyboard-focus states strengthen the control without a bright blue outline. Autofill, error states, disabled fields, placeholder text, popup menus, and portal surfaces inherit the selected website theme. Theme classes follow the explicit light/dark selection, including when it differs from the operating system. A single header button still toggles the theme.

Native HTML select wrappers are replaced with route-owned shadcn Select adapters. Empty filter values have an internal sentinel and still submit an empty REST filter; sorting, pagination, role choice, appearance effects, notification previews, and language selection use the adapter. Public and staff routes own their UI primitives. There is no global component package or cross-application import.

### Three-language experience

Language codes are `en`, `am`, and `om`. Each application owns its translation catalog, formatting helpers, and locale provider independently. Mobile uses screen-owned language dropdowns on sign-in and appearance settings. The account locale persists through the existing profile API and controls subsequent push and email text. Guest mobile preference is saved locally. The website has language dropdowns on the landing page, staff sign-in, and staff header; staff profile settings can also change language. A cookie carries the website locale to server rendering, and document language is updated for accessibility. English is the fallback for an unknown locale, an untranslated provider error, or older content without a localized field. User names, route names, addresses, and review content are preserved.

Interface catalogs cover passenger and guider navigation, authentication, profile settings, route discovery and capture, subscription controls, notifications, landing copy, and administration. Sponsor ads and announcement drafts accept Oromo title/message fields, with three-language announcement preview. Historical content can omit Oromo and falls back to English. Administrators supply translations for new announcements and sponsor creatives; publishing does not call an automatic translation provider.

Google Places accepts the application's Oromo locale but the integration requests English results in that mode because Oromo is not in Google's published Maps Platform language list. This fallback prevents an unsupported language parameter from interrupting search; names remain Google's supplied names. Source: [Google Maps language support](https://developers.google.com/maps/faq#languagesupport). Device map labels remain subject to the native Maps SDK. Amharic and Afaan Oromoo wording still requires native-speaker review before release.

### Automatic notification email

Approval continues to create the notification event in the same transaction as the approved route or terminal. Every active passenger receives every approved route update in the durable inbox. Once email delivery is enabled, new automatic events and newly scheduled announcements also request email delivery. The existing notification worker creates durable `email_deliveries` keyed by event and account and sends only to active accounts with verified email and the relevant email preference enabled. Route, announcement, and account email preferences are separate from push preferences; inbox delivery is unaffected. Preferences and verification are checked again before sending. Verification-code emails remain transactional and use the same brand templates regardless of notification-email preference.

Email jobs have a claim lease, bounded retry delay, six-attempt limit, deterministic Message-ID, safe failure codes, and an admin delivery summary. PostgreSQL uses row locks with `SKIP LOCKED`; use one notification worker on local SQLite. `smtp_accepted` means the SMTP provider accepted the message, not that the passenger opened it or that it reached the inbox. SMTP can still duplicate a message after an ambiguous connection failure. No exactly-once delivery claim is made. Existing published events default to `email_requested=false`, so turning email on does not broadcast historical updates.

`backend/app/integrations/email/` owns SMTP transport and multipart templates. HTML escapes dynamic text, uses the white/charcoal theme, rounded panels, the blue location accent, a PNG brand mark, light/dark email styles, and a plain-text alternative. English, Amharic, and Oromo subjects, code instructions, actions, and notification bodies use the account locale. Email dark rendering depends on the receiving mail client. Notification links open the public landing page with an explicit **Open in app** action; the installed app handles `travide://notifications/{id}` and retains authentication, verification, subscription, and recipient-authorization checks. The website remains a landing page and staff portal.

### Brand assets

A geometric white lowercase `t` with a blue location dot on charcoal replaces the platform icon. The website owns its SVG favicon, Apple icon, and email PNG; mobile owns its opaque launcher PNG, Android adaptive foreground, monochrome icon, and notification silhouette. Source vectors live within each application. Launcher and notification asset changes require a new native build; clearing Metro alone cannot update an installed binary's icon.

### Setup and focused verification

1. Back up the database and run `python -m alembic upgrade head` from `backend/`. Migration `0008` adds Oromo content fields, email preferences, recipient queue state, and durable email jobs. The local development database was backed up and upgraded to `0008`; other environments must apply it separately.
2. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and SMTP credentials as required by the provider. SMTP uses STARTTLS. Set the HTTPS `WEBSITE_ORIGIN` so email branding and links resolve publicly. Enable `NOTIFICATION_EMAIL_ENABLED=true` and keep one correctly configured notification worker running. Enabling the flag without an SMTP host/from address fails runtime validation. Local notification email remains disabled until intentionally enabled; verification email retains its existing SMTP/local-development behavior.
3. Build and install new Android/iOS binaries for the new native icons and notification assets. Existing Maps, billing, APNs/FCM, EAS, and store configuration requirements still apply. Do not publish development sample data or credentials.
4. Focused checks for this increment include TypeScript, website production compilation, native JavaScript bundle exports, fresh and existing database migrations, and isolated notification/email queue checks using a local mail sink. These do not send real email or replace physical-device/browser walkthroughs. Routine edits do not run test suites.
5. Before release, review theme controls and dropdown keyboard behavior in both themes, localized layout at large font sizes, real inbox/SMTP delivery, native notification taps and email links, and Amharic/Oromo copy with native speakers.


## 13. Seasonal backgrounds and subscription management

### Confirmed behavior

- Admin creates **pricing plans only**. Do not add manual grants, extensions, or editable payment/access records. The initial default is 100 ETB per month; existing configured prices survive migration. A plan begins as a draft, can be published, made the default, edited with a version check, and permanently deleted only when unused. Choose another published default before deleting the current default. Plans referenced by subscriptions or payments remain; disable Chapa checkout to stop new purchases. The base monthly plan remains for native storefront configuration.
- Trial access lasts seven days from signup. A verified payment during a trial starts paid access immediately; remaining trial days are not added. Chapa purchases give one calendar month of access and do not create recurring debits. Already-active passengers cannot start a new checkout. Previously pending payments that verify later remain creditable.
- A fresh unpaid passenger sign-in opens a subscription prompt after contact verification. It appears once for that sign-in, not on every render, navigation, or session refresh. Trial passengers can dismiss it and continue. Paid and staff accounts skip it. Dismissing an expired-access prompt does not bypass the server paywall. Home shows an unpaid passenger card with the published default price and trial time remaining.
- Snow and illustrated falling leaves occupy the fixed background viewport on Home, Routes, and My Pass. Keep opaque cards and controls above the effect; particles do not intercept taps, alter layout, or cover controls. Respect Reduce Motion, pause on loss of focus or app backgrounding, and clean up listeners and animation loops. Use native-driver transforms/opacity with bounded counts (maximum 12 snowflakes or 12 leaves), no per-frame React updates, and bundled transparent leaf illustrations.

### Backend and admin

- Apply migration `0009_pricing_plans_and_checkout.py` before starting this version. It adds localized plan names, draft/published/archived state, default/Chapa flags, optimistic versions, and checkout recovery fields. Existing monthly prices, store configuration, payment amounts, and access dates are preserved. A partial unique index protects the single default; account/request-key uniqueness supports idempotent checkout creation.
- Pricing APIs under `/api/v1/billing`: public `GET /plan` and paginated `GET /plans`; staff `GET/POST /admin/plans`, `GET/PATCH /admin/plans/{id}`, `POST /admin/plans/{id}/publish`, `POST /admin/plans/{id}/default`, and `DELETE /admin/plans/{id}?version=…` for guarded permanent deletion. Staff writes require both `staff.enter` and `billing.manage`; enforce allowlisted sorting, search, pagination, versions, validation, and audit events.
- `/admin/billing` has route-owned shadcn controls and React Query hooks for plan creation/editing, publishing, default selection, permanent-delete confirmation, search, sorting, pagination, and loading/error/empty states. A second tab shows read-only subscription/payment history with account, provider, status, price, reference, and verification/end dates. Checkout URLs, request keys, and native purchase tokens are excluded from admin table responses. The older `/admin/manage/billing` entry redirects here.
- The legacy `monthly` record retains store product/offer IDs and approved localized store price labels. Its optional app-store fields remain editable in its plan form. `/billing/plan` returns the chosen default Chapa offer together with the existing store configuration. Store purchase and restore verification remain in place; Apple billing is independent of the removed Apple sign-in provider.

### Chapa flow and recovery

1. The mobile client displays published plans and posts the selected plan ID/version plus a UUID request key to `POST /billing/web-checkout`. The server requires verified contacts, locks the account, rejects stale/disabled/unpublished offers, and snapshots the amount before calling the provider. Repeated requests with the same key reuse the pending checkout; an outstanding checkout blocks another purchase attempt.
2. The client opens the validated HTTPS Chapa URL in the system browser. `GET /billing/checkouts/current` and an account-scoped locally stored reference recover pending payments after navigation, interruption, or restart. My Pass offers **Check payment**, **Resume checkout**, and a confirmed **Close checkout** action. Closing is local checkout dismissal, not a provider refund; later server verification can still credit an actual payment.
3. The provider returns to `/?payment={reference}` on the existing landing page. Its small return panel opens `travide://billing/return?reference={reference}`. The app validates the link and waits for sign-in/contact verification before opening My Pass. A return link or browser dismissal never grants access.
4. `POST /billing/web-checkout/verify` and the existing provider callback retrieve the receipt server-side and check the exact reference, currency, and snapshotted amount. The signed-in verification endpoint also checks ownership before contacting the provider. Only a successful verified receipt activates access, once; pending/failed/refunded states do not create an entitlement. A successful verification refreshes the mobile session and queues the existing localized pass-status notification. Manual checks, browser return, and app foregrounding support recovery without continuous polling.
5. The checkout adapter contains provider transport/URL validation; subscription services own persistence, state transitions, entitlement dates, and audit/notification effects. Ambiguous provider outages leave a recoverable pending attempt. A definite initialization rejection marks it failed. Native store checkout displays the actual store price independently of Chapa pricing.

### Local checks and remaining release work

The offline checks use synthetic settings, mocked provider responses, and isolated in-memory databases. Billing checks cover pricing lifecycle/permissions, stale prices, checkout idempotency, ownership, exact receipt validation, immediate trial-to-paid activation, duplicate verification, refund/access behavior, checkout recovery/closure, protected history, and both fresh and existing-database migration paths. Mobile behavior checks cover payment links, duplicate taps, recovery, storage failure, login prompts, animation bounds/native-driver configuration, Reduce Motion, background pausing, and cleanup. Direct TypeScript checks cover both clients. Sign-in regression checks cover removal of Apple login while retaining supported providers.

These checks do not open dotenv files, use the connected database, send payments, install dependencies, or contact external services. Apply the migration to the intended database and restart the backend before using the new UI. Real Chapa initialization, callbacks, browser/app return, and device animation smoothness still require a configured staging environment and physical-device walkthrough. Review Amharic/Oromo copy with native speakers and validate native store checkout/distribution rules before release.


### Seasonal cadence and local Chapa troubleshooting

Snow uses the same density and fall-duration range as leaves, with independently scattered horizontal positions and phases. Native timing loops drive a wrapped phase so particles retain a steady fall speed throughout each cycle. Reset stopped loops before refocusing a screen. Snowflake glyphs and the reduced leaf sizes remain behind content.

Chapa initialization includes the account display name and converts recognized Ethiopian international mobile numbers to local format. Reserved placeholder email domains fail with an actionable message before any provider request; update and verify the passenger contact details to test checkout. Error responses distinguish authentication, merchant authorization, known invalid fields, and generic rejection without echoing provider payloads or customer values. Ambiguous reference errors retain a recoverable pending checkout.

During local development, omit nonpublic callback/return links from the provider payload; localhost on an iPhone refers to the phone, and private PC addresses cannot receive remote callbacks. Close the hosted checkout browser to return to My Pass and verify server-side. Production requires public HTTPS API and website origins. Hosted return links and provider callbacks remain available whenever valid public origins are configured. Live provider acceptance remains a staging check; no real payment, credential inspection, or cloud change is part of local code inspection.


### Sponsor image upload diagnostics

Sponsor images go through the website staff proxy and authenticated backend upload endpoint. The browser sends binary JPEG/PNG/WebP data with the actual image content type; retain the 3 MB and minimum-dimension checks. The backend normalizes to JPEG and stores `<photo-id>.jpg` at the configured bucket root, not the manually created `images/` prefix. `R2_BUCKET` is a bucket name, without a folder path. Private bucket access remains appropriate because the backend serves previews and published sponsor images.

Storage failures return safe structured problem responses for missing credentials, invalid configuration, missing buckets, rejected access/authentication, unsupported requests, unavailable storage, or missing photos. Do not echo SDK payloads, endpoints, access keys, or signatures. Database record failures roll back and attempt object cleanup without masking the original failure. The sponsor form uses the existing HTTP client and React Query mutation; explicit image content types survive transport, and non-JSON server failures no longer cause a JSON parsing error. Bound SDK retries/timeouts and give the website upload proxy a 30-second budget. Apply configuration changes by restarting the backend; settings and the S3 client are cached. Real R2 upload success still requires a configured environment and a live retry.


## 14. Admin CRUD and permanent deletion

### Deletion contract

- Admin UI uses **Delete** with confirmation. Eligible records are physically removed and return HTTP 204. Repeating a successful delete is harmless. Canceling an announcement remains a distinct command; published and automatic announcements retain delivery history.
- Require the resource's staff permission plus `records.delete` on the server. Migration `0010_admin_crud.py` grants it to the built-in admin only. Custom roles need an explicit grant; the retired `routes.archive` permission and assignments are removed.
- Foreign-key dependencies and dynamic review/report targets block deletion with HTTP 409 and linked-record counts. Intrinsic children, such as a route's revision points or an unused account's sessions/preferences, are deleted transactionally with their parent. Preserve financial, delivery, audit, and authored business history. Built-in roles, self-management, the last active administrator, the current default plan, and native storefront configuration retain their safeguards.
- Delete supports unused users, custom roles/templates, boarding locations and aliases, terminal listings, routes and their revisions, walking links, sponsor ads, appearance presets, reports, unused plans, and unpublished manual announcements. Audit, payments, and subscriptions remain read-only. Existing passenger and guider draft/discard workflows retain their separate lifecycle rules.
- Route and terminal deletion requires the latest revision ID and version. Other versioned writes/deletes reject stale records; clients reload the record rather than overwrite another administrator's work. SQLAlchemy version checks and database constraints provide a final conflict guard.

### Appearance presets and duplicate prevention

- Editing or publishing changes the same preset row. Remove the old restore-as-copy action. Activating an existing preset is explicit; merely editing an older published preset does not make it active. Active selection uses `published_at`, schedule windows, and an ID tie-breaker.
- An active preset cannot be deleted. Activate another preset or choose **Use default appearance** first. Reset turns current and scheduled published presets into saved drafts, preserving them without creating copies or allowing a future scheduled preset to unexpectedly reactivate.
- Previously archived appearance presets and sponsors become drafts during migration. Archived plans become drafts with Chapa disabled. No existing row is automatically purged.
- `python -m app.commands.appearance_duplicates` reports copies identified by old restore audit provenance. Same-name presets alone are not evidence of duplication. The command is read-only by default. Optional repeated `--delete-id` values plus `--actor-email` remove only explicitly selected, unused, inactive report candidates through the same permission/version guards. Admin UI Delete can also remove confirmed unused copies. Existing connected data has not been inspected or cleaned during this local implementation.

### Create, edit, and list reliability

- Admin create forms send a stable UUID `Idempotency-Key`. An actor-scoped receipt and canonical payload fingerprint return the original created record on retry, reject changed payloads using the same key, and prevent a retry from resurrecting a deleted record. HTTP LAN development has a UUID fallback using `crypto.getRandomValues` when `randomUUID` is unavailable.
- Route-owned React Query mutations await affected cache invalidations before closing successful forms. Conflicts keep input available and expose reload actions. Disable duplicate submissions and uploads while a write is pending.
- Admin table endpoints use bounded `page`/`page_size`, counts, allowlisted sorting/filters, and unique tie-breakers. URL state reflects server-clamped pages after deletion, including deletion of the last row on a page. Placeholder results do not change the current page. The existing cursor-based APIs retain their cursor contract.
- All-status route/terminal tables show one latest revision per parent instead of duplicate entries; moderation status filters retain their review behavior. Legacy retired transport records remain visible to staff for review and safe deletion while passenger reads continue to exclude them.
- Backend constraint and optimistic-version errors return safe structured problems. Do not expose SQL, customer values, or provider payloads. New admin actions and common CRUD conflict messages are translated in the website catalogs.

### Rollout and verification

1. From `backend/`, apply `.\.venv\Scripts\alembic.exe upgrade head`. Migration `0010` adds content/managed-resource versions, publication timestamps, create receipts, and delete permissions. Apply it before running this code. No migration was run against the connected database during this increment.
2. Restart backend and website, then refresh/sign in to the staff portal. Grant `records.delete` explicitly to any custom staff role that needs it. Check appearance presets and delete only confirmed unused copies.
3. Focused offline checks passed: 17 admin CRUD/migration checks, 18 billing checks, 7 social-auth checks, 4 media-storage checks, and 7 website protocol checks. Website TypeScript also passed. Checks use synthetic settings, isolated in-memory databases, and stubbed transports; they prohibit dotenv access and external providers.
4. Live PostgreSQL concurrency, real browser/device walkthroughs, R2 access, and payment/email provider acceptance remain environment checks. No credentials, dotenv files, external services, or cloud settings were accessed for this work; no dependencies were installed.


## 15. Mobile QA pass

The mobile audit and repeatable commands are recorded in [mobile/QA_REPORT.md](mobile/QA_REPORT.md). The pass used labelled temporary accounts through the running backend for connected-database account flows, and isolated fixtures for transit approval, journey search, reviews, notifications and payment states. Keep synthetic route data out of public passenger results and citywide broadcasts. No admin website UI was tested.

Trial timing is now independent from contact verification and permission assignment: create the trial at signup, grant passenger access after both contacts are verified, and queue the account-ready notification once. Legacy profiles without a trial date use the profile creation date; existing trial dates are preserved. Current-password authentication accepts legacy credentials while keeping the ten-character policy for new passwords.

Mobile regression coverage includes controlled malformed-response handling, body-read timeouts/cancellation, revoked-session refresh, duplicate actions, cancelled linking, persistent language selection, native notification failure handling, entitlement navigation, checkout recovery, floating navigation, and seasonal cleanup. The report separates verified API/hook behavior and JavaScript exports from outstanding physical-device and live-provider checks. No new migration is required for this increment.


## 16. Pin picker and sponsor carousel

Mobile runtime map support is centralized in `mobile/src/config/maps.ts`. Check the registered native views required by the installed maps library (`RNMapsGoogleMapView` for iOS, `RNMapsMapView` for Android) separately from the build's map-key presence flags. Neither flag validates Google authorization. Missing native/config support must show an explanation, never silently render an unsupported view or switch providers. The pin picker owns its modal and hook, waits for presentation/nonzero layout, uses absolute fill within the measured map area, waits for tiles to load, and supports timeout/retry and coordinate validation. Reuse the runtime support decision in journey and guider maps. Keep native keys out of public diagnostics and never log them. The [mobile map setup guide](mobile/GOOGLE_MAPS_SETUP.md) explains native rebuild and cloud-configuration checks; no real key, cloud setting or credential was accessed for this increment.

Sponsor cards use cover images across the full rounded card with localized floating text and a small sponsorship disclosure. Preserve theme, links, accessibility labels, image-error fallback and large-text space. The native horizontal list snaps between cards, hides scrollbars, preserves the selected card when appending pages where possible, and renders a small window of images. Position dots are bounded to seven and update after scrolling settles. Do not add autoplay timers or per-frame React updates.

`GET /api/v1/content/sponsor-ads` exposes only public card fields for published campaigns within their service window. Default to six records, cap requests at twelve, and paginate by publication time (creation time for legacy rows) plus unique ID. Validate cursor scope, timestamp and ID; reject invalid cursors with a controlled problem. The mobile feed cancels stale requests, deduplicates append results, refreshes on focus/foreground, retries failures and restarts stale cursors. Keep the existing three-ad home payload compatible for older clients. Public sponsor images use ETag/conditional requests and a maximum 60-second cache, capped by campaign expiry. Private terminal-image authorization is unchanged.

No schema migration or package installation is required. Focused verification passed 64 mobile logic checks, 6 public sponsor API/cache checks, 17 backend CRUD checks, mobile TypeScript, Ruff and both offline JavaScript exports. Physical-device rendering, Google key authorization and measured device performance remain acceptance checks. Details are in [mobile/QA_REPORT.md](mobile/QA_REPORT.md).

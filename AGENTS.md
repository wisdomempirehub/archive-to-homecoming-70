<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## Project rules
- Programme detail collections are stored on programme records and edited through the shared collection editor; projects link by programme ID and stories by selected IDs with public publication filters. Why: additional programme categories need no code changes and drafts never leak into related content.
- Public pages live under the `_site` pathless layout; admin pages under `_authenticated/admin*`. Why: shared header/footer vs. separate dashboard shell.
- All site content (settings, programs, projects, posts, messages) is read/written via the browser Supabase client with RLS; staff access via `has_role`/`is_staff`. Why: CMS editable without code.
- The `media` storage bucket is private; images store long-lived signed URLs, but project PDFs store a `media:` path reference resolved by a server function into a 5-minute link only while the project is published. Why: unpublishing withdraws documents. Why: public images without a public bucket.
- No automatic admin grant on signup; every staff account needs a role row added by an admin. Why: prevents strangers claiming admin.
- About subsections and leadership profiles use dedicated publication-gated CMS records; only admins may modify them, and public queries filter published rows with deterministic display ordering. Why: draft approval must never expose unverified content or identities.
- AI features run in server functions (`*.functions.ts` + `*.server.ts`) via the AI Gateway and ground answers only in published CMS records. Why: keeps keys server-side and prevents invented claims.
- Project financial source records are staff-only; public reads use the masked public_project_finances view and published, unarchived project queries. Why: undisclosed budgets and unverified achievements must never reach public clients, including related-project listings.
- Project supporting documents use PDF uploads in the existing private media bucket and explicit external HTTPS links. Why: reuses staff-only storage permissions and avoids executable document uploads.
- Assistance requests are insert-only for the public (RLS forces new/unassigned/no notes); staff read/update, admins alone delete. Why: applicant data must stay private and cases can't be pre-filled by visitors.
- Articles use Tiptap JSON with an allowlisted React renderer; plain body text remains a compatibility fallback. Why: professional editing without rendering executable stored HTML.
- Article publication uses status plus a due timestamp enforced in RLS and all public queries; scheduled rows become visible on reads when due. Why: no background job is required and staff sessions cannot leak drafts through public pages.
- Event times are stored as timestamptz and entered/displayed in Africa/Kampala (fixed UTC+3) via helpers in src/lib/events.ts. Why: staff and visitors always see Uganda time regardless of device timezone.
- Event registrations are public insert-only; a DB trigger enforces publication, status, deadline and capacity, and public pages read counts via event_registration_count(). Why: attendee data stays staff-only and limits can't be bypassed by the browser.
- Partner records use administrator-only writes and publication-gated public reads; publishing is an explicit verification/approval action, and partnership inquiries use the private Messages inbox with database input validation. Why: unapproved partner claims and visitor contact details must not become public.
- Gallery media lives in the private `gallery` bucket as browser-optimized WebP photos/videos with thumbnails; public pages receive 5-minute signed links from server functions only for rows the anonymous RLS policy exposes (published, consent and safeguarding confirmed, visible album and linked project/event). Why: withdrawing consent or publication stops new access without a public bucket.
- Staff roles are granted in /admin/staff through admin-verified server functions using the service client; the last administrator cannot be removed. Why: admins manage access without the Lovable editor.
- Public messages are limited to 3 per email per hour by a DB trigger, plus a hidden-field/timing spam trap in MessageForm. Why: no platform rate-limit primitive; user approved this ad-hoc limit.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- New menu options and sandwich extras use a client-generated UUID so an optional image can be uploaded under its final item path before insertion, with rollback on failure.

- Counter sales use one open cash session per operator; totals and split payments are recalculated server-side to preserve financial integrity.

- Inventory uses flexible ingredient units, weighted-average purchase cost, automatic recipe deduction on completed sales, and a 30% target CMV for price suggestions.

- Public order tracking uses an unguessable per-order token; manual lookup verifies the order number and phone suffix, and public responses exclude PII.
- Kitchen orders use the existing order lifecycle and shared transition rules, sorted by arrival with order number as a tie-breaker; paid counter sales enter as received so preparation is tracked separately from payment.
- Preparation controls stop at ready; counter controls dispatch deliveries and confirm completion through the same lifecycle, preventing premature completion.
- Kitchen preparation metrics use a database-captured first-ready timestamp across all status update paths; historical orders without that timestamp are excluded rather than assigned estimated preparation times.

- Simple menu categories share menu_items and the existing order, recipe and POS paths; category validation is centralized to keep public and staff catalogs consistent.
- Regional plate selections remain editable in the shopping cart and are serialized as one configured plate only at checkout, preserving server-side pricing and recipe deduction.
- POS cash-change calculations apply only the net cash due to existing server-validated split payments, keeping returned change out of cash revenue.
- POS payment inputs represent received amounts; a shared settlement helper normalizes cash to the net due, and an operator review dialog gates submission to prevent premature checkout.
- Dashboard and kitchen reuse one kitchen-indicator component and query to keep preparation metrics consistent.

- Employee permissions derive exclusively from approved employee_access rows; server handlers authorize the required operation before privileged work. Contact edits use a strict contact-only schema, separate from access management, to prevent permission changes.
- Offline mode: a guarded vite-plugin-pwa worker (registered only via src/lib/sw-register.ts, never in preview) caches pages/assets; staff data is cached in IndexedDB and offline counter sales/kitchen status changes are queued and synced with a unique orders.client_sale_id so retries never duplicate sales.

- Counter AI assistant only fills the POS cart (ids validated server-side against the live catalog); the operator still reviews and confirms payment, so AI never registers sales.
- Promotional QR codes use public random tokens; contact-only customers and access logs stay separate from login profiles, with admin-only reads and atomic, rate-limited registration that never overwrites an existing contact based on an unverified phone.
- Promotion images use private Storage with owner-scoped approved-admin uploads and signed reads limited to promotion-linked files; upload on save and roll back new files when saving fails to avoid orphaned media.
- Counter promotion notices are a search-only tool (client name, WhatsApp, or promotion code) with no standing participant list, reading only completed registrations through a paginated counter-authorized server function that exposes name, phone, promotion and registration time without widening administrative customer RLS.
- Public checkout hours use one timezone-aware shared rule for the countdown and server checks at request entry and before order insertion; staff counter sales remain independent of public ordering hours.
- My-coupon lookup requires possession of an existing coupon plus matching normalized name and WhatsApp before privileged reads; phone/name alone are not proof of ownership. Return coupon-only DTOs, never contacts or order details.
- Administrative promotion access rows join coupons by promotion and customer within the existing paginated access query, preserving admin-only authorization.
- Forgotten coupon recovery is staff-assisted: public name/WhatsApp submissions return a generic response and never reveal codes; counter operators must explicitly confirm identity before coupon codes are released, with no automatic customer messaging.
- Convenio payments carry an approved employee ID through online and offline POS sales; server-side settlement and the admin/manager receipt panel keep salary deductions out of cash totals.

- Order-period totals use a security-invoker database aggregate, while detail pages and full print exports retain caller RLS and stable ordering to avoid capped totals.

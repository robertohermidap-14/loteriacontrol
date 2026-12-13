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

- Shared team data lives in Lovable Cloud through src/lib/store.ts with realtime reload; existing RLS permits assigned admin/comercial roles because this is an internal tool.
- Client copies use /recibo/$token outside AppShell, with random 256-bit capability tokens stored only as hashes in albaran_copias; a narrowly projected read-only RPC resolves one valid copy without granting anonymous table access.
- WhatsApp uses validated international phone numbers and wa.me text links; optional PDF file sharing uses the device share sheet, never a Business API connector.
- Receipt PDFs are generated from receipt data using pdf-lib, with page-aware layout and embedded signatures; the public copy has no settlement controls.

- Cash movements are immutable ledger rows created by role-checked transactional RPCs; cashier identity comes from the authenticated profile, and daily closures serialize against payments. Legacy payments remain explicitly unclassified rather than inventing a payment method or cashier.
- Receipt balances derive from delivered quantities minus returns and cumulative money received; new receipt numbers are assigned by a database sequence scoped by stable customer codes, preserving existing IDs and links.
- New stock entries represent explicit fractions as individual rows so complete series and loose tickets share the same assignment flow; legacy unspecified fractions remain unmodified.
- Cash ledger and closure RLS restrict commercial reads to their own Madrid-calendar day; administrators can read all periods. Shared operational receipt reads remain team-visible.
- Lottery selection partitions operational stock, receipts, payments and closures while client identities stay shared; payment classification derives from the receipt and closure totals are lottery-scoped.
- Caja owns both balance and receipt-list views; /cobro redirects to its receipt view to preserve existing navigation.
- Receipt DTOs carry administration branding and client contact fields through the capability-only RPC so anonymous PDF generation never reads internal configuration tables.
- Long inventory detail lists use TanStack Virtual with measured rows to keep tablet scrolling bounded without losing controls.
- Stock and assignment share a virtualized series selector; per-series state edits are staged locally and persisted by one role-checked RPC. Atomic delivery locks source rows and creates its receipt in the same transaction.
- Read positive stock with stable paginated queries so API row limits cannot silently truncate large numbers; never infer individual fractions from legacy unspecified or textual ranges.
- Camera scanner serializes startup/teardown, uses cross-browser decoding with native acceleration, applies optional autofocus/resolution constraints, and offers device selection plus direct-tab recovery for embedded permission failures.
- Signed zero-money returns use the transactional settlement RPC and an idempotency audit table, never zero-value cash ledger rows; existing daily closure restrictions remain enforced.

- Use src/lib/enlaces.ts for every receipt and copy URL so shared documents always target the published app, never editor previews.
- Scan sales use the role-checked, idempotent vender_decimo RPC with a locked stock row; camera and keyboard readers share the same sale flow.
- Manual quick sales use an idempotent transactional RPC that locks central stock and requires ten distinct available fractions for a whole-series sale; admin stock management uses a separate role-checked atomic RPC to prevent partial entries and unauthorized deletions.
- Local available stock reads remaining decimos quantities directly; settlement already removes paid and returned units, so displays must not subtract them again.
- Paid-quantity edits derive the current collection from cumulative paid value minus money already received; cash input remains editable for partial monetary payments.

- Compact receipt grouping is presentation-only; grouped settlement distributes deltas over unchanged source-row order to preserve transactional stock accounting.
- Delivery identity is an immutable authenticated-profile snapshot set by a database trigger and included in the capability-only receipt projection, never inferred from the viewer.

- The Expo app under expo/ is standalone: state lives on-device via expo/lib/almacen.ts and pure rules in expo/lib/stock.ts (tested from src/test); it must not call the web backend.
- Direct central stock additions use the admin-only idempotent sumar_stock_central RPC, which inserts only fractions absent from every location, so a physical ticket can never be duplicated.
- Lottery set aside for a client stays a central stock row marked with decimos.apartado_para (never a separate location), so every central sale/delivery flow keeps working; quick and scan sales consume unreserved rows first. Pure summaries live in src/lib/apartados.ts.

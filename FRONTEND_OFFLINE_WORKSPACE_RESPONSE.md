# Frontend response: offline workspace (phases 1–5)

Response to `FRONTEND_OFFLINE_WORKSPACE_HANDOFF.md`.

## Integrated

Every endpoint in the handoff is wired in the business workspace (`/dashboard`), via `src/services/workspace.service.ts`:

- `GET /spas/staff/me`, plus staff access edits (`userId`, `staffRoleType`, `isActive`, `permissions`) through `PUT /spas/:id/staff/:staffId`
- `POST /bookings/walk-in`, `POST /bookings/quick-sale`, `POST /bookings/:id/record-physical-payment`, `POST /bookings/:id/void`, `POST /bookings/:id/payments/:paymentId/record-refund`
- `GET /spas/:id/bookings` with `channel`, `status`, `paymentState`, `paymentMethod`, `staffId`
- Cash sessions: open, active, close, history
- `GET /spas/:id/wallet`, `POST /spas/:id/wallet/settle-commission`. Cash and external POS methods are blocked when `isCommissionLimitReached` is true.
- `GET /spas/:id/workspace-sales`, workspace entries CRUD (expenses / inventory), `POST /spas/:id/branches`
- `GET` / `PUT /spas/:id/staff-compensation`

## UI in the design (`index.html`) with no endpoint

| UI element | Gap |
|---|---|
| Overview trends ("↑ 12.8% vs last Monday", "↑ €4.20 this month") | No comparison or trend fields. Not shown. |
| Overview "Team utilisation %" | No endpoint. Not shown. |
| Staff view "My commission" | `GET /spas/:id/staff-compensation` is owner/admin only. Staff can't see their own commission. |
| Payment methods "Payment link" and "Card · Stripe" | Not in the payment method enum. The UI offers `card`, `bank_transfer`, `mobile_money`, `other`, `cash`, `external_pos`. |
| Refund & void audit history ("Recorded by", date) | No audit endpoint. The UI builds it from the current ledger page only. Voids have no actor field (only `voidReason` and `voidedAt`), and the shape of `refundAdjustments` isn't documented. |
| Booking desk stats ("Awaiting confirmation", "Walk-ins", "No-show rate") | No booking stats endpoint. |
| Manual booking status "Pending" | Walk-in `status` only accepts `confirmed`, `in_progress`, `completed`. |
| Cash expenses during an open shift | `cashExpenses` is only sent on close and isn't linked to workspace expense entries. The active session shows 0 until then. |
| Expenses "Awaiting review" | No approval or review fields on entries. |
| Inventory "Low stock" status, "Stock value", product type (Retail / Professional) | Entries only have `name`, `category`, `amount`, `quantity`, `entryDate`, `method`. There's no reorder threshold or type. |
| Reports (gross profit, margin, "Export report") | No reports endpoint. The UI computes collected sales minus expenses and builds the CSV client-side. |
| Branches & roles: branch-scoped roles ("Sliema only"), "Add role" | Permissions are per staff profile and limited to one business. There's no role CRUD and no cross-branch scope. |
| Branch list / "Main branch" label | No branch list endpoint in the handoff; the UI uses the existing my-businesses call. There's no main or primary branch flag. |
| Linking a staff member's login | The owner has to paste a user UUID. There's no owner-facing lookup of users by email or phone. |
| Settings: booking channels, receipt settings | No endpoint. |
| Receipt delivery | Print only. There's no email or SMS receipt endpoint. |

## Admin dashboard

- The admin dashboard now uses the same design system as the business workspace.
- `index.html` has no admin screens.
- The handoff has no admin-wide workspace endpoints, for example offline commission owed across all businesses or platform-wide cash sessions. Admins can only call the per-business `/spas/:id/...` routes.

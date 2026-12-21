# Backend follow-up: offline workspace frontend gaps

Response to `FRONTEND_OFFLINE_WORKSPACE_RESPONSE.md`.

The frontend already integrated the original phase 1–5 endpoints. The backend now covers the gaps that blocked the workspace UI. Items that belong to a later product slice are listed at the bottom.

## Implemented

### Staff login linking
`GET /spas/:id/staff/lookup?email=` or `?phone=`

Owner looks up an existing account and gets the `userId` to save on the staff profile. No more pasting UUIDs.

### Staff “My commission”
`GET /spas/staff/me/commission?month=YYYY-MM`

Staff can see their own sales, rate, salary, and estimated commission. The owner report stays owner/admin only.

### Booking desk stats
`GET /spas/:id/bookings/metrics` now works for staff and includes:

- `pendingConfirmation` — awaiting confirmation
- `walkInsToday`
- `noShowRate` — today’s confirmed/in-progress bookings whose start time has passed, as a percentage

### Refund and void audit
- Booking payloads now include `voidedBy` and `createdByStaffId`
- `GET /bookings/:id` is allowed for staff
- `GET /bookings/:id/payments` returns `recordedByStaffId`, `refundReason`, and `refundAdjustments[]` with `{ id, amount, reason, by, at }`
- `GET /spas/:id/workspace-audit?from=&to=` lists voids and refunds with `actorId` and `actorName`

### Cash expenses during an open shift
`POST /spas/:id/cash-sessions/active/expenses` `{ amount, note? }`

Adds to the open drawer `cashExpenses`. The active session summary updates immediately. On close, omit `cashExpenses` to keep that running total.

## Intentionally not added

| Frontend gap | Why it stays out |
|---|---|
| Overview trends / team utilisation | Existing owner dashboard already has today vs yesterday. Utilisation is a later analytics slice. |
| Payment link / Stripe | This product records `card`, `bank_transfer`, `mobile_money`, `other`, `cash`, `external_pos`. |
| Manual booking status `pending` | Walk-ins are created as `confirmed`, `in_progress`, or `completed`. |
| Expense “awaiting review” | Entries have no approval workflow yet. |
| Inventory low-stock / product type | Would need new inventory fields, not just workspace notes. |
| Dedicated reports/export API | Sales + expenses endpoints are enough; CSV can stay client-side. |
| Branch-scoped roles / role CRUD | Permissions stay on the staff profile for one business. |
| Branch list / main-branch flag | Use existing `GET /spas/my-businesses`. |
| Channel / receipt settings | Not required for POS recording. Walk-in with a phone already sends an SMS receipt. |
| Admin-wide workspace endpoints | Admin can keep using per-business `/spas/:id/...` routes. |

Point the frontend at this working tree, then wire the new routes above.

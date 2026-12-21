# Frontend handoff: offline workspace (phases 1–5)

This document is for the frontend agent integrating the latest backend work. It covers **phases 1–5** of the business workspace / POS flow:

1. Offline / walk-in bookings and physical payments
2. Cash drawer sessions
3. Staff login and RBAC
4. Workspace sales, expenses, inventory, and branches
5. Staff compensation

These APIs are implemented in the current backend working tree. Confirm the environment you are pointing at actually has this code and schema before wiring UI.

Base path: `/api/v1`  
Auth: `Authorization: Bearer <accessToken>` unless noted.

Swagger (if enabled): `/api/docs`

---

## What to build

The business dashboard is no longer online-bookings-only. Owners and linked staff need a workspace that can:

- Record walk-in, WhatsApp, phone, Instagram, and external POS bookings
- Take cash / POS / transfer payments outside Flutterwave
- Open and close a cash drawer
- Show a sales ledger
- Track expenses and inventory
- Manage staff access and monthly compensation
- Settle platform commission owed on offline sales

Customer-facing booking (`POST /bookings`) is unchanged.

---

## Auth and staff access

### New role

`staff` is now a real role. A person can still have `customer` or `business` as their account role. Staff access is granted when a staff row is **linked** to a user account (`staff.userId`) and `isActive` is true.

The JWT payload still contains the account role. On each request the API adds `staff` to `roles` if that user has an active linked staff profile.

### How a staff member logs in

1. Staff already has (or creates) a normal iBookam account.
2. Business owner links that account on create/update staff with `userId`.
3. Staff logs in with the existing `POST /auth/login`.
4. Frontend should call `GET /spas/staff/me`.
   - `200` → show the staff workspace for `businessId`
   - `404` → this user is not an active linked staff member

`GET /spas/staff/me` is allowed for `staff` and `business`. Response includes access fields:

```json
{
  "id": "staff-uuid",
  "userId": "user-uuid",
  "businessId": "business-uuid",
  "businessName": "Serenity Spa",
  "staffRoleType": "receptionist",
  "isActive": true,
  "permissions": {
    "canCreateManualBookings": true,
    "canRecordWalkInSales": true,
    "canOverridePrices": false,
    "canIssueRefundsOrVoids": false,
    "canCloseCashSession": true,
    "canViewAllBusinessSales": false
  }
}
```

Public staff lists (`GET /spas/public/:id/staff`) do **not** include `userId`, `permissions`, or compensation.

### Permission flags

| Flag | Unlocks |
|---|---|
| `canCreateManualBookings` | `POST /bookings/walk-in` with no payment |
| `canRecordWalkInSales` | walk-in with payment, `POST /bookings/quick-sale`, `POST /bookings/:id/record-physical-payment` |
| `canOverridePrices` | sending `customPrice` |
| `canIssueRefundsOrVoids` | void + record external refund |
| `canCloseCashSession` | open / view / close cash drawer |
| `canViewAllBusinessSales` | see all bookings and sales; otherwise staff only see bookings assigned to them |

Business owners bypass staff permission checks for their own business. Admins bypass them too.

`staffRoleType` values: `manager`, `receptionist`, `cashier`, `service_provider`.  
The API does **not** auto-grant permissions from the role type. The owner UI must set the permission object explicitly.

### Owner staff create/update fields

Existing:

- `POST /spas/:id/staff`
- `PUT /spas/:id/staff/:staffId`

New optional fields on both:

```json
{
  "userId": "user-uuid-or-null",
  "staffRoleType": "cashier",
  "isActive": true,
  "permissions": {
    "canCreateManualBookings": true,
    "canRecordWalkInSales": true,
    "canOverridePrices": false,
    "canIssueRefundsOrVoids": false,
    "canCloseCashSession": true,
    "canViewAllBusinessSales": false
  }
}
```

A user can be linked to only one staff profile. Linking a missing user returns 404. Linking an already-linked user returns 409.

---

## Shared enums

### Booking channel

`ibookam` | `walk_in` | `whatsapp` | `phone` | `instagram` | `external_pos`

Manual endpoints only accept: `walk_in`, `whatsapp`, `phone`, `instagram`, `external_pos`.

### Booking payment state

`unpaid` | `partially_paid` | `paid` | `refunded` | `voided`

### Booking status (new)

`voided` was added. Existing statuses remain.

### Payment method (new)

Existing: `card`, `bank_transfer`, `mobile_money`, `other`  
New: `cash`, `external_pos`

### Payment status (new)

`voided` was added.

---

## Booking response fields to start using

Every booking payload now includes:

```json
{
  "channel": "walk_in",
  "guestCustomer": {
    "fullName": "Ada Okafor",
    "phone": "2348012345678",
    "email": "ada@example.com",
    "isAnonymous": false
  },
  "paymentState": "partially_paid",
  "amountPaid": 5000,
  "balanceDue": 2500,
  "voidedAt": null,
  "voidReason": null
}
```

`customerId` can be null for anonymous / unmatched guests. Display `guestCustomer.fullName` when there is no linked customer.

---

## Phase 1 — Offline bookings and physical payments

### Create a manual booking

`POST /bookings/walk-in`  
Roles: business owner, staff, admin

```json
{
  "businessId": "uuid",
  "serviceId": "uuid",
  "staffId": "uuid",
  "bookingDate": "2026-12-21",
  "startTime": "14:00",
  "endTime": "15:00",
  "channel": "walk_in",
  "guestCustomer": {
    "fullName": "Ada Okafor",
    "phone": "+2348012345678",
    "email": "ada@example.com",
    "isAnonymous": false
  },
  "customerId": "optional-existing-user-uuid",
  "customPrice": 12000,
  "isImmediateQuickSale": false,
  "status": "confirmed",
  "initialPayment": {
    "amount": 5000,
    "method": "cash",
    "receiptReference": "RCPT-1001",
    "clientTransactionId": "pos-20261221-0001",
    "isExternalRecord": false
  }
}
```

Rules:

- `channel` is required and must be a manual channel.
- Date must be today or later.
- Unless `isImmediateQuickSale` is true, start time cannot be in the past.
- `status` if sent must be `confirmed`, `in_progress`, or `completed`. Default is `confirmed`.
- If `isImmediateQuickSale` is true and the booking becomes fully paid, status becomes `completed` unless you sent `status`.
- `customPrice` requires `canOverridePrices` for staff.
- A payment or `isImmediateQuickSale` requires `canRecordWalkInSales`. Otherwise staff need `canCreateManualBookings`.
- If guest phone matches exactly one verified user, the booking is linked to that customer.
- `clientTransactionId` is an idempotency key. Retrying the same id returns the original booking. Reusing it on another business returns 409. Do not prefix ids with `checkout:`.
- Cash / POS sales accrue platform commission on the business wallet. If `commissionOwed` has reached `commissionCreditLimit` (default 10000), further offline sales are blocked until commission is settled.

Response: standard `BookingResponseDto`.

### Multi-service checkout

`POST /bookings/quick-sale`  
Requires `canRecordWalkInSales`.

Same as walk-in, except:

- send `serviceIds: string[]` (1–12) instead of `serviceId`
- `initialPayment` is required, amount must be `> 0`
- `initialPayment.clientTransactionId` is required and max 100 chars
- payment amount must equal the current basket total
- `customPrice` is only allowed when there is exactly one service
- services are booked back-to-back starting at `startTime`

Response: `BookingResponseDto[]`

### Record another payment on a manual booking

`POST /bookings/:id/record-physical-payment`

```json
{
  "amount": 2500,
  "method": "external_pos",
  "receiptReference": "POS-88",
  "clientTransactionId": "pos-20261221-0002"
}
```

Only works for non-`ibookam` bookings. Cannot pay cancelled / voided / expired bookings. Overpayment is rejected.

### Void a manual booking

`POST /bookings/:id/void`

```json
{ "reason": "Customer left without paying" }
```

Reason min 3 characters. Sets booking status and payment state to `voided` and voids its payments. Online iBookam bookings cannot be voided this way.

### Record a refund already given outside iBookam

`POST /bookings/:id/payments/:paymentId/record-refund`

```json
{
  "reason": "Service not delivered",
  "amount": 2000,
  "clientRefundId": "refund-20261221-1"
}
```

- `reason` is required (3–500 chars)
- omit `amount` to refund the remaining amount
- partial refunds require `clientRefundId`
- only offline collected payments (no Flutterwave ids)

Response:

```json
{ "id": "payment-uuid", "status": "successful", "refundAmount": 2000 }
```

### List business bookings

`GET /spas/:id/bookings` now allows staff.

New query filters:

- `channel`
- `paymentState`
- `paymentMethod`
- `staffId`
- existing: `status`, `scope`, `date`, `page`, `limit`

Staff without `canViewAllBusinessSales` only see bookings assigned to them.

---

## Phase 2 — Cash drawer

One open session per business.

### Open

`POST /spas/:id/cash-sessions/open`

```json
{ "openingFloat": 5000 }
```

409 if a session is already open.

### Active session

`GET /spas/:id/cash-sessions/active`

404 if none is open. Live fields:

```json
{
  "id": "uuid",
  "businessId": "uuid",
  "status": "open",
  "openingFloat": 5000,
  "expectedCashSales": 18000,
  "cashExpenses": 0,
  "expectedDrawerBalance": 23000,
  "countedCash": null,
  "variance": null,
  "varianceNote": null,
  "openedAt": "2026-12-21T08:00:00.000Z",
  "closedAt": null
}
```

`expectedDrawerBalance = openingFloat + expectedCashSales - cashExpenses`

Expected cash sales are successful cash payments since open, minus recorded cash refunds, excluding voided bookings.

### Close

`POST /spas/:id/cash-sessions/:sessionId/close`

```json
{
  "countedCash": 22800,
  "cashExpenses": 200,
  "varianceNote": "Short 200 after buying water"
}
```

If counted cash != expected drawer balance, `varianceNote` is required.

### History

`GET /spas/:id/cash-sessions?page=1&limit=20`  
Owner/admin only.

```json
{
  "data": [ { "...session summary" } ],
  "meta": { "total": 12, "page": 1, "limit": 20, "totalPages": 1 }
}
```

Staff with `canCloseCashSession` can open, view active, and close. They cannot list history.

Suggested UI: if the cashier is taking cash, show the active drawer. Closing is a dedicated end-of-shift screen.

---

## Phase 1 continued — wallet commission on offline sales

Offline payments do not go through Flutterwave, so platform commission is accrued as debt on the business wallet.

### Wallet

`GET /spas/:id/wallet`

```json
{
  "wallet": {
    "id": "uuid",
    "businessId": "uuid",
    "availableBalance": 42000,
    "commissionOwed": 1500,
    "commissionCreditLimit": 10000,
    "remainingCommissionCredit": 8500,
    "isCommissionLimitReached": false,
    "totalCredited": 80000,
    "totalDebited": 38000
  }
}
```

If `isCommissionLimitReached` is true, block new cash/POS recording in the UI and send the owner to settle.

### Settle commission from wallet balance

`POST /spas/:id/wallet/settle-commission`

```json
{ "amount": 1500 }
```

`amount` is optional. If omitted, the API settles as much as possible from available balance.

Errors:

- no commission owed
- no available wallet balance

Wallet transaction reasons you may now see:

- `offline_commission_accrued`
- `offline_commission_netted`
- `commission_topup`

---

## Phase 4 — Workspace sales, expenses, inventory, branches

### Sales ledger

`GET /spas/:id/workspace-sales?from=2026-12-01&to=2026-12-21&page=1&limit=20`

Required: `from`, `to` as `YYYY-MM-DD`  
Optional: `channel`, `method`, `status`, `search` (max 120 chars)

Staff can call this. Without `canViewAllBusinessSales` they only see their assigned bookings.

```json
{
  "groups": [
    {
      "status": "successful",
      "channel": "walk_in",
      "count": 4,
      "amount": 22000,
      "grossAmount": 24000,
      "refundedAmount": 2000
    }
  ],
  "activity": [
    { "hour": 14, "channel": "walk_in", "amount": 8000 }
  ],
  "total": 18,
  "data": [
    {
      "id": "payment-uuid",
      "bookingId": "booking-uuid",
      "amount": 8000,
      "currency": "NGN",
      "method": "cash",
      "status": "successful",
      "purpose": "booking",
      "createdAt": "2026-12-21T13:10:00.000Z",
      "receiptReference": "RCPT-1001",
      "channel": "walk_in",
      "customer": "Ada Okafor",
      "service": "Deep Tissue Massage",
      "staff": "Jane Doe",
      "voidReason": null,
      "voidedAt": null,
      "refundAmount": null,
      "refundedAt": null,
      "refundReason": null,
      "refundAdjustments": []
    }
  ]
}
```

`activity.hour` is West Africa Time (UTC+1).

### Expenses and inventory

`kind` is `expenses` or `inventory`. Owner/admin only.

- `GET /spas/:id/workspace-entries/:kind`
- `POST /spas/:id/workspace-entries/:kind`
- `PUT /spas/:id/workspace-entries/:kind/:entryId`
- `DELETE /spas/:id/workspace-entries/:kind/:entryId`

Body:

```json
{
  "name": "Massage oil",
  "category": "Supplies",
  "amount": 4500,
  "quantity": 6,
  "entryDate": "2026-12-21",
  "method": "cash"
}
```

`quantity` is stored for inventory; expenses always save quantity `0`.  
List rows: `{ id, name, category, amount, quantity, entryDate, method }`  
Create returns `{ id }`. Update returns `{ id }`. Delete returns `{ id }`.

### Create a branch

`POST /spas/:id/branches`

```json
{
  "name": "Lekki Branch",
  "city": "Lagos",
  "address": "12 Admiralty Way"
}
```

Creates another business under the same owner with status `pending_approval`.

```json
{
  "id": "uuid",
  "businessName": "Lekki Branch",
  "city": "Lagos",
  "status": "pending_approval"
}
```

---

## Phase 5 — Staff compensation

Owner/admin only. Compensation is **not** returned on public staff payloads.

### Monthly report

`GET /spas/:id/staff-compensation?month=2026-12`

```json
[
  {
    "id": "staff-uuid",
    "name": "Jane Doe",
    "commissionRate": 10,
    "monthlySalary": 80000,
    "sales": 150000,
    "estimatedCommission": 15000
  }
]
```

`estimatedCommission = sales * commissionRate / 100`  
Sales are successful booking payments in that month, minus refunds, excluding voided bookings.

### Update rates

`PUT /spas/:id/staff-compensation/:staffId`

```json
{
  "commissionRate": 10,
  "monthlySalary": 80000
}
```

`commissionRate` is 0–100. Response: `{ id, commissionRate, monthlySalary }`.

---

## Suggested screens

1. **Staff access settings** on each staff member: link user, role type, permission toggles, active switch.
2. **Staff home** after login: `GET /spas/staff/me`, then bookings / POS / drawer based on permissions.
3. **Walk-in / POS**: channel, guest, service(s), staff, price override, payment method, receipt ref.
4. **Booking detail** for manual bookings: amount paid, balance due, record payment, refund, void.
5. **Cash drawer**: open float, live expected cash, close with counted cash and variance note.
6. **Sales ledger**: date range, channel/method filters, hourly activity.
7. **Expenses / inventory** tables.
8. **Wallet**: commission owed, remaining credit, settle button.
9. **Payroll**: month picker, commission rate, salary, estimated commission.
10. **Branches**: create additional location.

Hide actions the current staff member cannot perform. The API will still 403 if the UI is wrong.

---

## Error handling the UI should expect

| Status | Typical cause |
|---|---|
| 400 | validation, past time, basket total mismatch, commission limit, missing variance note |
| 403 | not owner/staff, inactive staff, missing permission |
| 404 | booking/staff/session/entry not found, no active staff profile |
| 409 | open cash session already exists, reused transaction/refund id, user already linked to staff |

Always send a unique `clientTransactionId` for POS retries so a double-tap does not create two sales.

---

## Out of scope for this handoff

- Customer checkout / Flutterwave flow
- Changing existing online booking create/cancel/reschedule
- Web Push / PWA notifications (already shipped separately)
- Auto-creating staff login accounts; the owner links an existing user id

If a field or route in this doc 404s, the running API is behind this working tree.

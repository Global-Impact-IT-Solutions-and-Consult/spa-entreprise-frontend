# Frontend handoff: staff invites

This document is for the frontend agent integrating the staff invite flow. The backend now supports inviting a staff member by email, including people who do not have an iBookam account yet.

Base path: `/api/v1`  
Auth: `Authorization: Bearer <accessToken>` unless noted.

The invite email links to:

```text
${FRONTEND_URL}/auth/staff-invite?token=<token>
```

Local default: `http://localhost:3001/auth/staff-invite?token=<token>`

---

## What to build

Owners can invite from a staff profile. The staff member opens the email link and either:

1. Creates a new account, already linked to that staff profile, or
2. Signs in with the invited email and accepts.

Manual linking with `GET /spas/:id/staff/lookup` and `PUT /spas/:id/staff/:staffId { userId }` still works. If a pending invite exists when the owner links manually, the backend revokes that invite.

Out of scope: SMS invites and bulk invites.

---

## Owner flow

All owner endpoints require a business-owner JWT for `:id`.

### Send or resend an invite

`POST /spas/:id/staff/:staffId/invite`

```json
{ "email": "jane@example.com" }
```

Response `201`:

```json
{
  "id": "invite-uuid",
  "staffId": "staff-uuid",
  "email": "jane@example.com",
  "status": "pending",
  "expiresAt": "2026-12-29T15:00:00.000Z",
  "createdAt": "2026-12-22T15:00:00.000Z"
}
```

Behaviour:

- Creates a pending invite, or replaces any pending invite for that staff profile. The previous token stops working.
- Email is stored lowercase.
- Token expires after 7 days.
- Resend by posting again with the same or a different email.

Errors:

| Status | When |
|---|---|
| `409` | Staff profile already has a `userId` |
| `409` | Email belongs to a user already linked to another staff profile |
| `404` | Staff profile not found on this business |
| `403` | Caller is not the business owner |

### Revoke a pending invite

`DELETE /spas/:id/staff/:staffId/invite`

- `204` when a pending invite was revoked
- `404` when there is no pending invite

### Show invite state on staff list and detail

`GET /spas/:id/staff` and `GET /spas/:id/staff/:staffId` now include `pendingInvite`.

Pending, unexpired invite:

```json
"pendingInvite": {
  "id": "invite-uuid",
  "email": "jane@example.com",
  "expiresAt": "2026-12-29T15:00:00.000Z",
  "createdAt": "2026-12-22T15:00:00.000Z"
}
```

No pending unexpired invite:

```json
"pendingInvite": null
```

Use this to show Invite / Resend / Revoke on the staff profile. Public staff lists do not include `pendingInvite`.

Suggested owner UI:

- Unlinked staff, `pendingInvite: null` → Invite
- Unlinked staff, `pendingInvite` present → show invited email + expiry, Resend, Revoke
- Linked staff (`userId` set) → hide invite actions

---

## Invitee flow

Read `token` from `/auth/staff-invite?token=...`.

### 1. Preview the invite (public)

`GET /staff-invites/:token`

```json
{
  "email": "jane@example.com",
  "businessName": "Serenity Spa",
  "staffName": "Jane Doe",
  "expiresAt": "2026-12-29T15:00:00.000Z",
  "accountExists": false
}
```

- `accountExists: false` → show the create-account form
- `accountExists: true` → send the user to sign in with that email, then accept

Errors:

| Status | Message | UI |
|---|---|---|
| `404` | `Invite not found` | Invalid link |
| `410` | `This invite has expired` | Ask the owner to resend |
| `410` | `This invite has been revoked` | Ask the owner to send a new invite |
| `410` | `This invite has already been used` | Send the user to login / staff workspace |

Show the backend `message` for `410`.

### 2a. Create account and accept (public)

Use this when `accountExists` is `false`.

`POST /staff-invites/:token/accept-new`

```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "password": "Str0ng!pass",
  "phone": "+2348012345678"
}
```

- `phone` is optional
- Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character
- Names are required
- Field names are `firstName` / `lastName`, not `first_name` / `last_name`

Response `201`: same shape as `POST /auth/login`

```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "user": {
    "id": "user-uuid",
    "email": "jane@example.com",
    "firstName": "Jane",
    "lastName": "Doe",
    "role": "customer",
    "emailVerified": true
  }
}
```

The new account role is `customer`. Staff access comes from the linked staff profile. After storing the tokens, call `GET /spas/staff/me` the same way as a normal staff login.

The invite proves the email, so `emailVerified` is `true` and the user can enter the app immediately. Do not send them through the OTP verification screen.

Errors:

| Status | When | UI |
|---|---|---|
| `409` | An account with that email now exists | Switch to the sign-in path |
| `409` | Phone number already in use | Ask for a different phone, or omit phone |
| `410` | Invite expired, revoked, or used | Show the backend message |
| `400` | Validation failed | Show field errors |

### 2b. Accept with an existing account (authenticated)

Use this when `accountExists` is `true`.

1. Sign in with `POST /auth/login` using the invited email.
2. Call `POST /staff-invites/:token/accept` with the new access token. No body.

Response `200`: the linked staff profile, same shape as `GET /spas/staff/me`:

```json
{
  "id": "staff-uuid",
  "userId": "user-uuid",
  "businessId": "business-uuid",
  "businessName": "Serenity Spa",
  "staffRoleType": "service_provider",
  "isActive": true,
  "permissions": {
    "canCreateManualBookings": false,
    "canRecordWalkInSales": false,
    "canOverridePrices": false,
    "canIssueRefundsOrVoids": false,
    "canCloseCashSession": false,
    "canViewAllBusinessSales": false
  }
}
```

Then route into the staff workspace for `businessId`.

Errors:

| Status | Message | UI |
|---|---|---|
| `403` | `Sign in with the invited email` | Sign out and sign in with the invited email |
| `409` | User already linked to another staff profile | Show the backend message |
| `409` | Staff profile already linked | Show the backend message |
| `410` | Invite expired, revoked, or used | Show the backend message |
| `401` | Missing or invalid JWT | Send the user to login, keep the invite token |

If the signed-in user is already linked to **this** staff profile, accept still succeeds and marks the invite used.

---

## Suggested screens

### Owner: staff profile

1. Load `GET /spas/:id/staff/:staffId`
2. If `userId` is set, show the linked account state
3. If `pendingInvite` is set, show email, expiry, Resend, Revoke
4. Otherwise show an email field and Invite

### Invitee: `/auth/staff-invite`

1. Read `token` from the query string
2. `GET /staff-invites/:token`
3. If `accountExists` is false, show create-account form → `accept-new` → store tokens → `GET /spas/staff/me`
4. If `accountExists` is true:
   - If the current session email matches the invite email, call `accept`
   - Otherwise send the user to login with the invited email prefilled, then return to this page and call `accept`

Keep the token in the URL or session until accept succeeds. Do not drop it on the login redirect.

---

## Staff access after accept

This is unchanged from the existing staff login rules:

- Account role stays `customer` or `business`
- The API adds `staff` to request roles when the user has an active linked staff profile
- Frontend should use `GET /spas/staff/me`, not `user.role === "staff"`
- `GET /spas/staff/me` returns `404` if the linked profile is inactive

Invite accept keeps the staff profile's existing `isActive` and permissions.

---

## Existing linking APIs that still apply

These are unchanged, and still available if the person already has an account:

- `GET /spas/:id/staff/lookup?email=` or `?phone=`
- `PUT /spas/:id/staff/:staffId` with `{ "userId": "..." }`

If that PUT sets `userId` while an invite is pending, the invite is revoked and the old email link returns `410`.

---

## Error body

Failed requests use the usual Nest shape:

```json
{
  "statusCode": 410,
  "message": "This invite has expired",
  "error": "Gone"
}
```

Validation errors may also include `errors: [{ "field": "password", "messages": ["..."] }]`.

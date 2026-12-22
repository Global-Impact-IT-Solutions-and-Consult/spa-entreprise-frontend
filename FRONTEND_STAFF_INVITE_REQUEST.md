# Frontend request: staff invites

## Why

Today a staff member must register an iBookam account first. Only then can the owner link it with `GET /spas/:id/staff/lookup` and `PUT /spas/:id/staff/:staffId` `{ userId }`. Owners need to add staff who don't have an account yet.

Wanted flow: the owner enters an email on a staff profile. The backend emails a link. The staff member opens the link and either:

- creates an account, already linked to the staff profile, or
- signs in to the existing account with that email and accepts.

The frontend screens are already built against the contract below.

## Owner endpoints (business owner of `:id`)

### `POST /spas/:id/staff/:staffId/invite`

```json
{ "email": "jane@example.com" }
```

- Creates an invite, or replaces any pending invite for that staff profile. The old token becomes invalid.
- Sends an email linking to `${FRONTEND_URL}/auth/staff-invite?token=<token>`.
- The token is single-use, at least 32 random bytes, and stored hashed. It expires after 7 days.
- `409` if the staff profile already has a `userId`.
- `409` if the email belongs to a user already linked to another staff profile. This matches the existing "one staff profile per user" rule.
- Response `201`:

```json
{ "id": "invite-uuid", "staffId": "staff-uuid", "email": "jane@example.com", "status": "pending", "expiresAt": "2026-12-29T15:00:00.000Z", "createdAt": "2026-12-22T15:00:00.000Z" }
```

### `DELETE /spas/:id/staff/:staffId/invite`

Revokes the pending invite and invalidates the token. Response: `204`, or `404` if there's no pending invite.

### Staff list: add `pendingInvite`

`GET /spas/:id/staff` and `GET /spas/:id/staff/:staffId` should include:

```json
"pendingInvite": { "id": "invite-uuid", "email": "jane@example.com", "expiresAt": "2026-12-29T15:00:00.000Z", "createdAt": "2026-12-22T15:00:00.000Z" }
```

Use `null` when there's no pending, unexpired invite.

## Invitee endpoints

### `GET /staff-invites/:token` (public)

```json
{ "email": "jane@example.com", "businessName": "Serenity Spa", "staffName": "Jane Doe", "expiresAt": "2026-12-29T15:00:00.000Z", "accountExists": false }
```

- `accountExists` is true when a non-deleted user already has that email (case-insensitive).
- `404` for an unknown token. `410` for an expired, revoked or already used token, with a message the frontend can show.

### `POST /staff-invites/:token/accept-new` (public)

```json
{ "firstName": "Jane", "lastName": "Doe", "password": "Str0ng!pass", "phone": "+2348012345678" }
```

- Reuses the register rules for password, phone and names. `phone` is optional here.
- Creates the user with the invite email and role `customer`, so the existing staff detection in `JwtStrategy` adds `staff`. Set `emailVerified` to `true`, because the token proves the email.
- Links `staff.userId`, marks the invite used, and keeps the staff profile's existing `isActive` and permissions.
- Do it all in one transaction.
- `409` if an account with that email now exists. The frontend then switches to the sign-in path.
- Response `201`: the same shape as `POST /auth/login`, `{ accessToken, refreshToken, user }`, so the frontend can sign the user straight in.

### `POST /staff-invites/:token/accept` (authenticated)

- No body. For a user who already has an account.
- The signed-in user's email must match the invite email (case-insensitive). Otherwise `403` "Sign in with the invited email".
- `409` if that user is already linked to another staff profile.
- Links `staff.userId` and marks the invite used.
- Response `200`: the `StaffResponseDto` of the linked profile. This is the same shape as `GET /spas/staff/me`.

## Notes

- The email should name the business and the staff profile, and say when the link expires.
- If the owner links an account manually with `PUT .../staff/:staffId { userId }` while an invite is pending, revoke the invite.
- Out of scope: phone/SMS invites and bulk invites.

# Firestore Security Specification (ImaraTrack CivicPulse)

## Data Invariants
1. **Strict Ownership (`ownerUid`)**: Every document across `constituencies`, `live_records`, `daily_snapshots`, and `tactical_briefings` must carry `ownerUid == request.auth.uid` on create, and `ownerUid` is immutable on update.
2. **Email Verification Mandate**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Server Timestamp Integrity**: `createdAt == request.time` on create and remains immutable on update; `updatedAt == request.time` on both create and update.
4. **PII Scrubbing & Bounded Payloads**: No unredacted Kenyan phone numbers or bloated (>500 char) text excerpts can be stored in `live_records`. All ID path variables must pass `^[a-zA-Z0-9_-]{1,128}$`.
5. **Terminal State Locking**: Once a `live_records` document transitions to `status == "quarantined"` or `status == "verified"`, it cannot be reverted to `"active"` by client updates.
6. **Query Enforcer**: All `allow list` rules explicitly verify `resource.data.ownerUid == request.auth.uid` without `get()`/`exists()` O(n) reads.

## Dirty Dozen Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. Unauthenticated write to `/live_records/rec-1` -> Denied (`isVerifiedUser()` false).
2. Unverified email user reading `/live_records` -> Denied (`email_verified != true`).
3. Cross-tenant `get` or `list` where `resource.data.ownerUid != request.auth.uid` -> Denied.
4. Creating a record with spoofed `ownerUid: "other-user-uid"` -> Denied (`incoming().ownerUid == request.auth.uid`).
5. Shadow field injection (`isAdmin: true` or `extraField: 1`) on `/constituencies` or `/live_records` -> Denied (`keys().hasOnly(...)`).
6. Oversized document ID (>128 chars or special characters `../bad`) -> Denied (`isValidId()`).
7. Oversized `excerpt` string (>500 chars) on `/live_records` -> Denied (`.size() <= 500`).
8. Unbounded array (>60 entries) in `wardNames` or `deliveryKeys` -> Denied (`.size() <= 60` / `<= 250`).
9. Forged client timestamp (`createdAt: timestamp(2020-01-01)`) instead of `request.time` -> Denied.
10. Modifying `ownerUid` or `createdAt` during an `update` -> Denied (`affectedKeys().hasOnly(...)` + immutability).
11. Reactivating a terminal `"quarantined"` record back to `"active"` -> Denied (`existing().status == 'active'`).
12. Mutating an immutable `/tactical_briefings/{briefingId}` entry via `update` -> Denied (`allow update: if false`).

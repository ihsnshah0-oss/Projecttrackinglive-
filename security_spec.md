# Security Specification — RelayBoard

## 1. Data Invariants
1. **PII Isolation**: User email addresses exist ONLY in `/users/{userId}/private/info`, readable strictly by `request.auth.uid == userId`. Shared board member documents store only `uid`, `displayName`, `photoURL`, `role`, and `joinedAt`.
2. **Board Ownership**: A board's `ownerId` and `createdAt` are immutable and must equal `request.auth.uid` on creation.
3. **Membership Master Gate**: Access to `/boards/{boardId}/tasks/{taskId}`, `/boards/{boardId}/members/{memberId}`, and `/boards/{boardId}/activity/{activityId}` requires the authenticated user to be the board owner OR have an existing membership doc at `/boards/{boardId}/members/{request.auth.uid}`.
4. **Link Access Control**: When `linkAccess == 'open'`, verified users with the unguessable `boardId` can read board metadata and join as `'member'` (never `'owner'`). When `linkAccess == 'restricted'`, non-members cannot read the board or join.
5. **Scoped Queries**: Listing `/boards` requires `resource.data.ownerId == request.auth.uid`. Listing `/users/{userId}/boardRefs` requires `request.auth.uid == userId`.
6. **Temporal & Schema Integrity**: Every create validates all required & allowed keys (`hasAll` + `hasOnly`), string bounds, enums, regex IDs, and `request.time` server timestamps. Every update starts with `isValid[Entity](incoming())`, uses `affectedKeys().hasOnly(...)` action branches, and preserves immutable fields.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Shadow field on task create**: Task payload includes `isAdmin: true`.
2. **Identity spoofing on task create**: Task `createdBy` set to another user's UID.
3. **Client timestamp forgery**: Task `createdAt` set to a hardcoded ISO string or past timestamp instead of `request.time`.
4. **Privilege escalation on member join**: Non-owner creates `/boards/{id}/members/{uid}` with `role: 'owner'`.
5. **Join restricted board**: Non-member tries to join a board where `linkAccess == 'restricted'`.
6. **PII cross-user read**: Authenticated User B attempts `get` on `/users/{userA}/private/info`.
7. **Unauthorized board list scraping**: Authenticated user lists `/boards` without scoping `where('ownerId', '==', uid)`.
8. **ID poisoning**: Document ID longer than 128 chars or containing special chars (`../admin$`).
9. **Value poisoning on task update**: Updating `title` to a 500-char string or non-string (`123`).
10. **Immutable field mutation**: Updating task `createdBy` or `boardId` or board `ownerId`.
11. **Invalid status transition enum**: Updating task `status` to `'archived'` or `'hacked'`.
12. **Unverified email write**: User with `request.auth.token.email_verified == false` attempts to create/update a board or task.

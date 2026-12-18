# Security Specification — Luthfi Hijrah

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be created or updated by the verified authenticated owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`) with `uid == request.auth.uid` and `email == request.auth.token.email`.
2. Reading all `/users` documents (`list`) is strictly restricted to the verified owner/admin email `ahmadlthfi10@gmail.com` (`isAdmin()`). Standard users can only read their own document.
3. Timestamps (`createdAt`, `updatedAt`, `lastLoginAt`) must match `request.time` on create, and `createdAt`, `uid`, and `email` are immutable after creation.
4. `UserFavorites` at `/users/{userId}/preferences/favorites` requires an existing parent `/users/{userId}` document and limits favorite arrays to max 200 string IDs.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/users/attacker`
2. Unverified email write (`email_verified: false`) to `/users/user1`
3. UID spoofing (`uid: "other_uid"`) inside `/users/user1`
4. Email spoofing (`email: "ahmadlthfi10@gmail.com"`) by non-admin user
5. Non-admin `list` query on `/users` collection
6. Shadow field injection (`isAdmin: true`) in `UserProfile` create/update
7. Oversized ID path poisoning (`> 128` chars or invalid chars)
8. Oversized `displayName` (`> 120` chars) resource exhaustion
9. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`
10. Mutating immutable `createdAt` or `email` on update
11. Unbounded `favoriteHadithIds` array (`> 200` items) or invalid non-string item
12. Creating `preferences/favorites` when parent `/users/{userId}` does not exist

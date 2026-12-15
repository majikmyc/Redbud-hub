# RedBud Lawn Maintenance LLC — Phase 0 Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All**: All paths not explicitly matched (`match /{document=**}`) deny all reads and writes.
2. **PII Isolation & Ownership Invariant (`/users/{userId}`)**:
   - A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId`.
   - `incoming().uid` must strictly equal `request.auth.uid` and `userId`.
   - Every string field enforces strict `.size()` boundaries matching `firebase-blueprint.json` (`uid <= 128`, `email <= 160`, `displayName <= 120`, `operatorRole in ['field_lead', 'office_billing', 'it_support']`).
   - `createdAt` and `updatedAt` must equal `request.time`; `uid`, `email`, `operatorRole`, and `createdAt` are immutable on update.
3. **Master Gate & Relational Sync (`/users/{userId}/quotes/{quoteId}`)**:
   - A `FieldQuote` document at `/users/{userId}/quotes/{quoteId}` cannot be created, read, updated, or deleted unless the parent `/users/{userId}` document exists (`exists(/databases/$(database)/documents/users/$(userId))`) and `request.auth.uid == userId`.
   - `incoming().ownerId` must equal `request.auth.uid` and `userId`, and `incoming().id` must equal `quoteId`.
   - Secure `allow list` enforces `isSignedIn() && request.auth.uid == userId && resource.data.ownerId == request.auth.uid` with zero `get()`/`exists()` calls inside `allow list`.
   - Terminal State Locking: Once `existing().status == 'Completed'`, no further updates are permitted unless unlocking/deleting is prevented by terminal state guard (`existing().status != 'Completed'`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Payload 1 (Unauthenticated Profile Create)**: Creating `/users/user_1` with `auth = null` -> `PERMISSION_DENIED`.
2. **Payload 2 (Identity Spoofing on Profile)**: User `user_1` creating `/users/user_2` or setting `uid: 'user_2'` -> `PERMISSION_DENIED`.
3. **Payload 3 (Shadow / Ghost Field Injection on Profile)**: User `user_1` sending `{ ..., isAdmin: true }` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
4. **Payload 4 (Oversized String Denial-of-Wallet on Profile)**: User `user_1` sending a 500-char `displayName` -> `PERMISSION_DENIED` (blocked by `.size() <= 120`).
5. **Payload 5 (Cross-User PII Read)**: User `user_2` attempting `get` or `list` on `/users/user_1` -> `PERMISSION_DENIED`.
6. **Payload 6 (Role Escalation on Profile Update)**: User `user_1` attempting to modify `operatorRole` or `createdAt` during profile update -> `PERMISSION_DENIED`.
7. **Payload 7 (Orphaned Quote Creation without Parent User)**: User `user_1` creating `/users/user_1/quotes/RB-2042` when `/users/user_1` does not exist -> `PERMISSION_DENIED`.
8. **Payload 8 (Path ID Poisoning)**: User `user_1` creating `/users/user_1/quotes/bad$id!` -> `PERMISSION_DENIED` (blocked by `isValidId`).
9. **Payload 9 (Shadow Key Injection on Quote Update)**: User `user_1` updating `/users/user_1/quotes/RB-2042` with an extra key `discountOverride: 999` -> `PERMISSION_DENIED`.
10. **Payload 10 (Value Poisoning on Quote Update)**: User `user_1` updating whitelisted key `status` to `'HackedStatus'` or `fieldNotes` with 5,000 chars -> `PERMISSION_DENIED`.
11. **Payload 11 (Terminal State Mutation)**: User `user_1` attempting to update a quote whose `existing().status == 'Completed'` -> `PERMISSION_DENIED`.
12. **Payload 12 (Spoofed Client Timestamp)**: User `user_1` creating a quote where `createdAt != request.time` -> `PERMISSION_DENIED`.

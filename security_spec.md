# Security Specification - GZ8 Nairobi

## Data Invariants
- Products must have a name, price, and valid section ID.
- Images are strings (Base64 or URL) and should be limited in size if stored in Firestore.
- Only the Admin can create, update, or delete products, sections, payments, and contacts.
- Everyone can read products, sections, payments, and contacts.

## The Dirty Dozen Payloads
1. **Identity Spoofing**: Attempt to create a product as an unauthenticated user. -> `PERMISSION_DENIED`
2. **Schema Break**: Create a product with a negative price. -> `PERMISSION_DENIED`
3. **Ghost Field**: Create a product with an extra `isVerifiedByAdmin` field not in schema. -> `PERMISSION_DENIED`
4. **ID Poisoning**: Create a document with a 2KB string as ID. -> `PERMISSION_DENIED`
5. **Section Orphan**: Create a product referencing a non-existent section. -> `PERMISSION_DENIED`
6. **Immutable Field**: Try to change the `createdAt` timestamp on a product. -> `PERMISSION_DENIED`
7. **Type Mismatch**: Try to set `price` as a string. -> `PERMISSION_DENIED`
8. **Resource Exhaustion**: Try to upload a 5MB Base64 string in a text field. -> `PERMISSION_DENIED`
9. **Role Escalation**: Attempt to add yourself to a (theoretical) admins collection. -> `PERMISSION_DENIED`
10. **State Shortcut**: (N/A for this simple shop, but good to have).
11. **PII Leak**: (N/A).
12. **Blanket Read**: Try to list all users (if they existed). -> `PERMISSION_DENIED`

## Test Runner (Draft)
A `firestore.rules.test.ts` would verify these scenarios using the Firebase Emulators or unit testing library.

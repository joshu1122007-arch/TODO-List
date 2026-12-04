# Security Specification & Hardened Rules Audit (Taskflow)

## Phase 1: Collections & Data Invariants
1. **`/tasks/{taskId}`**:
   - Every task belongs to an authenticated, email-verified user (`userId == request.auth.uid`).
   - Required fields: `userId`, `title` (1..200), `description` (0..1000), `priority` (`Low|Medium|High`), `dueDate` (`^(|\d{4}-\d{2}-\d{2})$`), `completed` (bool), `createdAt` (server timestamp), `updatedAt` (server timestamp).
   - Optional fields: `category` (1..40), `notes` (0..5000), `recurrence` (`none|daily|weekdays|weekly|monthly`), `pinned` (bool), `archived` (bool), `order` (number >= 0), `focusMinutes` (number 0..100000), `completedAt` (timestamp).
   - Immutable fields: `userId`, `createdAt`.
   - Action-based updates strictly partitioned into:
     - Completion toggle (`completed`, `completedAt`, `updatedAt`)
     - Pin toggle (`pinned`, `updatedAt`)
     - Archive toggle (`archived`, `updatedAt`)
     - Manual reorder (`order`, `updatedAt`)
     - Focus timer log (`focusMinutes`, `updatedAt`)
     - Batch category update (`category`, `updatedAt`)
     - Full detail edit (`title`, `description`, `priority`, `category`, `dueDate`, `notes`, `recurrence`, `pinned`, `archived`, `updatedAt`)

2. **`/categories/{categoryId}`**:
   - Every custom category belongs to an authenticated, email-verified user (`userId == request.auth.uid`).
   - Required fields: `userId`, `name` (1..40), `color` (`^#[0-9A-Fa-f]{6}$`), `createdAt` (server timestamp), `updatedAt` (server timestamp).
   - Immutable fields: `userId`, `createdAt`.
   - Update strictly allowlists `['name', 'color', 'updatedAt']`.

## Phase 2: Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write -> Denied (`isSignedIn()`).
2. Unverified email write -> Denied (`isVerified()`).
3. Cross-user read/list/write (`userId != request.auth.uid`) -> Denied (`userId == request.auth.uid`).
4. Shadow/ghost field injection (`isAdmin: true`) -> Denied (`hasOnly(...)` + `affectedKeys().hasOnly(...)`).
5. Malicious oversized `taskId`/`categoryId` (>128 chars or path traversal) -> Denied (`isValidId()`).
6. Oversized `title` (>200), `notes` (>5000), `category` (>40) -> Denied (`size()` checks).
7. Forged `createdAt` or `updatedAt` timestamp -> Denied (`== request.time`).
8. Mutating `userId` or `createdAt` on update -> Denied (`incoming().userId == existing().userId && incoming().createdAt == existing().createdAt`).
9. Invalid `color` format on category (XSS/CSS injection string) -> Denied (`matches('^#[0-9A-Fa-f]{6}$')`).
10. Negative or absurd `focusMinutes` (`-50` or `999999999`) -> Denied (`>= 0 && <= 100000`).
11. Invalid `recurrence` enum value -> Denied (`in ['none', 'daily', 'weekdays', 'weekly', 'monthly']`).
12. Query scraping `allow list` without `resource.data.userId == request.auth.uid` -> Denied (query enforcer on `list`).

# Signet & Seal: 25 Vaults — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: User email addresses and private inventory balances (`inkShards`, `cardCounts`, `relicCounts`) live exclusively under `/users/{userId}/private/account` and are readable/writable only by `request.auth.uid == userId`. Public `/users/{userId}` never stores email or phone.
2. **Identity Integrity**: Every created profile, listing, trade, chat message, guild, or puzzle solve must match `request.auth.uid` on its author/owner field and verify `request.auth.token.email_verified == true`.
3. **Dunbar Cap Invariant**: Every Guild enforces `maxMembers == 150`, `1 <= memberCount <= 150`, `innerCount <= 5`, `sympathyCount <= 15`, `affinityCount <= 50`, and `clanCount <= 150`. Membership documents live in `/guilds/{guildId}/members/{memberId}` and are gated by parent `/guilds/{guildId}` existence.
4. **Temporal Integrity & Immutability**: `createdAt == request.time` on creation and `createdAt` is immutable on update; `updatedAt == request.time` on update. Ownership fields (`uid`, `leaderId`, `sellerId`, `fromId`, `requesterId`) are immutable.
5. **Terminal State Locking**: Once a `TradeListing` reaches `claimed` or `cancelled`, or a `DirectTrade` reaches `settled`, `cancelled`, or `reclaimed`, or a `Friendship` reaches `declined`, no further updates are permitted (`declined` direct trades may transition once to `reclaimed` by `fromId` so escrowed cards are refunded).
6. **Participant Scoping**: `friends` and `trades` `get` and `list` operations are strictly restricted to `request.auth.uid in resource.data.participants`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Ghost Field Shadow Write on `/users/attacker`**: Payload adds `isAdmin: true` beyond allowed keys.
2. **PII Snooping on `/users/victim/private/account`**: Non-owner reads `victim` private doc containing email and cardCounts.
3. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts to create a trade listing.
4. **UID Impersonation on `/chatMessages`**: Attacker sets `senderId: "victimUid"` while authenticated as `"attackerUid"`.
5. **Backdated Timestamp**: Payload passes static string/past timestamp for `createdAt` instead of `request.time`.
6. **Dunbar Overflow**: Attacker updates a guild's `memberCount` to `151` or `innerCount` to `6`.
7. **Orphaned Guild Member**: Attacker creates `/guilds/nonexistent_guild/members/attacker` without a parent guild doc.
8. **ID Poisoning**: Attacker writes to `/listings/` with a 200-char ID or invalid characters (`../admin`).
9. **Terminal Trade Reopen**: Attacker updates a `completed` listing back to `open`.
10. **Friend List Scraping**: Attacker runs a `list` query on `/friends` without `participants` containing their UID.
11. **Value Poisoning**: Attacker updates `TradeListing.status` to a boolean `true` or integer `999`.
12. **Guild Chat Eavesdropping**: Non-member queries `/chatMessages` where `guildId == "secret_guild"`.

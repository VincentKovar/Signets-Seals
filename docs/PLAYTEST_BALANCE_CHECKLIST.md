# Seals & Signets — 20-Card Playtest Balance Checklist

Use this checklist while playtesting 20-card decks across the five Signet Houses (**Solis**, **Lantern**, **Verdant**, **Cairn**, and **Anvil**) in `CardArena`.

## Pacing & Economy
- [ ] **Measure average turns to 20 Clues:** Target a sweet spot (e.g., 6–9 turns). Flag any deck that consistently wins before turn 5 or stalls past turn 12.
- [ ] **Test once-per-turn Sealing curve (`MAX_WAX_CAP = 12`):** Check if players run out of cards to Seal in 20-card decks, or if they ever reach high-cost Imprints naturally.
- [ ] **Track empty-deck frequency:** With 20-card decks and Sealed cards going to the Wax Pool, verify whether games end from Clues before players run out of draws.
- [ ] **Play First-Player vs. Second-Player advantage check:** Run 3 mirror matches swapping who goes first; note if Player 1 wins significantly more due to earlier Cracking.

## House Identity & Matchups
- [ ] **Test Solis (tempo & Clues) paired with Lantern (control & Sealed Shut):** Check if `Sealed Shut` + fast Clue generation locks opponents out of Intercepting too easily.
- [ ] **Test Verdant (growth & Wax) paired with Cairn (resilience & defense):** Verify whether high-Willpower Cairn Agents survive Intercepts long enough to out-value aggressive decks.
- [ ] **Test Anvil (combat & damage) against fast Clue-racing decks:** Confirm Anvil's Intercept-heavy gameplan can punish exerted Agents before the opponent hits 20 Clues.
- [ ] **Spot auto-include & dead cards across all 5 houses:** Tag any card you always play on curve (potential nerf) and any card you only ever Seal for Wax (potential buff or cost drop).

## Edge Cases & UI Feel
- [ ] **Stress-test `WAITING_FOR_TARGET` & `Sealed Shut` clarity:** Confirm valid targets highlight clearly (Agents only, never Seals) and skipped empty pools never stall the turn.
- [ ] **Export `MatchRecorder` JSON on any weird or blow-out game:** Save replays from unusually fast wins or confusing damage exchanges to convert into `edgeCases.test.ts` regressions.

## Tuning Decisions
- [ ] **Log top 3 balance tweaks for the next card JSON pass:** Adjust only one variable per card (`cost`, `cluesValue`, or `basePower`/`baseWillpower`) before re-testing.

---

## Quick Match Log

Jot down these three numbers after each match against the bot or another player:

| Game # | Winning House Pair | Going First? | Final Turn # | Cards Left in Winner's Deck | Notes / Outliers |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |

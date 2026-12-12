import React, { useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Sparkles, Send } from 'lucide-react';
import { CARD_CATALOG, RELIC_CATALOG, HOUSE_META } from '../data/inkboundCatalog';
import { useGameSession } from '../context/GameSessionContext';
import { CardVisual } from './CardVisual';

export const TradeBazaar: React.FC = () => {
  const {
    user,
    privateAccount,
    explorers,
    listings,
    completedListingsToClaim,
    directTrades,
    createListing,
    fulfillListing,
    claimListingEscrow,
    cancelListing,
    proposeDirectTrade,
    respondDirectTrade,
    settleDirectTrade,
    cancelDirectTrade,
    reclaimDirectTrade,
    notify,
  } = useGameSession();

  const [busyKey, setBusyKey] = useState<string | null>(null);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await fn();
    } finally {
      setBusyKey(null);
    }
  };

  const [tab, setTab] = useState<'bazaar' | 'direct'>('bazaar');
  const [offerType, setOfferType] = useState<'card' | 'relic'>('card');
  const [offerId, setOfferId] = useState<string>(CARD_CATALOG[0].id);
  const [wantType, setWantType] = useState<'card' | 'relic'>('card');
  const [wantId, setWantId] = useState<string>(CARD_CATALOG[6].id);

  // Direct trade state
  const [targetUid, setTargetUid] = useState<string>('');
  const [directOfferCard, setDirectOfferCard] = useState<string>(CARD_CATALOG[0].id);
  const [directRequestCard, setDirectRequestCard] = useState<string>(CARD_CATALOG[6].id);
  const [directNote, setDirectNote] = useState<string>('');

  const getItemLabel = (type: 'card' | 'relic', id: string) => {
    if (type === 'card') {
      return CARD_CATALOG.find((c) => c.id === id)?.name || id;
    }
    return RELIC_CATALOG.find((r) => r.id === id)?.name || id;
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('create-listing', () => createListing(offerType, offerId, wantType, wantId));
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = explorers.find((ex) => ex.uid === targetUid);
    if (!target) {
      notify('Select an Explorer to send a direct trade offer.');
      return;
    }
    await runAction('propose-direct', async () => {
      await proposeDirectTrade(target, directOfferCard, directRequestCard, directNote);
      setDirectNote('');
    });
  };

  const otherExplorers = explorers.filter((e) => e.uid !== user?.uid);
  const directOffersToResolve = directTrades.filter(
    (tr) => tr.fromId === user?.uid && (tr.status === 'accepted' || tr.status === 'declined')
  );

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-gradient-to-br from-white via-amber-50/40 to-pink-50/50 border border-emerald-900/15 rounded-2xl overflow-hidden shadow-md shadow-emerald-950/10">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-emerald-800">
              Escrow-Protected Exchange · Imprints, Writs &amp; Relics
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
              Virtual Item &amp; Card Trade Bazaar
            </h1>
            <p className="text-sm text-stone-700 leading-relaxed max-w-xl">
              Trade duplicate Imprints, Writs, and 25-Vault Relics securely with escrow settlement or direct player swaps.
            </p>
          </div>

          <div className="inline-flex self-start items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('bazaar')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'bazaar' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              Open Bazaar ({listings.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('direct')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'direct' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              Direct Offers ({directTrades.length})
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-stone-100">
          <img
            src="/assets/aistudio/Gemini_Generated_Image_izuvjxizuvjxizuv_88bae490.jpeg"
            alt="House Anvil signet ring resting in a sunlit forge overlooking passing airships"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Escrow Claim Banner */}
      {completedListingsToClaim.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Completed Bazaar Trades Ready to Claim ({completedListingsToClaim.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {completedListingsToClaim.map((lst) => (
              <div
                key={lst.id}
                className="bg-white border border-amber-200 rounded-xl p-3.5 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <div className="font-bold text-stone-900">
                    Receive: {getItemLabel(lst.wantItemType, lst.wantItemId)}
                  </div>
                  <div className="text-stone-500">
                    Traded away: {getItemLabel(lst.offerItemType, lst.offerItemId)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => runAction(`claim_${lst.id}`, () => claimListingEscrow(lst))}
                  className="px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Claim Item
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Direct Trade Claim / Reclaim Banner */}
      {directOffersToResolve.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Direct Trade Cards Ready to Collect ({directOffersToResolve.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {directOffersToResolve.map((tr) => {
              const isAccepted = tr.status === 'accepted';
              return (
                <div
                  key={tr.id}
                  className="bg-white border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="text-xs">
                    <div className="font-bold text-stone-900">
                      {isAccepted
                        ? `Collect: ${getItemLabel('card', tr.requestCardId)}`
                        : `Reclaim Declined: ${getItemLabel('card', tr.offerCardId)}`}
                    </div>
                    <div className="text-stone-500">
                      {isAccepted ? `${tr.toName} accepted your swap` : `${tr.toName} declined your offer`}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() =>
                      runAction(
                        `direct_banner_${tr.id}`,
                        () => (isAccepted ? settleDirectTrade(tr) : reclaimDirectTrade(tr))
                      )
                    }
                    className="px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAccepted ? 'Claim Card' : 'Reclaim Card'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'bazaar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Post Listing Form */}
          <form
            onSubmit={handleCreateListing}
            className="lg:col-span-4 bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-4 shadow-md shadow-emerald-950/10"
          >
            <h3 className="text-base font-bold text-stone-900">Post a Trade Listing</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">You Offer</label>
                <div className="flex gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOfferType('card');
                      setOfferId(CARD_CATALOG[0].id);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                      offerType === 'card' ? 'bg-[#D1357A] text-white border-[#D1357A]' : 'bg-pink-50/70 text-[#9D1D58] border-pink-200'
                    }`}
                  >
                    Card
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOfferType('relic');
                      setOfferId(RELIC_CATALOG[0].id);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                      offerType === 'relic' ? 'bg-[#D1357A] text-white border-[#D1357A]' : 'bg-pink-50/70 text-[#9D1D58] border-pink-200'
                    }`}
                  >
                    Relic
                  </button>
                </div>
                <select
                  value={offerId}
                  onChange={(e) => setOfferId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {(offerType === 'card' ? CARD_CATALOG : RELIC_CATALOG).map((item) => {
                    const owned =
                      offerType === 'card'
                        ? privateAccount?.cardCounts[item.id] || 0
                        : privateAccount?.relicCounts[item.id] || 0;
                    return (
                      <option key={item.id} value={item.id}>
                        {item.name} (Owned: {owned})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">You Request</label>
                <div className="flex gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWantType('card');
                      setWantId(CARD_CATALOG[6].id);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                      wantType === 'card' ? 'bg-[#D1357A] text-white border-[#D1357A]' : 'bg-pink-50/70 text-[#9D1D58] border-pink-200'
                    }`}
                  >
                    Card
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWantType('relic');
                      setWantId(RELIC_CATALOG[1].id);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                      wantType === 'relic' ? 'bg-[#D1357A] text-white border-[#D1357A]' : 'bg-pink-50/70 text-[#9D1D58] border-pink-200'
                    }`}
                  >
                    Relic
                  </button>
                </div>
                <select
                  value={wantId}
                  onChange={(e) => setWantId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {(wantType === 'card' ? CARD_CATALOG : RELIC_CATALOG).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busyKey !== null}
              className="w-full py-2.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              {busyKey === 'create-listing' ? 'Posting...' : 'List Item for Trade'}
            </button>
          </form>

          {/* Open Listings Feed */}
          <div className="lg:col-span-8 bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-4 shadow-md shadow-emerald-950/10">
            <h3 className="text-base font-bold text-stone-900">Active Marketplace Listings</h3>
            {listings.length === 0 ? (
              <div className="border border-dashed border-emerald-300 bg-emerald-50/40 rounded-xl p-8 text-center text-sm text-stone-600">
                No open trade listings yet. Post a duplicate card or relic on the left!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {listings.map((lst) => {
                  const isMine = lst.sellerId === user?.uid;
                  const offerCard =
                    lst.offerItemType === 'card' ? CARD_CATALOG.find((c) => c.id === lst.offerItemId) : undefined;
                  return (
                    <div
                      key={lst.id}
                      className="border border-stone-200 rounded-xl p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        {offerCard ? (
                          <div className="w-32 sm:w-36 shrink-0">
                            <CardVisual card={offerCard} compact fullWidth />
                          </div>
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                            <Sparkles className="w-6 h-6 text-amber-600" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs text-stone-500">Seller: {lst.sellerName}</div>
                          <div className="text-sm font-bold text-stone-900">
                            Offers: {getItemLabel(lst.offerItemType, lst.offerItemId)}
                          </div>
                          <div className="text-xs font-medium text-sky-700 flex items-center gap-1">
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                            Wants: {getItemLabel(lst.wantItemType, lst.wantItemId)}
                          </div>
                        </div>
                      </div>

                      {isMine ? (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => runAction(`cancel_${lst.id}`, () => cancelListing(lst))}
                          className="w-full py-2 bg-pink-50 hover:bg-pink-100 disabled:opacity-50 text-[#9D1D58] border border-pink-200 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Cancel Listing
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => runAction(`fulfill_${lst.id}`, () => fulfillListing(lst))}
                          className="w-full py-2 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Accept &amp; Swap Now
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Propose Direct Trade */}
          <form
            onSubmit={handleDirectSubmit}
            className="lg:col-span-5 bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-4 shadow-md shadow-emerald-950/10"
          >
            <h3 className="text-base font-bold text-stone-900">Send Direct Explorer Trade</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Recipient Explorer</label>
                <select
                  value={targetUid}
                  onChange={(e) => setTargetUid(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  <option value="">Choose an Explorer...</option>
                  {otherExplorers.map((ex) => (
                    <option key={ex.uid} value={ex.uid}>
                      {ex.displayName} ({HOUSE_META[ex.house].name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Card You Offer</label>
                <select
                  value={directOfferCard}
                  onChange={(e) => setDirectOfferCard(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {CARD_CATALOG.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Owned: {privateAccount?.cardCounts[c.id] || 0})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Card You Request</label>
                <select
                  value={directRequestCard}
                  onChange={(e) => setDirectRequestCard(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {CARD_CATALOG.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Message Note</label>
                <input
                  type="text"
                  maxLength={140}
                  value={directNote}
                  onChange={(e) => setDirectNote(e.target.value)}
                  placeholder="Let's swap for Vault #13!"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busyKey !== null}
              className="w-full py-2.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" /> {busyKey === 'propose-direct' ? 'Sending...' : 'Send Direct Offer'}
            </button>
          </form>

          {/* Direct Trade Inbox/Outbox */}
          <div className="lg:col-span-7 bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-4 shadow-md shadow-emerald-950/10">
            <h3 className="text-base font-bold text-stone-900">Your Direct Trade Offers</h3>
            {directTrades.length === 0 ? (
              <div className="border border-dashed border-emerald-300 bg-emerald-50/40 rounded-xl p-8 text-center text-sm text-stone-600">
                No direct trade proposals yet.
              </div>
            ) : (
              <div className="space-y-3">
                {directTrades.map((tr) => {
                  const incoming = tr.toId === user?.uid;
                  return (
                    <div
                      key={tr.id}
                      className="border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs text-stone-500 font-mono-nums uppercase">
                          {tr.status} · {incoming ? `From ${tr.fromName}` : `To ${tr.toName}`}
                        </div>
                        <div className="text-sm font-bold text-stone-900">
                          {getItemLabel('card', tr.offerCardId)} ⇄ {getItemLabel('card', tr.requestCardId)}
                        </div>
                        {tr.note && <div className="text-xs text-stone-600 italic">“{tr.note}”</div>}
                      </div>

                      <div className="flex items-center gap-2">
                        {incoming && tr.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => runAction(`acc_${tr.id}`, () => respondDirectTrade(tr, true))}
                              className="px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => runAction(`dec_${tr.id}`, () => respondDirectTrade(tr, false))}
                              className="px-3 py-1.5 bg-pink-50 hover:bg-pink-100 disabled:opacity-50 text-[#9D1D58] border border-pink-200 text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {!incoming && tr.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => runAction(`cnl_${tr.id}`, () => cancelDirectTrade(tr))}
                            className="px-3 py-1.5 bg-pink-50 hover:bg-pink-100 disabled:opacity-50 text-[#9D1D58] border border-pink-200 text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Cancel Offer
                          </button>
                        )}
                        {!incoming && tr.status === 'declined' && (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => runAction(`rec_${tr.id}`, () => reclaimDirectTrade(tr))}
                            className="px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Reclaim Card
                          </button>
                        )}
                        {!incoming && tr.status === 'accepted' && (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => runAction(`stl_${tr.id}`, () => settleDirectTrade(tr))}
                            className="px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Claim Received Card
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

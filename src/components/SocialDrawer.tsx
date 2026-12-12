import React, { useState } from 'react';
import { X, Send, Users, MessageSquare, Check, Ban } from 'lucide-react';
import { useGameSession } from '../context/GameSessionContext';
import { HOUSE_META } from '../data/inkboundCatalog';

interface SocialDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const SocialDrawer: React.FC<SocialDrawerProps> = ({ open, onClose }) => {
  const {
    user,
    profile,
    currentGuild,
    friendships,
    presence,
    chatMessages,
    wsConnected,
    sendChatMessage,
    respondFriendRequest,
    signInWithGoogle,
  } = useGameSession();

  const [tab, setTab] = useState<'chat' | 'friends'>('chat');
  const [channel, setChannel] = useState<'global' | 'trade' | 'guild'>('global');
  const [draft, setDraft] = useState('');

  if (!open) return null;

  const onlineUids = new Set(presence.map((p) => p.uid));
  const pendingIncoming = friendships.filter((f) => f.status === 'pending' && f.recipientId === user?.uid);
  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');

  const visibleMessages = chatMessages.filter((m) => {
    if (channel === 'guild') return Boolean(currentGuild) && m.guildId === currentGuild?.id;
    return !m.guildId && m.channel === channel;
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    await sendChatMessage(channel, draft);
    setDraft('');
  };

  return (
    <aside className="fixed inset-y-0 right-0 w-full max-w-sm bg-white border-l border-stone-200 shadow-xl z-40 flex flex-col">
      <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-stone-900">Social &amp; Guild Comms</h3>
          <div className="text-xs text-stone-500 flex items-center gap-1.5">
            {wsConnected && <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />}
            <span>{wsConnected ? `${presence.length} Explorers Live` : 'Reconnecting...'}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-stone-500 hover:bg-stone-100"
          aria-label="Close social drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="px-5 py-2.5 border-b border-emerald-900/10 flex gap-2 bg-emerald-50/70">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'chat' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Live Chat
        </button>
        <button
          type="button"
          onClick={() => setTab('friends')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'friends' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Friends ({acceptedFriends.length})
        </button>
      </div>

      {!user ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-sm text-stone-600">
            Sign in with Google to chat with other Explorers, manage your Friends list, and join Dunbar Guild channels.
          </p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      ) : tab === 'chat' ? (
        <>
          {/* Channel Selector */}
          <div className="px-4 py-2 border-b border-stone-200 flex gap-1.5">
            {(['global', 'trade', 'guild'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                  channel === ch ? 'bg-[#D1357A] text-white' : 'bg-pink-50 text-[#9D1D58] hover:bg-pink-100'
                }`}
              >
                {ch === 'guild' ? (currentGuild ? 'Guild Hall' : 'Guild (None)') : ch}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {channel === 'guild' && !currentGuild ? (
              <p className="text-xs text-stone-500 text-center py-8">
                Join or found a Dunbar Guild in the Guilds &amp; Directory tab to unlock your private Guild Hall channel.
              </p>
            ) : visibleMessages.length === 0 ? (
              <p className="text-xs text-stone-500 text-center py-8">
                No messages in {channel} yet. Say hello to start the expedition!
              </p>
            ) : (
              visibleMessages.map((msg) => (
                <div key={msg.id} className="bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold" style={{ color: HOUSE_META[msg.senderHouse]?.accentHex || '#1E2430' }}>
                      {msg.senderName}
                    </span>
                    <span className="text-stone-400">{HOUSE_META[msg.senderHouse]?.name}</span>
                  </div>
                  <p className="text-xs text-stone-800 mt-1 break-words">{msg.text}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-stone-200 flex gap-2">
            <input
              type="text"
              maxLength={280}
              value={draft}
              disabled={channel === 'guild' && !currentGuild}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                channel === 'guild' && !currentGuild ? 'Join a guild to message Guild Hall...' : `Message ${channel}...`
              }
              className="flex-1 px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D1357A] disabled:bg-stone-100"
            />
            <button
              type="submit"
              disabled={channel === 'guild' && !currentGuild}
              className="p-2.5 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-40 text-white rounded-lg cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {pendingIncoming.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-700">Incoming Friend Requests</div>
              {pendingIncoming.map((fr) => (
                <div
                  key={fr.id}
                  className="border border-amber-200 bg-amber-50 rounded-xl p-3 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-stone-900">{fr.requesterName}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => respondFriendRequest(fr, true)}
                      className="p-1.5 bg-emerald-600 text-white rounded-md"
                      title="Accept"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => respondFriendRequest(fr, false)}
                      className="p-1.5 bg-stone-200 text-stone-700 rounded-md"
                      title="Decline"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-bold text-stone-700">Confirmed Friends</div>
            {acceptedFriends.length === 0 ? (
              <p className="text-xs text-stone-500">
                Visit the Guilds &amp; Directory tab to add fellow Explorers as friends!
              </p>
            ) : (
              acceptedFriends.map((fr) => {
                const friendUid = fr.requesterId === profile?.uid ? fr.recipientId : fr.requesterId;
                const friendName = fr.requesterId === profile?.uid ? fr.recipientName : fr.requesterName;
                const online = onlineUids.has(friendUid);
                return (
                  <div
                    key={fr.id}
                    className="border border-stone-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
                  >
                    <span className="text-sm font-semibold text-stone-900">{friendName}</span>
                    <span className="text-xs font-mono-nums text-stone-500">
                      {online ? 'Online' : 'Offline'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
};

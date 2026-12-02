import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getAvatarSrc, timeAgo } from '../utils/format';

export default function MessagesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const initialWith = searchParams.get('with');

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [otherUser, setOtherUser] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const messagesEndRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get('/messages/conversations');
      setConversations(res.conversations || []);
      return res.conversations || [];
    } catch (err) {
      showToast(err.message || 'Unable to load conversations.', 'error');
      return [];
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const selectConversation = useCallback(async (convId) => {
    setActiveConvId(convId);
    try {
      const res = await api.get(`/messages/conversations/${convId}`);
      setMessages(res.messages || []);
      setOtherUser(res.otherUser || null);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      showToast(err.message || 'Unable to load chat messages.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (initialWith) {
        try {
          const started = await api.post('/messages/conversations', { recipientId: initialWith });
          const list = await loadConversations();
          if (!mounted) return;
          const convId = started.conversation?.id || list[0]?.id;
          if (convId) selectConversation(convId);
          return;
        } catch (err) {
          showToast(err.message || 'Could not open conversation.', 'error');
        }
      }

      const list = await loadConversations();
      if (mounted && list.length > 0 && !activeConvId) {
        selectConversation(list[0].id);
      }
    }

    init();
    return () => {
      mounted = false;
    };
  }, [initialWith]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeConvId || !draft.trim()) return;
    setSending(true);
    try {
      const res = await api.post(`/messages/conversations/${activeConvId}`, { content: draft.trim() });
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      loadConversations();
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    } catch (err) {
      showToast(err.message || 'Failed to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <AppLayout title="Messages">
      <div className="card chat-shell">
        <div className="chat-list">
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--color-border-light)', fontWeight: 700 }}>
            Conversations
          </div>
          {loading ? (
            <div className="empty-state">
              <div className="spinner" />
            </div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 20, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
              No conversations yet. Visit the <Link to="/network" style={{ color: 'var(--color-primary-rust)', fontWeight: 600 }}>Network</Link> tab to message a member.
            </div>
          ) : (
            conversations.map((conv) => {
              const selected = conv.id === activeConvId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 16px',
                    border: 'none',
                    borderBottom: '1px solid var(--color-border-light)',
                    background: selected ? 'var(--color-light-orange)' : 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11
                  }}
                >
                  <img
                    src={getAvatarSrc(conv.otherUser?.avatar_url)}
                    alt={conv.otherUser?.full_name || 'Member'}
                    className="avatar"
                    style={{ width: 42, height: 42 }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-text-primary)' }}>
                      {conv.otherUser?.full_name || 'Member'}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: 'var(--color-text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {conv.lastMessage?.content || 'Start chatting...'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="chat-panel">
          {!activeConvId ? (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <h3>Select a conversation</h3>
              <p>Choose an existing chat thread on the left or start one from a member profile.</p>
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: '12px 18px',
                  borderBottom: '1px solid var(--color-border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={getAvatarSrc(otherUser?.avatar_url)}
                    alt={otherUser?.full_name}
                    className="avatar"
                    style={{ width: 38, height: 38 }}
                  />
                  <div>
                    <Link to={`/profile/${otherUser?.id}`} style={{ fontWeight: 700, fontSize: 15 }}>
                      {otherUser?.full_name || 'Member'}
                    </Link>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {[otherUser?.profession, otherUser?.taluka].filter(Boolean).join(' • ')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="chat-messages">
                {messages.length === 0 ? (
                  <div style={{ margin: 'auto', color: 'var(--color-text-muted)', fontSize: 13.5 }}>
                    No messages yet. Say hello!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_id === user?.id;
                    return (
                      <div key={m.id} className={`msg-bubble ${isMine ? 'msg-mine' : 'msg-theirs'}`}>
                        <div>{m.content}</div>
                        <div style={{ fontSize: 10.5, opacity: 0.75, marginTop: 4, textAlign: 'right' }}>
                          {timeAgo(m.created_at)}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                style={{
                  padding: 12,
                  borderTop: '1px solid var(--color-border-light)',
                  display: 'flex',
                  gap: 10
                }}
              >
                <input
                  type="text"
                  className="form-control"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                />
                <button type="submit" disabled={sending || !draft.trim()} className="btn btn-primary">
                  <Send size={15} /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

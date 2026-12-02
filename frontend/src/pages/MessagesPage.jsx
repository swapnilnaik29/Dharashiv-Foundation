import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Paperclip,
  Search,
  Send,
  Trash2,
  Users,
  X
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getAvatarSrc, timeAgo } from '../utils/format';

export default function MessagesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialWith = searchParams.get('with');

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [otherUser, setOtherUser] = useState(null);
  const [peopleSearch, setPeopleSearch] = useState('');

  const [draft, setDraft] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get('/messages/conversations');
      setConversations(res.conversations || []);
      return res.conversations || [];
    } catch (err) {
      showToast(err.message || 'Unable to load chats.', 'error');
      return [];
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const openChat = useCallback(
    async (convId) => {
      setActiveConvId(convId);
      try {
        const res = await api.get(`/messages/conversations/${convId}`);
        setMessages(res.messages || []);
        setOtherUser(res.otherUser || null);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      } catch (err) {
        showToast(err.message || 'Unable to load chat messages.', 'error');
      }
    },
    [showToast]
  );

  useEffect(() => {
    let mounted = true;
    async function init() {
      if (initialWith) {
        try {
          const started = await api.post('/messages/conversations', { recipientId: initialWith });
          const list = await loadConversations();
          if (!mounted) return;
          const convId = started.conversation?.id || list[0]?.id;
          if (convId) openChat(convId);
          setSearchParams({}, { replace: true });
          return;
        } catch (err) {
          showToast(err.message || 'Could not open conversation.', 'error');
        }
      }
      await loadConversations();
    }
    init();
    return () => {
      mounted = false;
    };
  }, [initialWith]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeConvId || (!draft.trim() && !attachmentFile)) return;
    setSending(true);
    try {
      let attachmentUrl = null;
      let attachmentType = null;
      let attachmentName = null;

      if (attachmentFile) {
        const fd = new FormData();
        fd.append('uploadType', 'chat_attachment');
        fd.append('file', attachmentFile);
        const up = await api.upload('/storage/upload', fd);
        attachmentUrl = up.fileUrl;
        attachmentType = attachmentFile.type === 'application/pdf' || attachmentFile.name.toLowerCase().endsWith('.pdf')
          ? 'pdf'
          : 'image';
        attachmentName = up.filename || attachmentFile.name;
      }

      const res = await api.post(`/messages/conversations/${activeConvId}`, {
        content: draft.trim(),
        attachmentUrl,
        attachmentType,
        attachmentName
      });

      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      setAttachmentFile(null);
      loadConversations();
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      showToast(err.message || 'Failed to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await api.delete(`/messages/${messageId}`);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      loadConversations();
      showToast('Message deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete message.', 'error');
    }
  };

  const handleDeleteConversation = async (convId, e) => {
    e?.stopPropagation();
    if (!window.confirm('Delete this entire conversation? All messages will be removed permanently.')) {
      return;
    }
    try {
      await api.delete(`/messages/conversations/${convId}`);
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
        setOtherUser(null);
      }
      await loadConversations();
      showToast('Conversation deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete conversation.', 'error');
    }
  };

  const filteredConversations = conversations.filter((c) =>
    !peopleSearch.trim()
      ? true
      : c.otherUser?.full_name?.toLowerCase().includes(peopleSearch.toLowerCase().trim())
  );

  return (
    <AppLayout title="Messages">
      <div className={`card wa-shell ${activeConvId ? 'wa-chat-open' : ''}`}>
        {/* Left People / Chats List */}
        <div className="wa-sidebar">
          <div className="wa-sidebar-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Users size={17} color="#A83208" />
              <span>People ({conversations.length})</span>
            </div>
            <Link to="/network" className="btn btn-ghost btn-sm" style={{ fontSize: 12.5 }}>
              + New Chat
            </Link>
          </div>

          <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border-light)' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-text-muted)'
                }}
              />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
                placeholder="Search people..."
                value={peopleSearch}
                onChange={(e) => setPeopleSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="wa-people-list">
            {loading ? (
              <div className="empty-state">
                <div className="spinner" />
              </div>
            ) : filteredConversations.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                No conversations yet. Visit the{' '}
                <Link to="/network" style={{ color: 'var(--color-primary-rust)', fontWeight: 600 }}>
                  Network
                </Link>{' '}
                tab to start a DM!
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const selected = conv.id === activeConvId;
                const lastPreview = conv.lastMessage?.content
                  ? conv.lastMessage.content
                  : conv.lastMessage?.attachment_type === 'pdf'
                    ? `PDF: ${conv.lastMessage.attachment_name || 'Document'}`
                    : conv.lastMessage?.attachment_type === 'image'
                      ? 'Photo'
                      : 'Click to open chat';

                return (
                  <div
                    key={conv.id}
                    onClick={() => openChat(conv.id)}
                    className={`wa-person-row ${selected ? 'active' : ''}`}
                  >
                    <img
                      src={getAvatarSrc(conv.otherUser?.avatar_url)}
                      alt={conv.otherUser?.full_name || 'Member'}
                      className="avatar"
                      style={{ width: 46, height: 46 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: 14.5,
                            color: 'var(--color-text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {conv.otherUser?.full_name || 'Member'}
                        </span>
                        {conv.lastMessage?.created_at && (
                          <span style={{ fontSize: 11, color: 'var(--color-text-muted)', flexShrink: 0 }}>
                            {timeAgo(conv.lastMessage.created_at)}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--color-text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          marginTop: 2
                        }}
                      >
                        {lastPreview}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 5, color: 'var(--color-text-muted)' }}
                      onClick={(e) => handleDeleteConversation(conv.id, e)}
                      title="Delete conversation"
                      aria-label="Delete conversation"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right DM Panel */}
        <div className="wa-chat-area">
          {!activeConvId ? (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <Users size={40} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
              <h3>Select a person to open DM</h3>
              <p>Choose anyone from the People tab on the left to view messages, send photos, or share PDFs.</p>
            </div>
          ) : (
            <>
              <div className="wa-chat-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm wa-back-btn"
                    onClick={() => setActiveConvId(null)}
                    aria-label="Back to people"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <img
                    src={getAvatarSrc(otherUser?.avatar_url)}
                    alt={otherUser?.full_name}
                    className="avatar"
                    style={{ width: 40, height: 40 }}
                  />
                  <div>
                    <Link to={`/profile/${otherUser?.id}`} style={{ fontWeight: 700, fontSize: 15.5 }}>
                      {otherUser?.full_name || 'Member'}
                    </Link>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {[otherUser?.profession, otherUser?.taluka].filter(Boolean).join(' • ') || 'Direct Message'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteConversation(activeConvId)}
                >
                  <Trash2 size={14} /> Delete Chat
                </button>
              </div>

              <div className="wa-messages-scroll">
                {messages.length === 0 ? (
                  <div style={{ margin: 'auto', color: 'var(--color-text-muted)', fontSize: 13.5 }}>
                    No messages yet. Say hello or send a photo / PDF!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_id === user?.id;
                    return (
                      <div key={m.id} className={`wa-msg-row ${isMine ? 'mine' : 'theirs'}`}>
                        <div className={`msg-bubble ${isMine ? 'msg-mine' : 'msg-theirs'}`}>
                          {m.attachment_url && m.attachment_type === 'image' && (
                            <a href={m.attachment_url} target="_blank" rel="noreferrer" style={{ display: 'block', marginBottom: m.content ? 8 : 4 }}>
                              <img
                                src={m.attachment_url}
                                alt={m.attachment_name || 'Photo'}
                                style={{
                                  maxWidth: 260,
                                  maxHeight: 260,
                                  borderRadius: 10,
                                  objectFit: 'cover'
                                }}
                              />
                            </a>
                          )}

                          {m.attachment_url && m.attachment_type === 'pdf' && (
                            <a
                              href={m.attachment_url}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: isMine ? 'rgba(255,255,255,0.18)' : 'var(--color-surface)',
                                border: isMine ? '1px solid rgba(255,255,255,0.28)' : '1px solid var(--color-border)',
                                marginBottom: m.content ? 8 : 4,
                                fontSize: 13,
                                fontWeight: 600
                              }}
                            >
                              <FileText size={18} />
                              <span style={{ wordBreak: 'break-word' }}>{m.attachment_name || 'Document.pdf'}</span>
                            </a>
                          )}

                          {m.content && <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>}

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'flex-end',
                              gap: 8,
                              fontSize: 10.5,
                              opacity: 0.78,
                              marginTop: 4
                            }}
                          >
                            <span>{timeAgo(m.created_at)}</span>
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.id)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: 'inherit',
                                  cursor: 'pointer',
                                  padding: 0,
                                  display: 'inline-flex',
                                  opacity: 0.85
                                }}
                                title="Delete message"
                                aria-label="Delete message"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {attachmentFile && (
                <div
                  style={{
                    padding: '8px 14px',
                    borderTop: '1px solid var(--color-border-light)',
                    background: 'var(--color-light-orange)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13
                  }}
                >
                  <span>
                    Attached: <strong>{attachmentFile.name}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setAttachmentFile(null)}
                    aria-label="Remove attachment"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="wa-composer">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAttachmentFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach photo or PDF"
                  aria-label="Attach photo or PDF"
                  style={{ padding: '9px 12px' }}
                >
                  <Paperclip size={17} />
                </button>
                <input
                  type="text"
                  className="form-control"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                />
                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !attachmentFile)}
                  className="btn btn-primary"
                >
                  <Send size={15} /> {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Heart, Image as ImageIcon, MessageCircle, Send, Trash2, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ImageEditorModal from '../components/ImageEditorModal';
import MentionInput from '../components/MentionInput';
import MentionText from '../components/MentionText';
import Modal from '../components/Modal';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { POST_CATEGORIES } from '../config/constants';
import { getAvatarSrc, timeAgo } from '../utils/format';

export default function FeedPage() {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState([]);
  const [members, setMembers] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [content, setContent] = useState('');
  const [category, setCategory] = useState('General');
  const [mediaFile, setMediaFile] = useState(null);
  const [rawImageToEdit, setRawImageToEdit] = useState(null);
  const [posting, setPosting] = useState(false);

  const [openComments, setOpenComments] = useState({});
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentInputs, setCommentInputs] = useState({});

  const [reportTargetId, setReportTargetId] = useState(null);
  const [reportReason, setReportReason] = useState('Spam or misleading content');
  const [reportDetails, setReportDetails] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);

  const usersByUsername = useMemo(() => {
    const map = {};
    for (const m of members) {
      if (m.username) map[m.username.toLowerCase()] = m;
    }
    if (profile?.username) map[profile.username.toLowerCase()] = profile;
    return map;
  }, [members, profile]);

  useEffect(() => {
    api
      .get('/profiles?limit=150')
      .then((res) => setMembers(res.profiles || []))
      .catch(() => {});
  }, []);

  const openPostModal = async (post) => {
    setSelectedPost(post);
    if (!commentsByPost[post.id]) {
      try {
        const res = await api.get(`/posts/${post.id}/comments`);
        setCommentsByPost((prev) => ({ ...prev, [post.id]: res.comments || [] }));
      } catch {
        // silent
      }
    }
  };

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const q = categoryFilter !== 'All' ? `?category=${encodeURIComponent(categoryFilter)}` : '';
      const res = await api.get(`/posts${q}`);
      setPosts(res.posts || []);
    } catch (err) {
      showToast(err.message || 'Unable to load posts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, showToast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!content.trim() && !mediaFile) return;
    setPosting(true);
    try {
      let mediaUrl = null;
      let storagePath = null;

      if (mediaFile) {
        const fd = new FormData();
        fd.append('uploadType', 'post_media');
        fd.append('file', mediaFile);
        const uploadRes = await api.upload('/storage/upload', fd);
        mediaUrl = uploadRes.fileUrl || uploadRes.url;
        storagePath = uploadRes.storagePath;
      }

      await api.post('/posts', { content: content.trim(), category, mediaUrl, storagePath });
      setContent('');
      setMediaFile(null);
      showToast('Post published to the community feed!', 'success');
      loadPosts();
    } catch (err) {
      showToast(err.message || 'Failed to publish post.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/like`);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, is_liked: res.liked, likes_count: res.likes_count } : p))
      );
      setSelectedPost((prev) =>
        prev && prev.id === postId ? { ...prev, is_liked: res.liked, likes_count: res.likes_count } : prev
      );
    } catch (err) {
      showToast(err.message || 'Unable to update like.', 'error');
    }
  };

  const toggleCommentsSection = async (postId) => {
    const nextOpen = !openComments[postId];
    setOpenComments((prev) => ({ ...prev, [postId]: nextOpen }));
    if (nextOpen && !commentsByPost[postId]) {
      try {
        const res = await api.get(`/posts/${postId}/comments`);
        setCommentsByPost((prev) => ({ ...prev, [postId]: res.comments || [] }));
      } catch {
        // silent
      }
    }
  };

  const handleAddComment = async (postId) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    try {
      const res = await api.post(`/posts/${postId}/comments`, { content: text });
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), res.comment]
      }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments_count: res.comments_count } : p))
      );
      setSelectedPost((prev) =>
        prev && prev.id === postId ? { ...prev, comments_count: res.comments_count } : prev
      );
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      showToast(err.message || 'Could not post comment.', 'error');
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await api.delete(`/posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      if (selectedPost?.id === postId) setSelectedPost(null);
      showToast('Post deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete post.', 'error');
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reports', {
        targetType: 'post',
        targetId: reportTargetId,
        reason: reportReason,
        details: reportDetails.trim()
      });
      setReportTargetId(null);
      setReportDetails('');
      showToast('Report submitted for review.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit report.', 'error');
    }
  };

  const renderCommentItem = (c) => (
    <div
      key={c.id}
      style={{
        padding: '9px 12px',
        borderRadius: 10,
        background: 'var(--color-surface-hover)',
        fontSize: 13.5,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10
      }}
    >
      <Link to={`/profile/${c.author?.id || c.author_id}`} style={{ flexShrink: 0 }}>
        <img
          src={getAvatarSrc(c.author?.avatar_url)}
          alt={c.author?.full_name || 'Member'}
          className="avatar"
          style={{ width: 32, height: 32 }}
        />
      </Link>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Link
            to={`/profile/${c.author?.id || c.author_id}`}
            style={{ fontWeight: 700, fontSize: 13, color: 'var(--color-text-primary)' }}
          >
            {c.author?.full_name || 'Member'}
          </Link>
          {c.author?.username && (
            <Link
              to={`/profile/${c.author?.id || c.author_id}`}
              style={{ fontSize: 12, color: 'var(--color-text-muted)' }}
            >
              @{c.author.username}
            </Link>
          )}
          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{timeAgo(c.created_at)}</span>
        </div>
        <div style={{ marginTop: 2 }}>
          <MentionText text={c.content} usersByUsername={usersByUsername} />
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout title="Community Feed">
      <div style={{ maxWidth: 780, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Composer */}
        <form onSubmit={handleCreatePost} className="card">
          <div className="card-body">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <img
                src={getAvatarSrc(profile?.avatar_url)}
                alt={profile?.full_name}
                className="avatar"
                style={{ width: 44, height: 44 }}
              />
              <div style={{ flex: 1 }}>
                <MentionInput
                  multiline
                  rows={3}
                  value={content}
                  onChange={setContent}
                  members={members}
                  placeholder="Share updates, milestones, or tag someone with @username..."
                />
                {mediaFile && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: 'var(--color-light-orange)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12.5
                    }}
                  >
                    <span>Edited Photo: <strong>{mediaFile.name}</strong></span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 2 }}
                      onClick={() => setMediaFile(null)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginTop: 10
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '6px 10px' }}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {POST_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                      <ImageIcon size={15} />
                      <span>{mediaFile ? 'Change Photo' : 'Attach & Edit Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setRawImageToEdit(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={posting || (!content.trim() && !mediaFile)}
                    className="btn btn-primary btn-sm"
                  >
                    <Send size={14} /> {posting ? 'Publishing...' : 'Post Update'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Category Filter Chips */}
        <div className="chip-grid">
          {['All', ...POST_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-btn ${categoryFilter === c ? 'active' : ''}`}
              onClick={() => setCategoryFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Feed Stream */}
        {loading ? (
          <div className="card">
            <div className="empty-state">
              <div className="spinner" />
            </div>
          </div>
        ) : posts.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <h3>No posts in this category yet</h3>
              <p>Start the conversation by sharing the first community update above.</p>
            </div>
          </div>
        ) : (
          posts.map((post) => {
            const canDelete = post.author_id === user?.id || isAdmin;
            const comments = commentsByPost[post.id] || [];
            const isCommentsOpen = Boolean(openComments[post.id]);
            const mediaSrc = post.media_url || post.post_media?.[0]?.media_url;

            return (
              <article key={post.id} className="card">
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                      <Link to={`/profile/${post.author?.id}`}>
                        <img
                          src={getAvatarSrc(post.author?.avatar_url)}
                          alt={post.author?.full_name}
                          className="avatar"
                          style={{ width: 44, height: 44 }}
                        />
                      </Link>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Link to={`/profile/${post.author?.id}`} style={{ fontWeight: 700, fontSize: 15 }}>
                            {post.author?.full_name || 'Member'}
                          </Link>
                          {post.author?.username && (
                            <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                              @{post.author.username}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                          {[post.author?.profession, post.author?.taluka, timeAgo(post.created_at)]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="badge badge-orange">{post.category}</span>
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-error)' }}
                          onClick={() => handleDeletePost(post.id)}
                          aria-label="Delete post"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                      {!canDelete && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setReportTargetId(post.id)}
                          aria-label="Report post"
                        >
                          <Flag size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    onClick={() => openPostModal(post)}
                    style={{ cursor: 'pointer' }}
                    title="Click to open post & comments"
                  >
                    {post.content && (
                      <p style={{ margin: '14px 0', whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                        <MentionText text={post.content} usersByUsername={usersByUsername} />
                      </p>
                    )}

                    {mediaSrc && (
                      <img
                        src={mediaSrc}
                        alt="Post attachment"
                        style={{
                          borderRadius: 12,
                          maxHeight: 540,
                          width: '100%',
                          objectFit: 'contain',
                          background: 'var(--color-surface-hover)',
                          marginBottom: 14
                        }}
                      />
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      paddingTop: 10,
                      borderTop: '1px solid var(--color-border-light)'
                    }}
                  >
                    <button
                      type="button"
                      className={`btn btn-sm ${post.is_liked ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => handleToggleLike(post.id)}
                    >
                      <Heart size={15} /> {post.likes_count || 0} Likes
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleCommentsSection(post.id)}
                    >
                      <MessageCircle size={15} /> {post.comments_count || 0} Comments
                    </button>
                  </div>

                  {isCommentsOpen && (
                    <div
                      style={{
                        marginTop: 14,
                        paddingTop: 12,
                        borderTop: '1px solid var(--color-border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}
                    >
                      {comments.map(renderCommentItem)}

                      <div style={{ display: 'flex', gap: 8 }}>
                        <MentionInput
                          value={commentInputs[post.id] || ''}
                          onChange={(val) => setCommentInputs((prev) => ({ ...prev, [post.id]: val }))}
                          members={members}
                          placeholder="Write a comment or @tag someone..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddComment(post.id);
                            }
                          }}
                        />
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAddComment(post.id)}>
                          Reply
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Post Photo Editor */}
      <ImageEditorModal
        file={rawImageToEdit}
        mode="post"
        onCancel={() => setRawImageToEdit(null)}
        onConfirm={(editedFile) => {
          setMediaFile(editedFile);
          setRawImageToEdit(null);
        }}
      />

      {/* Post Detail Popup with Scrollable Comments */}
      <Modal
        isOpen={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        title={selectedPost?.author?.full_name ? `Post by ${selectedPost.author.full_name}` : 'Post Details'}
        maxWidth={680}
      >
        {selectedPost && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <Link
                to={`/profile/${selectedPost.author?.id}`}
                style={{ display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <img
                  src={getAvatarSrc(selectedPost.author?.avatar_url)}
                  alt={selectedPost.author?.full_name}
                  className="avatar"
                  style={{ width: 42, height: 42 }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedPost.author?.full_name || 'Member'}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    {[selectedPost.author?.profession, selectedPost.author?.taluka, timeAgo(selectedPost.created_at)]
                      .filter(Boolean)
                      .join(' • ')}
                  </div>
                </div>
              </Link>
              <span className="badge badge-orange">{selectedPost.category}</span>
            </div>

            {selectedPost.content && (
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                <MentionText text={selectedPost.content} usersByUsername={usersByUsername} />
              </p>
            )}

            {(selectedPost.media_url || selectedPost.post_media?.[0]?.media_url) && (
              <img
                src={selectedPost.media_url || selectedPost.post_media?.[0]?.media_url}
                alt="Post media"
                style={{
                  borderRadius: 12,
                  maxHeight: 360,
                  width: '100%',
                  objectFit: 'contain',
                  background: 'var(--color-surface-hover)'
                }}
              />
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 10, borderBottom: '1px solid var(--color-border-light)' }}>
              <button
                type="button"
                className={`btn btn-sm ${selectedPost.is_liked ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => handleToggleLike(selectedPost.id)}
              >
                <Heart size={15} /> {selectedPost.likes_count || 0} Likes
              </button>
              <span style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                {selectedPost.comments_count || 0} Comments
              </span>
            </div>

            {/* Scrollable Comments at Bottom */}
            <div
              style={{
                maxHeight: 260,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                paddingRight: 4
              }}
            >
              {(commentsByPost[selectedPost.id] || []).length === 0 ? (
                <div style={{ fontSize: 13.5, color: 'var(--color-text-muted)', padding: '8px 0' }}>
                  No comments yet. Be the first to reply!
                </div>
              ) : (
                (commentsByPost[selectedPost.id] || []).map(renderCommentItem)
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <MentionInput
                value={commentInputs[selectedPost.id] || ''}
                onChange={(val) => setCommentInputs((prev) => ({ ...prev, [selectedPost.id]: val }))}
                members={members}
                placeholder="Write a comment or @tag someone..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddComment(selectedPost.id);
                  }
                }}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAddComment(selectedPost.id)}>
                Reply
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(reportTargetId)} onClose={() => setReportTargetId(null)} title="Report Post">
        <form onSubmit={handleSubmitReport}>
          <div className="form-group">
            <label className="form-label">Reason</label>
            <select className="form-control" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
              <option value="Spam or misleading content">Spam or misleading content</option>
              <option value="Harassment or abusive behavior">Harassment or abusive behavior</option>
              <option value="Inappropriate content">Inappropriate content</option>
              <option value="Fraud or scam">Fraud or scam</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Additional Details</label>
            <textarea
              className="form-control"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional context for moderators..."
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setReportTargetId(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger">
              Submit Report
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}

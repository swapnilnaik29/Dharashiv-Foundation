import crypto from 'node:crypto';
import { getSqliteDb } from './sqlite.js';

const uid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

function normalizeProfile(row) {
  if (!row) return null;
  let interests = [];
  if (Array.isArray(row.networking_interests)) {
    interests = row.networking_interests;
  } else if (typeof row.networking_interests === 'string') {
    try {
      interests = JSON.parse(row.networking_interests);
    } catch {
      interests = [];
    }
  }
  let details = {};
  if (row.profile_details && typeof row.profile_details === 'object' && !Array.isArray(row.profile_details)) {
    details = row.profile_details;
  } else if (typeof row.profile_details === 'string') {
    try {
      const parsed = JSON.parse(row.profile_details);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) details = parsed;
    } catch {
      details = {};
    }
  }
  return {
    ...row,
    profile_type: row.profile_type || 'general',
    is_active: Boolean(row.is_active),
    is_profile_completed: Boolean(row.is_profile_completed),
    networking_interests: interests,
    profile_details: details
  };
}

function sanitizeProfileForViewer(profile, viewerId, isAdmin, acceptedSet) {
  if (!profile) return null;
  const canSeeContact = Boolean(
    isAdmin || profile.id === viewerId || (acceptedSet && acceptedSet.has(profile.id))
  );
  return {
    ...profile,
    email: canSeeContact ? profile.email : null,
    phone_number: canSeeContact ? profile.phone_number : null,
    is_contact_visible: canSeeContact
  };
}

function normalizePost(row) {
  if (!row) return null;
  return {
    ...row,
    is_pinned: Boolean(row.is_pinned)
  };
}

function normalizeAnn(row) {
  if (!row) return null;
  return {
    ...row,
    is_official: Boolean(row.is_official)
  };
}

function normalizeNotif(row) {
  if (!row) return null;
  return {
    ...row,
    is_read: Boolean(row.is_read)
  };
}

function normalizeMsg(row) {
  if (!row) return null;
  return {
    ...row,
    is_read: Boolean(row.is_read)
  };
}

function generateDefaultUsername(email, id) {
  const base = String(email || 'member')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18) || 'member';
  const suffix = String(id || '').replace(/-/g, '').slice(0, 6) || Math.random().toString(36).slice(2, 8);
  return `${base}_${suffix}`;
}

export const sqliteStore = {
  // ---------------- Profiles ----------------
  async getProfileById(id) {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    return normalizeProfile(row);
  },

  async getProfileByEmail(email) {
    const db = getSqliteDb();
    const row = db.prepare('SELECT * FROM profiles WHERE lower(email) = lower(?)').get(email);
    return normalizeProfile(row);
  },

  async listLocalUsers() {
    const db = getSqliteDb();
    const rows = db.prepare('SELECT id, full_name, email, role, taluka, is_profile_completed FROM profiles ORDER BY created_at DESC').all();
    return rows.map(normalizeProfile);
  },

  async ensureLocalUser({ email, full_name, role = 'member' }) {
    const db = getSqliteDb();
    const existing = await this.getProfileByEmail(email);
    if (existing) return existing;

    const id = uid();
    const now = nowIso();
    const safeRole = role === 'admin' ? 'admin' : 'member';
    const username = generateDefaultUsername(email, id);
    db.prepare(`
      INSERT INTO profiles (id, full_name, username, email, avatar_url, role, is_active, is_profile_completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, '', ?, 1, 0, ?, ?)
    `).run(id, full_name || email.split('@')[0], username, email, safeRole, now, now);

    return this.getProfileById(id);
  },

  async ensureProfile(user) {
    const existing = await this.getProfileById(user.id);
    if (existing) return existing;
    const db = getSqliteDb();
    const now = nowIso();
    const meta = user.user_metadata || {};
    const fullName = meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : 'Member');
    const avatarUrl = meta.avatar_url || meta.picture || '';
    const username = generateDefaultUsername(user.email, user.id);
    db.prepare(`
      INSERT INTO profiles (id, full_name, username, email, avatar_url, role, is_active, is_profile_completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'member', 1, 0, ?, ?)
    `).run(user.id, fullName, username, user.email, avatarUrl, now, now);
    return this.getProfileById(user.id);
  },

  async upsertOwnProfile(user, updates) {
    const db = getSqliteDb();
    const current = await this.ensureProfile(user);
    const now = nowIso();

    const merged = {
      ...current,
      ...updates,
      username: updates.username || current.username || generateDefaultUsername(user.email, user.id),
      updated_at: now
    };

    const dup = db
      .prepare('SELECT id FROM profiles WHERE lower(username) = lower(?) AND id != ?')
      .get(merged.username, user.id);
    if (dup) {
      throw Object.assign(new Error('That username is already taken. Please choose another.'), { status: 409 });
    }

    db.prepare(`
      UPDATE profiles SET
        full_name = ?,
        username = ?,
        phone_number = ?,
        avatar_url = ?,
        banner_url = ?,
        native_village = ?,
        taluka = ?,
        district = ?,
        current_city = ?,
        profile_type = ?,
        profession = ?,
        company_name = ?,
        business_category = ?,
        business_type = ?,
        business_description = ?,
        services_offered = ?,
        profile_details = ?,
        networking_interests = ?,
        website_url = ?,
        linkedin_url = ?,
        is_profile_completed = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      merged.full_name,
      merged.username,
      merged.phone_number || null,
      merged.avatar_url || '',
      merged.banner_url || null,
      merged.native_village || null,
      merged.taluka || null,
      merged.district || 'Dharashiv',
      merged.current_city || null,
      merged.profile_type || 'general',
      merged.profession || null,
      merged.company_name || null,
      merged.business_category || null,
      merged.business_type || null,
      merged.business_description || null,
      merged.services_offered || null,
      JSON.stringify(merged.profile_details || {}),
      JSON.stringify(merged.networking_interests || []),
      merged.website_url || null,
      merged.linkedin_url || null,
      merged.is_profile_completed ? 1 : 0,
      now,
      user.id
    );

    return this.getProfileById(user.id);
  },

  async getConnectionSetsForUser(userId) {
    const db = getSqliteDb();
    const rows = db
      .prepare('SELECT * FROM connections WHERE requester_id = ? OR recipient_id = ?')
      .all(userId, userId);

    const acceptedSet = new Set();
    const blockedSet = new Set();
    const connectionByOther = new Map();

    for (const c of rows) {
      const otherId = c.requester_id === userId ? c.recipient_id : c.requester_id;
      connectionByOther.set(otherId, c);
      if (c.status === 'accepted') acceptedSet.add(otherId);
      if (c.status === 'blocked') blockedSet.add(otherId);
    }

    return { acceptedSet, blockedSet, connectionByOther };
  },

  async getProfileForViewer({ targetId, viewerId, isAdmin = false }) {
    const profile = await this.getProfileById(targetId);
    if (!profile) return null;

    const db = getSqliteDb();
    const conn = db
      .prepare(
        'SELECT * FROM connections WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?) LIMIT 1'
      )
      .get(viewerId, targetId, targetId, viewerId);

    const isBlocked = conn?.status === 'blocked';
    const isBlockedByMe = isBlocked && conn.requester_id === viewerId;
    const isBlockedMe = isBlocked && conn.requester_id === targetId;

    if (isBlockedMe && !isAdmin) {
      return null;
    }

    const acceptedSet = new Set(conn?.status === 'accepted' ? [targetId] : []);
    return {
      profile: sanitizeProfileForViewer(profile, viewerId, isAdmin, acceptedSet),
      connection: conn || null,
      isBlockedByMe
    };
  },

  async listProfiles({ q, taluka, category, profession, profileType, excludeUserId, viewerId, isAdmin = false, limit = 100 }) {
    const db = getSqliteDb();
    let sql = 'SELECT * FROM profiles WHERE is_active = 1';
    const params = [];

    if (excludeUserId) {
      sql += ' AND id != ?';
      params.push(excludeUserId);
    }
    if (taluka) {
      sql += ' AND (lower(location) LIKE lower(?) OR lower(taluka) LIKE lower(?))';
      params.push(`%${taluka}%`, `%${taluka}%`);
    }
    if (category) {
      sql += ' AND business_category = ?';
      params.push(category);
    }
    if (profession) {
      sql += ' AND profession = ?';
      params.push(profession);
    }
    if (profileType) {
      sql += ' AND profile_type = ?';
      params.push(profileType);
    }
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    let list = db.prepare(sql).all(...params).map(normalizeProfile);

    if (viewerId) {
      const { acceptedSet, blockedSet, connectionByOther } = await this.getConnectionSetsForUser(viewerId);
      list = list
        .filter((m) => !blockedSet.has(m.id))
        .map((m) => {
          const conn = connectionByOther.get(m.id) || null;
          let relationship = 'none';
          if (conn) {
            if (conn.status === 'accepted') relationship = 'accepted';
            else if (conn.status === 'pending') {
              relationship = conn.requester_id === viewerId ? 'pending_sent' : 'pending_received';
            } else {
              relationship = conn.status;
            }
          }
          return {
            ...sanitizeProfileForViewer(m, viewerId, isAdmin, acceptedSet),
            connection: conn,
            relationship_status: relationship
          };
        });
    }

    if (q && q.trim()) {
      const search = q.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.full_name?.toLowerCase().includes(search) ||
          m.company_name?.toLowerCase().includes(search) ||
          m.profession?.toLowerCase().includes(search) ||
          m.services_offered?.toLowerCase().includes(search) ||
          m.business_description?.toLowerCase().includes(search) ||
          m.business_category?.toLowerCase().includes(search) ||
          m.native_village?.toLowerCase().includes(search) ||
          m.taluka?.toLowerCase().includes(search) ||
          m.current_city?.toLowerCase().includes(search)
      );
    }
    return list;
  },

  // ---------------- Posts ----------------
  async listPosts({ category, limit = 50, currentUserId }) {
    const db = getSqliteDb();
    let sql = 'SELECT * FROM posts';
    const params = [];
    if (category && category !== 'All') {
      sql += ' WHERE category = ?';
      params.push(category);
    }
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    const posts = db.prepare(sql).all(...params).map(normalizePost);
    return Promise.all(
      posts.map(async (p) => {
        const authorRow = db
          .prepare('SELECT id, full_name, avatar_url, taluka, profession, role FROM profiles WHERE id = ?')
          .get(p.author_id);
        const mediaRows = db
          .prepare('SELECT id, media_url, storage_path FROM post_media WHERE post_id = ?')
          .all(p.id);
        const liked = db
          .prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?')
          .get(p.id, currentUserId);
        return {
          ...p,
          author: authorRow || null,
          post_media: mediaRows,
          media_url: mediaRows[0]?.media_url || null,
          is_liked: Boolean(liked)
        };
      })
    );
  },

  async createPost({ authorId, content, category = 'General', mediaUrl, storagePath }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    db.prepare(
      'INSERT INTO posts (id, author_id, content, category, likes_count, comments_count, is_pinned, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)'
    ).run(id, authorId, content, category, now, now);

    const mediaRows = [];
    if (mediaUrl) {
      const mediaId = uid();
      db.prepare(
        'INSERT INTO post_media (id, post_id, media_url, storage_path, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(mediaId, id, mediaUrl, storagePath || mediaUrl, now);
      mediaRows.push({ id: mediaId, post_id: id, media_url: mediaUrl, storage_path: storagePath || mediaUrl });
    }

    const post = normalizePost(db.prepare('SELECT * FROM posts WHERE id = ?').get(id));
    return {
      ...post,
      post_media: mediaRows,
      media_url: mediaRows[0]?.media_url || null
    };
  },

  async deletePost({ postId, userId, isAdmin }) {
    const db = getSqliteDb();
    const post = db.prepare('SELECT id, author_id FROM posts WHERE id = ?').get(postId);
    if (!post) throw Object.assign(new Error('Post not found.'), { status: 404 });
    if (post.author_id !== userId && !isAdmin) {
      throw Object.assign(new Error('You are not allowed to delete this post.'), { status: 403 });
    }
    db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
  },

  async toggleLike({ postId, userId }) {
    const db = getSqliteDb();
    const existing = db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(postId, userId);
    let liked = false;
    if (existing) {
      db.prepare('DELETE FROM likes WHERE id = ?').run(existing.id);
      liked = false;
    } else {
      db.prepare('INSERT INTO likes (id, post_id, user_id, created_at) VALUES (?, ?, ?, ?)').run(
        uid(),
        postId,
        userId,
        nowIso()
      );
      liked = true;
    }
    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM likes WHERE post_id = ?').get(postId);
    db.prepare('UPDATE posts SET likes_count = ? WHERE id = ?').run(cnt, postId);
    return { liked, likes_count: cnt };
  },

  async listComments(postId) {
    const db = getSqliteDb();
    const rows = db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at ASC').all(postId);
    return rows.map((c) => {
      const author = db.prepare('SELECT id, full_name, username, avatar_url FROM profiles WHERE id = ?').get(c.author_id);
      return { ...c, author: author || null };
    });
  },

  async addComment({ postId, authorId, content }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    db.prepare(
      'INSERT INTO comments (id, post_id, author_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, postId, authorId, content, now, now);

    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM comments WHERE post_id = ?').get(postId);
    db.prepare('UPDATE posts SET comments_count = ? WHERE id = ?').run(cnt, postId);

    const row = db.prepare('SELECT * FROM comments WHERE id = ?').get(id);
    const author = db.prepare('SELECT id, full_name, username, avatar_url FROM profiles WHERE id = ?').get(authorId);
    return { comment: { ...row, author: author || null }, comments_count: cnt };
  },

  async notifyMentionedUsers({ actorId, actorName, content, contextLabel = 'post' }) {
    const matches = [...new Set([...String(content || '').matchAll(/@([a-zA-Z0-9_]+)/g)].map((m) => m[1].toLowerCase()))];
    if (matches.length === 0) return;

    const db = getSqliteDb();
    const now = nowIso();
    for (const handle of matches) {
      const target = db.prepare('SELECT id FROM profiles WHERE lower(username) = ? AND id != ?').get(handle, actorId);
      if (!target) continue;
      db.prepare(
        'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
      ).run(
        uid(),
        target.id,
        actorId,
        'post_comment',
        `${actorName || 'A member'} tagged you in a ${contextLabel}`,
        String(content).slice(0, 80),
        '/feed',
        now
      );
    }
  },

  // ---------------- Connections ----------------
  async listConnections(userId, isAdmin = false) {
    const db = getSqliteDb();
    const rows = db
      .prepare('SELECT * FROM connections WHERE requester_id = ? OR recipient_id = ? ORDER BY created_at DESC')
      .all(userId, userId);

    const acceptedSet = new Set();
    for (const c of rows) {
      if (c.status === 'accepted') {
        acceptedSet.add(c.requester_id === userId ? c.recipient_id : c.requester_id);
      }
    }

    return rows.map((c) => {
      const reqProfile = normalizeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(c.requester_id));
      const recProfile = normalizeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(c.recipient_id));
      return {
        ...c,
        requester: sanitizeProfileForViewer(reqProfile, userId, isAdmin, acceptedSet),
        recipient: sanitizeProfileForViewer(recProfile, userId, isAdmin, acceptedSet)
      };
    });
  },

  async createConnection({ requesterId, recipientId, senderName }) {
    const db = getSqliteDb();
    const existing = db
      .prepare(
        'SELECT * FROM connections WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)'
      )
      .get(requesterId, recipientId, recipientId, requesterId);
    if (existing) {
      if (existing.status === 'blocked') {
        throw Object.assign(new Error('Cannot connect with a blocked user.'), { status: 403 });
      }
      return existing;
    }

    const id = uid();
    const now = nowIso();
    db.prepare(
      "INSERT INTO connections (id, requester_id, recipient_id, status, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, ?)"
    ).run(id, requesterId, recipientId, now, now);

    db.prepare(
      'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(
      uid(),
      recipientId,
      requesterId,
      'connection_request',
      'New Connection Request',
      `${senderName || 'A member'} sent you a networking connection request.`,
      '/network',
      now
    );

    return db.prepare('SELECT * FROM connections WHERE id = ?').get(id);
  },

  async updateConnection({ connId, userId, status, actorName }) {
    const db = getSqliteDb();
    const existing = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
    if (!existing) throw Object.assign(new Error('Connection not found.'), { status: 404 });
    if (existing.requester_id !== userId && existing.recipient_id !== userId) {
      throw Object.assign(new Error('Forbidden.'), { status: 403 });
    }
    if (existing.status === 'blocked') {
      throw Object.assign(new Error('Blocked connection must be unblocked first.'), { status: 403 });
    }

    const now = nowIso();
    if (status === 'blocked') {
      const otherId = existing.requester_id === userId ? existing.recipient_id : existing.requester_id;
      return this.blockUser({ blockerId: userId, targetUserId: otherId });
    }

    db.prepare('UPDATE connections SET status = ?, updated_at = ? WHERE id = ?').run(status, now, connId);

    if (status === 'accepted') {
      db.prepare(
        'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
      ).run(
        uid(),
        existing.requester_id,
        userId,
        'connection_accepted',
        'Connection Request Accepted',
        `${actorName || 'A member'} accepted your connection request. You can now chat and view contact details!`,
        `/messages?with=${userId}`,
        now
      );
    }

    return db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
  },

  async deleteConnection({ connId, userId }) {
    const db = getSqliteDb();
    const existing = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId);
    if (!existing) throw Object.assign(new Error('Connection not found.'), { status: 404 });
    if (existing.requester_id !== userId && existing.recipient_id !== userId) {
      throw Object.assign(new Error('Forbidden.'), { status: 403 });
    }
    if (existing.status === 'blocked' && existing.requester_id !== userId) {
      throw Object.assign(new Error('Only the user who placed a block can remove it.'), { status: 403 });
    }
    db.prepare('DELETE FROM connections WHERE id = ?').run(connId);
  },

  async listBlockedUsers(userId) {
    const db = getSqliteDb();
    const rows = db
      .prepare("SELECT * FROM connections WHERE requester_id = ? AND status = 'blocked' ORDER BY updated_at DESC")
      .all(userId);
    const emptySet = new Set();
    return rows
      .map((r) => {
        const target = normalizeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(r.recipient_id));
        if (!target) return null;
        return {
          id: r.id,
          blocked_at: r.updated_at || r.created_at,
          user: sanitizeProfileForViewer(target, userId, false, emptySet)
        };
      })
      .filter(Boolean);
  },

  async blockUser({ blockerId, targetUserId }) {
    const db = getSqliteDb();
    const existing = db
      .prepare(
        'SELECT * FROM connections WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)'
      )
      .get(blockerId, targetUserId, targetUserId, blockerId);
    const now = nowIso();
    if (existing) {
      if (existing.status === 'blocked' && existing.requester_id === targetUserId) {
        throw Object.assign(new Error('Action not permitted on this connection.'), { status: 403 });
      }
      db.prepare(
        "UPDATE connections SET requester_id = ?, recipient_id = ?, status = 'blocked', updated_at = ? WHERE id = ?"
      ).run(blockerId, targetUserId, now, existing.id);
      return db.prepare('SELECT * FROM connections WHERE id = ?').get(existing.id);
    }

    const id = uid();
    db.prepare(
      "INSERT INTO connections (id, requester_id, recipient_id, status, created_at, updated_at) VALUES (?, ?, ?, 'blocked', ?, ?)"
    ).run(id, blockerId, targetUserId, now, now);
    return db.prepare('SELECT * FROM connections WHERE id = ?').get(id);
  },

  async unblockUser({ blockerId, targetUserId }) {
    const db = getSqliteDb();
    const existing = db
      .prepare("SELECT * FROM connections WHERE requester_id = ? AND recipient_id = ? AND status = 'blocked'")
      .get(blockerId, targetUserId);
    if (!existing) throw Object.assign(new Error('Blocked user record not found.'), { status: 404 });
    db.prepare('DELETE FROM connections WHERE id = ?').run(existing.id);
  },

  async isBlockedPair(userA, userB) {
    const db = getSqliteDb();
    const row = db
      .prepare(
        "SELECT 1 FROM connections WHERE status = 'blocked' AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)) LIMIT 1"
      )
      .get(userA, userB, userB, userA);
    return Boolean(row);
  },

  // ---------------- Direct Messaging ----------------
  async listConversations(userId) {
    const db = getSqliteDb();
    const convs = db
      .prepare(`
        SELECT c.* FROM conversations c
        JOIN conversation_participants cp ON cp.conversation_id = c.id
        WHERE cp.user_id = ?
        ORDER BY c.updated_at DESC
      `)
      .all(userId);

    return convs.map((c) => {
      const otherPart = db
        .prepare(`
          SELECT p.id, p.full_name, p.avatar_url, p.profession, p.taluka, p.company_name
          FROM conversation_participants cp
          JOIN profiles p ON p.id = cp.user_id
          WHERE cp.conversation_id = ? AND cp.user_id != ?
          LIMIT 1
        `)
        .get(c.id, userId);

      const lastMsg = db
        .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(c.id);

      return {
        ...c,
        otherUser: otherPart || null,
        lastMessage: normalizeMsg(lastMsg)
      };
    });
  },

  async findOrCreateConversation({ userId, recipientId }) {
    const db = getSqliteDb();
    if (await this.isBlockedPair(userId, recipientId)) {
      throw Object.assign(new Error('Messaging is unavailable because a block exists between these accounts.'), { status: 403 });
    }
    const targetUser = db
      .prepare('SELECT id, full_name, avatar_url, profession, taluka, company_name FROM profiles WHERE id = ?')
      .get(recipientId);
    if (!targetUser) throw Object.assign(new Error('Recipient profile not found.'), { status: 404 });

    const existing = db
      .prepare(`
        SELECT c.* FROM conversations c
        JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
        JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
        LIMIT 1
      `)
      .get(userId, recipientId);

    if (existing) {
      return { conversation: { ...existing, otherUser: targetUser }, created: false };
    }

    const id = uid();
    const now = nowIso();
    db.prepare('INSERT INTO conversations (id, created_at, updated_at) VALUES (?, ?, ?)').run(id, now, now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)').run(
      id,
      userId,
      now
    );
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)').run(
      id,
      recipientId,
      now
    );

    const createdConv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
    return { conversation: { ...createdConv, otherUser: targetUser }, created: true };
  },

  async getConversationMessages({ conversationId, userId }) {
    const db = getSqliteDb();
    const isPart = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(conversationId, userId);
    if (!isPart) throw Object.assign(new Error('You do not have access to this conversation.'), { status: 403 });

    const messages = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(conversationId)
      .map(normalizeMsg);

    const otherUser = db
      .prepare(`
        SELECT p.id, p.full_name, p.avatar_url, p.profession, p.taluka, p.company_name
        FROM conversation_participants cp
        JOIN profiles p ON p.id = cp.user_id
        WHERE cp.conversation_id = ? AND cp.user_id != ?
        LIMIT 1
      `)
      .get(conversationId, userId);

    return { messages, otherUser: otherUser || null };
  },

  async sendMessage({ conversationId, senderId, senderName, content = '', attachmentUrl = null, attachmentType = null, attachmentName = null }) {
    const db = getSqliteDb();
    const isPart = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(conversationId, senderId);
    if (!isPart) throw Object.assign(new Error('You are not a participant in this conversation.'), { status: 403 });

    const others = db
      .prepare('SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id != ?')
      .all(conversationId, senderId);

    for (const o of others) {
      if (await this.isBlockedPair(senderId, o.user_id)) {
        throw Object.assign(new Error('Messaging is blocked with this recipient.'), { status: 403 });
      }
    }

    const id = uid();
    const now = nowIso();
    db.prepare(
      'INSERT INTO messages (id, conversation_id, sender_id, content, attachment_url, attachment_type, attachment_name, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(id, conversationId, senderId, content, attachmentUrl, attachmentType, attachmentName, now);
    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);

    const notifPreview = content
      ? content.slice(0, 80)
      : attachmentType === 'pdf'
        ? `Sent a PDF: ${attachmentName || 'document.pdf'}`
        : 'Sent a photo';

    for (const o of others) {
      db.prepare(
        'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
      ).run(
        uid(),
        o.user_id,
        senderId,
        'message_received',
        `New message from ${senderName || 'Member'}`,
        notifPreview,
        `/messages?with=${senderId}`,
        now
      );
    }

    return normalizeMsg(db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
  },

  async deleteMessage({ messageId, userId }) {
    const db = getSqliteDb();
    const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!msg) throw Object.assign(new Error('Message not found.'), { status: 404 });
    if (msg.sender_id !== userId) {
      throw Object.assign(new Error('You can only delete your own messages.'), { status: 403 });
    }
    db.prepare('DELETE FROM messages WHERE id = ?').run(messageId);
  },

  async deleteConversation({ conversationId, userId }) {
    const db = getSqliteDb();
    const isPart = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(conversationId, userId);
    if (!isPart) throw Object.assign(new Error('You do not have access to this conversation.'), { status: 403 });
    db.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId);
  },

  // ---------------- Jobs & Applications ----------------
  async listJobs({ q, taluka, jobType, category, limit = 50, currentUserId }) {
    const db = getSqliteDb();
    let sql = "SELECT * FROM jobs WHERE status = 'active'";
    const params = [];
    if (taluka) {
      sql += ' AND (lower(location) LIKE lower(?) OR lower(taluka) LIKE lower(?))';
      params.push(`%${taluka}%`, `%${taluka}%`);
    }
    if (jobType) {
      sql += ' AND job_type = ?';
      params.push(jobType);
    }
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    let jobs = db.prepare(sql).all(...params);
    if (q && q.trim()) {
      const search = q.toLowerCase().trim();
      jobs = jobs.filter(
        (j) =>
          j.title?.toLowerCase().includes(search) ||
          j.company_name?.toLowerCase().includes(search) ||
          j.requirements?.toLowerCase().includes(search) ||
          j.description?.toLowerCase().includes(search)
      );
    }

    return jobs.map((j) => {
      const poster = db
        .prepare('SELECT id, full_name, avatar_url, company_name, taluka FROM profiles WHERE id = ?')
        .get(j.poster_id);
      const myApp = db
        .prepare('SELECT status FROM job_applications WHERE job_id = ? AND applicant_id = ?')
        .get(j.id, currentUserId);
      const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM job_applications WHERE job_id = ?').get(j.id);
      return {
        ...j,
        poster: poster || null,
        applications_count: cnt,
        has_applied: Boolean(myApp),
        my_application_status: myApp?.status || null
      };
    });
  },

  async getJobById({ jobId, currentUserId }) {
    const db = getSqliteDb();
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
    if (!job) return null;
    const poster = db
      .prepare('SELECT id, full_name, avatar_url, company_name, taluka FROM profiles WHERE id = ?')
      .get(job.poster_id);
    const myApp = db
      .prepare('SELECT * FROM job_applications WHERE job_id = ? AND applicant_id = ?')
      .get(job.id, currentUserId);
    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM job_applications WHERE job_id = ?').get(job.id);
    return {
      ...job,
      poster: poster || null,
      applications_count: cnt,
      has_applied: Boolean(myApp),
      my_application: myApp || null
    };
  },

  async createJob({ posterId, jobData }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    db.prepare(`
      INSERT INTO jobs (id, poster_id, title, company_name, taluka, location, job_type, category, description, requirements, salary_range, status, applications_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)
    `).run(
      id,
      posterId,
      jobData.title,
      jobData.company_name,
      jobData.taluka,
      jobData.location,
      jobData.job_type,
      jobData.category,
      jobData.description,
      jobData.requirements,
      jobData.salary_range || null,
      now,
      now
    );
    return db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  },

  async deleteJob({ jobId, userId, isAdmin }) {
    const db = getSqliteDb();
    const job = db.prepare('SELECT id, poster_id FROM jobs WHERE id = ?').get(jobId);
    if (!job) throw Object.assign(new Error('Job not found.'), { status: 404 });
    if (job.poster_id !== userId && !isAdmin) throw Object.assign(new Error('Forbidden.'), { status: 403 });
    db.prepare('DELETE FROM jobs WHERE id = ?').run(jobId);
  },

  async applyToJob({ jobId, applicantId, applicantName, resumeStoragePath, resumeFilename, coverLetter }) {
    const db = getSqliteDb();
    const job = db.prepare('SELECT id, title, poster_id FROM jobs WHERE id = ?').get(jobId);
    if (!job) throw Object.assign(new Error('Job listing not found.'), { status: 404 });
    if (job.poster_id === applicantId) {
      throw Object.assign(new Error('You cannot apply to your own job listing.'), { status: 400 });
    }

    const existing = db
      .prepare('SELECT id FROM job_applications WHERE job_id = ? AND applicant_id = ?')
      .get(jobId, applicantId);
    if (existing) throw Object.assign(new Error('You have already applied for this job.'), { status: 409 });

    const id = uid();
    const now = nowIso();
    db.prepare(`
      INSERT INTO job_applications (id, job_id, applicant_id, resume_storage_path, resume_filename, cover_letter, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
    `).run(id, jobId, applicantId, resumeStoragePath, resumeFilename, coverLetter || null, now, now);

    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM job_applications WHERE job_id = ?').get(jobId);
    db.prepare('UPDATE jobs SET applications_count = ? WHERE id = ?').run(cnt, jobId);

    db.prepare(
      'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(
      uid(),
      job.poster_id,
      applicantId,
      'job_update',
      'New Job Application Received',
      `${applicantName || 'A candidate'} applied for "${job.title}".`,
      '/applications?tab=received',
      now
    );

    return db.prepare('SELECT * FROM job_applications WHERE id = ?').get(id);
  },

  async listMyApplications(applicantId) {
    const db = getSqliteDb();
    const rows = db
      .prepare('SELECT * FROM job_applications WHERE applicant_id = ? ORDER BY created_at DESC')
      .all(applicantId);
    return rows.map((a) => ({
      ...a,
      job: db.prepare('SELECT id, title, company_name, taluka, location, job_type, status FROM jobs WHERE id = ?').get(a.job_id) || null
    }));
  },

  async listReceivedApplications({ posterId, jobId }) {
    const db = getSqliteDb();
    let sql = `
      SELECT ja.*
      FROM job_applications ja
      JOIN jobs j ON j.id = ja.job_id
      WHERE j.poster_id = ?
    `;
    const params = [posterId];
    if (jobId) {
      sql += ' AND ja.job_id = ?';
      params.push(jobId);
    }
    sql += ' ORDER BY ja.created_at DESC';

    const rows = db.prepare(sql).all(...params);
    return rows.map((a) => ({
      ...a,
      job: db.prepare('SELECT id, title, company_name, taluka, poster_id FROM jobs WHERE id = ?').get(a.job_id) || null,
      applicant: db
        .prepare('SELECT id, full_name, email, avatar_url, profession, taluka, company_name FROM profiles WHERE id = ?')
        .get(a.applicant_id) || null
    }));
  },

  async updateApplicationStatus({ applicationId, userId, isAdmin, status }) {
    const db = getSqliteDb();
    const app = db.prepare('SELECT * FROM job_applications WHERE id = ?').get(applicationId);
    if (!app) throw Object.assign(new Error('Application not found.'), { status: 404 });

    const job = db.prepare('SELECT id, title, poster_id FROM jobs WHERE id = ?').get(app.job_id);
    if (job?.poster_id !== userId && !isAdmin) {
      throw Object.assign(new Error('Only the employer or an admin can update application status.'), { status: 403 });
    }

    const now = nowIso();
    db.prepare('UPDATE job_applications SET status = ?, updated_at = ? WHERE id = ?').run(status, now, applicationId);

    db.prepare(
      'INSERT INTO notifications (id, recipient_id, actor_id, type, title, message, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    ).run(
      uid(),
      app.applicant_id,
      userId,
      'job_update',
      'Application Status Updated',
      `Your application for "${job?.title || 'Job'}" is now ${status.replace('_', ' ').toUpperCase()}.`,
      '/applications',
      now
    );

    return db.prepare('SELECT * FROM job_applications WHERE id = ?').get(applicationId);
  },

  async canDownloadResume({ applicationId, storagePath, userId, isAdmin }) {
    if (isAdmin) return true;
    const db = getSqliteDb();
    if (applicationId) {
      const row = db
        .prepare(`
          SELECT ja.applicant_id, j.poster_id
          FROM job_applications ja
          JOIN jobs j ON j.id = ja.job_id
          WHERE ja.id = ?
        `)
        .get(applicationId);
      if (row && (row.applicant_id === userId || row.poster_id === userId)) return true;
    } else if (storagePath?.startsWith(`${userId}/`)) {
      return true;
    }
    return false;
  },

  // ---------------- Events ----------------
  async listEvents({ limit = 50, currentUserId }) {
    const db = getSqliteDb();
    const events = db.prepare('SELECT * FROM events ORDER BY event_date ASC LIMIT ?').all(limit);
    return events.map((e) => {
      const organizer = db.prepare('SELECT id, full_name, avatar_url FROM profiles WHERE id = ?').get(e.organizer_id);
      const reg = db
        .prepare('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?')
        .get(e.id, currentUserId);
      return { ...e, organizer: organizer || null, is_registered: Boolean(reg) };
    });
  },

  async listEventRegistrations(eventId) {
    const db = getSqliteDb();
    const rows = db
      .prepare('SELECT * FROM event_registrations WHERE event_id = ? ORDER BY registered_at DESC')
      .all(eventId);
    const registrations = rows.map((r) => ({
      ...r,
      user:
        db
          .prepare('SELECT id, full_name, email, phone_number, taluka, profile_type FROM profiles WHERE id = ?')
          .get(r.user_id) || null
    }));
    return { count: registrations.length, registrations };
  },

  async createEvent({ organizerId, eventData }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    db.prepare(`
      INSERT INTO events (id, organizer_id, title, description, event_date, venue, taluka, category, capacity, event_cost, attendees_count, status, banner_url, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'upcoming', ?, ?, ?)
    `).run(
      id,
      organizerId,
      eventData.title,
      eventData.description,
      eventData.event_date,
      eventData.venue,
      eventData.taluka,
      eventData.category,
      eventData.capacity || 100,
      eventData.event_cost || 'Free',
      eventData.banner_url || null,
      now,
      now
    );
    return db.prepare('SELECT * FROM events WHERE id = ?').get(id);
  },

  async registerForEvent({ eventId, userId }) {
    const db = getSqliteDb();
    const existing = db
      .prepare('SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ?')
      .get(eventId, userId);
    if (existing) {
      return { registered: true, alreadyRegistered: true };
    }
    const ev = db.prepare('SELECT capacity, attendees_count FROM events WHERE id = ?').get(eventId);
    if (!ev) throw Object.assign(new Error('Event not found.'), { status: 404 });
    if (ev.capacity && ev.attendees_count >= ev.capacity) {
      throw Object.assign(new Error('Event registration is full.'), { status: 400 });
    }
    db.prepare(
      "INSERT INTO event_registrations (id, event_id, user_id, status, created_at) VALUES (?, ?, ?, 'registered', ?)"
    ).run(uid(), eventId, userId, nowIso());
    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM event_registrations WHERE event_id = ?').get(eventId);
    db.prepare('UPDATE events SET attendees_count = ? WHERE id = ?').run(cnt, eventId);
    return { registered: true, attendees_count: cnt };
  },

  async unregisterForEvent({ eventId, userId }) {
    const db = getSqliteDb();
    db.prepare('DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?').run(eventId, userId);
    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM event_registrations WHERE event_id = ?').get(eventId);
    db.prepare('UPDATE events SET attendees_count = ? WHERE id = ?').run(cnt, eventId);
    return { registered: false, attendees_count: cnt };
  },

  async deleteEvent(eventId) {
    const db = getSqliteDb();
    db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
  },

  // ---------------- Announcements ----------------
  async listAnnouncements({ includeAll, isAdmin, userId, limit = 50 }) {
    const db = getSqliteDb();
    let sql = 'SELECT * FROM announcements';
    const params = [];
    if (!(includeAll && isAdmin)) {
      sql += " WHERE status = 'approved' OR author_id = ?";
      params.push(userId);
    }
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    return db
      .prepare(sql)
      .all(...params)
      .map((a) => ({
        ...normalizeAnn(a),
        author: db.prepare('SELECT id, full_name, avatar_url FROM profiles WHERE id = ?').get(a.author_id) || null
      }));
  },

  async createAnnouncement({ authorId, isAdmin, title, content, priority = 'normal', mediaUrl = null }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    const status = isAdmin ? 'approved' : 'pending';
    db.prepare(
      'INSERT INTO announcements (id, author_id, title, content, priority, status, media_url, is_official, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, authorId, title, content, priority, status, mediaUrl, isAdmin ? 1 : 0, now, now);
    return normalizeAnn(db.prepare('SELECT * FROM announcements WHERE id = ?').get(id));
  },

  async approveAnnouncement(id) {
    const db = getSqliteDb();
    db.prepare("UPDATE announcements SET status = 'approved', updated_at = ? WHERE id = ?").run(nowIso(), id);
    return normalizeAnn(db.prepare('SELECT * FROM announcements WHERE id = ?').get(id));
  },

  async deleteAnnouncement({ id, userId, isAdmin }) {
    const db = getSqliteDb();
    const ann = db.prepare('SELECT id, author_id FROM announcements WHERE id = ?').get(id);
    if (!ann) throw Object.assign(new Error('Announcement not found.'), { status: 404 });
    if (ann.author_id !== userId && !isAdmin) throw Object.assign(new Error('Forbidden.'), { status: 403 });
    db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
  },

  // ---------------- Notifications ----------------
  async listNotifications(userId) {
    const db = getSqliteDb();
    const rows = db
      .prepare('SELECT * FROM notifications WHERE recipient_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(userId)
      .map((n) => ({
        ...normalizeNotif(n),
        actor: n.actor_id
          ? db.prepare('SELECT id, full_name, avatar_url FROM profiles WHERE id = ?').get(n.actor_id)
          : null
      }));
    return {
      notifications: rows,
      unreadCount: rows.filter((n) => !n.is_read).length
    };
  },

  async markAllNotificationsRead(userId) {
    const db = getSqliteDb();
    db.prepare('UPDATE notifications SET is_read = 1 WHERE recipient_id = ? AND is_read = 0').run(userId);
  },

  async markNotificationRead({ id, userId }) {
    const db = getSqliteDb();
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ?').run(id, userId);
  },

  // ---------------- Reports & Admin ----------------
  async createReport({ reporterId, targetType, targetId, reason, details }) {
    const db = getSqliteDb();
    const id = uid();
    const now = nowIso();
    db.prepare(
      "INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)"
    ).run(id, reporterId, targetType, targetId, reason, details || null, now, now);
    return db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
  },

  async getAdminStats() {
    const db = getSqliteDb();
    return {
      membersCount: db.prepare('SELECT COUNT(*) AS cnt FROM profiles').get().cnt,
      activeJobsCount: db.prepare("SELECT COUNT(*) AS cnt FROM jobs WHERE status = 'active'").get().cnt,
      postsCount: db.prepare('SELECT COUNT(*) AS cnt FROM posts').get().cnt,
      pendingReportsCount: db.prepare("SELECT COUNT(*) AS cnt FROM reports WHERE status = 'pending'").get().cnt
    };
  },

  async listAdminMembers(q) {
    const db = getSqliteDb();
    let list = db.prepare('SELECT * FROM profiles ORDER BY created_at DESC').all().map(normalizeProfile);
    if (q && q.trim()) {
      const search = q.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.full_name?.toLowerCase().includes(search) ||
          m.email?.toLowerCase().includes(search) ||
          m.native_village?.toLowerCase().includes(search) ||
          m.taluka?.toLowerCase().includes(search)
      );
    }
    return list;
  },

  async updateMemberStatus({ memberId, adminId, isActive }) {
    if (memberId === adminId && !isActive) {
      throw Object.assign(new Error('You cannot deactivate your own admin account.'), { status: 400 });
    }
    const db = getSqliteDb();
    db.prepare('UPDATE profiles SET is_active = ?, updated_at = ? WHERE id = ?').run(
      isActive ? 1 : 0,
      nowIso(),
      memberId
    );
    return this.getProfileById(memberId);
  },

  async listAdminReports(status = 'pending') {
    const db = getSqliteDb();
    let sql = 'SELECT * FROM reports';
    const params = [];
    if (status && status !== 'all') {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY created_at DESC';

    const reports = db.prepare(sql).all(...params);
    return reports.map((r) => {
      const reporter = db
        .prepare('SELECT id, full_name, email, avatar_url, taluka FROM profiles WHERE id = ?')
        .get(r.reporter_id);

      let target = null;
      if (r.target_type === 'post') {
        const post = db.prepare('SELECT id, content, category, created_at, author_id FROM posts WHERE id = ?').get(r.target_id);
        if (post) {
          target = {
            ...post,
            author: db.prepare('SELECT id, full_name, email, taluka FROM profiles WHERE id = ?').get(post.author_id) || null,
            post_media: db.prepare('SELECT media_url FROM post_media WHERE post_id = ?').all(post.id)
          };
        }
      } else if (r.target_type === 'comment') {
        const c = db.prepare('SELECT id, content, post_id, created_at, author_id FROM comments WHERE id = ?').get(r.target_id);
        if (c) {
          target = {
            ...c,
            author: db.prepare('SELECT id, full_name, email FROM profiles WHERE id = ?').get(c.author_id) || null
          };
        }
      } else if (r.target_type === 'job') {
        const j = db.prepare('SELECT id, title, company_name, description, poster_id FROM jobs WHERE id = ?').get(r.target_id);
        if (j) {
          target = {
            ...j,
            poster: db.prepare('SELECT id, full_name FROM profiles WHERE id = ?').get(j.poster_id) || null
          };
        }
      } else if (r.target_type === 'member') {
        target = db.prepare('SELECT id, full_name, email, taluka, profession FROM profiles WHERE id = ?').get(r.target_id) || null;
      }

      return { ...r, reporter: reporter || null, target };
    });
  },

  async resolveReport({ reportId, adminId }) {
    const db = getSqliteDb();
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
    if (!report) throw Object.assign(new Error('Report not found.'), { status: 404 });

    if (report.target_type === 'post') db.prepare('DELETE FROM posts WHERE id = ?').run(report.target_id);
    else if (report.target_type === 'comment') db.prepare('DELETE FROM comments WHERE id = ?').run(report.target_id);
    else if (report.target_type === 'job') db.prepare('DELETE FROM jobs WHERE id = ?').run(report.target_id);
    else if (report.target_type === 'member') {
      db.prepare('UPDATE profiles SET is_active = 0 WHERE id = ?').run(report.target_id);
    }

    db.prepare(
      "UPDATE reports SET status = 'resolved', action_taken = 'Content Removed / Action Taken', resolved_by = ?, updated_at = ? WHERE id = ?"
    ).run(adminId, nowIso(), reportId);

    return db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
  },

  async dismissReport({ reportId, adminId }) {
    const db = getSqliteDb();
    db.prepare(
      "UPDATE reports SET status = 'dismissed', action_taken = 'Dismissed', resolved_by = ?, updated_at = ? WHERE id = ?"
    ).run(adminId, nowIso(), reportId);
    return db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
  },

  async listCategories() {
    const db = getSqliteDb();
    return db.prepare('SELECT * FROM categories ORDER BY name ASC').all();
  },

  async listSettings() {
    const db = getSqliteDb();
    return db
      .prepare('SELECT * FROM platform_settings')
      .all()
      .map((s) => ({
        ...s,
        value: (() => {
          try {
            return JSON.parse(s.value);
          } catch {
            return s.value;
          }
        })()
      }));
  },

  async upsertSetting({ key, value, description }) {
    const db = getSqliteDb();
    const now = nowIso();
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    db.prepare(`
      INSERT INTO platform_settings (key, value, description, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, description = excluded.description, updated_at = excluded.updated_at
    `).run(key, serialized, description || null, now);
    return { key, value, description: description || null, updated_at: now };
  }
};

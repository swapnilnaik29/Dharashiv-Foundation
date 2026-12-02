import { getDbClient } from '../config/supabase.js';

function unwrap(data, error, fallbackStatus = 400) {
  if (error) {
    throw Object.assign(new Error(error.message || 'Database request failed.'), {
      status: error.code === 'PGRST116' ? 404 : fallbackStatus
    });
  }
  return data;
}

function sanitizeProfileForViewer(profile, viewerId, isAdmin, acceptedSet) {
  if (!profile) return null;
  const canSeeContact = Boolean(
    isAdmin || profile.id === viewerId || (acceptedSet && acceptedSet.has(profile.id))
  );
  return {
    ...profile,
    profile_type: profile.profile_type || 'general',
    profile_details:
      profile.profile_details && typeof profile.profile_details === 'object' ? profile.profile_details : {},
    email: canSeeContact ? profile.email : null,
    phone_number: canSeeContact ? profile.phone_number : null,
    is_contact_visible: canSeeContact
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

export function createSupabaseStore(req) {
  const db = getDbClient(req);

  return {
    // ---------------- Profiles ----------------
    async getProfileById(id) {
      const { data, error } = await db.from('profiles').select('*').eq('id', id).maybeSingle();
      return unwrap(data, error);
    },

    async ensureProfile(user) {
      const existing = await this.getProfileById(user.id);
      if (existing) return existing;

      const meta = user.user_metadata || {};
      const fullName = meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : 'Member');
      const avatarUrl = meta.avatar_url || meta.picture || '';
      const username = generateDefaultUsername(user.email, user.id);

      const { data, error } = await db
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            username,
            full_name: fullName,
            avatar_url: avatarUrl,
            role: 'member',
            is_active: true,
            is_profile_completed: false
          },
          { onConflict: 'id' }
        )
        .select()
        .single();

      return unwrap(data, error);
    },

    async upsertOwnProfile(user, updates, existingProfile) {
      const resolvedUsername =
        updates.username ||
        existingProfile?.username ||
        generateDefaultUsername(user.email, user.id);

      const payload = {
        id: user.id,
        email: user.email,
        full_name: updates.full_name || existingProfile?.full_name || user.email?.split('@')[0] || 'Member',
        ...updates,
        username: resolvedUsername,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await db
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();

      if (error && (error.code === '23505' || String(error.message || '').toLowerCase().includes('username'))) {
        throw Object.assign(new Error('That username is already taken. Please choose another.'), { status: 409 });
      }
      return unwrap(data, error);
    },

    async getConnectionSetsForUser(userId) {
      const { data: rows, error } = await db
        .from('connections')
        .select('*')
        .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`);
      unwrap(rows, error);

      const acceptedSet = new Set();
      const blockedSet = new Set();
      const connectionByOther = new Map();

      for (const c of rows || []) {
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

      const { data: conn, error } = await db
        .from('connections')
        .select('*')
        .or(
          `and(requester_id.eq.${viewerId},recipient_id.eq.${targetId}),and(requester_id.eq.${targetId},recipient_id.eq.${viewerId})`
        )
        .maybeSingle();
      unwrap(conn, error);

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
      let query = db
        .from('profiles')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (excludeUserId) query = query.neq('id', excludeUserId);
      if (taluka) query = query.or(`location.ilike.%${taluka}%,taluka.ilike.%${taluka}%`);
      if (category) query = query.eq('business_category', category);
      if (profession) query = query.eq('profession', profession);
      if (profileType) query = query.eq('profile_type', profileType);

      const { data, error } = await query;
      let profiles = unwrap(data, error) || [];

      if (viewerId) {
        const { acceptedSet, blockedSet, connectionByOther } = await this.getConnectionSetsForUser(viewerId);
        profiles = profiles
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
        profiles = profiles.filter(
          (m) =>
            m.full_name?.toLowerCase().includes(search) ||
            m.username?.toLowerCase().includes(search) ||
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

      return profiles;
    },

    // ---------------- Posts ----------------
    async listPosts({ category, limit = 50, currentUserId }) {
      let query = db
        .from('posts')
        .select(`
          *,
          author:profiles!author_id(id, full_name, username, avatar_url, taluka, profession, role),
          post_media(id, media_url, storage_path)
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (category && category !== 'All') {
        query = query.eq('category', category);
      }

      const { data, error } = await query;
      const postList = unwrap(data, error) || [];
      const postIds = postList.map((p) => p.id);
      let likedSet = new Set();

      if (postIds.length > 0) {
        const { data: userLikes } = await db
          .from('likes')
          .select('post_id')
          .eq('user_id', currentUserId)
          .in('post_id', postIds);
        likedSet = new Set((userLikes || []).map((l) => l.post_id));
      }

      return postList.map((p) => ({
        ...p,
        media_url: p.post_media?.[0]?.media_url || null,
        is_liked: likedSet.has(p.id)
      }));
    },

    async createPost({ authorId, content, category = 'General', mediaUrl, storagePath }) {
      const { data: post, error: postErr } = await db
        .from('posts')
        .insert({ author_id: authorId, content, category })
        .select()
        .single();

      unwrap(post, postErr);

      let mediaRecord = null;
      if (mediaUrl && post) {
        const { data: mediaData, error: mediaErr } = await db
          .from('post_media')
          .insert({
            post_id: post.id,
            media_url: mediaUrl,
            storage_path: storagePath || mediaUrl
          })
          .select()
          .single();

        if (mediaErr) {
          await db.from('posts').delete().eq('id', post.id);
          throw Object.assign(new Error(`Failed to attach media: ${mediaErr.message}`), { status: 400 });
        }
        mediaRecord = mediaData;
      }

      return {
        ...post,
        post_media: mediaRecord ? [mediaRecord] : [],
        media_url: mediaRecord?.media_url || null
      };
    },

    async deletePost({ postId, userId, isAdmin }) {
      const { data: post } = await db.from('posts').select('id, author_id').eq('id', postId).maybeSingle();
      if (!post) throw Object.assign(new Error('Post not found.'), { status: 404 });
      if (post.author_id !== userId && !isAdmin) {
        throw Object.assign(new Error('You are not allowed to delete this post.'), { status: 403 });
      }
      const { error } = await db.from('posts').delete().eq('id', postId);
      unwrap(true, error);
    },

    async toggleLike({ postId, userId }) {
      const { data: existing } = await db
        .from('likes')
        .select('id')
        .eq('post_id', postId)
        .eq('user_id', userId)
        .maybeSingle();

      let liked = false;
      if (existing) {
        const { error } = await db.from('likes').delete().eq('id', existing.id);
        unwrap(true, error);
      } else {
        const { error } = await db.from('likes').insert({ post_id: postId, user_id: userId });
        unwrap(true, error);
        liked = true;
      }

      const { count } = await db.from('likes').select('*', { count: 'exact', head: true }).eq('post_id', postId);
      const likesCount = count || 0;
      await db.from('posts').update({ likes_count: likesCount }).eq('id', postId);
      return { liked, likes_count: likesCount };
    },

    async listComments(postId) {
      const { data, error } = await db
        .from('comments')
        .select('*, author:profiles(id, full_name, username, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      return unwrap(data, error) || [];
    },

    async addComment({ postId, authorId, content }) {
      const { data: comment, error } = await db
        .from('comments')
        .insert({ post_id: postId, author_id: authorId, content })
        .select('*, author:profiles(id, full_name, username, avatar_url)')
        .single();
      unwrap(comment, error);

      const { count } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', postId);
      const commentsCount = count || 0;
      await db.from('posts').update({ comments_count: commentsCount }).eq('id', postId);
      return { comment, comments_count: commentsCount };
    },

    async notifyMentionedUsers({ actorId, actorName, content, contextLabel = 'post' }) {
      const matches = [...new Set([...String(content || '').matchAll(/@([a-zA-Z0-9_]+)/g)].map((m) => m[1].toLowerCase()))];
      if (matches.length === 0) return;

      const { data: targets } = await db
        .from('profiles')
        .select('id, username')
        .in('username', matches)
        .neq('id', actorId);

      for (const t of targets || []) {
        await db.from('notifications').insert({
          recipient_id: t.id,
          actor_id: actorId,
          type: 'post_comment',
          title: `${actorName || 'A member'} tagged you in a ${contextLabel}`,
          message: String(content).slice(0, 80),
          link_url: '/feed'
        });
      }
    },

    // ---------------- Connections ----------------
    async listConnections(userId, isAdmin = false) {
      const { data, error } = await db
        .from('connections')
        .select('*, requester:profiles!requester_id(*), recipient:profiles!recipient_id(*)')
        .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: false });
      const rows = unwrap(data, error) || [];
      const acceptedSet = new Set();
      for (const c of rows) {
        if (c.status === 'accepted') {
          acceptedSet.add(c.requester_id === userId ? c.recipient_id : c.requester_id);
        }
      }
      return rows.map((c) => ({
        ...c,
        requester: sanitizeProfileForViewer(c.requester, userId, isAdmin, acceptedSet),
        recipient: sanitizeProfileForViewer(c.recipient, userId, isAdmin, acceptedSet)
      }));
    },

    async createConnection({ requesterId, recipientId, senderName }) {
      const { data: existing } = await db
        .from('connections')
        .select('*')
        .or(
          `and(requester_id.eq.${requesterId},recipient_id.eq.${recipientId}),and(requester_id.eq.${recipientId},recipient_id.eq.${requesterId})`
        )
        .maybeSingle();

      if (existing) {
        if (existing.status === 'blocked') {
          throw Object.assign(new Error('Cannot connect with a blocked user.'), { status: 403 });
        }
        return existing;
      }

      const { data, error } = await db
        .from('connections')
        .insert({ requester_id: requesterId, recipient_id: recipientId, status: 'pending' })
        .select()
        .single();
      unwrap(data, error);

      await db.from('notifications').insert({
        recipient_id: recipientId,
        actor_id: requesterId,
        type: 'connection_request',
        title: 'New Connection Request',
        message: `${senderName || 'A member'} sent you a networking connection request.`,
        link_url: '/network'
      });

      return data;
    },

    async updateConnection({ connId, userId, status, actorName }) {
      const { data: existing } = await db.from('connections').select('*').eq('id', connId).maybeSingle();
      if (!existing) throw Object.assign(new Error('Connection not found.'), { status: 404 });
      if (existing.requester_id !== userId && existing.recipient_id !== userId) {
        throw Object.assign(new Error('Forbidden.'), { status: 403 });
      }
      if (existing.status === 'blocked') {
        throw Object.assign(new Error('Blocked connection must be unblocked first.'), { status: 403 });
      }
      if (status === 'blocked') {
        const otherId = existing.requester_id === userId ? existing.recipient_id : existing.requester_id;
        return this.blockUser({ blockerId: userId, targetUserId: otherId });
      }

      const { data, error } = await db.from('connections').update({ status }).eq('id', connId).select().single();
      unwrap(data, error);

      if (status === 'accepted') {
        await db.from('notifications').insert({
          recipient_id: existing.requester_id,
          actor_id: userId,
          type: 'connection_accepted',
          title: 'Connection Request Accepted',
          message: `${actorName || 'A member'} accepted your connection request. You can now chat and view contact details!`,
          link_url: `/messages?with=${userId}`
        });
      }

      return data;
    },

    async deleteConnection({ connId, userId }) {
      const { data: existing } = await db.from('connections').select('*').eq('id', connId).maybeSingle();
      if (!existing) throw Object.assign(new Error('Connection not found.'), { status: 404 });
      if (existing.requester_id !== userId && existing.recipient_id !== userId) {
        throw Object.assign(new Error('Forbidden.'), { status: 403 });
      }
      if (existing.status === 'blocked' && existing.requester_id !== userId) {
        throw Object.assign(new Error('Only the user who placed a block can remove it.'), { status: 403 });
      }
      const { error } = await db.from('connections').delete().eq('id', connId);
      unwrap(true, error);
    },

    async listBlockedUsers(userId) {
      const { data, error } = await db
        .from('connections')
        .select('id, updated_at, created_at, user:profiles!recipient_id(*)')
        .eq('requester_id', userId)
        .eq('status', 'blocked')
        .order('updated_at', { ascending: false });
      const rows = unwrap(data, error) || [];
      const emptySet = new Set();
      return rows
        .filter((r) => Boolean(r.user))
        .map((r) => ({
          id: r.id,
          blocked_at: r.updated_at || r.created_at,
          user: sanitizeProfileForViewer(r.user, userId, false, emptySet)
        }));
    },

    async blockUser({ blockerId, targetUserId }) {
      const { data: existing } = await db
        .from('connections')
        .select('*')
        .or(
          `and(requester_id.eq.${blockerId},recipient_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},recipient_id.eq.${blockerId})`
        )
        .maybeSingle();

      if (existing) {
        if (existing.status === 'blocked' && existing.requester_id === targetUserId) {
          throw Object.assign(new Error('Action not permitted on this connection.'), { status: 403 });
        }
        // Delete existing row and insert fresh so RLS with requester_id = blockerId stays clean
        await db.from('connections').delete().eq('id', existing.id);
      }

      const { data, error } = await db
        .from('connections')
        .insert({ requester_id: blockerId, recipient_id: targetUserId, status: 'blocked' })
        .select()
        .single();
      return unwrap(data, error);
    },

    async unblockUser({ blockerId, targetUserId }) {
      const { data: existing } = await db
        .from('connections')
        .select('id')
        .eq('requester_id', blockerId)
        .eq('recipient_id', targetUserId)
        .eq('status', 'blocked')
        .maybeSingle();
      if (!existing) throw Object.assign(new Error('Blocked user record not found.'), { status: 404 });
      const { error } = await db.from('connections').delete().eq('id', existing.id);
      unwrap(true, error);
    },

    async isBlockedPair(userA, userB) {
      const { data } = await db
        .from('connections')
        .select('id')
        .eq('status', 'blocked')
        .or(
          `and(requester_id.eq.${userA},recipient_id.eq.${userB}),and(requester_id.eq.${userB},recipient_id.eq.${userA})`
        )
        .maybeSingle();
      return Boolean(data);
    },

    // ---------------- Direct Messaging ----------------
    async listConversations(userId) {
      const { data: myMemberships, error } = await db
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', userId);
      unwrap(myMemberships, error);

      const convIds = (myMemberships || []).map((m) => m.conversation_id);
      if (convIds.length === 0) return [];

      const [{ data: convs }, { data: allParticipants }, { data: recentMsgs }] = await Promise.all([
        db.from('conversations').select('*').in('id', convIds).order('updated_at', { ascending: false }),
        db
          .from('conversation_participants')
          .select('conversation_id, user_id, user:profiles(id, full_name, avatar_url, profession, taluka, company_name)')
          .in('conversation_id', convIds),
        db.from('messages').select('*').in('conversation_id', convIds).order('created_at', { ascending: false })
      ]);

      const partsByConv = new Map();
      for (const p of allParticipants || []) {
        if (!partsByConv.has(p.conversation_id)) partsByConv.set(p.conversation_id, []);
        partsByConv.get(p.conversation_id).push(p);
      }

      const lastMsgByConv = new Map();
      for (const m of recentMsgs || []) {
        if (!lastMsgByConv.has(m.conversation_id)) lastMsgByConv.set(m.conversation_id, m);
      }

      return (convs || []).map((c) => {
        const parts = partsByConv.get(c.id) || [];
        const otherPart = parts.find((p) => p.user_id !== userId);
        return {
          ...c,
          otherUser: otherPart?.user || null,
          lastMessage: lastMsgByConv.get(c.id) || null
        };
      });
    },

    async findOrCreateConversation({ userId, recipientId }) {
      if (await this.isBlockedPair(userId, recipientId)) {
        throw Object.assign(new Error('Messaging is unavailable because a block exists between these accounts.'), { status: 403 });
      }
      const { data: targetUser, error: targetErr } = await db
        .from('profiles')
        .select('id, full_name, avatar_url, profession, taluka, company_name')
        .eq('id', recipientId)
        .maybeSingle();
      unwrap(targetUser, targetErr);
      if (!targetUser) throw Object.assign(new Error('Recipient profile not found.'), { status: 404 });

      const [{ data: myConvs }, { data: theirConvs }] = await Promise.all([
        db.from('conversation_participants').select('conversation_id').eq('user_id', userId),
        db.from('conversation_participants').select('conversation_id').eq('user_id', recipientId)
      ]);

      const mySet = new Set((myConvs || []).map((c) => c.conversation_id));
      const sharedConvId = (theirConvs || []).find((c) => mySet.has(c.conversation_id))?.conversation_id;

      if (sharedConvId) {
        const { data: existingConv } = await db.from('conversations').select('*').eq('id', sharedConvId).single();
        return { conversation: { ...existingConv, otherUser: targetUser }, created: false };
      }

      const { data: newConv, error: convErr } = await db.from('conversations').insert({}).select().single();
      unwrap(newConv, convErr);

      const { error: partErr } = await db.from('conversation_participants').insert([
        { conversation_id: newConv.id, user_id: userId },
        { conversation_id: newConv.id, user_id: recipientId }
      ]);

      if (partErr) {
        await db.from('conversations').delete().eq('id', newConv.id);
        throw Object.assign(new Error(partErr.message), { status: 400 });
      }

      return { conversation: { ...newConv, otherUser: targetUser }, created: true };
    },

    async getConversationMessages({ conversationId, userId }) {
      const { data: isPart } = await db
        .from('conversation_participants')
        .select('conversation_id')
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)
        .maybeSingle();
      if (!isPart) throw Object.assign(new Error('You do not have access to this conversation.'), { status: 403 });

      const [{ data: messages, error }, { data: otherPart }] = await Promise.all([
        db.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true }),
        db
          .from('conversation_participants')
          .select('user:profiles(id, full_name, avatar_url, profession, taluka, company_name)')
          .eq('conversation_id', conversationId)
          .neq('user_id', userId)
          .maybeSingle()
      ]);

      unwrap(messages, error);
      return { messages: messages || [], otherUser: otherPart?.user || null };
    },

    async sendMessage({ conversationId, senderId, senderName, content = '', attachmentUrl = null, attachmentType = null, attachmentName = null }) {
      const { data: isPart } = await db
        .from('conversation_participants')
        .select('conversation_id')
        .eq('conversation_id', conversationId)
        .eq('user_id', senderId)
        .maybeSingle();
      if (!isPart) throw Object.assign(new Error('You are not a participant in this conversation.'), { status: 403 });

      const { data: others } = await db
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conversationId)
        .neq('user_id', senderId);

      for (const other of others || []) {
        if (await this.isBlockedPair(senderId, other.user_id)) {
          throw Object.assign(new Error('Messaging is blocked with this recipient.'), { status: 403 });
        }
      }

      const { data: msg, error } = await db
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          content,
          attachment_url: attachmentUrl,
          attachment_type: attachmentType,
          attachment_name: attachmentName
        })
        .select()
        .single();
      unwrap(msg, error);

      await db.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId);

      const notifPreview = content
        ? content.slice(0, 80)
        : attachmentType === 'pdf'
          ? `Sent a PDF: ${attachmentName || 'document.pdf'}`
          : 'Sent a photo';

      for (const other of others || []) {
        await db.from('notifications').insert({
          recipient_id: other.user_id,
          actor_id: senderId,
          type: 'message_received',
          title: `New message from ${senderName || 'Member'}`,
          message: notifPreview,
          link_url: `/messages?with=${senderId}`
        });
      }

      return msg;
    },

    async deleteMessage({ messageId, userId }) {
      const { data: msg } = await db.from('messages').select('id, sender_id').eq('id', messageId).maybeSingle();
      if (!msg) throw Object.assign(new Error('Message not found.'), { status: 404 });
      if (msg.sender_id !== userId) {
        throw Object.assign(new Error('You can only delete your own messages.'), { status: 403 });
      }
      const { error } = await db.from('messages').delete().eq('id', messageId);
      unwrap(true, error);
    },

    async deleteConversation({ conversationId, userId }) {
      const { data: isPart } = await db
        .from('conversation_participants')
        .select('conversation_id')
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)
        .maybeSingle();
      if (!isPart) throw Object.assign(new Error('You do not have access to this conversation.'), { status: 403 });
      const { error } = await db.from('conversations').delete().eq('id', conversationId);
      unwrap(true, error);
    },

    // ---------------- Jobs & Applications ----------------
    async listJobs({ q, taluka, jobType, category, limit = 50, currentUserId }) {
      let query = db
        .from('jobs')
        .select('*, poster:profiles(id, full_name, avatar_url, company_name, taluka)')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (taluka) query = query.or(`location.ilike.%${taluka}%,taluka.ilike.%${taluka}%`);
      if (jobType) query = query.eq('job_type', jobType);
      if (category) query = query.eq('category', category);

      const { data, error } = await query;
      let jobs = unwrap(data, error) || [];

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

      const jobIds = jobs.map((j) => j.id);
      if (jobIds.length > 0) {
        const [{ data: myApps }, { data: allApps }] = await Promise.all([
          db.from('job_applications').select('job_id, status').eq('applicant_id', currentUserId).in('job_id', jobIds),
          db.from('job_applications').select('job_id').in('job_id', jobIds)
        ]);

        const myAppMap = new Map((myApps || []).map((a) => [a.job_id, a.status]));
        const countMap = new Map();
        for (const a of allApps || []) countMap.set(a.job_id, (countMap.get(a.job_id) || 0) + 1);

        jobs = jobs.map((j) => ({
          ...j,
          applications_count: countMap.get(j.id) ?? j.applications_count ?? 0,
          has_applied: myAppMap.has(j.id),
          my_application_status: myAppMap.get(j.id) || null
        }));
      }

      return jobs;
    },

    async getJobById({ jobId, currentUserId }) {
      const { data: job, error } = await db
        .from('jobs')
        .select('*, poster:profiles(id, full_name, avatar_url, company_name, taluka)')
        .eq('id', jobId)
        .maybeSingle();
      unwrap(job, error);
      if (!job) return null;

      const [{ data: myApp }, { count }] = await Promise.all([
        db.from('job_applications').select('*').eq('job_id', job.id).eq('applicant_id', currentUserId).maybeSingle(),
        db.from('job_applications').select('*', { count: 'exact', head: true }).eq('job_id', job.id)
      ]);

      return {
        ...job,
        applications_count: count ?? job.applications_count ?? 0,
        has_applied: Boolean(myApp),
        my_application: myApp || null
      };
    },

    async createJob({ posterId, jobData }) {
      const { data, error } = await db
        .from('jobs')
        .insert({ ...jobData, poster_id: posterId, status: 'active' })
        .select()
        .single();
      return unwrap(data, error);
    },

    async deleteJob({ jobId, userId, isAdmin }) {
      const { data: job } = await db.from('jobs').select('id, poster_id').eq('id', jobId).maybeSingle();
      if (!job) throw Object.assign(new Error('Job not found.'), { status: 404 });
      if (job.poster_id !== userId && !isAdmin) throw Object.assign(new Error('Forbidden.'), { status: 403 });
      const { error } = await db.from('jobs').delete().eq('id', jobId);
      unwrap(true, error);
    },

    async applyToJob({ jobId, applicantId, applicantName, resumeStoragePath, resumeFilename, coverLetter }) {
      const { data: job, error: jobErr } = await db
        .from('jobs')
        .select('id, title, poster_id')
        .eq('id', jobId)
        .maybeSingle();
      unwrap(job, jobErr);
      if (!job) throw Object.assign(new Error('Job listing not found.'), { status: 404 });
      if (job.poster_id === applicantId) {
        throw Object.assign(new Error('You cannot apply to your own job listing.'), { status: 400 });
      }

      const { data: existing } = await db
        .from('job_applications')
        .select('id')
        .eq('job_id', jobId)
        .eq('applicant_id', applicantId)
        .maybeSingle();
      if (existing) throw Object.assign(new Error('You have already applied for this job.'), { status: 409 });

      const { data: application, error: appErr } = await db
        .from('job_applications')
        .insert({
          job_id: jobId,
          applicant_id: applicantId,
          resume_storage_path: resumeStoragePath,
          resume_filename: resumeFilename,
          cover_letter: coverLetter || null,
          status: 'submitted'
        })
        .select()
        .single();
      unwrap(application, appErr);

      const { count } = await db.from('job_applications').select('*', { count: 'exact', head: true }).eq('job_id', jobId);
      await db.from('jobs').update({ applications_count: count || 1 }).eq('id', jobId);

      await db.from('notifications').insert({
        recipient_id: job.poster_id,
        actor_id: applicantId,
        type: 'job_update',
        title: 'New Job Application Received',
        message: `${applicantName || 'A candidate'} applied for "${job.title}".`,
        link_url: '/applications?tab=received'
      });

      return application;
    },

    async listMyApplications(applicantId) {
      const { data, error } = await db
        .from('job_applications')
        .select('*, job:jobs(id, title, company_name, taluka, location, job_type, status)')
        .eq('applicant_id', applicantId)
        .order('created_at', { ascending: false });
      return unwrap(data, error) || [];
    },

    async listReceivedApplications({ posterId, jobId }) {
      let jobsQuery = db.from('jobs').select('id, title, company_name, taluka, poster_id').eq('poster_id', posterId);
      if (jobId) jobsQuery = jobsQuery.eq('id', jobId);
      const { data: myJobs, error: jobsErr } = await jobsQuery;
      unwrap(myJobs, jobsErr);

      const jobIds = (myJobs || []).map((j) => j.id);
      if (jobIds.length === 0) return [];

      const jobMap = new Map(myJobs.map((j) => [j.id, j]));
      const { data: apps, error: appsErr } = await db
        .from('job_applications')
        .select('*, applicant:profiles(id, full_name, email, avatar_url, profession, taluka, company_name)')
        .in('job_id', jobIds)
        .order('created_at', { ascending: false });
      unwrap(apps, appsErr);

      return (apps || []).map((a) => ({ ...a, job: jobMap.get(a.job_id) || null }));
    },

    async updateApplicationStatus({ applicationId, userId, isAdmin, status }) {
      const { data: app, error: fetchErr } = await db
        .from('job_applications')
        .select('*, job:jobs(id, title, poster_id)')
        .eq('id', applicationId)
        .maybeSingle();
      unwrap(app, fetchErr);
      if (!app) throw Object.assign(new Error('Application not found.'), { status: 404 });

      if (app.job?.poster_id !== userId && !isAdmin) {
        throw Object.assign(new Error('Only the employer or an admin can update application status.'), { status: 403 });
      }

      const { data: updated, error: updateErr } = await db
        .from('job_applications')
        .update({ status })
        .eq('id', applicationId)
        .select()
        .single();
      unwrap(updated, updateErr);

      await db.from('notifications').insert({
        recipient_id: app.applicant_id,
        actor_id: userId,
        type: 'job_update',
        title: 'Application Status Updated',
        message: `Your application for "${app.job?.title || 'Job'}" is now ${status.replace('_', ' ').toUpperCase()}.`,
        link_url: '/applications'
      });

      return updated;
    },

    async canDownloadResume({ applicationId, storagePath, userId, isAdmin }) {
      if (isAdmin) return true;
      if (applicationId) {
        const { data: app } = await db
          .from('job_applications')
          .select('applicant_id, job:jobs(poster_id)')
          .eq('id', applicationId)
          .maybeSingle();
        if (app && (app.applicant_id === userId || app.job?.poster_id === userId)) return true;
      } else if (storagePath?.startsWith(`${userId}/`)) {
        return true;
      }
      return false;
    },

    // ---------------- Events ----------------
    async listEvents({ limit = 50, currentUserId }) {
      const { data: events, error } = await db
        .from('events')
        .select('*, organizer:profiles(id, full_name, avatar_url)')
        .order('event_date', { ascending: true })
        .limit(limit);
      unwrap(events, error);

      const list = events || [];
      const eventIds = list.map((e) => e.id);
      let regSet = new Set();
      if (eventIds.length > 0) {
        const { data: regs } = await db
          .from('event_registrations')
          .select('event_id')
          .eq('user_id', currentUserId)
          .in('event_id', eventIds);
        regSet = new Set((regs || []).map((r) => r.event_id));
      }

      return list.map((e) => ({ ...e, is_registered: regSet.has(e.id) }));
    },

    async listEventRegistrations(eventId) {
      const { data, error } = await db
        .from('event_registrations')
        .select('*, user:profiles(id, full_name, email, phone_number, taluka, profile_type)')
        .eq('event_id', eventId)
        .order('registered_at', { ascending: false });
      const registrations = unwrap(data, error) || [];
      return { count: registrations.length, registrations };
    },

    async createEvent({ organizerId, eventData }) {
      const { data, error } = await db
        .from('events')
        .insert({ ...eventData, organizer_id: organizerId, attendees_count: 0, status: 'upcoming' })
        .select()
        .single();
      return unwrap(data, error);
    },

    async registerForEvent({ eventId, userId }) {
      const { data: existing } = await db
        .from('event_registrations')
        .select('id')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .maybeSingle();
      if (existing) return { registered: true, alreadyRegistered: true };

      const { data: ev } = await db
        .from('events')
        .select('capacity, attendees_count')
        .eq('id', eventId)
        .maybeSingle();
      if (!ev) throw Object.assign(new Error('Event not found.'), { status: 404 });
      if (ev.capacity && ev.attendees_count >= ev.capacity) {
        throw Object.assign(new Error('Event registration is full.'), { status: 400 });
      }

      const { error } = await db.from('event_registrations').insert({
        event_id: eventId,
        user_id: userId,
        status: 'registered'
      });
      unwrap(true, error);

      const { count } = await db.from('event_registrations').select('*', { count: 'exact', head: true }).eq('event_id', eventId);
      await db.from('events').update({ attendees_count: count || 1 }).eq('id', eventId);
      return { registered: true, attendees_count: count || 1 };
    },

    async unregisterForEvent({ eventId, userId }) {
      const { error } = await db
        .from('event_registrations')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', userId);
      unwrap(true, error);

      const { count } = await db.from('event_registrations').select('*', { count: 'exact', head: true }).eq('event_id', eventId);
      await db.from('events').update({ attendees_count: count || 0 }).eq('id', eventId);
      return { registered: false, attendees_count: count || 0 };
    },

    async deleteEvent(eventId) {
      const { error } = await db.from('events').delete().eq('id', eventId);
      unwrap(true, error);
    },

    // ---------------- Announcements ----------------
    async listAnnouncements({ includeAll, isAdmin, userId, limit = 50 }) {
      let query = db
        .from('announcements')
        .select('*, author:profiles(id, full_name, avatar_url)')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (!(includeAll && isAdmin)) {
        query = query.or(`status.eq.approved,author_id.eq.${userId}`);
      }

      const { data, error } = await query;
      return unwrap(data, error) || [];
    },

    async createAnnouncement({ authorId, isAdmin, title, content, priority = 'normal', mediaUrl = null }) {
      const { data, error } = await db
        .from('announcements')
        .insert({
          author_id: authorId,
          title,
          content,
          priority,
          media_url: mediaUrl,
          status: isAdmin ? 'approved' : 'pending',
          is_official: isAdmin
        })
        .select()
        .single();
      return unwrap(data, error);
    },

    async approveAnnouncement(id) {
      const { data, error } = await db
        .from('announcements')
        .update({ status: 'approved', is_official: true })
        .eq('id', id)
        .select()
        .single();
      return unwrap(data, error);
    },

    async deleteAnnouncement({ id, userId, isAdmin }) {
      const { data: ann } = await db.from('announcements').select('id, author_id').eq('id', id).maybeSingle();
      if (!ann) throw Object.assign(new Error('Announcement not found.'), { status: 404 });
      if (ann.author_id !== userId && !isAdmin) throw Object.assign(new Error('Forbidden.'), { status: 403 });
      const { error } = await db.from('announcements').delete().eq('id', id);
      unwrap(true, error);
    },

    // ---------------- Notifications ----------------
    async listNotifications(userId) {
      const { data, error } = await db
        .from('notifications')
        .select('*, actor:profiles!actor_id(id, full_name, avatar_url)')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      const notifications = unwrap(data, error) || [];
      return {
        notifications,
        unreadCount: notifications.filter((n) => !n.is_read).length
      };
    },

    async markAllNotificationsRead(userId) {
      const { error } = await db
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', userId)
        .eq('is_read', false);
      unwrap(true, error);
    },

    async markNotificationRead({ id, userId }) {
      const { error } = await db.from('notifications').update({ is_read: true }).eq('id', id).eq('recipient_id', userId);
      unwrap(true, error);
    },

    // ---------------- Reports & Admin ----------------
    async createReport({ reporterId, targetType, targetId, reason, details }) {
      const { data, error } = await db
        .from('reports')
        .insert({
          reporter_id: reporterId,
          target_type: targetType,
          target_id: targetId,
          reason,
          details: details || null,
          status: 'pending'
        })
        .select()
        .single();
      return unwrap(data, error);
    },

    async getAdminStats() {
      const [membersRes, jobsRes, postsRes, reportsRes] = await Promise.all([
        db.from('profiles').select('*', { count: 'exact', head: true }),
        db.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        db.from('posts').select('*', { count: 'exact', head: true }),
        db.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'pending')
      ]);

      return {
        membersCount: membersRes.count || 0,
        activeJobsCount: jobsRes.count || 0,
        postsCount: postsRes.count || 0,
        pendingReportsCount: reportsRes.count || 0
      };
    },

    async listAdminMembers(q) {
      const { data, error } = await db.from('profiles').select('*').order('created_at', { ascending: false });
      let members = unwrap(data, error) || [];
      if (q && q.trim()) {
        const search = q.toLowerCase().trim();
        members = members.filter(
          (m) =>
            m.full_name?.toLowerCase().includes(search) ||
            m.email?.toLowerCase().includes(search) ||
            m.native_village?.toLowerCase().includes(search) ||
            m.taluka?.toLowerCase().includes(search)
        );
      }
      return members;
    },

    async updateMemberStatus({ memberId, adminId, isActive }) {
      if (memberId === adminId && !isActive) {
        throw Object.assign(new Error('You cannot deactivate your own admin account.'), { status: 400 });
      }
      const { data, error } = await db
        .from('profiles')
        .update({ is_active: Boolean(isActive) })
        .eq('id', memberId)
        .select()
        .single();
      return unwrap(data, error);
    },

    async listAdminReports(status = 'pending') {
      let query = db
        .from('reports')
        .select('*, reporter:profiles!reporter_id(id, full_name, email, avatar_url, taluka)')
        .order('created_at', { ascending: false });
      if (status && status !== 'all') query = query.eq('status', status);

      const { data: reports, error } = await query;
      const list = unwrap(reports, error) || [];

      const postIds = list.filter((r) => r.target_type === 'post').map((r) => r.target_id);
      const commentIds = list.filter((r) => r.target_type === 'comment').map((r) => r.target_id);
      const jobIds = list.filter((r) => r.target_type === 'job').map((r) => r.target_id);
      const memberIds = list.filter((r) => r.target_type === 'member').map((r) => r.target_id);

      const [postsRes, commentsRes, jobsRes, membersRes] = await Promise.all([
        postIds.length
          ? db
              .from('posts')
              .select('id, content, category, created_at, author:profiles(id, full_name, email, taluka), post_media(media_url)')
              .in('id', postIds)
          : Promise.resolve({ data: [] }),
        commentIds.length
          ? db.from('comments').select('id, content, post_id, created_at, author:profiles(id, full_name, email)').in('id', commentIds)
          : Promise.resolve({ data: [] }),
        jobIds.length
          ? db.from('jobs').select('id, title, company_name, description, poster:profiles(id, full_name)').in('id', jobIds)
          : Promise.resolve({ data: [] }),
        memberIds.length
          ? db.from('profiles').select('id, full_name, email, taluka, profession').in('id', memberIds)
          : Promise.resolve({ data: [] })
      ]);

      const postMap = new Map((postsRes.data || []).map((p) => [p.id, p]));
      const commentMap = new Map((commentsRes.data || []).map((c) => [c.id, c]));
      const jobMap = new Map((jobsRes.data || []).map((j) => [j.id, j]));
      const memberMap = new Map((membersRes.data || []).map((m) => [m.id, m]));

      return list.map((r) => {
        let target = null;
        if (r.target_type === 'post') target = postMap.get(r.target_id) || null;
        else if (r.target_type === 'comment') target = commentMap.get(r.target_id) || null;
        else if (r.target_type === 'job') target = jobMap.get(r.target_id) || null;
        else if (r.target_type === 'member') target = memberMap.get(r.target_id) || null;
        return { ...r, target };
      });
    },

    async resolveReport({ reportId, adminId }) {
      const { data: report, error: fetchErr } = await db.from('reports').select('*').eq('id', reportId).maybeSingle();
      unwrap(report, fetchErr);
      if (!report) throw Object.assign(new Error('Report not found.'), { status: 404 });

      if (report.target_type === 'post') await db.from('posts').delete().eq('id', report.target_id);
      else if (report.target_type === 'comment') await db.from('comments').delete().eq('id', report.target_id);
      else if (report.target_type === 'job') await db.from('jobs').delete().eq('id', report.target_id);
      else if (report.target_type === 'member') await db.from('profiles').update({ is_active: false }).eq('id', report.target_id);

      const { data: updated, error: updateErr } = await db
        .from('reports')
        .update({ status: 'resolved', action_taken: 'Content Removed / Action Taken', resolved_by: adminId })
        .eq('id', reportId)
        .select()
        .single();
      return unwrap(updated, updateErr);
    },

    async dismissReport({ reportId, adminId }) {
      const { data, error } = await db
        .from('reports')
        .update({ status: 'dismissed', action_taken: 'Dismissed', resolved_by: adminId })
        .eq('id', reportId)
        .select()
        .single();
      return unwrap(data, error);
    },

    async listCategories() {
      const { data, error } = await db.from('categories').select('*').order('name', { ascending: true });
      return unwrap(data, error) || [];
    },

    async listSettings() {
      const { data, error } = await db.from('platform_settings').select('*');
      return unwrap(data, error) || [];
    },

    async upsertSetting({ key, value, description }) {
      const { data, error } = await db
        .from('platform_settings')
        .upsert({ key, value, description: description || null, updated_at: new Date().toISOString() }, { onConflict: 'key' })
        .select()
        .single();
      return unwrap(data, error);
    }
  };
}

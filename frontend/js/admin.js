/**
 * Dharashiv Foundation - Admin Portal Operations Module
 */

import { getSupabase } from './supabase-client.js';
import { requireAdmin } from './guards.js';
import { apiRequest } from './api-client.js';
import { mockStore } from './mock-store.js';
import { formatDateTime, escapeHtml, showToast } from './ui.js';

export async function initAdminDashboard() {
  const auth = await requireAdmin();
  if (!auth) return;

  await loadAdminStats();
  await loadRecentMembersTable();
}

export async function loadAdminStats() {
  const supabase = await getSupabase();

  let membersCount = 0;
  let activeJobsCount = 0;
  let postsCount = 0;
  let pendingReportsCount = 0;

  if (supabase.isMock) {
    membersCount = mockStore.getProfiles().length;
    activeJobsCount = mockStore.getJobs().filter((j) => j.status === 'active').length;
    postsCount = mockStore.getPosts().length;
    pendingReportsCount = mockStore.getReports().filter((r) => r.status === 'pending').length;
  } else {
    try {
      const stats = await apiRequest('/admin/stats');
      membersCount = stats.membersCount || 0;
      activeJobsCount = stats.activeJobsCount || 0;
      postsCount = stats.postsCount || 0;
      pendingReportsCount = stats.pendingReportsCount || 0;
    } catch (err) {
      showToast(err.message || 'Failed to load admin stats.', 'error');
    }
  }

  const statMembers = document.getElementById('statTotalMembers');
  const statJobs = document.getElementById('statActiveJobs');
  const statPosts = document.getElementById('statTotalPosts');
  const statReports = document.getElementById('statPendingReports');

  if (statMembers) statMembers.textContent = membersCount;
  if (statJobs) statJobs.textContent = activeJobsCount;
  if (statPosts) statPosts.textContent = postsCount;
  if (statReports) statReports.textContent = pendingReportsCount;
}

export async function loadRecentMembersTable() {
  const container = document.getElementById('adminMembersTableBody');
  if (!container) return;

  const supabase = await getSupabase();
  let profiles = [];

  if (supabase.isMock) {
    profiles = mockStore.getProfiles();
  } else {
    try {
      const res = await apiRequest('/admin/members');
      profiles = res.members || [];
    } catch (err) {
      container.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--color-error);">${escapeHtml(err.message)}</td></tr>`;
      return;
    }
  }

  renderMembersRows(container, profiles, supabase);

  const searchInput = document.getElementById('adminMemberSearch');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.toLowerCase().trim();
      const filtered = profiles.filter(
        (p) =>
          p.full_name?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.native_village?.toLowerCase().includes(q) ||
          p.taluka?.toLowerCase().includes(q)
      );
      renderMembersRows(container, filtered, supabase);
    });
  }
}

function renderMembersRows(container, profiles, supabase) {
  if (profiles.length === 0) {
    container.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--color-text-muted);">No registered members found.</td></tr>';
    return;
  }

  container.innerHTML = profiles
    .map(
      (p) => `
    <tr>
      <td>
        <div class="table-user-cell">
          <img src="${p.avatar_url || '/assets/avatars/default-avatar.svg'}" class="table-user-avatar" alt="Avatar" />
          <div class="table-user-info">
            <span class="table-user-name">${escapeHtml(p.full_name)}</span>
            <span class="table-user-email">${escapeHtml(p.email)}</span>
          </div>
        </div>
      </td>
      <td>${escapeHtml(p.taluka || 'Dharashiv')}</td>
      <td>${escapeHtml(p.profession || 'Member')}</td>
      <td>
        <span class="badge ${p.role === 'admin' ? 'badge-red' : 'badge-orange'}">${escapeHtml(p.role?.toUpperCase())}</span>
      </td>
      <td>
        <span class="badge ${p.is_active ? 'badge-green' : 'badge-gray'}">${p.is_active ? 'Active' : 'Disabled'}</span>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn btn-sm btn-outline toggle-status-btn" data-user-id="${p.id}" data-current="${p.is_active}">
            ${p.is_active ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </td>
    </tr>
  `
    )
    .join('');

  container.querySelectorAll('.toggle-status-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.userId;
      const current = btn.dataset.current === 'true';
      const newStatus = !current;

      try {
        if (supabase.isMock) {
          mockStore.updateProfile(uid, { is_active: newStatus });
        } else {
          await apiRequest(`/admin/members/${uid}/status`, {
            method: 'PATCH',
            body: { is_active: newStatus }
          });
        }
        showToast(`Member status updated to ${newStatus ? 'Active' : 'Disabled'}.`, 'success');
        await loadRecentMembersTable();
      } catch (err) {
        showToast(err.message || 'Failed to update member status.', 'error');
      }
    });
  });
}

function renderReportedTargetPreview(report) {
  const t = report.target;
  if (!t) {
    return `
      <div style="margin-top: 0.75rem; padding: 0.85rem 1rem; background: var(--color-warm-bg); border: 1px dashed var(--color-border); border-radius: var(--radius-sm); font-size: 0.85rem; color: var(--color-text-muted);">
        Reported ${escapeHtml(report.target_type || 'content')} (ID: <code>${escapeHtml(report.target_id)}</code>) is no longer available or was already removed.
      </div>
    `;
  }

  if (report.target_type === 'post') {
    const mediaUrl = t.post_media?.[0]?.media_url || '';
    return `
      <div style="margin-top: 0.85rem; padding: 1rem; background: var(--color-warm-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm);">
        <div style="font-size: 0.78rem; color: var(--color-text-muted); margin-bottom: 0.4rem;">
          <strong>Reported Post</strong> by <strong>${escapeHtml(t.author?.full_name || 'Member')}</strong> (${escapeHtml(t.author?.taluka || 'Dharashiv')}) • ${formatDateTime(t.created_at)}
        </div>
        <div style="font-size: 0.92rem; color: var(--color-text-primary); line-height: 1.5; white-space: pre-line;">
          ${escapeHtml(t.content || '(No text content)')}
        </div>
        ${mediaUrl ? `<img src="${escapeHtml(mediaUrl)}" alt="Reported post media" style="margin-top: 0.75rem; max-height: 220px; border-radius: var(--radius-sm); border: 1px solid var(--color-border);" />` : ''}
      </div>
    `;
  }

  if (report.target_type === 'comment') {
    return `
      <div style="margin-top: 0.85rem; padding: 1rem; background: var(--color-warm-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm);">
        <div style="font-size: 0.78rem; color: var(--color-text-muted); margin-bottom: 0.4rem;">
          <strong>Reported Comment</strong> by <strong>${escapeHtml(t.author?.full_name || 'Member')}</strong>
        </div>
        <div style="font-size: 0.92rem; color: var(--color-text-primary);">${escapeHtml(t.content)}</div>
      </div>
    `;
  }

  if (report.target_type === 'job') {
    return `
      <div style="margin-top: 0.85rem; padding: 1rem; background: var(--color-warm-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm);">
        <div style="font-size: 0.78rem; color: var(--color-text-muted); margin-bottom: 0.35rem;"><strong>Reported Job Listing</strong></div>
        <div style="font-weight: 700; color: var(--color-primary-dark-brown);">${escapeHtml(t.title)} — ${escapeHtml(t.company_name)}</div>
        <div style="font-size: 0.85rem; color: var(--color-text-primary); margin-top: 0.25rem;">${escapeHtml(t.description)}</div>
      </div>
    `;
  }

  return `
    <div style="margin-top: 0.85rem; padding: 1rem; background: var(--color-warm-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm);">
      <div style="font-size: 0.85rem;"><strong>Reported Member:</strong> ${escapeHtml(t.full_name || 'Member')} (${escapeHtml(t.email || '')})</div>
    </div>
  `;
}

export async function initModerationQueue() {
  const auth = await requireAdmin();
  if (!auth) return;

  const container = document.getElementById('moderationQueueContainer');
  if (!container) return;

  const supabase = await getSupabase();
  let reports = [];

  if (supabase.isMock) {
    reports = mockStore.getReports().filter((r) => r.status === 'pending');
  } else {
    try {
      const res = await apiRequest('/admin/reports?status=pending');
      reports = res.reports || [];
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p style="color: var(--color-error);">${escapeHtml(err.message)}</p></div>`;
      return;
    }
  }

  if (reports.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3 class="empty-state-title">Moderation Queue is Clean</h3>
        <p class="empty-state-desc">No flagged content or inappropriate reports pending administrator action.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = reports
    .map(
      (r) => `
    <div class="moderation-item" id="report-${r.id}">
      <div class="moderation-header">
        <span class="report-reason">⚠️ Flagged (${escapeHtml((r.target_type || 'post').toUpperCase())}): ${escapeHtml(r.reason)}</span>
        <span style="font-size: 0.75rem; color: var(--color-text-muted);">Reported ${formatDateTime(r.created_at)}</span>
      </div>

      <div style="font-size: 0.85rem; color: var(--color-text-secondary); margin-bottom: 0.35rem;">
        <strong>Reported by:</strong> ${escapeHtml(r.reporter?.full_name || 'Member')} (${escapeHtml(r.reporter?.email || '')})
      </div>

      <div style="font-size: 0.85rem; color: var(--color-text-secondary);">
        <strong>Reporter Notes:</strong> ${escapeHtml(r.details || 'No additional comment provided.')}
      </div>

      ${renderReportedTargetPreview(r)}

      <div style="display: flex; gap: 0.75rem; margin-top: 1rem;">
        <button class="btn btn-sm btn-danger resolve-delete-btn" data-report-id="${r.id}" data-target-id="${r.target_id}">
          Remove Content & Resolve
        </button>
        <button class="btn btn-sm btn-secondary dismiss-report-btn" data-report-id="${r.id}">
          Dismiss Report
        </button>
      </div>
    </div>
  `
    )
    .join('');

  document.querySelectorAll('.resolve-delete-btn').forEach((b) => {
    b.addEventListener('click', async () => {
      const repId = b.dataset.reportId;
      const targetId = b.dataset.targetId;

      try {
        if (supabase.isMock) {
          mockStore.deletePost(targetId);
          const rep = mockStore.data.reports.find((r) => r.id === repId);
          if (rep) rep.status = 'resolved';
          mockStore.save();
        } else {
          await apiRequest(`/admin/reports/${repId}/resolve`, { method: 'POST' });
        }

        showToast('Content removed and report resolved.', 'success');
        document.getElementById(`report-${repId}`)?.remove();
      } catch (err) {
        showToast(err.message || 'Failed to resolve report.', 'error');
      }
    });
  });

  document.querySelectorAll('.dismiss-report-btn').forEach((b) => {
    b.addEventListener('click', async () => {
      const repId = b.dataset.reportId;
      try {
        if (supabase.isMock) {
          const rep = mockStore.data.reports.find((r) => r.id === repId);
          if (rep) rep.status = 'dismissed';
          mockStore.save();
        } else {
          await apiRequest(`/admin/reports/${repId}/dismiss`, { method: 'POST' });
        }
        showToast('Report dismissed.', 'info');
        document.getElementById(`report-${repId}`)?.remove();
      } catch (err) {
        showToast(err.message || 'Failed to dismiss report.', 'error');
      }
    });
  });
}

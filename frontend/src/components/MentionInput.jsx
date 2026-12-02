import React, { useState } from 'react';
import { getAvatarSrc } from '../utils/format';

export default function MentionInput({
  multiline = false,
  rows = 3,
  value = '',
  onChange,
  onKeyDown,
  placeholder = '',
  members = []
}) {
  const [mentionQuery, setMentionQuery] = useState(null);

  const detectMention = (nextVal) => {
    const match = nextVal.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionQuery(match[1].toLowerCase());
    } else {
      setMentionQuery(null);
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    onChange(val);
    detectMention(val);
  };

  const insertMention = (member) => {
    const handle = member.username || member.full_name?.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'member';
    const replaced = value.replace(/(?:^|\s)@([a-zA-Z0-9_]*)$/, (full) => {
      const prefix = full.startsWith(' ') ? ' ' : '';
      return `${prefix}@${handle} `;
    });
    onChange(replaced);
    setMentionQuery(null);
  };

  const matches =
    mentionQuery === null
      ? []
      : members
          .filter((m) => {
            const u = (m.username || '').toLowerCase();
            const n = (m.full_name || '').toLowerCase();
            return u.includes(mentionQuery) || n.includes(mentionQuery);
          })
          .slice(0, 6);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {multiline ? (
        <textarea
          className="form-control"
          rows={rows}
          value={value}
          onChange={handleChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
        />
      ) : (
        <input
          type="text"
          className="form-control"
          value={value}
          onChange={handleChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
        />
      )}

      {mentionQuery !== null && matches.length > 0 && (
        <div
          className="card"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '100%',
            marginBottom: 4,
            zIndex: 400,
            maxHeight: 210,
            overflowY: 'auto',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => insertMention(m)}
              style={{
                width: '100%',
                textAlign: 'left',
                border: 'none',
                borderBottom: '1px solid var(--color-border-light)',
                background: 'var(--color-surface)',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer'
              }}
            >
              <img
                src={getAvatarSrc(m.avatar_url)}
                alt={m.full_name}
                className="avatar"
                style={{ width: 28, height: 28 }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  {m.full_name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-primary-rust)' }}>
                  @{m.username || 'member'}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

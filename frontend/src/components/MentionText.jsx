import React from 'react';
import { Link } from 'react-router-dom';

export default function MentionText({ text = '', usersByUsername = {} }) {
  if (!text) return null;
  const parts = String(text).split(/(@[a-zA-Z0-9_]+)/g);

  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('@') && part.length > 1) {
          const handle = part.slice(1).toLowerCase();
          const matchedUser = usersByUsername[handle];
          const target = matchedUser ? `/profile/${matchedUser.id}` : `/network?q=${encodeURIComponent(handle)}`;
          return (
            <Link
              key={idx}
              to={target}
              onClick={(e) => e.stopPropagation()}
              style={{
                color: 'var(--color-primary-rust)',
                fontWeight: 700,
                background: 'var(--color-light-orange)',
                padding: '0 4px',
                borderRadius: 4
              }}
            >
              {part}
            </Link>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

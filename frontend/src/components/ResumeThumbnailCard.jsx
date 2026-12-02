import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export default function ResumeThumbnailCard({
  filename = 'Resume.pdf',
  previewUrl = '',
  onOpen,
  subtitle = 'Click to open in browser'
}) {
  const isPdf = String(filename).toLowerCase().endsWith('.pdf');

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 220,
        textAlign: 'left',
        borderRadius: 12,
        border: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        overflow: 'hidden',
        cursor: 'pointer',
        padding: 0,
        boxShadow: 'var(--shadow-sm)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease'
      }}
      title="Open resume in browser"
    >
      <div
        style={{
          height: 118,
          width: '100%',
          background: 'var(--color-light-orange)',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderBottom: '1px solid var(--color-border-light)'
        }}
      >
        {isPdf && previewUrl ? (
          <iframe
            src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=0`}
            title={filename}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              pointerEvents: 'none',
              background: '#fff'
            }}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: 'var(--color-primary-rust)' }}>
            <FileText size={34} />
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
              {isPdf ? 'PDF Resume' : 'Document'}
            </span>
          </div>
        )}
      </div>

      <div style={{ padding: '9px 11px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {filename}
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{subtitle}</div>
        </div>
        <ExternalLink size={14} color="#A83208" style={{ flexShrink: 0 }} />
      </div>
    </button>
  );
}

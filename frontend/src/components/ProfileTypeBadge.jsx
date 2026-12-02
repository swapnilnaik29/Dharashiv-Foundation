import React from 'react';
import { PROFILE_TYPE_MAP } from '../config/constants';

export default function ProfileTypeBadge({ profileType, size = 'sm' }) {
  const meta = PROFILE_TYPE_MAP[profileType] || PROFILE_TYPE_MAP.general;
  const iconSize = size === 'md' ? 18 : 14;

  return (
    <span
      className="badge"
      style={{
        background: meta.badgeBg,
        color: meta.badgeColor,
        padding: size === 'md' ? '5px 12px' : '3px 9px',
        fontSize: size === 'md' ? 13 : 12
      }}
    >
      <img
        src={meta.symbol}
        alt={meta.label}
        style={{ width: iconSize, height: iconSize, borderRadius: 4, objectFit: 'contain' }}
      />
      <span>{meta.label}</span>
    </span>
  );
}

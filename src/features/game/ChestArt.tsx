/** A chest, by tier: in the Hangar's list and when one opens. */
export function ChestArt({ tier }: { tier: 'wood' | 'iron' | 'gold' | 'mythic' }) {
  const fill = { wood: '#a0713f', iron: '#7f93a8', gold: '#e8aa1f', mythic: '#c81e73' }[tier];
  const trim = { wood: '#6b4522', iron: '#3f4f60', gold: '#fff0a8', mythic: '#ffd1ea' }[tier];
  return (
    <svg viewBox="0 0 64 56" className="gm-chestart" aria-hidden="true">
      <path d="M6 24 Q6 6 32 6 Q58 6 58 24 V28 H6 Z" fill={fill} stroke="#14101e" strokeWidth="3" strokeLinejoin="round" />
      <rect x="6" y="28" width="52" height="22" rx="2" fill={fill} stroke="#14101e" strokeWidth="3" />
      <path d="M14 7.5 V50 M50 7.5 V50" stroke={trim} strokeWidth="4" />
      <rect x="26" y="22" width="12" height="14" rx="2" fill={trim} stroke="#14101e" strokeWidth="2.5" />
      {tier === 'mythic' && <path d="M32 0 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1z" fill="#fff" />}
    </svg>
  );
}

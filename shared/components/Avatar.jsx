import { initials, avClass } from '../lib/utils';

export default function Avatar({ user, name, src, cls, style, big }) {
  const img = src !== undefined ? src : user?.avatarUrl;
  let ini;
  let seed;
  if (user) {
    ini = initials(user.firstName, user.lastName);
    seed = user.id || user.email || '';
  } else {
    const parts = (name || '?').split(' ');
    ini = initials(parts[0], parts[parts.length - 1]);
    seed = name || '';
  }
  const c = cls !== undefined ? cls : avClass(seed);
  return (
    <div
      className={`av ${c}${img ? ' hasimg' : ''}`}
      style={big ? { width: 56, height: 56, borderRadius: 18, fontSize: 18, ...style } : style}
    >
      {img ? <img src={img} alt="" /> : ini}
    </div>
  );
}

import { useState } from 'react';
import { initials } from '../lib/format';
import { mediaUrl } from '../lib/media';

/** A person's photo, or their initials when there is no photo (or it fails to load). */
export function Avatar({ person, className }: { person: { firstname?: string; lastname?: string; profileImage?: string }; className: string }) {
  const [failed, setFailed] = useState(false);
  const src = person.profileImage && !failed ? mediaUrl(person.profileImage) : '';
  return (
    <span className={`${className} overflow-hidden`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} /> : initials(person)}
    </span>
  );
}

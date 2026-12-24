import { useState } from "react";
import { avatarUrl } from "./user-utils";

const TONES = [
  "from-[#1c46a2]/15 to-[#31e5b7]/25 text-[#1c46a2]",
  "from-violet-100 to-fuchsia-100 text-violet-700",
  "from-amber-100 to-orange-100 text-amber-800",
  "from-emerald-100 to-teal-100 text-emerald-700",
  "from-rose-100 to-pink-100 text-rose-700",
];

/** Photo, or the first letter of the name on a soft colour (stable per user). */
export default function UserAvatar({
  name,
  avatar,
  id = 0,
  size = 40,
  src,
}: {
  name: string;
  avatar?: string | null;
  id?: number;
  size?: number;
  /** A local preview (object URL) wins over the stored avatar. */
  src?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const url = src ?? avatarUrl(avatar);
  const style = { width: size, height: size };
  if (url && broken !== url)
    return (
      <img
        src={url}
        alt=""
        style={style}
        onError={() => setBroken(url)}
        className="shrink-0 rounded-full object-cover bg-gray-100 ring-1 ring-gray-200"
      />
    );
  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: size * 0.4 }}
      className={`shrink-0 rounded-full bg-gradient-to-br ${TONES[id % TONES.length]} flex items-center justify-center font-bold`}>
      {name.trim().charAt(0).toUpperCase() || "؟"}
    </span>
  );
}

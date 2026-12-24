import { useEffect, useRef, useState } from 'react';
import { KARACHI_NIGHT, RAIN_VIDEO } from './media.js';

/** Karachi at night, with real monsoon footage fading in over it when `rain` is true. */
export default function HeroBackdrop({ rain }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!video.current) return;
    if (rain) video.current.play().catch(() => {}); // blocked autoplay leaves the photo
    else video.current.pause();
  }, [rain]);

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-gradient-to-br from-deep-navy to-[#0a3355]">
      <img src={KARACHI_NIGHT} alt="" className="slow-zoom h-full w-full object-cover" />
      {!still && (
        <video
          ref={video}
          src={RAIN_VIDEO}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          onPlaying={() => setReady(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${rain && ready ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
    </div>
  );
}

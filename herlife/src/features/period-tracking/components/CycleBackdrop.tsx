import './cycle-theme.css';

export function CycleBackdrop() {
  return (
    <div className="cycle-backdrop" aria-hidden="true">
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="cycle-ruby" x2=".45" y2="1">
            <stop stopColor="#ba0015" />
            <stop offset=".48" stopColor="#84000a" />
            <stop offset=".82" stopColor="#df0b24" />
            <stop offset="1" stopColor="#ff5961" />
          </linearGradient>
          <linearGradient id="cycle-gloss" x2=".8" y2=".6">
            <stop stopColor="#ff969b" />
            <stop offset=".33" stopColor="#de293c" />
            <stop offset=".77" stopColor="#b50920" />
            <stop offset="1" stopColor="#ff7982" />
          </linearGradient>
          <radialGradient id="cycle-bead" cx=".35" cy=".23" r=".8">
            <stop stopColor="#ffa1a2" />
            <stop offset=".29" stopColor="#de1129" />
            <stop offset=".8" stopColor="#98000c" />
            <stop offset="1" stopColor="#ff515b" />
          </radialGradient>
          <g id="cycle-wave">
            <path fill="#ffb7bd" opacity=".64" d="M0 0H244C235 103 137 43 115 106Q97 164 0 179Z" />
            <path fill="#fff1f2" d="M0 0H240C231 98 135 37 113 105Q93 162 0 171Z" />
            <path fill="url(#cycle-ruby)" d="M0 0H207Q195 70 128 49C87 36 61 59 67 104S42 174 0 169Z" />
            <path fill="#90000b" opacity=".74" d="M0 0H164C142 27 98 0 68 37C30 83 83 133 0 137Z" />
            <path fill="none" stroke="#ff9699" strokeWidth="3" opacity=".55" d="M199 0Q190 46 151 45M60 72C49 104 83 148 12 162" />
            <circle cx="19" cy="110" r="14" fill="url(#cycle-bead)" />
          </g>
          <g id="cycle-drop">
            <path fill="url(#cycle-ruby)" stroke="#a30919" d="M15 1C12 9 1 21 1 29a14 14 0 0 0 28 0C29 21 20 9 15 1Z" />
            <path d="M19 15Q32 36 18 39Q27 34 19 15" fill="#ff9b9f" />
          </g>
          <path id="cycle-heart" fill="url(#cycle-gloss)" d="M12 6C4 -6 -10 8 12 21C34 8 20 -6 12 6Z" />
        </defs>
      </svg>
      <svg viewBox="0 0 260 208" className="cycle-wave cycle-top">
        <use href="#cycle-wave" />
        <circle cx="104" cy="66" r="7" fill="url(#cycle-bead)" />
        <circle cx="218" cy="34" r="6" fill="url(#cycle-bead)" />
        <use href="#cycle-drop" transform="translate(74 137) scale(.62)" />
        <use href="#cycle-heart" x="16" y="181" />
      </svg>
      <svg viewBox="0 0 260 208" className="cycle-wave cycle-bottom">
        <use href="#cycle-wave" />
        <circle cx="131" cy="55" r="10" fill="url(#cycle-bead)" />
      </svg>
      <svg className="cycle-pad" viewBox="0 0 130 205">
        <use href="#cycle-drop" x="88" y="4" />
        <use href="#cycle-heart" transform="translate(24 42) scale(.68)" />
        <g transform="rotate(32 68 128)">
          <rect x="38" y="59" width="60" height="140" rx="29" fill="#f68d99" opacity=".4" />
          <rect x="31" y="56" width="60" height="138" rx="30" fill="#ffe6e6" stroke="#ffb6be" strokeWidth="4" />
          <rect x="40" y="65" width="42" height="119" rx="21" fill="#fff6f3" stroke="#ffd2d6" strokeWidth="2" />
          <rect x="51" y="93" width="20" height="54" rx="10" fill="#ffb5bc" />
        </g>
        <path d="M45 91C-23 112 111 175 142 151" fill="none" stroke="#ff7281" strokeWidth="3" />
      </svg>
      <svg className="cycle-cup" viewBox="0 0 125 212">
        <use href="#cycle-drop" x="9" y="3" />
        <use href="#cycle-heart" transform="translate(51 51) scale(.64)" />
        <circle cx="19" cy="80" r="6" fill="url(#cycle-bead)" />
        <g transform="rotate(-24 66 140)">
          <path d="M58 164V192Q63 202 68 192V164" fill="url(#cycle-gloss)" />
          <path fill="url(#cycle-gloss)" d="M27 102C27 198 99 198 99 102Z" />
          <ellipse cx="63" cy="102" rx="38" ry="9" fill="#b50417" stroke="#fa5866" strokeWidth="6" />
          <path d="M36 114Q37 145 54 159" fill="none" stroke="#ff8993" strokeWidth="3" />
        </g>
        <circle cx="22" cy="199" r="10" fill="url(#cycle-bead)" />
      </svg>
      <svg className="cycle-edge" viewBox="0 0 66 334">
        <circle cx="29" cy="14" r="11" fill="url(#cycle-bead)" />
        <circle cx="58" cy="34" r="3" fill="url(#cycle-bead)" />
        <g transform="translate(8 132) rotate(15 20 20)" stroke="#ff9ca7" strokeWidth="3" fill="none">
          <rect width="37" height="32" rx="5" />
          <path d="M0 8H37M8 -5V5M29 -5V5" />
          <path fill="#ff9ca7" d="M19 14Q10 26 19 26Q28 26 19 14Z" />
        </g>
        <use href="#cycle-drop" transform="translate(31 243) scale(.68)" />
        <use href="#cycle-heart" transform="translate(3 310) scale(.8)" />
      </svg>
    </div>
  );
}

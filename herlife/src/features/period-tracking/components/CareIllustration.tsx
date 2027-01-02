import { useId } from 'react';

type CareTopic = 'cramps' | 'back' | 'energy' | 'bloating' | 'mood';

export function CareIllustration({ topic, className }: { topic: CareTopic; className: string }) {
  const id = useId();
  const ruby = `url(#${id}-ruby)`;
  const blush = `url(#${id}-blush)`;

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id + '-ruby'} x2=".8" y2="1">
          <stop stopColor="#ff667e" /><stop offset=".5" stopColor="#dd103b" /><stop offset="1" stopColor="#900022" />
        </linearGradient>
        <radialGradient id={id + '-blush'} cx=".4" cy=".3" r=".75">
          <stop stopColor="#fff4f4" /><stop offset=".68" stopColor="#ffb5c2" /><stop offset="1" stopColor="#ef637e" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="52" fill="#ffe3eb" stroke="#ffc6d3" />
      <ellipse cx="60" cy="99" rx="33" ry="5" fill="#cf1641" opacity=".13" />
      <g fill={ruby}>
        <circle cx="17" cy="32" r="2.6" /><circle cx="102" cy="83" r="2" />
        <path d="M13 86q-10 14 0 14t0-14M98 17q-7 10 0 10t0-10" />
      </g>
      <g stroke="#ba1539" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {topic === 'cramps' && (
          <g transform="rotate(-14 56 60)">
            <path fill={ruby} d="M41 20h30l-6 13v5q18 1 18 16v32q0 10-11 10H40Q29 96 29 86V54q0-15 18-16v-5Z" />
            <rect x="40" y="17" width="32" height="6" rx="3" fill="#ff8fa7" />
            <rect x="44" y="31" width="24" height="6" rx="3" fill="#ffafbf" />
            <path d="M35 69V53q0-9 10-9" stroke="#ff9db1" strokeWidth="3" fill="none" />
            <path fill="#ffb6c7" d="M56 60c-11-13-22 4 0 17 22-13 11-30 0-17" />
            <path fill={ruby} stroke="none" d="M92 24h8l-9 8h6L80 42l8-9h-5Z" />
          </g>
        )}
        {topic === 'back' && (
          <>
            <path fill={blush} d="M49 30v9L26 46q-8 4-5 15l14 19 10-6-9-17 7 6 1 14-7 15q23 17 46 0l-7-15 3-22 10-7q-2-5-10-6l-11-3v-9Z" />
            <path fill="#900020" d="M46 26a13 13 0 1 0 26 0 13 13 0 1 0-26 0M44 16a10 10 0 1 0 20 0 10 10 0 1 0-20 0" />
            <path d="M59 47v24" strokeDasharray="2 4" />
            <path fill={blush} d="M34 73q8 7 19 9l-1 7q-16-2-22-12M85 44l-18 7 2 6 19-7Z" />
            <circle cx="60" cy="82" r="13" fill="#ff5274" opacity=".45" />
            <circle cx="60" cy="82" r="7" fill={ruby} /><circle cx="60" cy="82" r="2" fill="white" stroke="none" />
          </>
        )}
        {topic === 'energy' && (
          <>
            <rect x="33" y="25" width="17" height="7" rx="3" fill="#8a0022" />
            <rect x="24" y="31" width="35" height="52" rx="6" fill={blush} strokeWidth="3" />
            <rect x="30" y="68" width="23" height="9" rx="2" fill={ruby} />
            <path fill={blush} d="M47 87q5-13 39-20c19-4 18 27 4 26q-11-6-15 3c-10 15-33 8-28-9Z" />
            <path d="M55 88q6 7 11-2m13-5q6 6 10-3M68 40h6l-6 7h6m4-20h8l-8 9h8m3-22h9L89 24h9" strokeWidth="2.5" fill="none" />
          </>
        )}
        {topic === 'bloating' && (
          <>
            <path fill={blush} d="M36 19q-5 20 2 28L26 78q33 39 68 0L82 47q7-8 2-28Z" />
            <path fill={ruby} d="M36 19q24 19 48 0l-1 21H37ZM27 80q33 21 66 0-33 46-66 0Z" />
            <path d="M40 60q20-20 40 0M59 67v2" fill="none" />
            <path fill={blush} d="M35 20Q6 66 31 76l22 6q6-3 0-8L33 63l5-23ZM85 20q29 46 4 56l-22 6q-6-3 0-8l20-11-5-23Z" />
          </>
        )}
        {topic === 'mood' && (
          <>
            <path fill={ruby} d="M59 17c-10-12-20 3 0 14 20-11 10-26 0-14" />
            {[28, 60, 92].map((x, i) => (
              <g key={x} transform={`translate(${x} ${i === 1 ? 48 : 60})`}>
                <circle r="14" fill={blush} />
                <path d="M-5-3v1M5-3v1" strokeWidth="3" />
                <path d={['M-6 3Q0 11 6 3', 'M-5 5H5', 'M-6 7Q0-1 6 7'][i]} fill="none" strokeWidth="2" />
              </g>
            ))}
            <path fill={ruby} d="M60 99Q39 101 31 82q18-1 29 17Q81 101 89 82q-18-1-29 17" />
            <path fill={blush} d="M60 99Q43 86 60 70q17 16 0 29Z" />
          </>
        )}
      </g>
    </svg>
  );
}

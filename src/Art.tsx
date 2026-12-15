export function Art() {
  return (
    <svg className="art" viewBox="0 0 480 230" fill="none" aria-hidden>
      <defs>
        <linearGradient id="wing" x2=".9" y2="1">
          <stop stopColor="#b4a6ff" />
          <stop offset="1" stopColor="#6441dc" />
        </linearGradient>
        <linearGradient id="light" x2="1" y2=".6">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#d4cdff" />
        </linearGradient>
      </defs>
      <circle cx="318" cy="164" r="145" fill="#d9d0ff" opacity=".7" />
      <circle cx="318" cy="164" r="166" stroke="white" opacity=".75" />
      <path
        d="M5 193 Q83 205 132 151 C199 74 78 94 119 150 Q160 204 251 118"
        stroke="#967be8"
        strokeWidth="2"
        strokeDasharray="6 6"
      />
      <g transform="rotate(-8 300 100)">
        <path d="M169 78L420 36 252 120Z" fill="white" />
        <path d="M252 120L420 36 254 174Z" fill="#5535bd" />
        <path d="M254 174L283 133 315 141Z" fill="#35247b" />
        <path d="M278 130L420 36 366 196Z" fill="url(#wing)" />
        <path d="M169 78L420 36 249 111Z" fill="url(#light)" />
        <path d="M249 111L420 36 252 120Z" fill="#917af1" />
      </g>
      {[
        [148, 52, 1],
        [419, 161, 0.75],
        [215, 186, 0.55],
        [450, 62, 0.5],
        [82, 91, 0.45],
      ].map(([x, y, s]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ")scale(" + s + ")"}
          d="M0 -14 Q1 -1 12 0 Q1 1 0 14 Q-1 1 -12 0 Q-1 -1 0 -14"
          fill="#8060ea"
        />
      ))}
    </svg>
  );
}

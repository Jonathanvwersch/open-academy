import { AcademyMascot } from '../../components/academy-mascot.js';
import './sign-in-illustration.css';

export function SignInIllustration() {
  return (
    <div className="relative min-w-0 overflow-hidden bg-primary">
      <svg
        role="img"
        aria-label="The Open Academy turtle at the academy door"
        viewBox="40 50 525 480"
        className="absolute inset-0 size-full"
      >
        <g className="sign-in-door-light">
          <path d="M280 447h202l-142 59-267 6Z" fill="#798a6d" />
          <path d="M292 448h175l-130 46-216 10Z" fill="#a9b492" />
        </g>

        {/* Arched casing, recessed jamb and sill. */}
        <path d="M267 451V220a116 116 0 0 1 232 0v231Z" fill="#2b392e" />
        <path d="M262 447V217a115 115 0 0 1 230 0v230Z" fill="#aab79a" />
        <path d="M274 447V217a103 103 0 0 1 206 0v230Z" fill="#6d7d64" />
        <path d="M285 443V218a97 97 0 0 1 194 0v225Z" fill="#f1eed6" />
        <path d="M285 443V218a97 97 0 0 1 97-97c-53 10-84 51-84 102v220Z" fill="#d4dabe" />
        <path d="M259 444h234l-9 10H250Z" fill="#d9dfc7" />
        <path d="M250 454h234v4H250Z" fill="#819175" />

        <g className="sign-in-door" strokeLinejoin="round">
          <path
            d="M285 443V218a97 97 0 0 1 194 0v225Z"
            fill="#859776"
            stroke="#344535"
            strokeWidth="3"
          />
          <path
            d="M302 285v-66a80 80 0 0 1 160 0v66Zm0 23h160v115H302Z"
            fill="#788c6b"
            stroke="#5c7254"
            strokeWidth="3"
          />
          <path
            d="M307 280v-61a75 75 0 0 1 150 0 M307 418V313h150"
            fill="none"
            stroke="#95a585"
            strokeWidth="2"
          />
          <rect x="305" y="300" width="13" height="30" rx="6" fill="#4d5c44" />
          <circle cx="311" cy="308" r="8" fill="#dec486" stroke="#665d41" strokeWidth="2" />
          <circle cx="311" cy="321" r="1.7" fill="#29382d" />
        </g>
        <g className="sign-in-turtle">
          <svg aria-hidden="true" x="85" y="231" width="286" height="286" viewBox="0 0 160 160">
            <AcademyMascot celebrating decorative className="size-full" />
          </svg>
        </g>
      </svg>
    </div>
  );
}

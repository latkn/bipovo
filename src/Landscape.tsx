import { dom, group } from "./dom";

export default function Landscape() {
  return (
    <>
      <svg class="land" viewBox="0 0 760 278" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stop-color="#b9e3dd" />
            <stop offset=".64" stop-color="#ffeac4" />
            <stop offset="1" stop-color="#ffbf8f" />
          </linearGradient>
          <linearGradient id="water" x2="0" y2="1">
            <stop stop-color="#f8deae" />
            <stop offset="1" stop-color="#6dbbb3" />
          </linearGradient>
          <linearGradient id="fade">
            <stop stop-color="#d6eee7" />
            <stop offset=".36" stop-color="#dbefe7" stop-opacity=".96" />
            <stop offset=".67" stop-color="#d6eee7" stop-opacity="0" />
          </linearGradient>
          <path id="pine" d="M0 0l-4 14 2-1-6 13 4-2-7 14 9-2v7h4v-7l9 2-7-14 4 2-6-13 2 1z" />
          <filter id="grain">
            <feTurbulence baseFrequency=".68" numOctaves="3" stitchTiles="stitch" />
          </filter>
        </defs>
        <path fill="url(#sky)" d="M0 0h760v278H0z" />
        <circle cx="548" cy="112" r="52" fill="#ffb562" />
        <circle cx="548" cy="112" r="64" fill="none" stroke="#fff4cc" opacity=".6" />
        <path
          fill="#fff9dc"
          opacity=".78"
          d="M380 83h133l-25-3q-10-12-24-9-24-26-41-1-18-1-21 8zM596 46h140l-33-4q-3-10-21-9-16-18-32 1-13-3-24 8zM506 119h99l-60-6z"
        />
        <path fill="#e1ae80" d="M275 193l135-73 25 6 46-19 53 45 52-28 44 14 66-52 64 18v103H275" />
        <path fill="#85b7a4" d="M195 192l165-98 31 16 31 29 21-4 52 33 47 7 56-32 24-1 67-35 71 9v97H195" />
        <path fill="#519790" d="M180 190l96-85 88 16 79 48 69 21 54 1 43-21 151-51v100H180" />
        <path fill="url(#water)" d="M0 190h760v88H0z" />
        <g stroke="#fff0bc" stroke-linecap="round">
          {Array.from({ length: 20 }, (_, i) => i + 1).map((i) => (
            <path
              key={i}
              d={"M" + (535 + 12 * Math.sin(i * 8) - i) + " " + (189 + i * 4) + "h" + (20 + i * 1.6)}
              stroke-width={(i % 3) + 1}
            />
          ))}
        </g>
        <path fill="#326f6d" d="M760 137q-87 5-147 47l-54 18h201zM250 145q120 13 182 46l53 11H250z" />
        <g stroke="#214b50" stroke-width="3" fill="none">
          <path d="M647 168l9-80 10 80m-15-33 13 16m-3-16-12 16m7-55V66" />
          <circle cx="656" cy="65" r="4" fill="#f66e36" stroke="none" />
          <g stroke-width="2.4" stroke-linecap="round">
            <path d="M646 55q-8 10 0 20m20-20q8 10 0 20m-27-27q-15 17 0 34m34-34q15 17 0 34" />
            <path d="M451 44q8-1 12 6 3-8 11-9m-45 18q6 0 9 4 1-5 7-6m41-27q5-1 8 3 2-5 7-5" />
          </g>
        </g>
        <g fill="#20595a">
          <path d="M760 116L657 150l-54 39-35 6 192 3z" />
          {Array.from({ length: 26 }, (_, i) => i + 1).map((i) => (
            <use
              key={i}
              href="#pine"
              transform={
                "translate(" +
                (590 + i * 7) +
                " " +
                (185 - i * 3.1) +
                ") scale(" +
                (0.3 + (i % 5) * 0.15) +
                ") translate(0 -38)"
              }
            />
          ))}
        </g>
        <g fill="#143f46">
          <path d="M760 178q-98 37-180 62l-83 38h263z" />
          {Array.from({ length: 24 }, (_, i) => i + 1).map((i) => (
            <use
              key={i}
              href="#pine"
              transform={
                "translate(" +
                (554 + i * 9) +
                " " +
                (267 - i * 2.7) +
                ") scale(" +
                (0.45 + (i % 4) * i * 0.045) +
                ") translate(0 -38)"
              }
            />
          ))}
        </g>
        <path d="M0 0h760v278H0z" fill="url(#fade)" />
        <path d="M0 0h760v278H0z" filter="url(#grain)" opacity=".085" />
      </svg>
    </>
  );
}

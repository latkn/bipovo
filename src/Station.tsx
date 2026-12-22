import { dom, group } from "./dom";
import "./Station.css";

type StationProps = {
  identity: string;
  live: boolean;
  level: number;
  presence: string;
  mode: string;
};

export default function Station({ identity, live, level, presence, mode }: StationProps) {
  const shell =
    ["#ffbb79", "#b2e3cd", "#ccbbeb", "#ffad9a", "#99d4ed", "#ffe09c"][
      parseInt(identity.slice(-4), 16) % 6
    ] || "#b2e3cd";
  return (
    <>
      <svg
        aria-hidden="true"
        class="computer"
        viewBox="0 0 124 98"
        fill="none"
        stroke="#233f41"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <ellipse cx="62" cy="90" rx="56" ry="6" fill="#744b352b" stroke="none" />
        <path d="M37 69h50v12H37z" fill="#8a8171" />
        <rect x="22" y="12" width="80" height="64" rx="10" fill={shell} />
        <path d="M25 21q0-6 7-6h60" stroke="white" opacity=".65" />
        <path d="M25 66q0 7 8 7h59q7 0 7-7" stroke="#58301e" opacity=".15" stroke-width="4" />
        <rect x="30" y="20" width="64" height="39" rx="8" fill={live ? "#174b44" : "#203a40"} />
        <path d="M35 32v-4q0-3 4-3h18" stroke="#fff" opacity=".15" />
        {live ? (
          <g stroke="#a2ffd2" stroke-width="3.6">
            {[7, 15, 23, 10, 19, 12, 6].map((h, i) => (
              <path
                key={i}
                class="bar"
                d={
                  "M" + (41 + i * 7) + " " + (40 - Math.max(2, h * level) / 2) + "v" + Math.max(2, h * level)
                }
              />
            ))}
            <path
              d="M14 24q-7 9 0 18M8 19q-11 13 0 28M110 24q7 9 0 18M116 19q11 13 0 28"
              stroke="#175853"
              stroke-width="3"
            />
          </g>
        ) : presence === "break" ? (
          <g stroke="#ffdc97">
            <path d="M51 39h19v5q0 8-9 8t-10-8zM70 40q10 3 0 7M57 35q4-3 0-7M63 35q4-3 0-7" />
          </g>
        ) : presence === "away" ? (
          <g stroke="#bdd1cf">
            <path d="M45 42q4 4 8 0M69 42q4 4 8 0M59 49h4M69 29h5l-5 5h5M79 24h7l-7 8h7" />
          </g>
        ) : mode === "focus" ? (
          <g stroke="#baf6d9">
            <path d="M41 35h42M44 35q0 14 14 8l2-8m4 0 2 8q14 6 14-8M59 50h6" />
          </g>
        ) : mode !== "available" ? (
          <path d="M55 40h14" stroke="#ffac84" stroke-width="5" />
        ) : (
          <g stroke="#acffda" stroke-width="4">
            <path d="M49 34v6M75 34v6M56 45q6 8 12 0" />
            <path stroke="#ffb38f" stroke-width="2.5" d="M43 44h5M76 44h5" />
          </g>
        )}
        <path d="M33 66h14m4 0h3" />
        <circle
          cx="87"
          cy="66"
          r="3.4"
          fill={live ? "#ff634a" : presence === "online" ? "#65faab" : "#bcbdae"}
          stroke-width="1.7"
        />
        <path d="M28 80h68l7 10v3H21v-3z" fill="#f3e3c8" />
        <path d="M22 90h80M30 85h64" stroke-width="1.6" stroke-dasharray="4 3" />
      </svg>
    </>
  );
}

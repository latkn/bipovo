import { dom } from "./dom";
const icon = (d: string) => () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
export const Home = icon("M3 10L12 3 21 10V21H15V14H9V21H3Z");
export const Star = icon("M12 2L15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z");
export const LogOut = icon("M10 3H4V21H10M9 12H22L17 7M22 12L17 17");
export const Plus = icon("M4 12H20M12 4V20");
export const UserPlus = icon("M2 21V19Q2 14 9 14T16 19V21M9 3A4 4 0 1 1 8.99 3M16 9H22M19 6V12");
export const DoorOpen = icon("M2 21H22M5 21V4H18V21M5 4L13 2V21M10 12V13");
export const X = icon("M5 5L19 19M19 5L5 19");
export const ArrowUpRight = icon("M5 19L19 5H6M19 5V18");
const speaker = "M3 9H7L12 5V19L7 15H3Z";
export const VolumeX = icon(speaker + "M16 9L22 15M22 9L16 15");
export const Volume2 = icon(speaker + "M16 9Q19 12 16 15M19 6Q25 12 19 18");
export const Mic = icon("M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 11A7 7 0 0 0 19 11M12 18V22");
export const Radio = icon(
  "M10 12A2 2 0 1 1 14 12A2 2 0 1 1 10 12M8 8Q4 12 8 16M16 8Q20 12 16 16M5 5Q-2 12 5 19M19 5Q26 12 19 19",
);

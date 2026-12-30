import { SiSpotify, SiYoutube, SiCrunchyroll } from "react-icons/si";
import {
  BookOpen,
  Clapperboard,
  GraduationCap,
  Layers,
  MonitorPlay,
  Megaphone,
  ShoppingBag,
  Video,
  Flame,
  PenTool,
  Bot,
} from "lucide-react";
import { RiOpenaiFill } from "react-icons/ri";
import type { Product } from "./store";
export function Brand() {
  return (
    <span className="brand">
      <img src="/nova.svg" width="36" height="36" alt="" />
      <span>
        Digital Nova<span>360</span>
      </span>
    </span>
  );
}
function CapLogo() {
  return (
    <svg width="43" height="43" viewBox="0 0 50 50" aria-hidden="true">
      <path
        d="M45 6 6 30v4q0 3 3 3h32q3 0 3-3v-4L5 6M5 44l39-24v-4q0-3-3-3H9q-3 0-3 3v4l39 24"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="4.6"
      />
    </svg>
  );
}
export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width="34"
      height="34"
      viewBox="0 0 40 40"
      fill="currentColor"
    >
      <path d="M20 0C22 14 26 18 40 20C26 22 22 26 20 40C18 26 14 22 0 20C14 18 18 14 20 0Z" />
    </svg>
  );
}
const courses: Record<string, [typeof Video, string]> = {
  edit: [Clapperboard, "Edita como un pro"],
  pack: [Layers, "Recursos de video"],
  cutcourse: [Video, "CapCut Pro"],
  pc: [MonitorPlay, "CapCut PC"],
  design: [PenTool, "Diseño e IA"],
  shop: [ShoppingBag, "Tienda online"],
  ads: [Megaphone, "Meta Ads"],
  avatar: [Bot, "Influencer IA"],
  hotmart: [Flame, "Hotmart"],
  social: [GraduationCap, "Redes sociales"],
};
export function Artwork({ p }: { p: Product }) {
  const a = p.art;
  const [Icon, word] = courses[a] || [BookOpen, p.name];
  let logo;
  switch (a) {
    case "spotify":
      logo = (
        <>
          <SiSpotify />
          Spotify<sup>®</sup>
        </>
      );
      break;
    case "netflix":
      logo = (
        <svg className="netflix-logo" viewBox="0 0 270 78" aria-hidden="true">
          <path
            fill="currentColor"
            d="M2 74V3H14L31 43V3H43V69L30 70L14 33V72ZM51 3H84V15H64V29H80V41H64V55L84 54V66L51 68ZM90 3H130V15H116V64L103 65V15H90ZM136 3H170V15H149V29H166V41H149V64H136ZM177 3H190V54L210 55V67L177 65ZM215 3H228V69L215 68ZM233 3H246L253 23L259 3H270L259 35L270 74L257 72L251 50L244 71L232 70L245 35Z"
          />
        </svg>
      );
      break;
    case "gpt":
      logo = (
        <>
          <RiOpenaiFill />
          ChatGPT
        </>
      );
      break;
    case "capcut":
      logo = (
        <>
          <CapLogo />
          CapCut
        </>
      );
      break;
    case "canva":
      logo = "Canva";
      break;
    case "youtube":
      logo = (
        <>
          <SiYoutube />
          YouTube
        </>
      );
      break;
    case "crunchy":
      logo = (
        <>
          <SiCrunchyroll />
          crunchyroll
        </>
      );
      break;
    case "disney":
      logo = "Disney+";
      break;
    case "prime":
      logo = "prime video";
      break;
    case "max":
      logo = "HBO Max";
      break;
    case "dgo":
      logo = "DGO";
      break;
    default:
      logo = (
        <>
          <Icon />
          {word}
        </>
      );
  }
  return (
    <div
      className={"art art-" + a + (courses[a] ? " course-art" : "")}
      aria-hidden="true"
    >
      <div className="pattern"></div>
      <div className="wordmark">{logo}</div>
    </div>
  );
}
export function Doodles() {
  return (
    <svg
      className="doodles"
      viewBox="0 0 600 330"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#16141a" strokeLinecap="round" strokeWidth="4.5">
        <path d="M115 112q-12-16-25-20M125 98l-7-24M135 95l6-23" />
        <path d="M473 195q27-3 38 18t14-7q2-28 27 4" />
      </g>
      <g
        fill="#c5ff3f"
        stroke="#18151c"
        strokeWidth="2.4"
        strokeLinejoin="round"
      >
        <path d="M496 35q-1 40 27 46-30-1-37 33 0-35-27-43 28 0 37-36Z" />
        <path d="M116 143l-7 30h16l-40 51 10-37H79Z" />
      </g>
      <path
        d="M453 105q0 17 13 18-13 1-13 19-1-18-14-19 13-1 14-18ZM169 189q0 22 18 23-18 1-18 23-1-22-18-23 17-1 18-23Z"
        fill="white"
      />
      <path
        d="M454 241c28 14 45 40 13 34-22-4-20-35 10-20 26 12 58 20 104-17"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

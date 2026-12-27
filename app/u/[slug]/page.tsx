import type { Metadata } from "next";
import { Bebas_Neue, Monoton, My_Soul, Permanent_Marker } from "next/font/google";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import DownloadSheet from "@/app/components/DownloadSheet";
import StoreBadges from "@/app/components/StoreBadges";
import { NEST_API_URL } from "@/lib/api";

// Page ouverte par le QR code d'une carte de danseur quand on n'a pas l'app
// (avec l'app installée, le lien ouvre directement le profil).
// Polices de la phrase de la carte : même liste que l'app (constants/cardFonts) et l'API.
const mySoul = My_Soul({ weight: "400", subsets: ["latin"] });
const permanentMarker = Permanent_Marker({ weight: "400", subsets: ["latin"] });
const bebasNeue = Bebas_Neue({ weight: "400", subsets: ["latin"] });
const monoton = Monoton({ weight: "400", subsets: ["latin"] });

// Classes de chaque police (taille corrigée pour qu'elles paraissent de la même hauteur).
const QUOTE_FONTS: Record<string, string> = {
  classic: "font-sans text-[15px] font-extrabold",
  viewz: "font-display text-[15px] font-bold",
  signature: `${mySoul.className} text-[23px]`,
  graffiti: `${permanentMarker.className} text-[16px]`,
  poster: `${bebasNeue.className} text-[20px] tracking-[0.06em]`,
  neon: `${monoton.className} text-[16px] tracking-[0.02em]`,
};

// Effets de la phrase : même liste que l'app (constants/cardEffects) et l'API.
const QUOTE_EFFECTS: Record<string, string> = {
  none: "",
  glow: "text-[#FFF0FF] [text-shadow:0_0_0.35em_#E879F9,0_0_1em_#E879F9]",
  gradient: "bg-linear-to-r from-[#F0ABFC] via-[#D946EF] to-[#35D9FF] bg-clip-text text-transparent",
  glitch: "[text-shadow:-0.07em_0_rgba(53,217,255,0.9),0.07em_0_rgba(255,43,214,0.9)]",
  relief: "[text-shadow:0.08em_0.08em_0_#BF05E8]",
  chrome: "bg-[linear-gradient(180deg,#fff_0%,#EDEDF5_46%,#8B8B99_56%,#fff_70%,#C4C4D0_100%)] bg-clip-text text-transparent",
};

// Valeur venue de la base : seulement une clé propre à la table (jamais « constructor »…).
const pick = <T,>(table: Record<string, T>, key?: string | null): T | undefined =>
  key && Object.hasOwn(table, key) ? table[key] : undefined;

// Finitions de la carte : même liste que l'app (constants/cardStyles) et l'API.
// Chaque finition = des calques posés sur la photo (chacun porte sa position) ; les animations (légères) sont dans globals.css.
const GLITTER =
  "bg-size-[37px_41px,53px_47px] [mask-image:linear-gradient(180deg,#000_0%,#000_70%,transparent_85%)]";
const CARD_FINISHES: Record<string, string[]> = {
  none: [],
  holo: [
    "inset-0 card-holo bg-size-[200%_200%] bg-[linear-gradient(115deg,transparent_5%,rgba(255,110,199,0.22)_15%,rgba(255,211,110,0.22)_25%,rgba(110,255,176,0.22)_35%,rgba(110,200,255,0.22)_45%,rgba(179,110,255,0.22)_55%,rgba(255,110,199,0.22)_65%,rgba(255,211,110,0.22)_75%,rgba(110,255,176,0.22)_85%,transparent_95%)]",
  ],
  glitter: [
    `inset-0 card-twinkle ${GLITTER} bg-position-[0_0,19px_23px] bg-[radial-gradient(circle,rgba(255,255,255,0.95)_1px,transparent_1.6px),radial-gradient(circle,rgba(240,171,252,0.9)_1px,transparent_1.6px)]`,
    `inset-0 card-twinkle card-twinkle-late ${GLITTER} bg-position-[11px_29px,31px_7px] bg-[radial-gradient(circle,rgba(253,230,138,0.9)_0.9px,transparent_1.5px),radial-gradient(circle,rgba(165,243,252,0.9)_0.9px,transparent_1.5px)]`,
  ],
  chrome: [
    "inset-0 bg-[linear-gradient(120deg,transparent_18%,rgba(255,255,255,0.32)_26%,transparent_33%,transparent_56%,rgba(255,255,255,0.18)_62%,transparent_68%),linear-gradient(180deg,rgba(229,231,235,0.18),transparent_40%)]",
    // Éclat qui traverse la carte de temps en temps (bande inclinée plus haute que la carte)
    "card-sweep -top-[30%] left-[30%] h-[160%] w-[40%] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.4),transparent)]",
  ],
  vhs: [
    "inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.3)_0_1px,transparent_1px_3px),linear-gradient(90deg,rgba(53,217,255,0.16),transparent_12%,transparent_88%,rgba(255,43,214,0.16))]",
    // Bande de défilement qui descend
    "card-band inset-x-0 h-[11px] bg-[linear-gradient(180deg,rgba(255,255,255,0.08)_0_80%,rgba(255,255,255,0.14)_80%)]",
  ],
  // Glitch au repos : fines lignes et bords colorés (les tranches qui glissent sont plus bas)
  glitch: [
    "inset-0 bg-[linear-gradient(90deg,rgba(53,217,255,0.14),transparent_10%,transparent_90%,rgba(255,43,214,0.14))]",
    "inset-x-0 top-[27%] h-[1.5px] bg-[rgba(53,217,255,0.35)]",
    "left-[30%] right-0 top-[45%] h-px bg-[rgba(255,43,214,0.4)]",
    "left-0 right-[45%] top-[58%] h-[2px] bg-[rgba(255,255,255,0.18)]",
  ],
  aurora: [
    "card-aurora -inset-[10%] bg-[radial-gradient(circle_at_22%_18%,rgba(52,211,153,0.45),transparent_40%),radial-gradient(circle_at_78%_12%,rgba(168,85,247,0.45),transparent_42%),radial-gradient(circle_at_48%_34%,rgba(34,211,238,0.32),transparent_36%)]",
  ],
  retro: [
    "inset-x-0 top-[46%] h-[28%] bg-[linear-gradient(180deg,transparent,rgba(255,43,214,0.28)_50%,rgba(191,5,232,0.12)_56%,transparent)]",
    // Grille en perspective qui défile vers soi, sous un horizon rose
    "card-retro -inset-x-1/2 top-[60%] h-[90%] origin-top border-t-2 border-[#F0ABFC] [transform:perspective(140px)_rotateX(62deg)] bg-[linear-gradient(90deg,rgba(232,121,249,0.4)_1px,transparent_1px),linear-gradient(0deg,rgba(232,121,249,0.55)_1px,transparent_1px)] bg-size-[26px_26px]",
  ],
  bokeh: [
    "card-bokeh inset-x-0 -top-[10%] h-[130%] bg-[radial-gradient(circle_at_14%_22%,rgba(240,171,252,0.32)_0_20px,transparent_24px),radial-gradient(circle_at_72%_14%,rgba(253,230,138,0.28)_0_14px,transparent_18px),radial-gradient(circle_at_86%_40%,rgba(103,232,249,0.28)_0_24px,transparent_28px),radial-gradient(circle_at_30%_52%,rgba(192,132,252,0.3)_0_16px,transparent_20px),radial-gradient(circle_at_58%_66%,rgba(251,113,133,0.26)_0_22px,transparent_26px),radial-gradient(circle_at_20%_80%,rgba(103,232,249,0.24)_0_12px,transparent_16px),radial-gradient(circle_at_80%_88%,rgba(240,171,252,0.26)_0_18px,transparent_22px)]",
  ],
  film: [
    "inset-0 bg-[rgba(255,180,90,0.07)]",
    "card-leak -right-[35%] -top-[15%] h-[62%] w-[110%] bg-[radial-gradient(circle,rgba(251,146,60,0.42),transparent_65%)]",
    // Grain de pellicule : un vrai bruit (public/images/card-grain.svg) qui frémit
    "card-grain -inset-[10%] bg-[url(/images/card-grain.svg)] bg-size-[180px_180px] opacity-20",
    "inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_55%,rgba(0,0,0,0.6))]",
  ],
};

// Bordures : néon = lueur, les autres = trait en dégradé (le masque ne garde que le cadre).
const BORDER_MASK = "p-[5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]";
const CARD_BORDERS: Record<string, string> = {
  none: "",
  // Néon : tube rose au cœur blanc et lueur vers l'intérieur, qui respire et grésille
  neon: "card-neon shadow-[inset_0_0_0_3px_#FFFFFF,inset_0_0_0_6px_#F0ABFC,inset_0_0_26px_6px_rgba(217,70,239,0.5)]",
  gold: `${BORDER_MASK} bg-[linear-gradient(135deg,#FEF3C7,#F59E0B,#FDE68A,#B45309,#FCD34D)]`,
  holo: `${BORDER_MASK} bg-[linear-gradient(135deg,#FF6EC7,#FFD36E,#6EFFB0,#6EC8FF,#B36EFF)]`,
  chrome: `${BORDER_MASK} bg-[linear-gradient(135deg,#FFFFFF,#9CA3AF,#F3F4F6,#6B7280,#E5E7EB)]`,
  rose: `${BORDER_MASK} bg-[linear-gradient(135deg,#FFE4E6,#FB7185,#FECDD3,#BE185D,#FDA4AF)]`,
  // Ampoules : bandeau sombre bordé d'ampoules dorées (réparties pile sur chaque bord) qui clignotent
  bulbs:
    "card-bulbs p-[14px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)] bg-[radial-gradient(circle,#FFFFFF_0_1px,#FDE68A_1.5px_3px,rgba(251,191,36,0.35)_3.5px_5px,transparent_5.5px),linear-gradient(rgba(20,8,32,0.8),rgba(20,8,32,0.8))] bg-size-[14px_14px,auto] [background-repeat:space,no-repeat]",
  fire: `card-fire ${BORDER_MASK} bg-[linear-gradient(0deg,#FDE047,#FB923C,#EF4444,#B91C1C)]`,
};

// Glitch : tranches de la photo qui glissent de côté, teintées, pendant les rafales (globals.css).
const GLITCH_SLICES = [
  { clip: "[clip-path:inset(10%_0_86%_0)]", move: "[--dx:-34px]", tint: "bg-[rgba(53,217,255,0.4)]" },
  { clip: "[clip-path:inset(22%_0_68%_0)]", move: "[--dx:46px]", tint: "bg-[rgba(255,43,214,0.35)]" },
  { clip: "[clip-path:inset(38%_0_57%_0)]", move: "[--dx:-22px]", tint: "bg-[rgba(53,217,255,0.35)]" },
  { clip: "[clip-path:inset(47%_0_41%_0)]", move: "[--dx:58px]", tint: "bg-[rgba(255,43,214,0.3)]" },
  { clip: "[clip-path:inset(66%_0_28%_0)]", move: "[--dx:-40px]", tint: "bg-[rgba(53,217,255,0.35)]" },
];

type DancerCard = {
  username: string;
  slug: string;
  memberNumber: number;
  city: string | null;
  quote: string | null;
  quoteFont?: string | null;
  quoteEffect?: string | null;
  cardFinish?: string | null;
  cardBorder?: string | null;
  styles: string[];
  photoUrl: string;
};

async function getCard(slug: string): Promise<DancerCard | null> {
  const response = await fetch(`${NEST_API_URL}/users/${encodeURIComponent(slug)}/card`, { next: { revalidate: 60 } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Carte indisponible (${response.status})`);
  return response.json();
}

export async function generateMetadata({ params }: PageProps<"/u/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const card = await getCard(slug).catch(() => null);
  if (!card) return { title: "Carte introuvable" };
  const title = `@${card.username}`;
  const description = card.quote ?? `La carte de danseur de @${card.username} sur ViewZ.`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: card.photoUrl }] },
  };
}

export default async function DancerCardPage({ params }: PageProps<"/u/[slug]">) {
  const { slug } = await params;
  const card = await getCard(slug);
  if (!card) notFound();

  const link = `viewz.fr/u/${card.slug}`;
  const finish = pick(CARD_FINISHES, card.cardFinish) ?? [];
  const border = pick(CARD_BORDERS, card.cardBorder) ?? "";
  const qrSvg = await QRCode.toString(`https://${link}`, { type: "svg", margin: 0, color: { dark: "#1a0f2e", light: "#ffffff" } });

  return (
    <main className="flex flex-1 flex-col items-center px-5 pb-36 pt-28 lg:pb-16">
      <div className="relative aspect-[9/16] w-full max-w-[380px] overflow-hidden rounded-[28px] border border-line shadow-[0_30px_80px_-20px_rgba(113,51,218,0.55)]">
        {/* Glitch : toute la carte (photo, textes, QR) tremble pendant les rafales */}
        <div className={`absolute inset-0 ${card.cardFinish === "glitch" ? "card-glitch-shake" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- photo hébergée sur R2 */}
          <img src={card.photoUrl} alt={`@${card.username}`} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent via-45% to-black/90" />
          {finish.map((layer) => (
            <div key={layer} className={`pointer-events-none absolute ${layer}`} />
          ))}
          {card.cardFinish === "glitch" &&
            GLITCH_SLICES.map((slice) => (
              <div key={slice.clip} className={`card-slice pointer-events-none absolute inset-0 ${slice.clip} ${slice.move}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div className={`absolute inset-0 ${slice.tint}`} />
              </div>
            ))}
          {card.cardFinish === "vhs" && (
            <span className="card-blink absolute left-5 top-[60px] text-[12px] font-black tracking-[0.15em] text-white [text-shadow:1px_0_rgba(255,43,214,0.8)]">PLAY ▶︎</span>
          )}

          <span className="absolute left-5 top-5 rounded-full bg-black/45 px-3.5 py-1.5 text-[13px] font-extrabold tracking-wider text-white backdrop-blur">
            N° {String(card.memberNumber).padStart(4, "0")}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/viewz-mark.png" alt="ViewZ" className="absolute right-5 top-5 h-8 w-auto" />

          <div className="absolute inset-x-5 bottom-5 flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[30px] font-black leading-tight text-white">@{card.username}</p>
              {card.styles.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {card.styles.map((style) => (
                    <span key={style} className="rounded-full border border-white/35 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                      {style}
                    </span>
                  ))}
                </div>
              )}
              {/* La phrase sur sa ligne, dans sa police ; la ville en dessous */}
              {card.quote && (
                <p className={`mt-3 truncate leading-tight text-white ${QUOTE_FONTS[card.quoteFont ?? "classic"] ?? QUOTE_FONTS.classic}`}>
                  <span className={pick(QUOTE_EFFECTS, card.quoteEffect) ?? ""}>{card.quote}</span>
                </p>
              )}
              {card.city && <p className={`${card.quote ? "mt-1" : "mt-3"} text-[11px] font-extrabold uppercase tracking-wider text-white/80`}>{card.city}</p>}
            </div>
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="h-[92px] w-[92px] rounded-2xl bg-white p-2.5" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <span className="text-[10px] font-bold text-white/85">{link}</span>
            </div>
          </div>
        </div>
        {border && <div className={`pointer-events-none absolute inset-0 rounded-[28px] ${border}`} />}
      </div>

      <h1 className="mt-10 text-center font-display text-2xl font-black text-ink">Retrouve @{card.username} sur ViewZ</h1>
      <p className="mt-2 max-w-sm text-center text-sm text-muted">Le réseau des danseurs : télécharge l’app pour voir son profil, ses vidéos et danser avec lui.</p>
      <StoreBadges className="mt-6 justify-center gap-3" badgeClassName="h-11" />

      {/* Mobile : bouton d'installation toujours visible, ouvre le choix App Store / Google Play */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black via-black/80 to-transparent px-4 pt-10 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
        <DownloadSheet label="Installer ViewZ" className="pointer-events-auto mx-auto flex w-full max-w-[420px] justify-center py-4 text-base" />
      </div>
    </main>
  );
}

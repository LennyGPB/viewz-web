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

type DancerCard = {
  username: string;
  slug: string;
  memberNumber: number;
  city: string | null;
  quote: string | null;
  quoteFont?: string | null;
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
  const qrSvg = await QRCode.toString(`https://${link}`, { type: "svg", margin: 0, color: { dark: "#1a0f2e", light: "#ffffff" } });

  return (
    <main className="flex flex-1 flex-col items-center px-5 pb-36 pt-28 lg:pb-16">
      <div className="relative aspect-[9/16] w-full max-w-[380px] overflow-hidden rounded-[28px] border border-line shadow-[0_30px_80px_-20px_rgba(113,51,218,0.55)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo hébergée sur R2 */}
        <img src={card.photoUrl} alt={`@${card.username}`} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent via-45% to-black/90" />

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
            {card.quote && <p className={`mt-3 truncate leading-tight text-white ${QUOTE_FONTS[card.quoteFont ?? "classic"] ?? QUOTE_FONTS.classic}`}>{card.quote}</p>}
            {card.city && <p className={`${card.quote ? "mt-1" : "mt-3"} text-[11px] font-extrabold uppercase tracking-wider text-white/80`}>{card.city}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <div className="h-[92px] w-[92px] rounded-2xl bg-white p-2.5" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <span className="text-[10px] font-bold text-white/85">{link}</span>
          </div>
        </div>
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

import { PageData } from './types';

export type AudioPlan = {
  basePath: string;
  coverFile?: string | null;
  pairedUntil?: number;
  singlePages?: number[];
  pageMap?: Record<number, string>;
  tracks?: Array<{
    start_page: number;
    end_page?: number;
    single_page: boolean;
    url: string;
  }>;
};

export type ComicDefinition = {
  id: string;
  title: string;
  tag: string;
  cover: string;
  pages: PageData[];
  audio: AudioPlan;
  pdfPath?: string;
};

// The app will prioritize loading this PDF if set on a comic.
export const DEFAULT_PDF_PATH = "";

// 'app' = Share button copies the App Link (?page=X)
// 'pdf' = Share button copies the PDF Link
export const SHARE_MODE: 'app' | 'pdf' = 'app';

// If users want to download the PDF, this is the link used.
export const PDF_PUBLIC_URL = "https://mrcircuittech.com/issue1.pdf";

// --- Comic #1: Heart of the Grid ---
const GRID_ASSET_BASE = "/comicbook";
export const GRID_PAGES: PageData[] = [
  ...Array.from({ length: 15 }, (_, i) => ({
    id: i,
    imageUrl: `${GRID_ASSET_BASE}/${i}.png`,
    transcript: i === 0
      ? "Adventures of Mr. Circuit: Heart of the Grid. Issue #1."
      : `Page ${i}`,
    isCover: i === 0
  })),
  {
    id: 15,
    imageUrl: `${GRID_ASSET_BASE}/backcover.png`,
    transcript: "Back Cover",
    isCover: false
  }
];

// --- Comic #2: Santa Special ---
const SANTA_ASSET_BASE = "/santacomic";
export const SANTA_PAGES: PageData[] = [
  {
    id: 0,
    imageUrl: `${SANTA_ASSET_BASE}/cover.jpg`,
    transcript: "Mr. Circuit Holiday Special cover",
    isCover: true
  },
  ...Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    imageUrl: `${SANTA_ASSET_BASE}/${i + 1}.png`,
    transcript: `Page ${i + 1}`,
    isCover: false
  }))
];

export const COMICS: ComicDefinition[] = [
  {
    id: 'grid-1',
    title: "Adventures of Mr. Circuit: Heart of the Grid #1",
    tag: "Now Playing",
    cover: `${GRID_ASSET_BASE}/0.png`,
    pages: GRID_PAGES,
    audio: {
      basePath: "/audio",
      coverFile: "cover.mp3",
      pairedUntil: 14
    },
    pdfPath: DEFAULT_PDF_PATH || undefined
  },
  {
    id: 'grid-xmas',
    title: "Mr. Circuit: Christmas Edition",
    tag: "Now Playing",
    cover: `/santacomic/cover.jpg`,
    pages: SANTA_PAGES,
    audio: {
      basePath: "/santaaudio",
      coverFile: "coverpage.mp3",
      pairedUntil: 24,
      singlePages: [25]
    }
  }
];

export const DEFAULT_COMIC_ID = COMICS[0].id;

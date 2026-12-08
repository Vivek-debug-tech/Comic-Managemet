
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Flipbook } from './components/Flipbook';
import { ComicControls } from './components/ComicControls';
import { DEFAULT_PDF_PATH, SHARE_MODE, PDF_PUBLIC_URL, COMICS, DEFAULT_COMIC_ID, ComicDefinition } from './constants';
import { Sheet, PageData } from './types';
import { playFlipSound } from './services/geminiService';
import { Loader2, Zap, Cpu, Eye, EyeOff, BookOpen, Lock, Sparkles, KeyRound, ArrowLeftCircle } from 'lucide-react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import SubscriptionAccess from './SubscriptionAccess';
import SubscriptionComics from './SubscriptionComics';

const SAMPLE_BOOKS = COMICS.map(comic => ({
  id: comic.id,
  title: comic.title,
  tag: comic.tag,
  cover: comic.cover,
  available: true
}));

const sampleComicIds = new Set(COMICS.map(c => c.id));
const isSampleComic = (id: string) => sampleComicIds.has(id);

// Helper to resolve backend asset paths (covers, uploads) to absolute URL in dev.
function resolveBackendAsset(p: string) {
  if (!p) return p;
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  // If path looks like /uploads/... and we're running locally, prefix backend base
  if (p.startsWith('/uploads')) {
    const devBase = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001';
    return `${devBase}${p}`;
  }
  return p;
}

// Safe localStorage helpers to handle private/incognito mode
function getFromStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.warn('localStorage getItem failed:', e);
    return null;
  }
}

function setInStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('localStorage setItem failed (private mode?):', e);
    return false;
  }
}

const App: React.FC = () => {
  const navigate = useNavigate();
  // State
  const [currentSheetIndex, setCurrentSheetIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(() => {
    const saved = getFromStorage('zoomLevel');
    return saved ? parseFloat(saved) : 1;
  });
  const [showText, setShowText] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [showSubscriptionPage, setShowSubscriptionPage] = useState(false);
  const [subscriptionTarget, setSubscriptionTarget] = useState<string | null>(null);
  const [subscriptionCode, setSubscriptionCode] = useState("");
  const [subscriptionError, setSubscriptionError] = useState("");
  const [subscriptionAccessMap, setSubscriptionAccessMap] = useState<Record<string, number>>({});
  const [subscriptionStartDate, setSubscriptionStartDate] = useState<string | null>(() => getFromStorage('subscriptionStartDate'));
  const [subscriptionExpiresAt, setSubscriptionExpiresAt] = useState<string | null>(() => {
    const startDate = getFromStorage('subscriptionStartDate');
    if (startDate) {
      const expiry = new Date(startDate);
      expiry.setFullYear(expiry.getFullYear() + 1);
      return expiry.toISOString();
    }
    return getFromStorage('subscriptionExpiresAt');
  });
  const [selectedBook, setSelectedBook] = useState<string>(DEFAULT_COMIC_ID);
  const [activeComicId, setActiveComicId] = useState<string>(DEFAULT_COMIC_ID);
  const [accessError, setAccessError] = useState("");
  const [libraryBooks, setLibraryBooks] = useState(SAMPLE_BOOKS);
  const [activeComicRemote, setActiveComicRemote] = useState<any>(null);

  // Content State
  const [pages, setPages] = useState<PageData[]>([]);
  // Only show loading screen if we actually have a PDF URL to fetch
  const [isLoadingPdf, setIsLoadingPdf] = useState(!!DEFAULT_PDF_PATH);
  const [isLoadingComic, setIsLoadingComic] = useState(false);
  const [pageLoadError, setPageLoadError] = useState<string>('');
  const [comicFetchError, setComicFetchError] = useState<{ message: string; comicId: string } | null>(null);
  const [isLoadingComicsList, setIsLoadingComicsList] = useState(true);

  // Audio State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'error' | 'success' } | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const accessInputRef = useRef<HTMLInputElement>(null);

  // Toast helper
  const showToast = (message: string, type: 'info' | 'error' | 'success' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check subscription expiry on mount
  useEffect(() => {
    if (subscriptionExpiresAt) {
      const expiry = new Date(subscriptionExpiresAt);
      const now = new Date();
      if (now > expiry) {
        // Subscription expired - clear storage
        console.log('Subscription expired, clearing credentials');
        setInStorage('subscriptionStartDate', '');
        setInStorage('subscriptionExpiresAt', '');
        setInStorage('sub_access_all', '');
        setSubscriptionStartDate(null);
        setSubscriptionExpiresAt(null);
        setHasAccess(false);
        showToast('Your subscription has expired. Please enter a new access code.', 'error');
      } else {
        // Valid subscription exists - auto-grant access
        console.log('Valid subscription found, granting access');
        setHasAccess(true);
      }
    }
  }, []);

  // Redirect to home if on reader page without pages loaded (e.g., after refresh)
  useEffect(() => {
    if (window.location.pathname === '/reader' && pages.length === 0 && !isLoadingPdf && !isLoadingComic) {
      console.log('[READER GUARD] No pages loaded on reader, redirecting to home');
      navigate('/');
    }
  }, [pages.length, isLoadingPdf, isLoadingComic, navigate]);

  // Try to load activeComic from localStorage if present (for subscription comics)
  const activeComic: ComicDefinition = useMemo(
    () => {
      // Prefer a remote-provided active comic when available
      if ((activeComicRemote as any)?.id === activeComicId) {
        console.log('[ACTIVECOMIC SOURCE] Using activeComicRemote, audio:', activeComicRemote.audio);
        return activeComicRemote as any;
      }
      // Try to load from localStorage (for subscription comics)
      try {
        const stored = localStorage.getItem('activeComic');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.id === activeComicId) {
            console.log('[ACTIVECOMIC SOURCE] Using localStorage, audio:', parsed.audio);
            return parsed;
          }
        }
      } catch {}
      const fallback = COMICS.find(c => c.id === activeComicId) || COMICS[0];
      console.log('[ACTIVECOMIC SOURCE] Using COMICS fallback, audio:', fallback.audio);
      return fallback;
    },
    [activeComicId, activeComicRemote]
  );

  const hasLocalSubscription = (comicId: string) => {
    if (!comicId) return false;
    // check in-memory map
    const mapVal = subscriptionAccessMap[comicId];
    if (mapVal && mapVal > Date.now()) return true;
    // check localStorage with safe helper
    const rawAll = getFromStorage('sub_access_all');
    if (rawAll) {
      const tsAll = parseInt(rawAll, 10);
      if (!isNaN(tsAll) && tsAll > Date.now()) {
        // hydrate individual map entry
        setSubscriptionAccessMap(m => ({ ...m, [comicId]: tsAll }));
        return true;
      }
    }
    const raw = getFromStorage(`sub_access_${comicId}`);
    if (!raw) return false;
    const ts = parseInt(raw, 10);
    if (isNaN(ts)) return false;
    if (ts > Date.now()) {
      // hydrate map
      setSubscriptionAccessMap(m => ({ ...m, [comicId]: ts }));
      return true;
    }
    return false;
  }

  // --- BACKGROUND EFFECTS RENDERER ---
  const BackgroundEffects = useMemo(() => {
    // Generate random horizontal power lines
    const linesH = Array.from({ length: 5 }).map((_, i) => (
      <div
        key={`h-${i}`}
        className="power-line-h"
        style={{
          top: `${10 + Math.random() * 80}%`, // Avoid very top/bottom
          animationDelay: `${Math.random() * 5}s`,
          animationDuration: `${3 + Math.random() * 4}s`
        }}
      />
    ));

    // Generate random vertical power lines
    const linesV = Array.from({ length: 4 }).map((_, i) => (
      <div
        key={`v-${i}`}
        className="power-line-v"
        style={{
          left: `${10 + Math.random() * 80}%`, // Avoid very left/right
          animationDelay: `${Math.random() * 5}s`,
          animationDuration: `${4 + Math.random() * 5}s`
        }}
      />
    ));

    // Generate floating tech bits
    const bits = Array.from({ length: 12 }).map((_, i) => (
      <div
        key={`b-${i}`}
        className="floating-bit"
        style={{
          width: `${10 + Math.random() * 40}px`,
          height: `${10 + Math.random() * 40}px`,
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 10}s`,
          animationDuration: `${10 + Math.random() * 15}s`
        }}
      />
    ));

    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-[5]">
        {linesH}
        {linesV}
        {bits}
        {/* Circuit Board Pattern */}
        <div className="absolute inset-0 bg-circuit-pattern opacity-10"></div>
        {/* Christmas Lights */}
        <div className="xmas-wire">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={`bulb-${i}`}
              className="xmas-bulb"
              style={{
                left: `${(i + 1) * 5}%`,
                backgroundColor: i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#22c55e' : '#eab308',
                color: i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#22c55e' : '#eab308',
                animationDelay: `${i * 0.1}s`
              }}
            />
          ))}
        </div>
      </div>
    );
  }, []);

  // --- PDF RENDERING LOGIC ---

  const fetchPdfWithFallback = async (url: string): Promise<ArrayBuffer> => {
    // Helper to attempt fetch with timeout
    const fetchWithTimeout = async (input: RequestInfo, init?: RequestInit, timeout = 10000) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      try {
        const response = await fetch(input, { ...init, signal: controller.signal });
        clearTimeout(id);
        return response;
      } catch (error) {
        clearTimeout(id);
        throw error;
      }
    };

    // Strategy 1: Direct Fetch
    try {
      console.log("PDF Strategy 1: Direct Fetch");
      const res = await fetchWithTimeout(url, { credentials: 'omit' });
      if (res.ok) return await res.arrayBuffer();
    } catch (e) {
      console.warn("Strategy 1 failed:", e);
    }

    // Strategy 2: CorsProxy.io
    try {
      console.log("PDF Strategy 2: CorsProxy.io");
      const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
      const res = await fetchWithTimeout(proxyUrl, { credentials: 'omit' });
      if (res.ok) return await res.arrayBuffer();
    } catch (e) {
      console.warn("Strategy 2 failed:", e);
    }

    // Strategy 3: AllOrigins
    try {
      console.log("PDF Strategy 3: AllOrigins");
      const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
      const res = await fetchWithTimeout(proxyUrl, { credentials: 'omit' });
      if (res.ok) return await res.arrayBuffer();
    } catch (e) {
      console.warn("Strategy 3 failed:", e);
    }

    // Strategy 4: ThingProxy
    try {
      console.log("PDF Strategy 4: ThingProxy");
      const proxyUrl = `https://thingproxy.freeboard.io/fetch/${url}`;
      const res = await fetchWithTimeout(proxyUrl, { credentials: 'omit' });
      if (res.ok) return await res.arrayBuffer();
    } catch (e) {
      console.warn("Strategy 4 failed:", e);
    }

    throw new Error("Unable to load PDF: All fetch strategies failed.");
  };

  const renderPdfToPages = async (urlOrData: string | Uint8Array, filename?: string) => {
    try {
      setIsLoadingPdf(true);
      if (!window.pdfjsLib) {
        throw new Error("PDF Library not loaded");
      }

      let docInitParams: any = urlOrData;

      if (typeof urlOrData === 'string') {
        const buffer = await fetchPdfWithFallback(urlOrData);
        docInitParams = new Uint8Array(buffer);
      }

      const loadingTask = window.pdfjsLib.getDocument(docInitParams);
      const pdf = await loadingTask.promise;

      const newPages: PageData[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        if (!context) continue;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;

        const textContent = await page.getTextContent();
        const textItems = textContent.items.map((item: any) => item.str).join(' ');

        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));

        if (blob) {
          newPages.push({
            id: i,
            imageUrl: URL.createObjectURL(blob),
            transcript: textItems || `Page ${i}`,
            isCover: i === 1
          });
        }
      }

      setPages(newPages);
      setCurrentSheetIndex(0);
      
      // Check if pages loaded successfully
      if (newPages.length === 0) {
        const errorMsg = 'PDF rendered with 0 pages';
        console.error('Page load error:', errorMsg, { pdfUrl: urlOrData, filename });
        setPageLoadError('Failed to extract pages from PDF. The file may be corrupted or empty.');
      } else {
        console.log(`Successfully loaded ${newPages.length} pages from PDF`);
        setPageLoadError('');
      }
    } catch (error) {
      console.error("Error loading PDF:", error);
      if (activeComic?.pages?.length) {
        console.warn("Using fallback pages due to load error.");
        setPages(activeComic.pages);
        setPageLoadError('');
      } else {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error('Page load failed with no fallback:', { error: errorMsg, comic: activeComic?.title });
        setPageLoadError(`Failed to load PDF: ${errorMsg}`);
      }
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const loadComicPages = (comic: ComicDefinition) => {
    stopLocalAudio();
    setCurrentSheetIndex(0);
    setIsPlayingAudio(false);
    setIsAudioLoading(false);
    setPageLoadError('');

    console.log('loadComicPages called for:', comic.title);
    console.log('Comic has pages:', comic.pages?.length);
    if (comic.pages && comic.pages.length > 0) {
      console.log('First page structure:', comic.pages[0]);
    }

    if (comic.pdfPath) {
      renderPdfToPages(comic.pdfPath);
      return;
    }

    // Defensive: If pages is missing or not an array, show error and prevent crash
    if (!comic.pages || !Array.isArray(comic.pages) || comic.pages.length === 0) {
      const errorMsg = 'Comic has no pages defined';
      console.error('Page load error:', errorMsg, { comicId: comic.id, comicTitle: comic.title });
      setPages([]);
      setPageLoadError('This comic has no pages to display. Please select a different comic.');
      return;
    }

    setPages(comic.pages);
    setIsLoadingPdf(false);
    console.log(`Loaded ${comic.pages.length} pages for comic: ${comic.title}`);
    console.log('Pages state updated, first page:', comic.pages[0]);
    setPageLoadError('');
  };

  // --- INITIALIZATION & COMIC SWITCHING ---
  useEffect(() => {
    if (!hasAccess) return;
    
    // For subscription comics, try to sync from localStorage to activeComicRemote first
    if (!isSampleComic(activeComicId)) {
      try {
        const stored = localStorage.getItem('activeComic');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.id === activeComicId && parsed.pages && parsed.pages.length > 0) {
            console.log('[USEEFFECT] Syncing subscription comic from localStorage to activeComicRemote');
            console.log('[USEEFFECT] parsed.audio:', parsed.audio);
            setActiveComicRemote(parsed);
            return; // Let the activeComicRemote effect handle loading
          }
        }
      } catch (e) {
        console.error('Failed to parse stored comic:', e);
      }
    }
    
    if (!activeComic) {
      console.warn('activeComic is null/undefined, cannot load pages');
      return;
    }
    // If activeComic has pages, load them directly
    if (activeComic.pages && activeComic.pages.length > 0) {
      loadComicPages(activeComic);
    } else {
      // If activeComic has no pages but has an ID, fetch from backend
      console.log('activeComic has no pages, fetching from backend...');
      fetchAndSetActiveComic(activeComic.id).then(result => {
        if (!result.success) {
          console.error('Failed to fetch comic from backend:', result.error);
          setPageLoadError(result.error || 'Failed to load comic pages');
        }
      });
    }
  }, [activeComicId, hasAccess]);

  // When activeComicRemote is updated, reload pages if it matches activeComicId
  useEffect(() => {
    if (!activeComicRemote) return;
    if ((activeComicRemote as any).id === activeComicId && hasAccess) {
      console.log('Loading pages from activeComicRemote:', (activeComicRemote as any).title);
      loadComicPages(activeComicRemote as any);
    }
  }, [activeComicRemote, hasAccess]);

  // On mount, attempt to load published comics from backend reader API and replace sample list.
  useEffect(() => {
    const fetchComics = async () => {
      setIsLoadingComicsList(true);
      try {
        const tryFetch = async (path: string) => {
          try {
            return await fetch(path);
          } catch (e) {
            // fallback to backend absolute
            const fallback = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001';
            return await fetch(fallback + path);
          }
        };
        const res = await tryFetch('/api/reader/comics');
        if (!res.ok) {
          setIsLoadingComicsList(false);
          return;
        }
        const json = await res.json();
        const raw = (json.data || []);
        const list = await Promise.all(raw.map(async (c: any) => {
          // prefer different possible cover fields
          let coverVal = c.cover || c.cover_url || c.coverUrl || '';
          // if no cover, try to fetch comic detail to find a cover page
          if (!coverVal) {
            try {
              const tryFetch = async (path: string) => {
                try { return await fetch(path); } catch (e) { const fallback = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001'; return await fetch(fallback + path); }
              };
              const detailRes = await tryFetch(`/api/reader/comics/${c.id}`);
              if (detailRes.ok) {
                const detailJson = await detailRes.json();
                const pages = detailJson.data?.pages || [];
                const coverPage = pages.find((p: any) => p.is_cover) || pages[0];
                if (coverPage) coverVal = coverPage.image_url || coverPage.imageUrl || coverPage.url || '';
              }
            } catch (e) { /* ignore */ }
          }

          return {
            id: c.id,
            title: c.title,
            tag: c.tag || 'Published',
            cover: resolveBackendAsset(coverVal || ''),
            // Backend-published comics are treated as subscription content by default
            available: false
          };
        }));

        if (list.length > 0) setLibraryBooks(list.concat(SAMPLE_BOOKS.filter(s => !list.find((l:any)=>l.id===s.id))));
        setIsLoadingComicsList(false);
      } catch (e) {
        console.warn('Failed to fetch reader comics from backend', e);
        setIsLoadingComicsList(false);
      }
    };
    fetchComics();
  }, []);

  // Derived lists for UI separation
  const sampleList = libraryBooks.filter(b => isSampleComic(b.id));
  const subscriptionList = libraryBooks.filter(b => !isSampleComic(b.id));

  // Fetch a single comic detail (including pages) from backend and store as remote active comic
  const fetchAndSetActiveComic = async (id: string): Promise<{ success: boolean; error?: string }> => {
    // If this is a sample comic, use local data and do not fetch from backend
    if (isSampleComic(id)) {
      const localComic = COMICS.find(c => c.id === id);
      if (localComic) {
        setActiveComicRemote(localComic);
        return { success: true };
      } else {
        return { success: false, error: 'Sample comic not found in local data.' };
      }
    }
    // Otherwise, fetch from backend as before
    try {
      const tryFetch = async (path: string) => {
        try {
          return await fetch(path);
        } catch (e) {
          const fallback = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001';
          return await fetch(fallback + path);
        }
      };
      
      console.log(`Fetching comic detail for ID: ${id}`);
      const res = await tryFetch(`/api/reader/comics/${id}`);
      
      if (!res.ok) {
        const errorMsg = `Server returned ${res.status}: ${res.statusText}`;
        console.error('Comic fetch failed:', errorMsg, { comicId: id });
        if (res.status === 404) {
          return { success: false, error: 'Comic not found. It may have been removed or unpublished.' };
        } else if (res.status >= 500) {
          return { success: false, error: 'Server error. The backend may be down. Please try again later.' };
        }
        return { success: false, error: `Failed to load comic (HTTP ${res.status})` };
      }
      
      const json = await res.json();
      const data = json.data;
      
      if (!data) {
        console.error('Comic fetch returned no data:', { comicId: id, response: json });
        return { success: false, error: 'Comic data is empty. The comic may not be properly configured.' };
      }
      
      // Map backend comic/pages to local ComicDefinition/PageData shape
      // Map audio_tracks to a pageMap: { [sheetIndex]: audioUrl }
      let pageMap: Record<number, string> | undefined = undefined;
      
      if (Array.isArray(data.audio_tracks) && data.audio_tracks.length > 0) {
        pageMap = {};
        
        data.audio_tracks.forEach((track: any) => {
          if (!track.audio_url && !track.url) return;
          
          // Read mapping data from audio_mappings[0] OR flattened fields
          let mapping = track;
          if (Array.isArray(track.audio_mappings) && track.audio_mappings.length > 0) {
            mapping = track.audio_mappings[0];
          }
          
          const audioUrl = resolveBackendAsset(track.url || track.audio_url);
          
          // Coerce to numbers (handles strings from Supabase)
          const start = Number(mapping.start_page);
          const end = Number(mapping.end_page);
          
          // Validate start_page is valid
          if (isNaN(start)) return;
          
          // Single page mapping
          if (mapping.single_page) {
            const sheetIndex = Math.floor((start - 1) / 2);
            pageMap[sheetIndex] = audioUrl;
          }
          // Page range mapping
          else if (!isNaN(end)) {
            for (let p = start; p <= end; p++) {
              const sheetIndex = Math.floor((p - 1) / 2);
              pageMap[sheetIndex] = audioUrl;
            }
          }
        });
        
        // If no valid mappings were created, set pageMap to undefined
        if (Object.keys(pageMap).length === 0) {
          pageMap = undefined;
        }
      }
      
      // Preserve existing pageMap if new one is empty
      const existingPageMap =
        activeComicRemote?.id === data.id
          ? activeComicRemote?.audio?.pageMap
          : undefined;

      const finalPageMap =
        pageMap && Object.keys(pageMap).length > 0
          ? pageMap
          : existingPageMap;
      
      console.log('[AUDIO FINAL MAP]', finalPageMap);
      
      const mapped = {
        id: data.id,
        title: data.title,
        tag: data.tag,
        cover: resolveBackendAsset(data.cover || ''),
        pages: (data.pages || []).map((p: any) => ({
          id: p.id,
          imageUrl: resolveBackendAsset(p.image_url || p.imageUrl || p.url || ''),
          transcript: p.transcript || p.text || `Page ${p.page_number}`,
          isCover: !!p.is_cover
        })),
        audio: { basePath: resolveBackendAsset('/audio'), pageMap: finalPageMap }
      };
      
      setActiveComicRemote(mapped as any);
      console.log(`Successfully fetched comic: ${data.title} (${mapped.pages.length} pages)`);
      return { success: true };
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : String(e);
      console.error('Exception while fetching comic:', errorMsg, { comicId: id });
      
      if (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')) {
        return { success: false, error: 'Network error. Check your connection and ensure the backend is running.' };
      }
      return { success: false, error: `Unexpected error: ${errorMsg}` };
    }
  };

  // Preload all page images to avoid flicker when turning pages
  const preloadImages = useCallback((pageList: PageData[]) => {
    pageList.forEach((page) => {
      const img = new Image();
      img.src = page.imageUrl;
    });
  }, []);

  useEffect(() => {
    if (pages.length === 0) return;
    preloadImages(pages);
  }, [pages, preloadImages]);

  // Check for ?page=X in URL
  useEffect(() => {
    if (pages.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const pageParam = params.get('page');
      if (pageParam) {
        const targetIndex = parseInt(pageParam, 10);
        const maxSheets = Math.ceil(pages.length / 2);
        
        // Validate page parameter
        if (isNaN(targetIndex)) {
          showToast(`Invalid page parameter "${pageParam}". Starting from the beginning.`, 'error');
          console.warn('[Deep Link] Invalid page parameter:', pageParam);
        } else if (targetIndex < 0) {
          showToast(`Page ${targetIndex} is out of range. Starting from the beginning.`, 'error');
          console.warn('[Deep Link] Negative page index:', targetIndex);
        } else if (targetIndex > maxSheets) {
          showToast(`Page ${targetIndex} exceeds comic length (max: ${maxSheets}). Showing last page.`, 'error');
          console.warn('[Deep Link] Page exceeds max:', { targetIndex, maxSheets });
          setCurrentSheetIndex(maxSheets);
        } else {
          // Valid page - navigate and show confirmation
          setCurrentSheetIndex(targetIndex);
          showToast(`Navigated to page ${targetIndex}`, 'success');
          console.log('[Deep Link] Navigated to page:', targetIndex);
        }
      }
    }
  }, [pages.length]);

  // --- SHEET LOGIC ---
  

  // --- NAVIGATION ---
  const handleNext = () => {
    if (currentSheetIndex < sheets.length) {
      playFlipSound();
      setCurrentSheetIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentSheetIndex > 0) {
      playFlipSound();
      setCurrentSheetIndex(prev => prev - 1);
    }
  };

  const handleZoomIn = () => setZoomLevel(prev => {
    const newZoom = Math.min(prev + 0.2, 2);
    setInStorage('zoomLevel', newZoom.toString());
    return newZoom;
  });
  const handleZoomOut = () => setZoomLevel(prev => {
    const newZoom = Math.max(prev - 0.2, 0.6);
    setInStorage('zoomLevel', newZoom.toString());
    return newZoom;
  });

  // --- AUDIO LOGIC ---
  // Guard to prevent overlapping play/pause (must persist across renders)
  const playInProgressRef = useRef(false);

  const stopLocalAudio = useCallback(() => {
    if (playInProgressRef.current) return; // Prevent stop during play
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlayingAudio(false);
    setIsAudioLoading(false);
  }, []);

  const getAudioSrcForSheet = useCallback((sheetIndex: number) => {
    console.group('[AUDIO RESOLUTION DEBUG]');
    console.log('sheetIndex:', sheetIndex);
    console.log('activeComic.id:', activeComic?.id);
    console.log('activeComic.title:', activeComic?.title);
    console.log('activeComic.audio:', activeComic?.audio);
    console.log('audio.pageMap:', activeComic?.audio?.pageMap);
    console.log('pageMap keys:', Object.keys(activeComic?.audio?.pageMap || {}));
    console.log('pageMap[sheetIndex]:', activeComic?.audio?.pageMap?.[sheetIndex]);
    console.groupEnd();
    
    const plan = activeComic?.audio;
    if (!plan) {
      console.warn('[AUDIO RESOLUTION FAIL] No audio plan exists for comic');
      return null;
    }
    
    // Subscription comic: use pageMap if present (including cover page)
    if (plan.pageMap && typeof plan.pageMap[sheetIndex] === 'string') {
      console.log('[AUDIO RESOLUTION SUCCESS] Using pageMap for sheet', sheetIndex, ':', plan.pageMap[sheetIndex]);
      return plan.pageMap[sheetIndex];
    }
    // Free comic logic (unchanged)
    if (sheetIndex === 0) {
      const result = plan.coverFile ? `${plan.basePath}/${plan.coverFile}` : null;
      if (!result) console.warn('[AUDIO RESOLUTION FAIL] No cover file for sheet 0');
      return result;
    }
    const start = sheetIndex * 2 - 1;
    if (plan.singlePages?.includes(start)) {
      return `${plan.basePath}/${start}.mp3`;
    }
    if (plan.pairedUntil && start <= plan.pairedUntil) {
      return `${plan.basePath}/${start}-${start + 1}.mp3`;
    }
    console.warn('[AUDIO RESOLUTION FAIL] No audio resolved for sheet', sheetIndex);
    return null;
  }, [activeComic?.audio]);

  const playAudioForCurrentSheet = useCallback(async () => {
    if (playInProgressRef.current || isAudioLoading || isPlayingAudio) return false;
    playInProgressRef.current = true;
    const src = getAudioSrcForSheet(currentSheetIndex);
    console.log('[AUDIO DEBUG] Attempting to play audio for sheet', currentSheetIndex, 'Path:', src);
    if (!src) {
      playInProgressRef.current = false;
      showToast("No narration available for this page.", 'info');
      return false;
    }
    stopLocalAudio();
    setIsAudioLoading(true);
    try {
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.onended = () => {
        audioRef.current = null;
        setIsPlayingAudio(false);
        playInProgressRef.current = false;
      };
      audio.onerror = () => {
        console.error('[AUDIO DEBUG] Audio failed to load/play:', src);
        audioRef.current = null;
        setIsPlayingAudio(false);
        setIsAudioLoading(false);
        playInProgressRef.current = false;
        showToast("Could not play narration for this page.", 'error');
      };
      await audio.play();
      setIsPlayingAudio(true);
      setIsAudioLoading(false);
      playInProgressRef.current = false;
      return true;
    } catch (error) {
      console.error("Error playing narration:", error, 'Path:', src);
      setIsAudioLoading(false);
      setIsPlayingAudio(false);
      playInProgressRef.current = false;
      showToast("Could not play narration for this page.", 'error');
      return false;
    }
  }, [currentSheetIndex, getAudioSrcForSheet, stopLocalAudio, isAudioLoading, isPlayingAudio]);

  const handleToggleAudio = async () => {
    const audio = audioRef.current;
    if (audio) {
      if (!audio.paused) {
        stopLocalAudio();
        return;
      }
    }
    await playAudioForCurrentSheet();
  };

  // --- FILE UPLOAD ---
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];

    if (file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const result = e.target?.result;
        if (result && result instanceof ArrayBuffer) {
          await renderPdfToPages(new Uint8Array(result), file.name);
        }
      };
      reader.readAsArrayBuffer(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const fileArray = (Array.from(files) as File[]).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );

    const newPages: PageData[] = fileArray.map((f, i) => ({
      id: i + 1,
      imageUrl: URL.createObjectURL(f),
      transcript: `Page ${i + 1}`,
      isCover: i === 0
    }));

    setPages(newPages);
    setCurrentSheetIndex(0);
    setIsLoadingPdf(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerUpload = () => fileInputRef.current?.click();

  const handleShare = () => {
    if (SHARE_MODE === 'pdf' && PDF_PUBLIC_URL) {
      navigator.clipboard.writeText(PDF_PUBLIC_URL);
      showToast("PDF download link copied to clipboard!", 'success');
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('page', currentSheetIndex.toString());
    window.history.pushState({}, '', url);
    navigator.clipboard.writeText(url.toString());
    showToast("App link copied! Users will open the app at this page.", 'success');
  };

  // --- SHEET LOGIC ---
  const sheets: Sheet[] = useMemo(() => {
    const sheetList: Sheet[] = [];
    if (pages.length === 0) return [];

    for (let i = 0; i < pages.length; i += 2) {
      const front = pages[i];
      const back = pages[i + 1] || null;

      sheetList.push({
        index: sheetList.length,
        frontPage: front,
        backPage: back,
        zIndex: 0
      });
    }

    return sheetList;
  }, [pages]);

  useEffect(() => {
    if (!hasAccess) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.repeat) return; // avoid rapid repeat firing
      if (isTyping) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!isAudioLoading) handleToggleAudio();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentSheetIndex, sheets.length, hasAccess]);

  let pageLabel = "";
  if (currentSheetIndex === 0) {
    pageLabel = "Cover";
  } else if (currentSheetIndex === sheets.length) {
    pageLabel = "End";
  } else {
    const leftPage = sheets[currentSheetIndex - 1]?.backPage?.id;
    const rightPage = sheets[currentSheetIndex]?.frontPage?.id;
    pageLabel = `Pages ${leftPage || '?'} - ${rightPage || 'End'}`;
  }

  const handleExitToLibrary = () => {
    stopLocalAudio();
    setCurrentSheetIndex(0);
    setIsPlayingAudio(false);
    setIsAudioLoading(false);
    setPageLoadError("");
    // If current comic is a subscription comic, go to subscription comics page
    if (!isSampleComic(activeComicId)) {
      navigate("/subscription-comics");
    } else {
      setHasAccess(false);
      setAccessCode("");
      setAccessError("");
      navigate("/");
    }
  };

  useEffect(() => {
    if (isPlayingAudio) {
      playAudioForCurrentSheet();
    } else {
      stopLocalAudio();
    }
  }, [currentSheetIndex, isPlayingAudio, playAudioForCurrentSheet, stopLocalAudio]);

  // Helper: Grant subscription access and store credentials
  const grantSubscriptionAccess = (targetComicId?: string | null): { success: boolean; error?: string } => {
    const expiry = Date.now() + 365*24*60*60*1000;
    const globalSuccess = setInStorage('sub_access_all', String(expiry));
    let specificSuccess = true;
    
    if (targetComicId) {
      specificSuccess = setInStorage(`sub_access_${targetComicId}`, String(expiry));
    }
    
    // Update in-memory map regardless of storage success
    setSubscriptionAccessMap(m => {
      const copy = { ...m } as Record<string, number>;
      subscriptionList.forEach(b => { copy[b.id] = expiry; });
      return copy;
    });
    
    // Return storage status
    if (!globalSuccess || !specificSuccess) {
      console.warn('Failed to store access credentials (private mode)');
      return { 
        success: true, 
        error: 'Failed to save access credentials. You may be in private browsing mode. Access granted for this session only.' 
      };
    }
    
    return { success: true };
  };

  // Helper: Validate access code with improved error handling
  const validateAccessCode = async (code: string, comicId: string | null): Promise<{ success: boolean; error?: string; expiresAt?: string }> => {
    if (!code) return { success: false, error: 'Please enter an access code.' };
    // Always use 'subscription' as comicId for validation, so one code unlocks all
    const effectiveComicId = 'subscription';

    // Timeout wrapper for fetch
    const fetchWithTimeout = async (url: string, options: any, timeout = 10000): Promise<Response> => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      
      try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(id);
        return response;
      } catch (error) {
        clearTimeout(id);
        throw error;
      }
    };

    // Try fetch with fallback to backend URL
    const tryFetch = async (path: string, opts?: any) => {
      try {
        return await fetchWithTimeout(path, opts);
      } catch (e) {
        // Fallback to absolute backend URL
        const fb = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001';
        return await fetchWithTimeout(fb + path, opts);
      }
    };

    try {
      const res = await tryFetch('/api/reader/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim().toUpperCase(), comicId: effectiveComicId })
      });

      // Check for HTTP-level errors (500, 503, etc.)
      if (res.status >= 500) {
        console.error('Server error during validation:', res.status, res.statusText);
        return { 
          success: false, 
          error: 'Server error. The backend may be down. Please try again later or contact support.' 
        };
      }

      if (res.status === 404) {
        return { 
          success: false, 
          error: 'Validation endpoint not found. Please ensure the backend is running correctly.' 
        };
      }

      // Attempt to parse JSON response
      let body: any = {};
      const contentType = res.headers.get('content-type');
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType);
        return { 
          success: false, 
          error: 'Server returned invalid response format. Expected JSON but got ' + (contentType || 'unknown') + '.' 
        };
      }

      try {
        body = await res.json();
      } catch (parseError) {
        console.error('Failed to parse validation response', parseError);
        return { 
          success: false, 
          error: 'Server returned malformed response. The backend may have an issue. Please try again or contact support.' 
        };
      }

      // Check validation result
      if (res.ok && body.valid) {
        return { success: true, expiresAt: body.expiresAt };
      }

      // Handle validation failures with specific reasons
      const reason = (body && body.reason) || 'NOT_FOUND';
      
      if (reason === 'EXPIRED') {
        return { success: false, error: 'This access code has expired. Please contact support for a new code.' };
      } else if (reason === 'BLOCKED') {
        return { success: false, error: 'This access code has been revoked. Please contact support.' };
      } else if (reason === 'WRONG_COMIC') {
        return { success: false, error: 'This access code does not grant access to this comic. Please check the code or select a different comic.' };
      } else if (reason === 'NOT_FOUND') {
        return { success: false, error: 'Invalid access code. Please check your code and try again.' };
      } else {
        return { success: false, error: 'Access denied: ' + reason + '. Please contact support.' };
      }

    } catch (e: any) {
      console.error('Error during validation', e);
      
      // Distinguish between different error types
      if (e.name === 'AbortError') {
        return { 
          success: false, 
          error: 'Request timed out. Please check your internet connection and try again.' 
        };
      }
      
      if (e.message && e.message.includes('Failed to fetch')) {
        return { 
          success: false, 
          error: 'Cannot connect to server. Please ensure the backend is running and your internet connection is active.' 
        };
      }

      if (e.message && (e.message.includes('CORS') || e.message.includes('Network request failed'))) {
        return { 
          success: false, 
          error: 'Connection blocked by browser (CORS error). Please check backend CORS configuration or try a different browser.' 
        };
      }

      // Generic network error
      return { 
        success: false, 
        error: 'Network error: ' + (e.message || 'Unknown error') + '. Please check your connection and try again.' 
      };
    }
  };

  const handleAccessSubmit = async () => {
    const normalized = accessCode.trim().toUpperCase();
    
    // If no access code entered, require book selection for sample comics
    if (!normalized) {
      if (!selectedBook) {
        setAccessError("Select a book to open or enter an access code.");
        return;
      }
      // No code but book selected - check if it's a sample comic
      if (isSampleComic(selectedBook)) {
        setIsLoadingComic(true);
        setActiveComicId(selectedBook);
        const result = await fetchAndSetActiveComic(selectedBook);
        
        if (result.success) {
          setHasAccess(true);
          setAccessError("");
          setComicFetchError(null);
          navigate('/reader');
        } else {
          setAccessError(result.error || 'Failed to load comic. Please try again.');
          setComicFetchError({ message: result.error || 'Failed to load comic', comicId: selectedBook });
        }
        
        setIsLoadingComic(false);
        return;
      } else {
        setAccessError("This comic requires an access code.");
        return;
      }
    }

    // If selected book is a sample comic, initialize immediately without validation
    if (selectedBook && isSampleComic(selectedBook)) {
      setIsLoadingComic(true);
      setActiveComicId(selectedBook);
      const result = await fetchAndSetActiveComic(selectedBook);
      
      if (result.success) {
        setHasAccess(true);
        setAccessError("");
        setComicFetchError(null);
        navigate('/reader');
      } else {
        setAccessError(result.error || 'Failed to load comic. Please try again.');
        setComicFetchError({ message: result.error || 'Failed to load comic', comicId: selectedBook });
      }
      
      setIsLoadingComic(false);
      return;
    }

    // Validate with improved error handling (always use 'subscription' for code validation)
    setIsLoadingComic(true);
    const result = await validateAccessCode(normalized, 'subscription');
    
    if (result.success) {
      // Store subscription start date if not already set
      let startDate = subscriptionStartDate;
      if (!startDate) {
        startDate = new Date().toISOString();
        setSubscriptionStartDate(startDate);
        setInStorage('subscriptionStartDate', startDate);
      }
      
      // Calculate expiry as start date + 1 year
      const expiry = new Date(startDate);
      expiry.setFullYear(expiry.getFullYear() + 1);
      const expiryISO = expiry.toISOString();
      
      setSubscriptionExpiresAt(expiryISO);
      setInStorage('subscriptionExpiresAt', expiryISO);
      
      // Grant access IMMEDIATELY
      setHasAccess(true);
      
      // Grant subscription access using shared helper
      const grantResult = grantSubscriptionAccess(selectedBook);
      
      if (grantResult.error) {
        setAccessError(grantResult.error);
      } else {
        setAccessError("");
      }
      
      // Fetch ALL subscription comics from backend
      try {
        const tryFetch = async (path: string) => {
          try { return await fetch(path); } catch (e) { 
            const fallback = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001'; 
            return await fetch(fallback + path); 
          }
        };
        const comicsRes = await tryFetch('/api/reader/comics');
        if (comicsRes.ok) {
          const comicsJson = await comicsRes.json();
          const publishedComics = (comicsJson.data || []);
          
          // Map to library format
          const comicsList = await Promise.all(publishedComics.map(async (c: any) => {
            let coverVal = c.cover || c.cover_url || c.coverUrl || '';
            let pages: any[] = [];
            try {
              const detailRes = await tryFetch(`/api/reader/comics/${c.id}`);
              if (detailRes.ok) {
                const detailJson = await detailRes.json();
                pages = detailJson.data?.pages || [];
                if (!coverVal) {
                  const coverPage = pages.find((p: any) => p.is_cover) || pages[0];
                  if (coverPage) coverVal = coverPage.image_url || coverPage.imageUrl || coverPage.url || '';
                }
              }
            } catch (e) { /* ignore */ }
            return {
              id: c.id,
              title: c.title,
              tag: c.tag || 'Published',
              cover: resolveBackendAsset(coverVal || ''),
              available: true, // Now accessible with valid code
              pages: pages
            };
          }));
          
          // Update library with subscription comics
          setLibraryBooks(comicsList.concat(SAMPLE_BOOKS.filter(s => !comicsList.find((l:any)=>l.id===s.id))));
          
          showToast('Subscription activated! All comics are now available.', 'success');
        }
      } catch (e) {
        console.warn('Failed to fetch subscription comics', e);
      }
      
      // If a specific comic was selected, load it
      if (selectedBook) {
        setActiveComicId(selectedBook);
        const fetchResult = await fetchAndSetActiveComic(selectedBook);
        
        if (!fetchResult.success) {
          setAccessError(fetchResult.error || 'Failed to load comic data.');
          setComicFetchError({ message: fetchResult.error || 'Failed to load comic', comicId: selectedBook });
        }
      }
      
      setIsLoadingComic(false);
    } else {
      setAccessError(result.error || 'Access denied.');
      setIsLoadingComic(false);
    }
  };

  // Routing logic for landing, subscription access, subscription comics, and reader
  return (
    <Routes>
      <Route
        path="/"
        element={
          <div className="w-full h-screen bg-animate-dark flex items-center justify-center text-gray-200 relative overflow-hidden font-mono">
            {/* Background Effects (restored, behind content) */}
            <div className="absolute inset-0 z-0">
              <div className="absolute inset-0 bg-gradient-to-b from-[#0b1120] via-[#0b1120] to-[#0b1120]/80 z-[1]"></div>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.06),transparent_40%),radial-gradient(circle_at_80%_10%,rgba(59,130,246,0.18),transparent_40%),radial-gradient(circle_at_50%_90%,rgba(236,72,153,0.15),transparent_40%)] pointer-events-none z-[2]"></div>
              {BackgroundEffects}
              <div className="absolute inset-0 noise-texture opacity-40 pointer-events-none z-[6]"></div>
              <div className="absolute inset-0 scanline opacity-10 pointer-events-none z-[7]"></div>
            </div>
            {/* Main Content */}
            <div className="relative z-10 max-w-4xl w-full mx-4 bg-black/40 border border-blue-500/30 rounded-xl shadow-[0_0_50px_rgba(59,130,246,0.2)] backdrop-blur-xl p-6 md:p-10 space-y-8 overflow-hidden">
              <div className="text-center space-y-6 mb-12">
                <h2 className="text-5xl md:text-6xl font-bangers text-white tracking-wide text-neon-blue transform -skew-x-6">
                  MR. CIRCUIT COMIC BOOKS
                </h2>
                <p className="text-[#a0aab5] max-w-xl mx-auto font-sans text-xl font-semibold mt-2">
                  Explore free comics or access your subscription library
                </p>
              </div>
              <div className="mb-6 mt-8">
                <div className="inline-flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-green-400" />
                  <span className="font-bangers text-xl text-green-400 leading-none">FREE COMICS</span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-6 relative perspective-3000">
                {sampleList.map((book, idx) => {
                  const active = selectedBook === book.id;
                  return (
                    <button
                      key={book.id}
                      onClick={async () => {
                        // UI-only: set selectedBook and trigger access submit (simulate click)
                        setSelectedBook(book.id);
                        setTimeout(() => {
                          // Simulate pressing the "Open" button for free comics
                          (document.getElementById('free-comic-access-btn') as HTMLButtonElement)?.click();
                        }, 0);
                      }}
                      className={`group relative w-full text-left rounded-xl border transition-all duration-300 overflow-hidden min-h-[10rem] h-40 flex items-center gap-4 p-3 backdrop-blur-[5px] ${active
                        ? 'border-cyan-400 bg-[rgba(255,255,255,0.05)] shadow-[0_0_30px_rgba(0,191,255,0.5)] scale-[1.02] z-10'
                        : 'bg-[rgba(255,255,255,0.03)] border-[rgba(0,191,255,0.3)] hover:border-[rgba(0,191,255,0.5)] hover:shadow-[0_0_15px_rgba(0,191,255,0.4)] hover:bg-[rgba(255,255,255,0.04)]'
                      }`}
                    >
                      <img
                        src={resolveBackendAsset(book.cover)}
                        alt={book.title}
                        className="w-24 h-32 object-cover rounded-lg shadow-lg border border-blue-500/30 bg-black/30 flex-shrink-0"
                        style={{ opacity: book.cover ? 1 : 0.5 }}
                      />
                      <div className="flex flex-col justify-center flex-1 min-w-0">
                        <div className="font-bangers text-2xl text-white truncate mb-1">{book.title}</div>
                        <div className="text-xs font-semibold text-blue-300 mb-2 truncate">Now Playing</div>
                        <span className="inline-block px-3 py-1 rounded-full bg-green-600/80 text-white text-[10px] font-bold tracking-wide w-fit shadow-[0_0_10px_rgba(34,197,94,0.6)]">FREE - CLICK TO READ</span>
                      </div>
                    </button>
                  );
                })}
                              {/* Hidden button to trigger access for free comics (UI only, not visible) */}
                              <button
                                id="free-comic-access-btn"
                                style={{ display: 'none' }}
                                tabIndex={-1}
                                aria-hidden="true"
                                onClick={handleAccessSubmit}
                              />
              </div>
              {/* Subscription Comics Section */}
              <div className="mt-12 space-y-6">
                <div className="inline-flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-400" />
                  <span className="font-bangers text-xl text-purple-400 leading-none">SUBSCRIPTION COMICS</span>
                </div>
                <p className="text-[#a0aab5] text-base">Get 1-year access to all premium comics with a subscription code</p>
                <div className="flex justify-center">
                  <button
                    onClick={() => navigate('/subscription-access')}
                    className="group relative text-center rounded-xl transition-all duration-300 overflow-hidden flex items-center justify-center gap-3 bg-gradient-to-r from-pink-600/90 via-purple-600/90 to-pink-500/90 border border-pink-400/40 shadow-[0_0_20px_rgba(236,72,153,0.6)] hover:shadow-[0_0_30px_rgba(236,72,153,0.8)] hover:scale-105 backdrop-blur-[5px] px-8 py-3 w-full max-w-[600px] h-[60px]"
                  >
                    <Lock className="w-5 h-5 text-white" />
                    <span className="text-base font-bold text-white tracking-wider">ENTER SUBSCRIPTION CODE</span>
                    <Lock className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      />
      <Route
        path="/subscription-access"
        element={
          <SubscriptionAccess
            onSubmit={async (code) => {
              setSubscriptionError('');
              const normalized = (code || '').trim().toUpperCase();
              if (!normalized) { setSubscriptionError('Please enter a code'); return; }
              setIsLoadingComic(true);
              const result = await validateAccessCode(normalized, subscriptionTarget || 'subscription');
              if (result.success) {
                setHasAccess(true);
                setSubscriptionError('');
                navigate('/subscription-comics');
              } else {
                setSubscriptionError(result.error || 'Access denied.');
              }
              setIsLoadingComic(false);
            }}
            error={subscriptionError}
            isLoading={isLoadingComic}
          />
        }
      />
      <Route
        path="/subscription-comics"
        element={
          <SubscriptionComics
            comics={libraryBooks.filter(b => !isSampleComic(b.id)).map(b => {
              if (b.pages) return b;
              if (activeComicRemote && activeComicRemote.id === b.id && activeComicRemote.pages) return activeComicRemote;
              return b;
            })}
            hasAccess={hasAccess}
            subscriptionExpiresAt={subscriptionExpiresAt}
            setActiveComicId={setActiveComicId}
          />
        }
      />
      <Route
        path="/reader"
        element={
          <div className="w-full h-screen flex flex-col">
            {/* Reader Header: Always show title and Back button */}
            <div className="w-full flex items-center justify-between px-6 py-3 bg-black/70 border-b border-yellow-400/40 z-20">
              <div className="text-2xl font-bangers text-yellow-400 tracking-wide drop-shadow-md truncate">
                {activeComic?.title || 'Comic Reader'}
              </div>
              <button
                onClick={handleExitToLibrary}
                className="ml-4 px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold rounded shadow-lg transition-all flex items-center gap-2"
              >
                <span>←</span>
                <span>Back to Library</span>
              </button>
            </div>
            {/* READER AREA */}
            <main className="flex-1 relative w-full h-full flex items-center justify-center overflow-hidden">
              {/* Vignette (Lighting) */}
              <div className="absolute inset-0 vignette-strong pointer-events-none z-0"></div>

              {/* Page Load Error Banner */}
              {pageLoadError && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                  <div className="max-w-md mx-4 p-6 bg-gradient-to-br from-red-900/90 to-red-950/90 border-2 border-red-500 rounded-lg shadow-2xl">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 bg-red-500 rounded-full flex items-center justify-center">
                        <span className="text-2xl">⚠️</span>
                      </div>
                      <div className="flex-1">
                        <h3 className="text-xl font-bangers text-white mb-2 tracking-wide">PAGE LOAD FAILED</h3>
                        <p className="text-sm text-red-200 mb-4 font-sans leading-relaxed">{pageLoadError}</p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => {
                              console.log('Retrying page load for comic:', activeComic?.title);
                              if (activeComic) loadComicPages(activeComic);
                            }}
                            className="px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded shadow-lg transition-all transform hover:scale-105 active:scale-95 flex items-center gap-2"
                          >
                            <span className="text-lg">🔄</span>
                            <span>Retry</span>
                          </button>
                          <button
                            onClick={handleExitToLibrary}
                            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded shadow-lg transition-all"
                          >
                            Back to Library
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Flipbook (Centered) */}
              <Flipbook
                sheets={sheets}
                currentSheetIndex={currentSheetIndex}
                zoomLevel={zoomLevel}
                showText={showText}
              />
            </main>

            {/* CONTROLS */}
            {controlsVisible && (
              <ComicControls
                onNext={handleNext}
                onPrev={handlePrev}
                canNext={currentSheetIndex < sheets.length}
                canPrev={currentSheetIndex > 0}
                onShare={handleShare}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                zoomLevel={zoomLevel}
                onUpload={triggerUpload}
                onToggleText={() => setShowText(!showText)}
                showText={showText}
                currentPageText={pageLabel}
                onPlayAudio={handleToggleAudio}
                isPlaying={isPlayingAudio}
                isLoadingAudio={isAudioLoading}
              />
            )}

            {/* HUD Toggle */}
            <button
              onClick={() => setControlsVisible(!controlsVisible)}
              className={`fixed left-1/2 -translate-x-1/2 z-[60] px-3 py-1.5 rounded-full border border-blue-500/40 bg-[#020617]/90 text-white text-xs font-semibold tracking-wide shadow-[0_0_15px_rgba(14,165,233,0.25)] backdrop-blur-md hover:border-blue-400/70 hover:shadow-[0_0_20px_rgba(59,130,246,0.35)] transition-all flex items-center gap-1 ${
                controlsVisible ? 'bottom-24 sm:bottom-28' : 'bottom-2'
              }`}
              title={controlsVisible ? 'Hide HUD (you can still use arrow keys)' : 'Show HUD'}
            >
              {controlsVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="uppercase">HUD</span>
            </button>

            <input
              type="file"
              multiple
              accept="image/*, application/pdf"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileSelect}
            />

            {/* Keyboard Shortcuts Help Modal */}
            {showHelp && (
              <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowHelp(false)}>
                <div className="max-w-md mx-4 p-6 bg-gradient-to-br from-purple-900/90 to-indigo-950/90 border-2 border-purple-500 rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-500 rounded-full flex items-center justify-center">
                        <KeyRound className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-xl font-bangers text-white tracking-wide">KEYBOARD SHORTCUTS</h3>
                    </div>
                    <button
                      onClick={() => setShowHelp(false)}
                      className="text-white/80 hover:text-white text-2xl leading-none"
                    >
                      ×
                    </button>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-2 px-3 bg-black/30 rounded">
                      <span className="text-sm text-purple-100">Navigate pages</span>
                      <div className="flex gap-2">
                        <kbd className="px-2 py-1 bg-purple-700/50 border border-purple-500 rounded text-xs font-mono text-white">←</kbd>
                        <kbd className="px-2 py-1 bg-purple-700/50 border border-purple-500 rounded text-xs font-mono text-white">→</kbd>
                      </div>
                    </div>
                    <div className="flex items-center justify-between py-2 px-3 bg-black/30 rounded">
                      <span className="text-sm text-purple-100">Play / Pause audio</span>
                      <kbd className="px-3 py-1 bg-purple-700/50 border border-purple-500 rounded text-xs font-mono text-white">Space</kbd>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-purple-200/70 text-center">Click outside or press × to close</p>
                </div>
              </div>
            )}

            {/* Toast Notification */}
            {toast && (
              <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[200] animate-in slide-in-from-top duration-300">
                <div className={`px-6 py-3 rounded-lg shadow-2xl backdrop-blur-md border-2 flex items-center gap-3 min-w-[300px] max-w-md ${
                  toast.type === 'error' ? 'bg-red-900/90 border-red-500 text-red-100' :
                  toast.type === 'success' ? 'bg-green-900/90 border-green-500 text-green-100' :
                  'bg-blue-900/90 border-blue-500 text-blue-100'
                }`}>
                  <span className="text-2xl flex-shrink-0">
                    {toast.type === 'error' ? '⚠️' : toast.type === 'success' ? '✅' : 'ℹ️'}
                  </span>
                  <p className="text-sm font-semibold flex-1">{toast.message}</p>
                  <button
                    onClick={() => setToast(null)}
                    className="text-white/80 hover:text-white text-xl leading-none flex-shrink-0"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
          </div>
        }
      />
    </Routes>
  );
};

export default App;

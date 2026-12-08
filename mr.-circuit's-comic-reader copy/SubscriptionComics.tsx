

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ComicDefinition } from './constants';
import { ArrowLeft, Zap } from 'lucide-react';

// Helper to resolve backend asset paths
function resolveBackendAsset(p: string) {
  if (!p) return p;
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  if (p.startsWith('/uploads')) {
    const devBase = (import.meta.env as any).VITE_API_BASE_URL || 'http://localhost:3001';
    return devBase + p;
  }
  return p;
}

interface Props {
  comics: ComicDefinition[];
  hasAccess?: boolean;
  subscriptionExpiresAt?: string | null;
  setActiveComicId: (id: string) => void;
}

const SubscriptionComics: React.FC<Props> = ({ comics, setActiveComicId }) => {
  const navigate = useNavigate();

  // Fetch comic details (with pages) from backend when a comic is clicked
  const handleComicClick = async (comic: ComicDefinition) => {
    try {
      // Always fetch latest comic details from backend
      const res = await fetch(`/api/reader/comics/${comic.id}`);
      if (res.ok) {
        const detailJson = await res.json();
        const data = detailJson.data || comic;
        
        console.log('Raw backend response for comic:', data.id);
        console.log('Number of pages:', data.pages?.length);
        console.log('[BACKEND AUDIO DATA] audio_tracks:', data.audio_tracks);
        if (data.pages && data.pages.length > 0) {
          console.log('Sample page data:', data.pages[0]);
        }
        
        // Map audio_tracks to pageMap with numeric coercion (handles string/number from DB)
        let pageMap = undefined;
        if (Array.isArray(data.audio_tracks) && data.audio_tracks.length > 0) {
          pageMap = {};
          
          data.audio_tracks.forEach((track: any) => {
            if (!track.audio_url && !track.url) return;
            
            // Read mapping data from audio_mappings[0]
            if (!Array.isArray(track.audio_mappings) || track.audio_mappings.length === 0) return;
            const mapping = track.audio_mappings[0];
            
            const audioUrl = resolveBackendAsset(track.url || track.audio_url);
            
            // Coerce start_page and end_page to numbers (handles strings from Supabase)
            const start = Number(mapping.start_page);
            const end = Number(mapping.end_page);
            
            // Validate start_page is a valid number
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
          
          console.log('[AUDIO FINAL MAP]', pageMap);
        }
        
        // Map backend response to frontend structure
        const fullComic = {
          id: data.id,
          title: data.title,
          tag: data.tag || 'Published',
          cover: resolveBackendAsset(data.cover_url || data.cover || ''),
          pages: (data.pages || []).map((p: any, idx: number) => {
            const imageUrl = resolveBackendAsset(p.image_url || p.imageUrl || p.url || '');
            if (idx === 0) console.log('First page imageUrl after resolve:', imageUrl);
            return {
              id: p.id,
              imageUrl: imageUrl,
              transcript: p.transcript || p.text || `Page ${p.page_number || ''}`,
              isCover: !!p.is_cover
            };
          }),
          audio: { basePath: resolveBackendAsset('/audio'), pageMap }
        };
        
        console.log('Mapped comic data:', {
          title: fullComic.title,
          pagesCount: fullComic.pages.length,
          firstPageUrl: fullComic.pages[0]?.imageUrl,
          audioPageMapKeys: Object.keys(fullComic.audio.pageMap || {})
        });
        
        console.log('[STORING TO LOCALSTORAGE] fullComic.audio:', fullComic.audio);
        localStorage.setItem('selectedBook', String(fullComic.id));
        localStorage.setItem('activeComic', JSON.stringify(fullComic));
        console.log('[STORED IN LOCALSTORAGE] activeComic');
        setActiveComicId(String(fullComic.id));
      } else {
        // fallback: store minimal comic info
        localStorage.setItem('selectedBook', String(comic.id));
        localStorage.setItem('activeComic', JSON.stringify(comic));
        setActiveComicId(String(comic.id));
      }
    } catch {
      // fallback: store minimal comic info
      localStorage.setItem('selectedBook', String(comic.id));
      localStorage.setItem('activeComic', JSON.stringify(comic));
      setActiveComicId(String(comic.id));
    }
    navigate('/reader');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0e1a] via-[#0f1425] to-[#050810] relative overflow-hidden">
      {/* Background Effects Layer */}
      <div className="absolute inset-0 z-0">
        {/* Dark Gradients */}
        <div className="absolute inset-0 bg-gradient-to-b from-blue-950/20 via-transparent to-purple-950/20 z-[1]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(59,130,246,0.08),transparent_50%)] z-[2]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(168,85,247,0.08),transparent_50%)] z-[2]"></div>
        
        {/* Animated Circuit Lines */}
        <div className="absolute inset-0 z-[5] pointer-events-none">
          {/* Horizontal Lines */}
          {[...Array(5)].map((_, i) => (
            <div
              key={`h-${i}`}
              className="absolute h-[1px] w-full bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent"
              style={{
                top: `${20 + i * 20}%`,
                animation: `run-h ${8 + i * 2}s linear infinite`,
                animationDelay: `${i * 0.5}s`,
              }}
            />
          ))}
          
          {/* Vertical Lines */}
          {[...Array(4)].map((_, i) => (
            <div
              key={`v-${i}`}
              className="absolute w-[1px] h-full bg-gradient-to-b from-transparent via-yellow-400/20 to-transparent"
              style={{
                left: `${15 + i * 25}%`,
                animation: `run-v ${10 + i * 2}s linear infinite`,
                animationDelay: `${i * 0.7}s`,
              }}
            />
          ))}
          
          {/* Floating Particles */}
          {[...Array(12)].map((_, i) => (
            <div
              key={`bit-${i}`}
              className="absolute w-1 h-1 bg-cyan-400/40 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.6)]"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animation: `float-bit ${8 + Math.random() * 6}s ease-in-out infinite`,
                animationDelay: `${Math.random() * 4}s`,
              }}
            />
          ))}
        </div>
        
        {/* Noise & Scanline */}
        <div className="absolute inset-0 noise-texture opacity-[0.03] z-[6]"></div>
        <div className="absolute inset-0 scanline opacity-[0.05] z-[7]"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 py-12 px-4">
        {/* Back Button - Floating Top Right */}
        <div className="absolute top-6 right-6 z-20">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-400 via-yellow-500 to-orange-400 hover:from-yellow-300 hover:to-orange-300 text-black font-bold rounded-lg shadow-lg hover:shadow-[0_0_25px_rgba(250,204,21,0.6)] hover:scale-105 transition-all duration-300"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Library
          </button>
        </div>

        {/* Hero Header */}
        <div className="text-center mb-12 mt-8 max-w-4xl mx-auto space-y-4">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-green-500 via-cyan-500 to-blue-500 text-xs font-bold tracking-widest text-white shadow-md border border-cyan-400/40 animate-pulse">
            <Zap className="w-3 h-3" />
            SUBSCRIPTION ACTIVE
          </div>
          
          {/* Main Title */}
          <h1 className="text-4xl md:text-5xl font-bangers text-white tracking-wide text-neon-blue transform -skew-x-3">
            YOUR SUBSCRIPTION COMICS
          </h1>
          
          {/* Subtitle */}
          <p className="text-cyan-300/80 text-sm md:text-base font-light tracking-wide">
            Access all premium comics included in your subscription
          </p>
        </div>

        {/* Comics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 max-w-6xl mx-auto">
          {comics.map(comic => (
            <div
              key={comic.id}
              className="group relative rounded-xl border border-blue-500/30 bg-black/40 backdrop-blur-xl shadow-lg hover:shadow-[0_0_40px_rgba(59,130,246,0.4)] hover:scale-[1.03] hover:border-cyan-400/60 transition-all duration-300 cursor-pointer overflow-hidden"
              onClick={() => handleComicClick(comic)}
            >
              {/* Image Container with Gradient Overlay */}
              <div className="relative h-40 md:h-48 overflow-hidden">
                <img 
                  src={comic.cover} 
                  alt={comic.title} 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                />
                {/* Bottom Gradient Overlay */}
                <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black via-black/80 to-transparent"></div>
              </div>
              
              {/* Content */}
              <div className="p-4 space-y-2">
                <h3 className="text-lg md:text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {comic.title}
                </h3>
                <span className="inline-block text-xs text-cyan-400 bg-cyan-900/30 px-2 py-1 rounded border border-cyan-500/30 uppercase tracking-wider font-mono">
                  {comic.tag}
                </span>
              </div>

              {/* Hover Glow Effect */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none bg-gradient-to-t from-cyan-500/10 to-transparent"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SubscriptionComics;

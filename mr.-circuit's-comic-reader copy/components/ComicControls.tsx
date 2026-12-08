import React from 'react';
import { 
  ArrowLeft, 
  ArrowRight, 
  Share2, 
  ZoomIn, 
  ZoomOut, 
  ImagePlus,
  Type,
  Headphones,
  Loader2,
  Square,
  FileDown
} from 'lucide-react';
import { PDF_PUBLIC_URL } from '../constants';

const SHOW_AUDIO_BUTTON = true;
const SHOW_SHARE_BUTTON = false;

interface ComicControlsProps {
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  canNext: boolean;
  onShare: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoomLevel: number;
  onUpload: () => void;
  onToggleText: () => void;
  showText: boolean;
  currentPageText: string;
  onPlayAudio: () => void;
  isPlaying: boolean;
  isLoadingAudio: boolean;
}

export const ComicControls: React.FC<ComicControlsProps> = ({
  onPrev,
  onNext,
  canPrev,
  canNext,
  onShare,
  onZoomIn,
  onZoomOut,
  zoomLevel,
  onUpload,
  onToggleText,
  showText,
  currentPageText,
  onPlayAudio,
  isPlaying,
  isLoadingAudio
}) => {
  return (
    <>
      {/* Floating HUD Bar */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-6 py-3 bg-[#020617]/90 backdrop-blur-md rounded-2xl border border-blue-500/30 shadow-[0_0_20px_rgba(0,191,255,0.15)] transition-all hover:border-blue-400/50 hover:shadow-[0_0_25px_rgba(0,191,255,0.25)]">
        
        {/* Navigation Group */}
        <div className="flex items-center gap-2 border-r border-white/10 pr-4">
          <button 
            onClick={onPrev}
            disabled={!canPrev}
            className="p-2 rounded-lg hover:bg-white/10 hover:shadow-[0_0_10px_rgba(56,189,248,0.3)] disabled:opacity-30 disabled:hover:shadow-none transition-all text-white group"
            title="Previous Page (Left Arrow)"
          >
            <ArrowLeft className="w-6 h-6 group-hover:scale-110 transition-transform" />
          </button>
          
          <div className="flex flex-col items-center justify-center min-w-[80px] select-none">
            <span className="text-blue-400 font-mono text-[10px] uppercase tracking-widest opacity-80">System</span>
            <span className="text-white font-bangers text-lg leading-none tracking-wide text-shadow-sm">
                {currentPageText}
            </span>
          </div>

          <button 
            onClick={onNext}
            disabled={!canNext}
            className="p-2 rounded-lg hover:bg-white/10 hover:shadow-[0_0_10px_rgba(56,189,248,0.3)] disabled:opacity-30 disabled:hover:shadow-none transition-all text-white group"
            title="Next Page (Right Arrow)"
          >
            <ArrowRight className="w-6 h-6 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Tools Group */}
        <div className="flex items-center gap-2">
          {SHOW_AUDIO_BUTTON && (
            <button 
              onClick={onPlayAudio}
              className={`p-2 rounded-lg transition-all ${
                  isPlaying 
                  ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.8)] animate-pulse' 
                  : 'text-white hover:bg-white/10 hover:text-blue-400'
              }`}
              title={isPlaying ? "Stop Narration" : "Read Page (AI Narration)"}
              disabled={isLoadingAudio}
            >
              {isLoadingAudio ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Headphones className="w-5 h-5" />
              )}
            </button>
          )}

           <button 
            onClick={onToggleText}
            className={`p-2 rounded-lg transition-all ${
                showText 
                ? 'bg-white text-black shadow-[0_0_15px_white]' 
                : 'text-white hover:bg-white/10 hover:text-yellow-400'
            }`}
            title="Toggle Text Overlay"
          >
            <Type className="w-5 h-5" />
          </button>

          <button 
            onClick={onZoomOut}
            className="p-2 rounded-lg text-white hover:bg-white/10 hover:scale-110 transition-all hover:text-blue-300"
            title="Zoom Out"
            disabled={zoomLevel <= 0.5}
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          
          <button 
            onClick={onZoomIn}
            className="p-2 rounded-lg text-white hover:bg-white/10 hover:scale-110 transition-all hover:text-blue-300"
            title="Zoom In"
            disabled={zoomLevel >= 2}
          >
            <ZoomIn className="w-5 h-5" />
          </button>
        </div>

        {/* Actions Group */}
        <div className="flex items-center gap-2 border-l border-white/10 pl-4">
          <button 
            onClick={onUpload}
            className="p-2 rounded-lg text-white hover:bg-white/10 hover:text-green-400 transition-all hover:shadow-[0_0_10px_rgba(74,222,128,0.3)]"
            title="Upload PDF or Images"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          
          {PDF_PUBLIC_URL && (
            <a 
              href={PDF_PUBLIC_URL}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-lg text-white hover:bg-white/10 hover:text-yellow-400 transition-all hover:shadow-[0_0_10px_rgba(250,204,21,0.3)]"
              title="Download Original PDF"
            >
              <FileDown className="w-5 h-5" />
            </a>
          )}

          {SHOW_SHARE_BUTTON && (
            <button 
              onClick={onShare}
              className="p-2 rounded-lg text-white hover:bg-white/10 hover:text-purple-400 transition-all hover:shadow-[0_0_10px_rgba(192,132,252,0.3)]"
              title="Share Link to Current Page"
            >
              <Share2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </>
  );
};

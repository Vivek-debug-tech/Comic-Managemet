import React, { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sheet } from '../types';

interface FlipbookProps {
  sheets: Sheet[];
  currentSheetIndex: number;
  zoomLevel: number;
  showText: boolean;
}

export const Flipbook: React.FC<FlipbookProps> = ({ 
  sheets, 
  currentSheetIndex,
  zoomLevel,
  showText
}) => {
  // We need to render sheets in reverse z-index order generally, but handle the active flipping sheet carefully.
  // The 'Sheets' architecture:
  // - A stack of sheets anchored at the left spine.
  // - Sheet 0 is the cover/first page.
  // - If currentSheetIndex >= sheet.index, that sheet is FLIPPED (on the left side).
  // - If currentSheetIndex < sheet.index, that sheet is UNFLIPPED (on the right side).

  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
      <motion.div 
        className="relative perspective-3000 pointer-events-auto"
        animate={{ scale: zoomLevel }}
        transition={{ duration: 0.3 }}
      >
        {/* Book Container */}
        {/* Aspect Ratio: Width = Page Width * 2 (Spread). Height = Page Height. 
            Let's assume standard comic ratio ~ 2:3 per page -> 4:3 for spread.
            Base height: 80vh. Width: 80vh * (4/3) */}
        <div 
          className="relative"
          style={{ 
            width: 'min(95vw, 150vh)', // Responsive clamp for wide + mobile
            maxWidth: '100%',
            aspectRatio: '2 / 1',
            maxHeight: '80vh'
          }}
        >
          {/* Render Sheets in order. 
              We need to handle Z-Indexes manually for the 3D effect.
              Right stack: Sheets with index > current are stacked 0, 1, 2...
              Left stack: Sheets with index <= current are stacked ... 2, 1, 0
           */}
          {sheets.map((sheet, i) => {
             // Logic for Z-Index:
             // If flipped (i <= currentSheetIndex): higher index = higher z-index (on top of left stack)
             // If not flipped (i > currentSheetIndex): lower index = higher z-index (on top of right stack)
             const isFlipped = i < currentSheetIndex;
             let zIndex = 0;
             if (isFlipped) {
                 zIndex = i; // 0, 1, 2... (Top flipped page is highest)
             } else {
                 zIndex = sheets.length - i; // ...2, 1, 0 (Top unflipped page is highest)
             }

             // Special case: The actively flipping page needs to be on top of everything
             // We can let the standard stacking handle it mostly, but Framer Motion handles the transition.
             
             return (
               <SheetComponent 
                 key={sheet.index} 
                 sheet={sheet} 
                 isFlipped={isFlipped} 
                 zIndex={zIndex}
                 showText={showText}
               />
             );
          })}
        </div>
      </motion.div>
    </div>
  );
};

interface SheetProps {
  sheet: Sheet;
  isFlipped: boolean;
  zIndex: number;
  showText: boolean;
}

const SheetComponent: React.FC<SheetProps> = ({ sheet, isFlipped, zIndex, showText }) => {
  return (
    <motion.div
      className="absolute top-0 bottom-0 left-1/2 w-1/2 preserve-3d"
      style={{ 
        transformOrigin: 'left center',
        zIndex: zIndex,
      }}
      initial={false}
      animate={{ 
        rotateY: isFlipped ? -180 : 0,
      }}
      transition={{ 
        duration: 0.8, // Slower, heavier feel for "proper" book
        ease: [0.15, 1, 0.3, 1] // Custom ease for realistic paper physics
      }}
    >
      {/* FRONT FACE (Right Side Page) */}
      <div 
        className="absolute inset-0 backface-hidden bg-black shadow-xl overflow-hidden border-l border-[#333]"
        style={{ transform: 'rotateY(0deg)' }}
      >
        {sheet.frontPage ? (
          <div className="w-full h-full relative group">
            <img 
              src={sheet.frontPage.imageUrl} 
              alt={`Page ${sheet.frontPage.id}`}
              className="w-full h-full object-contain"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            {/* Gradient Shadow for Spine */}
            <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/40 to-transparent pointer-events-none" />
            
            {/* Text Overlay */}
            {showText && sheet.frontPage.transcript && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-6 text-center">
                    <p className="text-white text-lg font-medium leading-relaxed max-w-md">
                        {sheet.frontPage.transcript}
                    </p>
                </div>
            )}
            
            {/* Page Number */}
            <div className="absolute bottom-2 right-4 text-white/50 text-xs font-mono">
                {sheet.frontPage.id}
            </div>
          </div>
        ) : (
          <div className="w-full h-full bg-[#1a1a1a]" /> // Empty inside cover
        )}
      </div>

      {/* BACK FACE (Left Side Page) */}
      <div 
        className="absolute inset-0 backface-hidden bg-black shadow-xl overflow-hidden border-r border-[#333]"
        style={{ transform: 'rotateY(180deg)' }}
      >
        {sheet.backPage ? (
          <div className="w-full h-full relative group">
            <img 
              src={sheet.backPage.imageUrl} 
              alt={`Page ${sheet.backPage.id}`}
              className="w-full h-full object-contain"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            {/* Gradient Shadow for Spine */}
            <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-black/40 to-transparent pointer-events-none" />

            {/* Text Overlay */}
            {showText && sheet.backPage.transcript && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center p-6 text-center" style={{ transform: 'rotateY(0deg)' }}>
                    <p className="text-white text-lg font-medium leading-relaxed max-w-md">
                        {sheet.backPage.transcript}
                    </p>
                </div>
            )}

            {/* Page Number */}
            <div className="absolute bottom-2 left-4 text-white/50 text-xs font-mono">
                {sheet.backPage.id}
            </div>
          </div>
        ) : (
          <div className="w-full h-full bg-[#1a1a1a]" /> // Empty back cover
        )}
      </div>
    </motion.div>
  );
};

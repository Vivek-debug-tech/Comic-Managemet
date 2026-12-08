export interface PageData {
  id: number;
  imageUrl: string;
  transcript: string;
  isCover?: boolean;
}

export interface Sheet {
  index: number;
  frontPage: PageData | null;
  backPage: PageData | null;
  zIndex: number;
}

export interface ComicState {
  currentSheetIndex: number;
  totalSheets: number;
  isReading: boolean;
}

// Minimal type definitions for PDF.js to satisfy TS
export interface PDFDocumentProxy {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
}

export interface PDFPageProxy {
  render: (params: { canvasContext: CanvasRenderingContext2D; viewport: any }) => any;
  getViewport: (params: { scale: number }) => any;
  getTextContent: () => Promise<{ items: { str: string }[] }>;
}

declare global {
  interface Window {
    pdfjsLib: {
      getDocument: (src: string | Uint8Array) => { promise: Promise<PDFDocumentProxy> };
      GlobalWorkerOptions: {
        workerSrc: string;
      };
    };
  }
}
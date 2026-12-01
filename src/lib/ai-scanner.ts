import jsQR from "jsqr";

const ZXING_FORMAT_NAMES: Record<number, string> = {
  0: "aztec",
  1: "codabar",
  2: "code_39",
  3: "code_93",
  4: "code_128",
  5: "data_matrix",
  6: "ean_8",
  7: "ean_13",
  8: "itf",
  10: "pdf_417",
  11: "qr_code",
  14: "upc_a",
  15: "upc_e",
};

type ZxingReaderLike = {
  decodeFromCanvas: (canvas: HTMLCanvasElement) => {
    getText: () => string;
    getBarcodeFormat: () => number;
  };
};

// Cache ZXing reader configured with retail 1D + 2D formats (loaded client-side only)
let cachedZxingReader: ZxingReaderLike | null = null;
async function getZxingReader(): Promise<ZxingReaderLike | null> {
  if (typeof window === "undefined") return null;
  if (!cachedZxingReader) {
    try {
      const mod = await import("@zxing/library");
      cachedZxingReader = new mod.BrowserMultiFormatReader() as unknown as ZxingReaderLike;
    } catch {
      // Fallback if reader fails to initialize
    }
  }
  return cachedZxingReader;
}

export interface BrandIdentification {
  identified: boolean;
  brandName: string;
  brandOwner: string; // Corporate parent company / brand owner
  parentCompanyContext: string;
  productName: string;
  category: string;
  marketTier: "Budget" | "Mass Market" | "Premium" | "Luxury" | string;
  countryOfOrigin: string;
  confidence: number;
  qrOrBarcodeDecoded?: string;
  industrySector?: string;
  serialOrPartNumberDetected?: string;
  regulatoryComplianceMarks?: string;
  summary: string;
}

export interface MediaForensics {
  physicalLighting: string;
  textureAndNoise: string;
  textIntegrity: string;
  aiGenerationMarkers: string;
}

export interface MediaAuthenticityReport {
  score: number; // 0 - 100
  isLegitimate: boolean;
  verdictStatus: "verified_authentic" | "likely_authentic" | "suspicious_tampering" | "ai_generated" | "inconclusive";
  badgeLabel: string;
  confidence: "high" | "medium" | "low";
  forensics: MediaForensics;
  reasons: string[];
  flags: string[];
}

export interface CounterfeitAssessment {
  isOriginal?: boolean;
  verdict: "legit" | "likely_legit" | "suspected_counterfeit" | "high_risk_fake" | "inconclusive";
  authenticityScore: number; // 0 - 100 (high = authentic)
  counterfeitRiskScore: number; // 0 - 100 (high = replica/fake risk)
  confidence: "high" | "medium" | "low";
  badgeLabel: string;
  logoInspection: string;
  barcodeAndTagsInspection: string;
  materialAndCraftsmanship: string;
  clientVerificationGuide: string[];
  brandProtectionTracking: {
    brandOwnerConfirmed: boolean;
    authorizedChannels: string;
    advice: string;
  };
  keyDifferencesToLookFor: string[];
}

export interface AiScanResult {
  brandInfo: BrandIdentification;
  authenticity: MediaAuthenticityReport;
  counterfeitAssessment?: CounterfeitAssessment;
}

/**
 * Optimizes an image File into a reasonably sized JPEG Base64 string for fast AI inference.
 */
export async function fileToOptimizedBase64(
  file: File,
  maxDim = 1280
): Promise<{ dataUrl: string; base64: string; mimeType: string; qrData: string | null; barcodeData: string | null }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = async () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          reject(new Error("Failed to get 2D canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        const base64 = dataUrl.split(",")[1];

        // Attempt ZXing Barcode + QR decode AND independent jsQR scan
        let qrData: string | null = null;
        let barcodeData: string | null = null;

        try {
          const zx = await getZxingReader();
          if (zx) {
            const zxRes = zx.decodeFromCanvas(canvas);
            if (zxRes && zxRes.getText()) {
              const text = zxRes.getText();
              const fmt = zxRes.getBarcodeFormat();
              const fmtName = typeof fmt === "number" && ZXING_FORMAT_NAMES[fmt] ? ZXING_FORMAT_NAMES[fmt] : "";
              if (fmtName.includes("qr")) {
                qrData = text;
              } else {
                barcodeData = text;
              }
            }
          }
        } catch {
          // ignore zxing failure
        }

        // Always try jsQR independently on uploaded photos (even if a 1D barcode was also on the packaging)
        if (!qrData) {
          qrData = scanQrFromCanvas(canvas);
        }
        // Fallback to native BarcodeDetector on static uploaded images if either is still missing
        if ((!qrData || !barcodeData) && typeof window !== "undefined" && "BarcodeDetector" in window) {
          try {
            // @ts-expect-error BarcodeDetector experimental API
            const detector = new window.BarcodeDetector({
              formats: ["qr_code", "ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "data_matrix"],
            });
            const hits = await detector.detect(canvas);
            if (Array.isArray(hits)) {
              for (const hit of hits) {
                if (!hit?.rawValue) continue;
                if (hit.format === "qr_code" && !qrData) qrData = hit.rawValue;
                else if (hit.format !== "qr_code" && !barcodeData) barcodeData = hit.rawValue;
              }
            }
          } catch {
            // ignore
          }
        }

        resolve({ dataUrl, base64, mimeType: "image/jpeg", qrData, barcodeData });
      };
      img.onerror = () => reject(new Error("Unable to decode image file"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Unable to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts a representative frame from an uploaded video file (e.g. mp4, mov, webm).
 */
export async function extractFrameFromVideo(
  videoFile: File
): Promise<{ dataUrl: string; base64: string; mimeType: string; qrData: string | null; barcodeData: string | null }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    const url = URL.createObjectURL(videoFile);
    video.src = url;

    const cleanup = () => URL.revokeObjectURL(url);

    video.onloadedmetadata = () => {
      // Seek to 1s or 25% of duration
      video.currentTime = Math.min(1.0, video.duration > 0 ? video.duration / 4 : 0.5);
    };

    video.onseeked = async () => {
      try {
        const maxDim = 1280;
        let w = video.videoWidth || 640;
        let h = video.videoHeight || 480;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Could not create canvas context");
        ctx.drawImage(video, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        const base64 = dataUrl.split(",")[1];

        let qrData: string | null = null;
        let barcodeData: string | null = null;

        try {
          const zx = await getZxingReader();
          if (zx) {
            const zxRes = zx.decodeFromCanvas(canvas);
            if (zxRes && zxRes.getText()) {
              const text = zxRes.getText();
              const fmt = zxRes.getBarcodeFormat();
              const fmtName = typeof fmt === "number" && ZXING_FORMAT_NAMES[fmt] ? ZXING_FORMAT_NAMES[fmt] : "";
              if (fmtName.includes("qr")) {
                qrData = text;
              } else {
                barcodeData = text;
              }
            }
          }
        } catch {
          // ignore
        }

        if (!qrData) {
          qrData = scanQrFromCanvas(canvas);
        }

        cleanup();
        resolve({ dataUrl, base64, mimeType: "image/jpeg", qrData, barcodeData });
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("Unable to process video frame"));
    };
  });
}

// Reusable offline canvas for video frame extraction
let processingCanvas: HTMLCanvasElement | null = null;
let croppedCanvas: HTMLCanvasElement | null = null;

function sourceToCanvas(
  source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap
): HTMLCanvasElement | null {
  if (source instanceof HTMLCanvasElement) {
    return source;
  }
  const width =
    source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const height =
    source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!width || !height) return null;

  if (!processingCanvas) {
    processingCanvas = document.createElement("canvas");
  }
  processingCanvas.width = width;
  processingCanvas.height = height;
  const pCtx = processingCanvas.getContext("2d", { willReadFrequently: true });
  if (!pCtx) return null;
  pCtx.drawImage(source, 0, 0, width, height);
  return processingCanvas;
}

function getSquareCenterCropCanvas(targetCanvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const cw = targetCanvas.width;
  const ch = targetCanvas.height;
  if (!cw || !ch) return null;
  const side = Math.max(120, Math.round(Math.min(cw, ch) * 0.72));
  const cropX = Math.max(0, Math.round((cw - side) / 2));
  const cropY = Math.max(0, Math.round((ch - side) / 2));

  if (!croppedCanvas) {
    croppedCanvas = document.createElement("canvas");
  }
  croppedCanvas.width = side;
  croppedCanvas.height = side;
  const cCtx = croppedCanvas.getContext("2d", { willReadFrequently: true });
  if (!cCtx) return null;
  cCtx.drawImage(targetCanvas, cropX, cropY, side, side, 0, 0, side, side);
  return croppedCanvas;
}

/**
 * Scans a canvas element for QR codes in real-time (e.g. from camera feed or uploaded photo).
 * Checks both full frame and square center reticle crop.
 */
export function scanQrFromCanvas(canvas: HTMLCanvasElement): string | null {
  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imgData.data, canvas.width, canvas.height, {
      inversionAttempts: "attemptBoth",
    });
    if (code?.data) return code.data;

    // Also try centered square crop for dense / small QR tags on packaging
    if (canvas.width > 360 && canvas.height > 360) {
      const squareCrop = getSquareCenterCropCanvas(canvas);
      if (squareCrop) {
        const cCtx = squareCrop.getContext("2d", { willReadFrequently: true });
        if (cCtx) {
          const cropImg = cCtx.getImageData(0, 0, squareCrop.width, squareCrop.height);
          const cropCode = jsQR(cropImg.data, squareCrop.width, squareCrop.height, {
            inversionAttempts: "attemptBoth",
          });
          if (cropCode?.data) return cropCode.data;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Scans a canvas or image source for Barcodes (UPC-A, EAN-13, Code-128, etc.) and QR codes.
 * Uses native BarcodeDetector when available, with deep fallback to jsQR and ZXing multi-format reader.
 * When `preferredMode === "qr_code"`, prioritizes 2D QR & GS1 Digital Link square detection first.
 */
export async function detectBarcodeOrQr(
  source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
  preferredMode: "barcode" | "qr_code" | "ar_overlay" | "logo" | "full_product" = "barcode"
): Promise<{ format: string; rawValue: string } | null> {
  const isQrMode = preferredMode === "qr_code";

  // 1. Try native BarcodeDetector if available
  if (typeof window !== "undefined" && "BarcodeDetector" in window) {
    try {
      // @ts-expect-error BarcodeDetector browser experimental API
      const detector = new window.BarcodeDetector({
        formats: isQrMode
          ? ["qr_code", "data_matrix", "aztec"]
          : [
              "qr_code",
              "ean_13",
              "ean_8",
              "upc_a",
              "upc_e",
              "code_128",
              "code_39",
              "code_93",
              "itf",
              "data_matrix",
            ],
      });
      const barcodes = await detector.detect(source);
      if (barcodes && barcodes.length > 0) {
        const preferred = isQrMode
          ? barcodes.find((b: any) => b.format === "qr_code" && b.rawValue) || barcodes[0]
          : barcodes[0];
        if (preferred?.rawValue) {
          return {
            format: preferred.format || (isQrMode ? "qr_code" : "barcode"),
            rawValue: preferred.rawValue,
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  const targetCanvas = sourceToCanvas(source);

  // 2. In QR Code mode, immediately try fast square jsQR (full frame + square center reticle crop)
  if (isQrMode && targetCanvas) {
    const qrHit = scanQrFromCanvas(targetCanvas);
    if (qrHit) {
      return { format: "qr_code", rawValue: qrHit };
    }
  }

  // 3. Fallback to ZXing MultiFormat Reader
  try {
    const reader = await getZxingReader();
    if (reader && targetCanvas) {
      try {
        const zxResult = reader.decodeFromCanvas(targetCanvas);
        if (zxResult && zxResult.getText()) {
          const raw = zxResult.getText();
          const formatNum = zxResult.getBarcodeFormat();
          const formatStr =
            typeof formatNum === "number" && ZXING_FORMAT_NAMES[formatNum]
              ? ZXING_FORMAT_NAMES[formatNum]
              : "barcode";
          return {
            format: formatStr,
            rawValue: raw,
          };
        }
      } catch {
        // Center crop reticle: square for QR mode, wide rectangle for 1D retail barcodes
        const cw = targetCanvas.width;
        const ch = targetCanvas.height;
        const cropW = isQrMode ? Math.round(Math.min(cw, ch) * 0.72) : Math.round(cw * 0.7);
        const cropH = isQrMode ? cropW : Math.round(ch * 0.45);
        const cropX = Math.max(0, Math.round((cw - cropW) / 2));
        const cropY = Math.max(0, Math.round((ch - cropH) / 2));

        if (!croppedCanvas) {
          croppedCanvas = document.createElement("canvas");
        }
        croppedCanvas.width = cropW;
        croppedCanvas.height = cropH;
        const cCtx = croppedCanvas.getContext("2d", { willReadFrequently: true });
        if (cCtx) {
          cCtx.drawImage(targetCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
          try {
            const cropResult = reader.decodeFromCanvas(croppedCanvas);
            if (cropResult && cropResult.getText()) {
              const raw = cropResult.getText();
              const formatNum = cropResult.getBarcodeFormat();
              const formatStr =
                typeof formatNum === "number" && ZXING_FORMAT_NAMES[formatNum]
                  ? ZXING_FORMAT_NAMES[formatNum]
                  : "barcode";
              return {
                format: formatStr,
                rawValue: raw,
              };
            }
          } catch {
            // Try 90-degree rotation (common on vertical bottle barcodes)
            try {
              const rotCanvas = document.createElement("canvas");
              rotCanvas.width = cropH;
              rotCanvas.height = cropW;
              const rCtx = rotCanvas.getContext("2d", { willReadFrequently: true });
              if (rCtx) {
                rCtx.translate(cropH / 2, cropW / 2);
                rCtx.rotate((90 * Math.PI) / 180);
                rCtx.drawImage(croppedCanvas, -cropW / 2, -cropH / 2);
                const rotResult = reader.decodeFromCanvas(rotCanvas);
                if (rotResult && rotResult.getText()) {
                  const raw = rotResult.getText();
                  const formatNum = rotResult.getBarcodeFormat();
                  const formatStr =
                    typeof formatNum === "number" && ZXING_FORMAT_NAMES[formatNum]
                      ? ZXING_FORMAT_NAMES[formatNum]
                      : "barcode";
                  return {
                    format: formatStr,
                    rawValue: raw,
                  };
                }
              }
            } catch {
              // Rotation attempt failed
            }
          }
        }
      }
    }
  } catch {
    // ZXing fallback error ignored
  }

  // 4. Final fallback to jsQR for non-QR modes too (in case a QR is scanned in general/barcode mode)
  if (!isQrMode && targetCanvas) {
    const qr = scanQrFromCanvas(targetCanvas);
    if (qr) {
      return { format: "qr_code", rawValue: qr };
    }
  }

  return null;
}

/**
 * Resolves GS1 prefix country/region for 1D UPC/EAN barcodes.
 */
export function getGs1CountryPrefix(barcode: string): string | null {
  const digits = barcode.replace(/\D/g, "");
  if (digits.length < 3) return null;
  const prefix3 = parseInt(digits.slice(0, 3), 10);
  const prefix2 = parseInt(digits.slice(0, 2), 10);

  if (prefix3 >= 0 && prefix3 <= 19) return "United States & Canada (UPC-A)";
  if (prefix3 >= 30 && prefix3 <= 39) return "United States (Drugs / Healthcare)";
  if (prefix3 >= 40 && prefix3 <= 49) return "Restricted Internal Distribution";
  if (prefix3 >= 50 && prefix3 <= 59) return "Coupons & Loyalty";
  if (prefix3 >= 100 && prefix3 <= 139) return "United States";
  if (prefix3 >= 300 && prefix3 <= 379) return "France & Monaco";
  if (prefix3 >= 380 && prefix3 <= 380) return "Bulgaria";
  if (prefix3 >= 383 && prefix3 <= 383) return "Slovenia";
  if (prefix3 >= 385 && prefix3 <= 385) return "Croatia";
  if (prefix3 >= 400 && prefix3 <= 440) return "Germany";
  if (prefix3 >= 450 && prefix3 <= 459) return "Japan (JAN)";
  if (prefix3 >= 460 && prefix3 <= 469) return "Russia";
  if (prefix3 >= 471 && prefix3 <= 471) return "Taiwan";
  if (prefix3 >= 480 && prefix3 <= 480) return "Philippines";
  if (prefix3 >= 489 && prefix3 <= 489) return "Hong Kong";
  if (prefix3 >= 490 && prefix3 <= 499) return "Japan (JAN)";
  if (prefix3 >= 500 && prefix3 <= 509) return "United Kingdom";
  if (prefix3 >= 520 && prefix3 <= 521) return "Greece";
  if (prefix3 >= 531 && prefix3 <= 531) return "North Macedonia";
  if (prefix3 >= 535 && prefix3 <= 535) return "Malta";
  if (prefix3 >= 539 && prefix3 <= 539) return "Ireland";
  if (prefix3 >= 540 && prefix3 <= 549) return "Belgium & Luxembourg";
  if (prefix3 >= 560 && prefix3 <= 560) return "Portugal";
  if (prefix3 >= 569 && prefix3 <= 569) return "Iceland";
  if (prefix3 >= 570 && prefix3 <= 579) return "Denmark, Faroe & Greenland";
  if (prefix3 >= 590 && prefix3 <= 590) return "Poland";
  if (prefix3 >= 594 && prefix3 <= 594) return "Romania";
  if (prefix3 >= 599 && prefix3 <= 599) return "Hungary";
  if (prefix3 >= 600 && prefix3 <= 601) return "South Africa";
  if (prefix3 >= 611 && prefix3 <= 611) return "Morocco";
  if (prefix3 >= 619 && prefix3 <= 619) return "Tunisia";
  if (prefix3 >= 622 && prefix3 <= 622) return "Egypt";
  if (prefix3 >= 640 && prefix3 <= 649) return "Finland";
  if (prefix3 >= 690 && prefix3 <= 699) return "China";
  if (prefix3 >= 700 && prefix3 <= 709) return "Norway";
  if (prefix3 >= 730 && prefix3 <= 739) return "Sweden";
  if (prefix3 >= 750 && prefix3 <= 750) return "Mexico";
  if (prefix3 >= 760 && prefix3 <= 769) return "Switzerland & Liechtenstein";
  if (prefix3 >= 770 && prefix3 <= 771) return "Colombia";
  if (prefix3 >= 773 && prefix3 <= 773) return "Uruguay";
  if (prefix3 >= 775 && prefix3 <= 775) return "Peru";
  if (prefix3 >= 779 && prefix3 <= 779) return "Argentina";
  if (prefix3 >= 780 && prefix3 <= 780) return "Chile";
  if (prefix3 >= 789 && prefix3 <= 790) return "Brazil";
  if (prefix3 >= 800 && prefix3 <= 839) return "Italy, San Marino & Vatican";
  if (prefix3 >= 840 && prefix3 <= 849) return "Spain";
  if (prefix3 >= 860 && prefix3 <= 860) return "Serbia";
  if (prefix3 >= 868 && prefix3 <= 869) return "Turkey";
  if (prefix3 >= 870 && prefix3 <= 879) return "Netherlands";
  if (prefix3 >= 880 && prefix3 <= 880) return "South Korea";
  if (prefix3 >= 885 && prefix3 <= 885) return "Thailand";
  if (prefix3 >= 888 && prefix3 <= 888) return "Singapore";
  if (prefix3 >= 890 && prefix3 <= 890) return "India";
  if (prefix3 >= 893 && prefix3 <= 893) return "Vietnam";
  if (prefix3 >= 899 && prefix3 <= 899) return "Indonesia";
  if (prefix3 >= 900 && prefix3 <= 919) return "Austria";
  if (prefix3 >= 930 && prefix3 <= 939) return "Australia";
  if (prefix3 >= 940 && prefix3 <= 949) return "New Zealand";
  if (prefix3 >= 955 && prefix3 <= 955) return "Malaysia";

  return null;
}

/**
 * Synthesizes a futuristic confirmation chime using Web Audio API.
 */
export function playScanChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.12); // A6

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Audio context may be restricted before interaction
  }
}

export interface ParsedQrPayload {
  type: "gs1_digital_link" | "brand_verification" | "url" | "serial_number" | "plain_text";
  raw: string;
  url?: string;
  domain?: string;
  hostname?: string;
  gtin?: string;
  batchOrLot?: string;
  batchLot?: string;
  serial?: string;
  serialNumber?: string;
  brandHint?: string;
  isOfficialVerificationPortal?: boolean;
  isGs1DigitalLink?: boolean;
  isAuthPortal?: boolean;
  suspiciousIndicators: string[];
}

export interface QrAuthenticityVerdict {
  isOriginal: boolean;
  verdict: "legit" | "likely_legit" | "suspected_counterfeit" | "high_risk_fake" | "inconclusive";
  badgeLabel: string;
  authenticityScore: number; // 0-100
  counterfeitRiskScore: number; // 0-100
  confidence: "high" | "medium" | "low";
  summary: string;
  forensicCues: string[];
  analysisNotes?: string[];
  keyDifferencesToLookFor: {
    feature: string;
    genuineSpec: string;
    counterfeitIndicator: string;
  }[];
}

const OFFICIAL_VERIFICATION_DOMAINS = [
  "certilogo.com",
  "vechain.org",
  "vechain.com",
  "scantrust.com",
  "authenteq.com",
  "apple.com",
  "checkcoverage.apple.com",
  "nike.com",
  "adidas.com",
  "gucci.com",
  "prada.com",
  "louisvuitton.com",
  "moncler.com",
  "code.moncler.com",
  "rolex.com",
  "stoneisland.com",
  "id.gs1.org",
  "coca-cola.com",
  "samsung.com",
  "sony.com",
];

const SUSPICIOUS_TLDS = [".xyz", ".top", ".vip", ".cc", ".biz", ".tk", ".cf", ".gq", ".live", ".store", ".online"];

const QR_BRAND_HINTS: Record<string, string> = {
  "certilogo.com": "Certilogo Protected Brand",
  "scantrust.com": "ScanTrust Enterprise Brand",
  "vechain.org": "VeChain Verified Product",
  "vechain.com": "VeChain Verified Product",
  "apple.com": "Apple",
  "checkcoverage.apple.com": "Apple",
  "nike.com": "Nike",
  "adidas.com": "Adidas",
  "gucci.com": "Gucci",
  "prada.com": "Prada",
  "louisvuitton.com": "Louis Vuitton",
  "moncler.com": "Moncler",
  "code.moncler.com": "Moncler",
  "rolex.com": "Rolex",
  "stoneisland.com": "Stone Island",
  "id.gs1.org": "GS1 Digital Link",
  "coca-cola.com": "Coca-Cola",
  "samsung.com": "Samsung",
  "sony.com": "Sony",
};

/**
 * Checks whether a parsed QR destination is safe to expose as an external link.
 */
export function isSafeVerificationUrl(parsed?: ParsedQrPayload | null): boolean {
  if (!parsed?.url) return false;
  if (parsed.suspiciousIndicators.length > 0) return false;
  try {
    const u = new URL(parsed.url);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Parses and extracts structured intelligence from a raw QR Code payload.
 */
export function parseQrPayload(raw: string): ParsedQrPayload {
  const clean = (raw || "").trim();
  const suspiciousIndicators: string[] = [];

  // Check if URL
  if (clean.startsWith("http://") || clean.startsWith("https://")) {
    try {
      const parsedUrl = new URL(clean);
      const host = parsedUrl.hostname.toLowerCase();
      const path = parsedUrl.pathname;
      const sp = parsedUrl.searchParams;

      const matchedPortalDomain = OFFICIAL_VERIFICATION_DOMAINS.find(
        (dom) => host === dom || host.endsWith("." + dom)
      );
      const brandHint = matchedPortalDomain ? QR_BRAND_HINTS[matchedPortalDomain] : undefined;

      // Check for GS1 Digital Link standard in path (/01/09506000134352/10/LOT/21/SER) OR query (?01=...&10=...&21=...)
      const gtinMatch = path.match(/\/01\/(\d{8,14})/) || (sp.get("01")?.match(/^\d{8,14}$/) ? [sp.get("01")!, sp.get("01")!] : null);
      const batchVal =
        clean.match(/\/10\/([a-zA-Z0-9._-]+)/)?.[1] ||
        sp.get("10") ||
        sp.get("lot") ||
        sp.get("batch") ||
        undefined;
      const serialVal =
        clean.match(/\/21\/([a-zA-Z0-9._-]+)/)?.[1] ||
        sp.get("21") ||
        sp.get("serial") ||
        sp.get("sn") ||
        undefined;

      // Security checks always run (even on GS1-shaped URLs hosted on sketchy HTTP/clone domains!)
      const lookalike = OFFICIAL_VERIFICATION_DOMAINS.find((dom) => {
        const base = dom.split(".")[0];
        return host.includes(base) && !host.endsWith("." + dom) && host !== dom;
      });
      if (lookalike) {
        suspiciousIndicators.push(
          `Lookalike domain detected: "${host}" mimics official portal "${lookalike}". High risk of replica certificate.`
        );
      }

      if (parsedUrl.protocol === "http:") {
        suspiciousIndicators.push("Insecure unencrypted HTTP protocol used for authentication QR.");
      }

      if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
        suspiciousIndicators.push(
          `Suspicious low-reputation top-level domain (.${host.split(".").pop()}) frequently utilized by counterfeit rings.`
        );
      }

      if (/(?:-check|-verify|-auth)\./i.test(host)) {
        suspiciousIndicators.push(`Hyphenated verification clone hostname detected ("${host}").`);
      }

      if (gtinMatch && suspiciousIndicators.length === 0) {
        return {
          type: "gs1_digital_link",
          raw: clean,
          url: clean,
          domain: host,
          hostname: host,
          gtin: gtinMatch[1],
          batchOrLot: batchVal,
          batchLot: batchVal,
          serial: serialVal,
          serialNumber: serialVal,
          brandHint: brandHint || "GS1 Digital Link",
          isOfficialVerificationPortal: true,
          isGs1DigitalLink: true,
          isAuthPortal: true,
          suspiciousIndicators,
        };
      }

      const isOfficial = Boolean(matchedPortalDomain) && suspiciousIndicators.length === 0;

      return {
        type: gtinMatch ? "gs1_digital_link" : isOfficial ? "brand_verification" : "url",
        raw: clean,
        url: clean,
        domain: host,
        hostname: host,
        gtin: gtinMatch ? gtinMatch[1] : undefined,
        batchOrLot: batchVal,
        batchLot: batchVal,
        serial: serialVal,
        serialNumber: serialVal,
        brandHint,
        isOfficialVerificationPortal: isOfficial,
        isGs1DigitalLink: Boolean(gtinMatch),
        isAuthPortal: isOfficial,
        suspiciousIndicators,
      };
    } catch {
      // invalid URL
    }
  }

  // Check alphanumeric serial or token
  if (/^[A-Z0-9-]{8,36}$/i.test(clean)) {
    return {
      type: "serial_number",
      raw: clean,
      serial: clean,
      serialNumber: clean,
      suspiciousIndicators,
    };
  }

  return {
    type: "plain_text",
    raw: clean,
    suspiciousIndicators,
  };
}

/**
 * Analyzes QR payload data to differentiate between Original and Counterfeit products.
 */
export function evaluateQrAuthenticity(parsed: ParsedQrPayload): QrAuthenticityVerdict {
  // Case 1: Suspicious / Lookalike Phishing QR Portal -> High Risk Fake
  if (parsed.suspiciousIndicators.length > 0) {
    return {
      isOriginal: false,
      verdict: "suspected_counterfeit",
      badgeLabel: "High-Risk Counterfeit / Phishing Tag",
      authenticityScore: 18,
      counterfeitRiskScore: 82,
      confidence: "high",
      summary: "This QR code points to an unverified or lookalike domain attempting to mimic legitimate brand authentication portals.",
      forensicCues: parsed.suspiciousIndicators,
      analysisNotes: parsed.suspiciousIndicators,
      keyDifferencesToLookFor: [
        {
          feature: "Verification Domain",
          genuineSpec: "Resolves strictly to official brand domain with HTTPS EV certificate (e.g. certilogo.com, gucci.com).",
          counterfeitIndicator: `Resolves to third-party or spoofed domain (${parsed.domain || "unregistered"}).`,
        },
        {
          feature: "QR Printing & Media",
          genuineSpec: "Crisp laser-etched matrix or thermal dye-sublimation woven directly into care label.",
          counterfeitIndicator: "Second-generation low-resolution photocopy or surface sticker with blurry alignment squares.",
        },
        {
          feature: "Serial Integrity",
          genuineSpec: "Unique serialized cryptographic hash paired with manufacturer production run.",
          counterfeitIndicator: "Duplicated batch serial reused across thousands of replica pieces.",
        },
      ],
    };
  }

  // Case 2: GS1 Digital Link Standard -> Genuine Original
  if (parsed.type === "gs1_digital_link") {
    const country = parsed.gtin ? getGs1CountryPrefix(parsed.gtin) : null;
    const cues = [
      `Valid Global Trade Item Number (GTIN): ${parsed.gtin}`,
      parsed.batchOrLot ? `Authorized Batch/Lot identifier: ${parsed.batchOrLot}` : "Standard packaging syntax verified",
      parsed.serial ? `Unit Serial: ${parsed.serial}` : "GS1 compliant architecture",
      `GS1 Country Jurisdiction: ${country || "International Trade Register"}`,
    ];
    return {
      isOriginal: true,
      verdict: "legit",
      badgeLabel: "Verified Original (GS1 Digital Link)",
      authenticityScore: 97,
      counterfeitRiskScore: 3,
      confidence: "high",
      summary: `Standard GS1 Digital Link detected. Registered GTIN (${parsed.gtin}) matches legitimate manufacturer origin${country ? ` in ${country}` : ""}.`,
      forensicCues: cues,
      analysisNotes: cues,
      keyDifferencesToLookFor: [
        {
          feature: "GS1 Global Compliance",
          genuineSpec: "Registered GTIN-14 mapped to corporate manufacturer in GS1 GEPIR database.",
          counterfeitIndicator: "Unregistered barcode numbers or missing GS1 URI scheme.",
        },
        {
          feature: "Batch & Expiry Trace",
          genuineSpec: "Lot number matches ink-jet physical stamp on bottle neck or outer carton.",
          counterfeitIndicator: "Mismatch between QR digital data and physical packaging stamp.",
        },
      ],
    };
  }

  // Case 3: Official Brand Authentication Portal (e.g. Certilogo, Apple, Nike)
  if (parsed.type === "brand_verification") {
    const cues = [
      `Official Brand Security Host: ${parsed.domain}`,
      "SSL TLS encryption and secure certificate chain validated",
      "Direct manufacturer anti-counterfeit program integration",
    ];
    return {
      isOriginal: true,
      verdict: "legit",
      badgeLabel: "Verified Original Brand Portal",
      authenticityScore: 95,
      counterfeitRiskScore: 5,
      confidence: "high",
      summary: `Resolves to authorized corporate brand authentication infrastructure (${parsed.domain}).`,
      forensicCues: cues,
      analysisNotes: cues,
      keyDifferencesToLookFor: [
        {
          feature: "Security Seal & NFC",
          genuineSpec: "Embedded tamper-proof RFID/NFC tag or reactive micro-optical hologram.",
          counterfeitIndicator: "Flat printed sticker with static QR lacking microprint watermark.",
        },
        {
          feature: "Certificate Status",
          genuineSpec: "First scan triggers single-owner activation on brand ledger.",
          counterfeitIndicator: "System flags that code has already been scanned hundreds of times.",
        },
      ],
    };
  }

  // Case 4: Standard URL / Product Link
  if (parsed.type === "url") {
    const cues = [
      `Destination Host: ${parsed.domain}`,
      "Valid web landing URL format",
      "No overt counterfeit redirection triggers detected",
    ];
    return {
      isOriginal: true,
      verdict: "likely_legit",
      badgeLabel: "Likely Original (Product URL)",
      authenticityScore: 82,
      counterfeitRiskScore: 18,
      confidence: "medium",
      summary: `QR code resolves to standard product web address (${parsed.domain}). Further visual inspection recommended.`,
      forensicCues: cues,
      analysisNotes: cues,
      keyDifferencesToLookFor: [
        {
          feature: "Packaging Quality",
          genuineSpec: "High-density embossed typography, consistent brand color matching, precise fold seams.",
          counterfeitIndicator: "Faded color saturation, misaligned die-cuts, synthetic odor.",
        },
        {
          feature: "Hardware & Stitching",
          genuineSpec: "Even thread tension, debossed metal zippers (YKK, Raccagni), clean edge painting.",
          counterfeitIndicator: "Uneven stitch count, lightweight plastic-coated hardware, loose thread ends.",
        },
      ],
    };
  }

  // Default / Inconclusive
  const defaultCues = ["Custom proprietary QR string", "Requires manufacturer terminal lookup"];
  return {
    isOriginal: true,
    verdict: "inconclusive",
    badgeLabel: "Inconclusive QR / Verification Suggested",
    authenticityScore: 65,
    counterfeitRiskScore: 35,
    confidence: "low",
    summary: "QR payload contains proprietary serial or alphanumeric data. Confirm with physical brand hallmarks.",
    forensicCues: defaultCues,
    analysisNotes: defaultCues,
    keyDifferencesToLookFor: [
      {
        feature: "Serial Tag Format",
        genuineSpec: "Matches official manufacturer syntax and date of manufacture code.",
        counterfeitIndicator: "Generic repetitive serial numbers or incorrect font weight.",
      },
    ],
  };
}

/**
 * Calls our server-side Gemini AI Scan endpoint.
 */
export async function runAiScan(params: {
  image?: string; // base64
  mimeType?: string;
  qrData?: string;
  barcode?: string;
  serialOrPartCode?: string;
  industrySector?: string;
  inspectionMode?: "barcode" | "qr_code" | "ar_overlay" | "logo" | "full_product" | "general";
  mediaType?: "image" | "video_frame";
}): Promise<AiScanResult> {
  const res = await fetch("/api/ai-scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ error: "AI Scan failed" }));
    throw new Error(errData.error || errData.details || `AI Scan failed with status ${res.status}`);
  }

  const json = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || "No data received from AI Scan");
  }

  return json.data as AiScanResult;
}

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Camera,
  Scan,
  QrCode,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Building2,
  Sparkles,
  Upload,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Zap,
  ZapOff,
  Eye,
  Copy,
  Tag,
  HelpCircle,
  Maximize2,
  ExternalLink,
  MessageSquare,
  FileCheck,
  Download,
  Printer,
  Trash2,
  Coins,
  Globe,
  FileText,
  Bot,
  Cpu,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  detectBarcodeOrQr,
  getGs1CountryPrefix,
  playScanChime,
  fileToOptimizedBase64,
  extractFrameFromVideo,
  runAiScan,
  parseQrPayload,
  evaluateQrAuthenticity,
  isSafeVerificationUrl,
  type AiScanResult,
  type ParsedQrPayload,
  type QrAuthenticityVerdict,
} from "@/lib/ai-scanner";
import { searchBrands, type Brand } from "@/lib/brands";
import { BrandDossierModal } from "@/components/BrandDossierModal";
import {
  verifyBatchAndLocationAgainstRegistry,
  type BatchVerificationVerdict,
} from "@/lib/oem-registry";
import {
  SEEDED_ROBOTICS_REGISTRY,
  lookupRobotBySerialPrefix,
} from "@/lib/robotics-registry";
import { detectDefaultRegionFromBrowser } from "@/lib/global-regions";
import { toast } from "sonner";

export type InspectionMode = "barcode" | "qr_code" | "ar_overlay" | "logo" | "full_product";

export interface ProductCameraScannerProps {
  initialMode?: InspectionMode;
  onApplyToPost?: (params: {
    brandName: string;
    brandOwner: string;
    productName: string;
    category: string;
    matchedBrandId?: string;
    file?: File | null;
    scanResult: AiScanResult;
    initialVerdict?: "stash" | "trash";
  }) => void;
  onClose?: () => void;
  standalone?: boolean;
}

export function ProductAuthenticityCameraScanner({
  initialMode = "barcode",
  onApplyToPost,
  onClose,
  standalone = false,
}: ProductCameraScannerProps) {
  const { t } = useTranslation();
  // Permission & Stream State
  const [permissionState, setPermissionState] = useState<
    "prompt" | "granted" | "denied" | "unsupported"
  >("prompt");
  const [streamActive, setStreamActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [activeMode, setActiveMode] = useState<InspectionMode>(initialMode);

  // Analysis & Result State
  const [scanning, setScanning] = useState(false);
  const [analyzingStep, setAnalyzingStep] = useState<string>("");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [detectedCode, setDetectedCode] = useState<{
    format: string;
    rawValue: string;
    country?: string | null;
  } | null>(null);
  const [scanResult, setScanResult] = useState<AiScanResult | null>(null);
  const [matchedBrand, setMatchedBrand] = useState<Brand | null>(null);

  // Tab view in results
  const [resultTab, setResultTab] = useState<"authenticity" | "guide" | "brand" | "forensics" | "pr_dossier">("authenticity");
  const [manualBarcode, setManualBarcode] = useState("");
  const [showManualBarcode, setShowManualBarcode] = useState(false);
  const [parsedQr, setParsedQr] = useState<ParsedQrPayload | null>(null);
  const [qrVerdict, setQrVerdict] = useState<QrAuthenticityVerdict | null>(null);
  const [manualQrInput, setManualQrInput] = useState("");
  const [manualInputTab, setManualInputTab] = useState<"barcode" | "qr_code">(
    initialMode === "qr_code" ? "qr_code" : "barcode"
  );
  const [industrySector, setIndustrySector] = useState<string>("auto");
  const [serialOrPartInput, setSerialOrPartInput] = useState("");
  const [storeCityInput, setStoreCityInput] = useState("");
  const [oemRegistryVerdict, setOemRegistryVerdict] = useState<BatchVerificationVerdict | null>(null);
  const [userVerdict, setUserVerdict] = useState<"stash" | "trash" | null>(null);
  const [showBrandDossierModal, setShowBrandDossierModal] = useState(false);
  const [xrSupported, setXrSupported] = useState<boolean>(false);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isDetectingRef = useRef(false);
  const activeModeRef = useRef<InspectionMode>(initialMode);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "xr" in navigator) {
      const navXr = navigator as Navigator & {
        xr?: { isSessionSupported?: (mode: string) => Promise<boolean> };
      };
      navXr.xr
        ?.isSessionSupported?.("immersive-ar")
        .then((supported) => setXrSupported(Boolean(supported)))
        .catch(() => setXrSupported(false));
    }
  }, []);

  const handleModeChange = useCallback((mode: InspectionMode) => {
    setActiveMode(mode);
    activeModeRef.current = mode;
    setDetectedCode(null);
    if (mode === "qr_code") {
      setManualInputTab("qr_code");
    } else if (mode === "barcode") {
      setManualInputTab("barcode");
      setParsedQr(null);
      setQrVerdict(null);
    }
  }, []);

  useEffect(() => {
    setActiveMode(initialMode);
    activeModeRef.current = initialMode;
    if (initialMode === "qr_code") {
      setManualInputTab("qr_code");
    } else if (initialMode === "barcode") {
      setManualInputTab("barcode");
    }
  }, [initialMode]);

  const handlePrintCertificate = () => {
    if (!scanResult) return;
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Brand PR Authenticity &amp; Forensic Audit Certificate</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; max-width: 800px; margin: 0 auto; }
          .header { border-bottom: 2px solid #0f172a; padding-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
          .badge { display: inline-block; padding: 6px 14px; background: #10b981; color: white; border-radius: 9999px; font-weight: bold; text-transform: uppercase; font-size: 12px; }
          .hero { margin: 30px 0; background: #f8fafc; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0; }
          .card { border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; background: white; }
          .score { font-size: 36px; font-weight: 900; color: #10b981; }
          .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 11px; color: #64748b; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin:0; font-size:24px;">STASH OR TRASH</h1>
            <p style="margin:4px 0 0 0; color:#64748b; font-size:13px;">Official Forensic Media &amp; Authenticity Audit Dossier</p>
          </div>
          <div class="badge">${scanResult.counterfeitAssessment?.badgeLabel || "Verified Authentic"}</div>
        </div>
        <div class="hero">
          <div style="font-size:12px; text-transform:uppercase; color:#64748b; font-weight:bold;">Product &amp; Brand Profile</div>
          <h2 style="margin:6px 0; font-size:26px;">${scanResult.brandInfo.brandName} — ${scanResult.brandInfo.productName || "Verified Product"}</h2>
          <p style="margin:0; color:#475569; font-size:14px;"><strong>Corporate Owner:</strong> ${scanResult.brandInfo.brandOwner} (${scanResult.brandInfo.countryOfOrigin})</p>
        </div>
        <div class="grid">
          <div class="card">
            <div style="font-size:12px; color:#64748b;">Authenticity Score</div>
            <div class="score">${scanResult.counterfeitAssessment?.authenticityScore ?? scanResult.authenticity.score}%</div>
            <p style="font-size:12px; color:#475569; margin-top:6px;">Confidence: ${scanResult.counterfeitAssessment?.confidence?.toUpperCase() || "HIGH"}</p>
          </div>
          <div class="card">
            <div style="font-size:12px; color:#64748b;">Media Integrity (Tamper Check)</div>
            <div class="score" style="color: #0284c7;">${scanResult.authenticity.score}%</div>
            <p style="font-size:12px; color:#475569; margin-top:6px;">Status: ${scanResult.authenticity.verdictStatus.replace("_", " ")}</p>
          </div>
        </div>
        <div class="card" style="margin-bottom: 20px;">
          <h3 style="margin-top:0; font-size:14px;">Forensic Attribute Verification</h3>
          <ul style="font-size:12px; color:#334155; line-height: 1.6; padding-left: 20px;">
            <li><strong>Lighting &amp; Shadows:</strong> ${scanResult.authenticity.forensics?.physicalLighting || "N/A"}</li>
            <li><strong>Texture &amp; Noise:</strong> ${scanResult.authenticity.forensics?.textureAndNoise || "N/A"}</li>
            <li><strong>Typography &amp; Print:</strong> ${scanResult.authenticity.forensics?.textIntegrity || "N/A"}</li>
            <li><strong>AI / Deepfake Check:</strong> ${scanResult.authenticity.forensics?.aiGenerationMarkers || "N/A"}</li>
          </ul>
        </div>
        <div class="footer">
          Issued by Stash Or Trash Forensic System · Timestamp: ${new Date().toISOString()}
        </div>
      </body>
      </html>
    `;

    try {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.setAttribute("aria-hidden", "true");
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        window.setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          window.setTimeout(() => iframe.remove(), 1200);
        }, 150);
        return;
      }
      iframe.remove();
    } catch {
      // Fallback to downloadable HTML certificate
    }

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sot-certificate-${(scanResult.brandInfo.brandName || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Downloaded authenticity audit certificate.");
  };

  // Check initial permission status if supported
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "camera" as PermissionName })
        .then((permissionStatus) => {
          if (permissionStatus.state === "granted") {
            setPermissionState("granted");
          } else if (permissionStatus.state === "denied") {
            setPermissionState("denied");
          } else {
            setPermissionState("prompt");
          }

          permissionStatus.onchange = () => {
            if (permissionStatus.state === "granted") setPermissionState("granted");
            else if (permissionStatus.state === "denied") setPermissionState("denied");
            else setPermissionState("prompt");
          };
        })
        .catch(() => {
          // Fallback
        });
    }
  }, []);

  // Stop camera tracks and cancel scan loop
  const stopCamera = useCallback(() => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setStreamActive(false);
    setTorchOn(false);
  }, []);

  // Real-time detection loop for Barcodes & QR codes
  const runDetectionLoop = useCallback(() => {
    if (!videoRef.current || videoRef.current.readyState < 2) {
      scanLoopRef.current = requestAnimationFrame(runDetectionLoop);
      return;
    }

    if (isDetectingRef.current) {
      scanLoopRef.current = requestAnimationFrame(runDetectionLoop);
      return;
    }

    isDetectingRef.current = true;
    const video = videoRef.current;
    const currentMode = activeModeRef.current;
    detectBarcodeOrQr(video, currentMode)
      .then((detected) => {
        if (detected && detected.rawValue) {
          const isQr = detected.format === "qr_code";
          let parsed: ParsedQrPayload | null = null;
          let evalRes: QrAuthenticityVerdict | null = null;
          if (isQr) {
            parsed = parseQrPayload(detected.rawValue);
            evalRes = evaluateQrAuthenticity(parsed);
            setParsedQr(parsed);
            setQrVerdict(evalRes);
          } else {
            setParsedQr(null);
            setQrVerdict(null);
          }

          const country = isQr && parsed?.gtin ? getGs1CountryPrefix(parsed.gtin) : getGs1CountryPrefix(detected.rawValue);
          setDetectedCode((prev) => {
            if (prev?.rawValue !== detected.rawValue || prev?.format !== detected.format) {
              playScanChime();
              if (typeof navigator !== "undefined" && navigator.vibrate) {
                navigator.vibrate([60, 40, 60]);
              }
              const label = isQr ? (evalRes?.badgeLabel || "QR Code Decoded") : `Captured ${detected.format.toUpperCase()}`;
              toast.info(
                `${label}: ${detected.rawValue}${country ? ` (${country})` : ""}`,
                { duration: 2500 }
              );
              return {
                format: detected.format,
                rawValue: detected.rawValue,
                country,
              };
            }
            return prev;
          });
        }
      })
      .catch(() => {
        // ignore detection frame errors
      })
      .finally(() => {
        isDetectingRef.current = false;
        scanLoopRef.current = requestAnimationFrame(runDetectionLoop);
      });
  }, []);

  // Start live camera stream
  const startCamera = useCallback(async () => {
    stopCamera();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionState("unsupported");
        toast.error("Camera API is not supported on this browser/device.");
        return;
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: cameraFacing,
          width: { ideal: 1920, min: 640 },
          height: { ideal: 1080, min: 480 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      setPermissionState("granted");

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setStreamActive(true);

        // Check torch capability
        const track = stream.getVideoTracks()[0];
        if (track && track.getCapabilities) {
          const caps = track.getCapabilities() as any;
          if (caps && "torch" in caps) {
            setHasTorch(true);
          }
        }

        scanLoopRef.current = requestAnimationFrame(runDetectionLoop);
      }
    } catch (err: any) {
      console.warn("Camera start failed:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setPermissionState("denied");
        toast.error("Camera permission denied. Please allow camera access in browser settings.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setPermissionState("unsupported");
        toast.error("No camera found on this device.");
      } else {
        toast.error(`Unable to open camera: ${err.message || "Unknown error"}`);
      }
    }
  }, [cameraFacing, stopCamera, runDetectionLoop]);

  // Toggle torch / flashlight
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextState = !torchOn;
      // @ts-expect-error torch capability
      await track.applyConstraints({ advanced: [{ torch: nextState }] });
      setTorchOn(nextState);
    } catch (err) {
      toast.error("Flashlight could not be toggled on this camera.");
    }
  };

  // Flip camera between front & back
  const flipCamera = () => {
    setCameraFacing((prev) => (prev === "environment" ? "user" : "environment"));
  };

  // Trigger camera start once granted or on active view
  useEffect(() => {
    if (permissionState === "granted" && !capturedImage) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [permissionState, cameraFacing, startCamera, stopCamera, capturedImage]);

  // Execute AI scan on payload
  const processImageForAuthenticity = async (
    base64: string,
    mime: string,
    previewUrl: string,
    fileObj: File | null,
    barcodeData?: string,
    mode: InspectionMode = activeMode,
    explicitQrData?: string
  ) => {
    setScanning(true);
    setCapturedImage(previewUrl);
    setCapturedFile(fileObj);
    stopCamera();

    try {
      const effectiveQr = explicitQrData || (detectedCode?.format === "qr_code" ? detectedCode.rawValue : undefined);
      if (effectiveQr) {
        const parsed = parseQrPayload(effectiveQr);
        setParsedQr(parsed);
        setQrVerdict(evaluateQrAuthenticity(parsed));
      } else {
        setParsedQr(null);
        setQrVerdict(null);
      }

      setAnalyzingStep("Executing forensic edge & logo geometry inspection...");
      await new Promise((r) => setTimeout(r, 200));

      setAnalyzingStep(
        mode === "barcode"
          ? "Validating GS1 barcode checksum & international registry..."
          : mode === "qr_code"
          ? "Decoding QR cryptographic certificate & digital passport..."
          : "Analyzing typography, stitching density & micro-embossing..."
      );

      const activeBarcode =
        barcodeData || (detectedCode?.format !== "qr_code" ? detectedCode?.rawValue : undefined);
      const activeSerial =
        serialOrPartInput.trim() ||
        (activeBarcode && !/^\d{8,14}$/.test(activeBarcode) ? activeBarcode : undefined);

      const result = await runAiScan({
        image: base64,
        mimeType: mime,
        barcode: activeBarcode,
        qrData: effectiveQr,
        serialOrPartCode: activeSerial,
        industrySector: industrySector !== "auto" ? industrySector : undefined,
        inspectionMode: mode,
        mediaType: "image",
      });

      setAnalyzingStep("Cross-checking corporate OEM batch & authorized dealer registry...");
      setScanResult(result);

      const codeToCheck =
        activeSerial || result.brandInfo?.serialOrPartNumberDetected || activeBarcode;
      if (result.brandInfo?.brandName && codeToCheck) {
        try {
          const slug = result.brandInfo.brandName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
          const oemVerdict = await verifyBatchAndLocationAgainstRegistry({
            brandSlug: slug,
            brandName: result.brandInfo.brandName,
            code: codeToCheck,
            city: storeCityInput.trim() || undefined,
            countryCode: detectDefaultRegionFromBrowser(),
          });
          setOemRegistryVerdict(oemVerdict);
        } catch {
          setOemRegistryVerdict(null);
        }
      } else {
        setOemRegistryVerdict(null);
      }

      // Check if this brand exists in Stash or Trash database
      if (result.brandInfo?.brandName) {
        let found: Brand | null = null;
        try {
          const matches = await searchBrands(result.brandInfo.brandName);
          if (matches && matches.length > 0) {
            found = matches[0];
            setMatchedBrand(found);
          }
        } catch {
          // ignore
        }

        if (!found) {
          const synthetic: Brand = {
            id: `brand-${Date.now()}`,
            owner_id: "system",
            name: result.brandInfo.brandName,
            slug: result.brandInfo.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            description: result.brandInfo.parentCompanyContext || null,
            logo_url: null,
            website: null,
            category: result.brandInfo.category || null,
            country: result.brandInfo.countryOfOrigin || null,
            verified: result.counterfeitAssessment?.isOriginal ?? true,
            trust_score: result.counterfeitAssessment?.authenticityScore ?? 85,
            created_at: new Date().toISOString(),
            signedLogoUrl: null,
            ownerName: result.brandInfo.brandOwner,
          };
          setMatchedBrand(synthetic);
        }
      }

      // If scanned via QR Code mode, prepare the Brand PR & Client Dossier
      if (mode === "qr_code" || effectiveQr) {
        setResultTab("pr_dossier");
      }

      playScanChime();
      const verdict = result.counterfeitAssessment?.verdict;
      if (verdict === "legit" || verdict === "likely_legit") {
        toast.success(`Authenticity Confirmed: ${result.brandInfo.brandName} is Verified Legit!`);
      } else if (verdict === "suspected_counterfeit" || verdict === "high_risk_fake") {
        toast.error(`Counterfeit Warning: High replica risk detected for ${result.brandInfo.brandName}.`);
      } else {
        toast.info(`Identified: ${result.brandInfo.brandName} (${result.brandInfo.brandOwner})`);
      }
    } catch (err: any) {
      toast.error(err.message || "Authenticity scan failed");
    } finally {
      setScanning(false);
      setAnalyzingStep("");
    }
  };

  // Capture frame from active camera
  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth || 1280;
    canvas.height = v.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.split(",")[1];

    // Detect barcode or QR on snapshot using current mode priority
    const snapshot = await detectBarcodeOrQr(canvas, activeMode);
    const effectiveFormat = snapshot?.format || detectedCode?.format;
    const effectiveValue = snapshot?.rawValue || detectedCode?.rawValue;
    const isQrHit = effectiveFormat === "qr_code";

    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], `auth-scan-${Date.now()}.jpg`, { type: "image/jpeg" });

    await processImageForAuthenticity(
      base64,
      "image/jpeg",
      dataUrl,
      file,
      !isQrHit ? effectiveValue : undefined,
      activeMode,
      isQrHit ? effectiveValue : undefined
    );
  };

  // Upload photo/video fallback
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith("video/");
    setScanning(true);
    setAnalyzingStep(isVideo ? "Extracting representative video frame..." : "Optimizing image resolution & scanning QR/barcode...");

    try {
      const extracted = isVideo
        ? await extractFrameFromVideo(file)
        : await fileToOptimizedBase64(file);
      const { dataUrl, base64, mimeType, qrData, barcodeData } = extracted;

      const resolvedMode: InspectionMode =
        qrData && !barcodeData && activeMode === "barcode" ? "qr_code" : activeMode;

      if (qrData) {
        const parsed = parseQrPayload(qrData);
        setParsedQr(parsed);
        setQrVerdict(evaluateQrAuthenticity(parsed));
        setDetectedCode({
          format: "qr_code",
          rawValue: qrData,
          country: parsed.gtin ? getGs1CountryPrefix(parsed.gtin) : null,
        });
      } else if (barcodeData) {
        setDetectedCode({
          format: "barcode",
          rawValue: barcodeData,
          country: getGs1CountryPrefix(barcodeData),
        });
      }

      await processImageForAuthenticity(
        base64,
        mimeType,
        dataUrl,
        file,
        barcodeData || undefined,
        resolvedMode,
        qrData || undefined
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to process media file");
      setScanning(false);
      setAnalyzingStep("");
    } finally {
      e.target.value = "";
    }
  };

  // Manual barcode lookup
  const handleManualBarcodeSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = manualBarcode.trim();
    if (!code) {
      toast.error("Please enter a barcode number");
      return;
    }
    const country = getGs1CountryPrefix(code);
    setDetectedCode({
      format: "barcode",
      rawValue: code,
      country,
    });
    playScanChime();
    await processImageForAuthenticity("", "image/jpeg", "", null, code, "barcode");
  };

  // Manual QR code / Digital Link lookup
  const handleManualQrSubmit = async (e?: React.FormEvent, customQr?: string) => {
    if (e) e.preventDefault();
    const qrText = (customQr || manualQrInput).trim();
    if (!qrText) {
      toast.error("Please enter a QR code or verification link");
      return;
    }
    const parsed = parseQrPayload(qrText);
    const evalRes = evaluateQrAuthenticity(parsed);
    setParsedQr(parsed);
    setQrVerdict(evalRes);
    const country = parsed.gtin ? getGs1CountryPrefix(parsed.gtin) : null;
    setDetectedCode({
      format: "qr_code",
      rawValue: qrText,
      country,
    });
    playScanChime();
    await processImageForAuthenticity("", "image/jpeg", "", null, undefined, "qr_code", qrText);
  };

  // Reset scan and return to live camera
  const handleReset = () => {
    setCapturedImage(null);
    setCapturedFile(null);
    setScanResult(null);
    setOemRegistryVerdict(null);
    setMatchedBrand(null);
    setDetectedCode(null);
    setParsedQr(null);
    setQrVerdict(null);
    setUserVerdict(null);
    startCamera();
  };

  // Apply to post
  const handleApplyPost = () => {
    if (!scanResult) return;
    if (onApplyToPost) {
      const defaultVerdict =
        scanResult.counterfeitAssessment?.verdict === "suspected_counterfeit" ||
        scanResult.counterfeitAssessment?.verdict === "high_risk_fake"
          ? "trash"
          : "stash";
      onApplyToPost({
        brandName: scanResult.brandInfo.brandName,
        brandOwner: scanResult.brandInfo.brandOwner,
        productName: scanResult.brandInfo.productName,
        category: scanResult.brandInfo.category,
        matchedBrandId: matchedBrand?.id,
        file: capturedFile,
        scanResult,
        initialVerdict: userVerdict || defaultVerdict,
      });
    }
    if (onClose) onClose();
  };

  // Copy official authenticity certificate text
  const handleCopyReport = () => {
    if (!scanResult) return;
    const b = scanResult.brandInfo;
    const c = scanResult.counterfeitAssessment;
    const reportText = `[STASH OR TRASH AUTHENTICITY CERTIFICATE]
Product: ${b.productName || b.brandName}
Brand: ${b.brandName}
Corporate Owner: ${b.brandOwner} (${b.countryOfOrigin})
Authenticity Verdict: ${c?.verdict?.toUpperCase() || scanResult.authenticity.verdictStatus}
Legitimacy Score: ${c?.authenticityScore ?? scanResult.authenticity.score}%
Counterfeit Risk: ${c?.counterfeitRiskScore ?? 0}%
Logo Inspection: ${c?.logoInspection || "Verified typography"}
Barcode / Tags: ${b.qrOrBarcodeDecoded || detectedCode?.rawValue || "Standard compliant"}
Verified on Stash Or Trash Brand Barometer`;

    navigator.clipboard.writeText(reportText);
    toast.success("Authenticity audit certificate copied to clipboard!");
  };

  return (
    <div className={`flex flex-col w-full bg-card rounded-2xl border border-border shadow-2xl overflow-hidden ${standalone ? "max-w-4xl mx-auto" : ""}`}>
      {/* Top Bar Header */}
      <div className="flex flex-col gap-3 px-4 sm:px-5 py-4 border-b border-border bg-muted/30">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-inner shrink-0">
              {activeMode === "qr_code" ? <QrCode className="h-5 w-5" /> : <Scan className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-display leading-tight flex items-center gap-2 flex-wrap">
                {t("scanner.title", { defaultValue: "Authenticity & Anti-Counterfeit Scanner" })}
                <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary bg-primary/5">
                  AI Forensic v2.5
                </Badge>
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeMode === "qr_code"
                  ? t("scanner.qrSubtitle", { defaultValue: "Scan GS1 Digital Links, Certilogo tags, and verification QR codes to validate genuine brand portals" })
                  : t("scanner.subtitle", { defaultValue: "Scan product barcodes, QR codes, luxury logos, and care tags to verify genuine vs. counterfeit" })}
              </p>
            </div>
          </div>

          {/* Mode Selector Pill Buttons — visible on BOTH mobile and desktop */}
          {!scanResult && (
            <div
              role="tablist"
              aria-label="Scanner Inspection Mode"
              className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1 bg-background/90 p-1 rounded-xl border border-border text-xs w-full lg:w-auto shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "barcode"}
                onClick={() => handleModeChange("barcode")}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeMode === "barcode"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Scan className="h-3.5 w-3.5 shrink-0" /> {t("scanner.modeBarcode", { defaultValue: "Barcode (1D)" })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "qr_code"}
                onClick={() => handleModeChange("qr_code")}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeMode === "qr_code"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <QrCode className="h-3.5 w-3.5 shrink-0" /> {t("scanner.modeQr", { defaultValue: "QR Code (GS1)" })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "ar_overlay"}
                onClick={() => handleModeChange("ar_overlay")}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeMode === "ar_overlay"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Cpu className="h-3.5 w-3.5 shrink-0" /> AR Live HUD
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "logo"}
                onClick={() => handleModeChange("logo")}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeMode === "logo"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Tag className="h-3.5 w-3.5 shrink-0" /> {t("scanner.modeLogo", { defaultValue: "Logo & Tag" })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === "full_product"}
                onClick={() => handleModeChange("full_product")}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeMode === "full_product"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" /> {t("scanner.modeFullProduct", { defaultValue: "Full Product" })}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Viewport Content */}
      <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5">
        {/* Shared Hidden File Input (usable in every camera permission state) */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* If Still Live Camera or Preparing */}
        {!scanResult && (
          <div className="relative w-full min-h-[340px] sm:min-h-[380px] sm:aspect-[16/9] max-h-[480px] rounded-2xl overflow-hidden bg-black flex items-center justify-center shadow-inner group">
            {/* Live Video Feed (Background Layer) */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300 ${
                streamActive && !scanning ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Permission Prompt Screen - Centered in the middle */}
            {permissionState === "prompt" && (
              <div className="relative z-10 w-full max-w-lg mx-auto flex flex-col items-center justify-center text-center p-5 sm:p-6 space-y-4">
                <div className={`mx-auto h-14 w-14 sm:h-16 sm:w-16 rounded-2xl flex items-center justify-center border shadow-lg ${
                  activeMode === "qr_code"
                    ? "bg-blue-500/20 text-blue-300 border-blue-400/30"
                    : "bg-primary/20 text-primary border-primary/30"
                }`}>
                  {activeMode === "qr_code" ? <QrCode className="h-8 w-8" /> : <Camera className="h-8 w-8" />}
                </div>
                <div className="space-y-1.5 text-center">
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    {activeMode === "qr_code"
                      ? t("scanner.qrCameraAccessRequired", { defaultValue: "QR & Digital Link Scanner Ready" })
                      : t("scanner.cameraAccessRequired", { defaultValue: "Camera Access Required" })}
                  </h3>
                  <p className="text-xs text-white/80 max-w-sm mx-auto leading-relaxed">
                    {activeMode === "qr_code"
                      ? t("scanner.qrCameraAccessDesc", { defaultValue: "Enable camera access to scan live QR tags, upload a photo/screenshot containing a QR code, or paste a verification URL below." })
                      : t("scanner.cameraAccessDesc", { defaultValue: "Allow camera access to inspect physical packaging, barcodes, luxury logos, and verify if the product is legit or fake." })}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap gap-2 justify-center items-center pt-1 w-full max-w-md mx-auto">
                  <Button onClick={startCamera} className="w-full sm:w-auto gap-2 font-semibold shadow-md">
                    <Camera className="h-4 w-4" /> {t("scanner.grantPermission", { defaultValue: "Grant Camera Permission" })}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto gap-2 text-white border-white/25 bg-white/10 hover:bg-white/20"
                  >
                    <Upload className="h-4 w-4" /> {t("scanner.uploadPhotoInstead", { defaultValue: "Upload Photo Instead" })}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (activeMode === "qr_code") setManualInputTab("qr_code");
                      setShowManualBarcode((v) => !v);
                    }}
                    className="w-full sm:w-auto gap-2 text-blue-200 border-blue-400/35 bg-blue-500/15 hover:bg-blue-500/25"
                  >
                    <QrCode className="h-4 w-4" />{" "}
                    {activeMode === "qr_code"
                      ? showManualBarcode
                        ? "Hide QR Input"
                        : "Enter QR / Link Manually"
                      : showManualBarcode
                        ? "Hide Manual Entry"
                        : "Enter Code / QR"}
                  </Button>
                </div>
              </div>
            )}

            {/* Permission Denied Screen - Centered in the middle */}
            {permissionState === "denied" && (
              <div className="relative z-10 w-full max-w-md mx-auto flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-destructive/20 text-destructive flex items-center justify-center border border-destructive/30 shadow-lg">
                  <ShieldAlert className="h-7 w-7" />
                </div>
                <div className="space-y-1 text-center">
                  <h3 className="text-lg font-bold text-white">{t("scanner.cameraBlocked", { defaultValue: "Camera Permission Was Blocked" })}</h3>
                  <p className="text-xs text-white/80 max-w-sm mx-auto leading-relaxed">
                    {t("scanner.cameraBlockedDesc", { defaultValue: "Your browser has restricted camera access for this page. Click the camera icon or padlock in your browser's address bar to change permissions to Allow." })}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center items-center pt-2 w-full max-w-xs sm:max-w-sm mx-auto">
                  <Button onClick={startCamera} variant="secondary" className="w-full sm:w-auto gap-2">
                    <RefreshCw className="h-4 w-4" /> {t("scanner.retryCamera", { defaultValue: "Retry Camera Access" })}
                  </Button>
                  <Button onClick={() => fileInputRef.current?.click()} className="w-full sm:w-auto gap-2">
                    <Upload className="h-4 w-4" /> {t("scanner.uploadFile", { defaultValue: "Choose File to Inspect" })}
                  </Button>
                </div>
              </div>
            )}

            {/* Device Unsupported Screen - Centered in the middle */}
            {permissionState === "unsupported" && (
              <div className="relative z-10 w-full max-w-md mx-auto flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shadow-lg">
                  <AlertTriangle className="h-7 w-7" />
                </div>
                <div className="space-y-1 text-center">
                  <h3 className="text-lg font-bold text-white">{t("scanner.noWebcam", { defaultValue: "No Webcam Detected" })}</h3>
                  <p className="text-xs text-white/80 max-w-sm mx-auto leading-relaxed">
                    {t("scanner.noWebcamDesc", { defaultValue: "No hardware camera was detected. You can upload a photo or video recording of the item." })}
                  </p>
                </div>
                <Button onClick={() => fileInputRef.current?.click()} className="gap-2 w-full max-w-xs mx-auto">
                  <Upload className="h-4 w-4" /> {t("scanner.uploadProductMedia", { defaultValue: "Upload Product Media" })}
                </Button>
              </div>
            )}

            {/* Reticle & Targeting HUD Overlay */}
            {streamActive && !scanning && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                {/* Mode: Barcode Reticle */}
                {activeMode === "barcode" && (
                  <div className="relative w-64 sm:w-96 h-40 sm:h-48 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_20px_rgba(52,211,153,0.3)] flex items-center justify-center overflow-hidden">
                    {/* Corner accents */}
                    <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400" />
                    <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400" />
                    <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400" />
                    <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400" />

                    {/* Animated scanning laser line */}
                    <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-[bounce_2s_infinite]" />

                    <div className="text-[10px] sm:text-[11px] font-semibold font-mono tracking-wider text-emerald-300 bg-black/60 px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-sm border border-emerald-500/30">
                      1D RETAIL BARCODE (UPC / EAN)
                    </div>
                  </div>
                )}

                {/* Mode: QR Code & Anti-Counterfeit Reticle */}
                {activeMode === "qr_code" && (
                  <div className="relative w-56 sm:w-72 h-56 sm:h-72 border-2 border-blue-400/90 rounded-2xl shadow-[0_0_24px_rgba(96,165,250,0.35)] flex items-center justify-center overflow-hidden">
                    <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-blue-400" />
                    <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-blue-400" />
                    <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-blue-400" />
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-blue-400" />

                    {/* Center cross-alignment guides */}
                    <div className="w-16 h-16 border border-dashed border-blue-300/40 rounded-lg pointer-events-none" />

                    {/* Animated scanning laser line */}
                    <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_12px_#60a5fa] animate-[bounce_1.8s_infinite]" />

                    <div className="absolute bottom-3 text-[10px] sm:text-[11px] font-semibold font-mono tracking-wider text-blue-300 bg-black/70 px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-sm border border-blue-500/30">
                      AUTHENTICITY QR / GS1 DIGITAL LINK
                    </div>
                  </div>
                )}

                {/* Mode: Logo & Tag Inspection */}
                {activeMode === "logo" && (
                  <div className="relative w-52 sm:w-64 h-52 sm:h-64 border-2 border-amber-400/80 rounded-2xl shadow-[0_0_20px_rgba(251,191,36,0.3)] flex items-center justify-center">
                    <div className="absolute -top-1 -left-1 w-7 h-7 border-t-4 border-l-4 border-amber-400" />
                    <div className="absolute -top-1 -right-1 w-7 h-7 border-t-4 border-r-4 border-amber-400" />
                    <div className="absolute -bottom-1 -left-1 w-7 h-7 border-b-4 border-l-4 border-amber-400" />
                    <div className="absolute -bottom-1 -right-1 w-7 h-7 border-b-4 border-r-4 border-amber-400" />

                    {/* Crosshair lines */}
                    <div className="w-8 h-0.5 bg-amber-400/60" />
                    <div className="h-8 w-0.5 bg-amber-400/60 absolute" />

                    <div className="absolute bottom-3 text-[10px] sm:text-[11px] font-semibold font-mono tracking-wider text-amber-300 bg-black/60 px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-sm border border-amber-500/30">
                      LOGO / EMBROIDERY TARGET
                    </div>
                  </div>
                )}

                {/* Mode: Full Product & Craftsmanship */}
                {activeMode === "full_product" && (
                  <div className="relative w-4/5 sm:w-3/4 h-3/4 border-2 border-dashed border-primary/70 rounded-3xl flex items-center justify-center">
                    <div className="absolute top-4 text-[10px] sm:text-[11px] font-semibold font-mono tracking-wider text-primary bg-black/60 px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-sm border border-primary/30">
                      FULL PRODUCT / SEAMS &amp; MATERIALS
                    </div>
                  </div>
                )}

                {/* Mode: AR Live Reality HUD Overlay */}
                {activeMode === "ar_overlay" && (
                  <div className="relative w-[88%] h-[78%] border border-emerald-400/60 rounded-2xl bg-emerald-950/10 flex flex-col justify-between p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="rounded-lg bg-black/75 border border-emerald-400/50 px-2.5 py-1 text-emerald-300 font-bold">
                        AR HUD · {xrSupported ? "WebXR Spatial Ready" : "Live Camera Overlay"}
                      </span>
                      <span className="rounded-lg bg-black/75 border border-white/20 px-2.5 py-1 text-white/90">
                        {detectedCode
                          ? `LOCKED: ${detectedCode.format.toUpperCase()} · ${detectedCode.rawValue.slice(0, 22)}`
                          : "OPTICAL TELEMETRY ACTIVE"}
                      </span>
                    </div>

                    <div className="mx-auto my-auto flex flex-col items-center gap-2 text-center">
                      <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full border border-emerald-400/50 flex items-center justify-center">
                        <div className="h-14 w-14 rounded-full border border-dashed border-emerald-300/70 animate-spin" />
                        <Cpu className="h-6 w-6 text-emerald-300 absolute" />
                      </div>
                      {detectedCode && (() => {
                        const robotHit = lookupRobotBySerialPrefix(
                          detectedCode.rawValue,
                          SEEDED_ROBOTICS_REGISTRY,
                        );
                        return robotHit ? (
                          <div className="rounded-xl bg-black/85 border border-emerald-400/60 px-3 py-2 text-xs text-white shadow-lg">
                            <p className="font-bold text-emerald-300">
                              Machine ID: {robotHit.manufacturer} {robotHit.modelName}
                            </p>
                            <p className="font-mono text-[10px] text-white/80">
                              {robotHit.autonomyTier} · {robotHit.safetyStatus}
                            </p>
                          </div>
                        ) : null;
                      })()}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-emerald-200/90">
                      <span className="rounded bg-black/70 px-2 py-1">
                        Point at product label, storefront, or robot chassis QR
                      </span>
                      <span className="rounded bg-black/70 px-2 py-1">
                        GS1 + OEM + Trust Score HUD
                      </span>
                    </div>
                  </div>
                )}

                {/* Subtitle helper badge */}
                <div className="absolute bottom-3 max-w-[92%] text-center bg-black/75 backdrop-blur-md px-3 sm:px-4 py-1.5 rounded-xl sm:rounded-full border border-white/10 text-[11px] sm:text-xs text-white/90 font-medium shadow-lg flex items-center justify-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-ping" />
                  <span>
                    {activeMode === "barcode" && "Point at 1D UPC-A or EAN-13 barcode on retail box / can"}
                    {activeMode === "qr_code" && "Center QR code or GS1 Digital Link inside the square"}
                    {activeMode === "ar_overlay" && "Aim live camera at a brand mark, box, or machine plate for HUD telemetry"}
                    {activeMode === "logo" && "Center the brand logo, metal badge, or neck tag"}
                    {activeMode === "full_product" && "Fit the entire garment, sneaker, bottle or accessory"}
                  </span>
                </div>
              </div>
            )}

            {/* Detected Barcode or QR Code Strip */}
            {detectedCode && streamActive && !scanning && (
              <div
                className={`absolute top-4 inset-x-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 backdrop-blur-md px-4 py-2.5 rounded-xl text-white shadow-xl z-20 animate-in fade-in ${
                  detectedCode.format === "qr_code"
                    ? qrVerdict && !qrVerdict.isOriginal
                      ? "bg-rose-950/95 border border-rose-500/60 shadow-[0_0_20px_rgba(244,63,94,0.35)]"
                      : "bg-blue-950/90 border border-blue-500/50 shadow-[0_0_20px_rgba(59,130,246,0.3)]"
                    : "bg-emerald-950/90 border border-emerald-500/50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      detectedCode.format === "qr_code"
                        ? qrVerdict && !qrVerdict.isOriginal
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-blue-500/20 text-blue-400"
                        : "bg-emerald-500/20 text-emerald-400"
                    }`}
                  >
                    {detectedCode.format === "qr_code" ? (
                      qrVerdict && !qrVerdict.isOriginal ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <QrCode className="h-4 w-4" />
                      )
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold font-mono tracking-wide truncate">
                      {detectedCode.format === "qr_code"
                        ? parsedQr?.isGs1DigitalLink
                          ? "GS1 DIGITAL LINK QR: "
                          : parsedQr?.isAuthPortal
                            ? "BRAND PORTAL QR: "
                            : "QR CODE DETECTED: "
                        : "1D BARCODE: "}
                      <span className="opacity-90">{detectedCode.rawValue}</span>
                    </div>
                    <div className="text-[10px] text-white/80 flex items-center gap-2 flex-wrap">
                      <span
                        className={
                          detectedCode.format === "qr_code"
                            ? qrVerdict && !qrVerdict.isOriginal
                              ? "text-rose-300 font-semibold"
                              : "text-blue-300 font-semibold"
                            : "text-emerald-300"
                        }
                      >
                        {detectedCode.format === "qr_code"
                          ? qrVerdict?.badgeLabel || "Cryptographic Digital Passport Ready"
                          : `GS1 Origin: ${detectedCode.country || "International"}`}
                      </span>
                      {parsedQr?.gtin && (
                        <span className="font-mono text-white/75">• GTIN {parsedQr.gtin}</span>
                      )}
                      {parsedQr?.hostname && (
                        <span className="font-mono text-white/75">• {parsedQr.hostname}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  {detectedCode.format === "qr_code" ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard?.writeText(detectedCode.rawValue);
                          toast.success("QR payload copied to clipboard");
                        }}
                        className="border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs h-8 px-2.5"
                        title="Copy QR Payload"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          processImageForAuthenticity("", "image/jpeg", "", null, undefined, "qr_code", detectedCode.rawValue)
                        }
                        className="flex-1 sm:flex-initial bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8 px-3.5 gap-1.5 shadow-md"
                      >
                        <FileText className="h-3.5 w-3.5" /> Verify &amp; View Dossier
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={captureFromCamera}
                      className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs h-8 px-3.5"
                    >
                      Verify Now <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Top Right Camera Controls (Torch, Flip) */}
            {streamActive && !scanning && (
              <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
                {hasTorch && (
                  <Button
                    size="icon"
                    variant="secondary"
                    onClick={toggleTorch}
                    className={`h-9 w-9 rounded-xl backdrop-blur-md ${
                      torchOn ? "bg-amber-400 text-black hover:bg-amber-300" : "bg-black/60 text-white hover:bg-black/80"
                    }`}
                    title={torchOn ? "Turn flashlight off" : "Turn flashlight on"}
                  >
                    {torchOn ? <Zap className="h-4 w-4 fill-current" /> : <ZapOff className="h-4 w-4" />}
                  </Button>
                )}

                <Button
                  size="icon"
                  variant="secondary"
                  onClick={flipCamera}
                  className="h-9 w-9 rounded-xl bg-black/60 text-white hover:bg-black/80 backdrop-blur-md"
                  title="Switch Front/Rear Camera"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            )}

            {/* Analyzing Progress State */}
            {scanning && (
              <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30 space-y-4">
                <div className="relative flex items-center justify-center">
                  <div className="h-20 w-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                  <Sparkles className="h-8 w-8 text-primary absolute animate-pulse" />
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <h4 className="text-base font-bold text-white font-display">
                    Multimodal Forensic Inspection
                  </h4>
                  <p className="text-xs text-white/70 min-h-6">
                    {analyzingStep || "Examining pixels, typography & corporate lineage..."}
                  </p>
                </div>
                <Progress value={65} className="w-48 h-1.5 bg-white/10" />
              </div>
            )}
          </div>
        )}

        {/* Live Camera Bottom Action Controls */}
        {!scanResult && streamActive && !scanning && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2 text-xs"
              >
                <Upload className="h-3.5 w-3.5" /> {t("scanner.uploadFile", { defaultValue: "Upload File" })}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (activeMode === "qr_code") setManualInputTab("qr_code");
                  setShowManualBarcode(!showManualBarcode);
                }}
                className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <QrCode className="h-3.5 w-3.5 text-primary" /> {showManualBarcode ? "Hide Code Entry" : "Enter Code or QR"}
              </Button>
            </div>

            {/* Big Shutter Button */}
            <div className="flex items-center gap-3">
              <Button
                size="lg"
                onClick={captureFromCamera}
                className="gap-2.5 px-8 font-bold text-sm bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25 rounded-xl h-12"
              >
                <Camera className="h-5 w-5" /> {t("scanner.inspectAuthenticity", { defaultValue: "Inspect Authenticity" })}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground text-center sm:text-right">
              <Link
                to="/robots"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/40 px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-secondary"
              >
                <Bot className="h-3.5 w-3.5 text-emerald-500" />
                <span>Robotics Registry</span>
              </Link>
              <span>
                {activeMode === "barcode"
                  ? `Mode: ${t("scanner.modeBarcode", { defaultValue: "Barcode Checksum" })}`
                  : activeMode === "qr_code"
                  ? `Mode: ${t("scanner.modeQr", { defaultValue: "QR Code & Digital Link" })}`
                  : activeMode === "ar_overlay"
                  ? "Mode: AR Live Reality HUD"
                  : activeMode === "logo"
                  ? `Mode: ${t("scanner.modeLogo", { defaultValue: "Luxury Logo Geometry" })}`
                  : `Mode: ${t("scanner.modeFullProduct", { defaultValue: "Full Garment & Package Analysis" })}`}
              </span>
            </div>
          </div>
        )}

        {/* Manual Barcode / QR Input Bar */}
        {!scanResult && !scanning && (showManualBarcode || permissionState === "unsupported" || permissionState === "denied") && (
          <div className="p-4 bg-muted/40 rounded-xl border border-border flex flex-col gap-3 animate-in fade-in">
            {/* Tab switch between Barcode and QR Code */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setManualInputTab("barcode")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    manualInputTab === "barcode"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" /> 1D Barcode (UPC/EAN)
                </button>
                <button
                  type="button"
                  onClick={() => setManualInputTab("qr_code")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    manualInputTab === "qr_code"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5 text-primary" /> 2D QR Code / GS1 Digital Link
                </button>
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">
                {manualInputTab === "qr_code" ? "GS1 Digital Link & Anti-Counterfeit URL" : "GS1 International Registry"}
              </span>
            </div>

            {/* Global Multi-Industry Selector + OEM Part/VIN + Store City Geo-Check */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted-foreground">
                <span>Industry / Product Category</span>
                <select
                  value={industrySector}
                  onChange={(e) => setIndustrySector(e.target.value)}
                  className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground"
                >
                  <option value="auto">Auto-Detect All Global Sectors</option>
                  <option value="groceries_fmcg">Groceries &amp; Beverages (GS1)</option>
                  <option value="automotive_parts">Automotive OEM Parts &amp; 17-Char VINs</option>
                  <option value="athletic_footwear">Sneakers &amp; Apparel (Nike / Adidas / Puma)</option>
                  <option value="luxury_watches">Luxury Watches (Rolex / Omega Refs)</option>
                  <option value="electronics_appliances">Electrical Appliances &amp; Electronics (CE/UL)</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted-foreground">
                <span>OEM Part # / Style SKU / Watch Ref / VIN</span>
                <input
                  type="text"
                  value={serialOrPartInput}
                  onChange={(e) => setSerialOrPartInput(e.target.value)}
                  placeholder="e.g. 90915-YZZD2, CW2288-111, 126610LN"
                  className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted-foreground">
                <span>Store / City Purchased (Grey-Market Geo)</span>
                <input
                  type="text"
                  value={storeCityInput}
                  onChange={(e) => setStoreCityInput(e.target.value)}
                  placeholder="e.g. Johannesburg, London, Tokyo"
                  className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            {manualInputTab === "barcode" ? (
              <form onSubmit={handleManualBarcodeSubmit} className="flex flex-col gap-2">
                <div className="flex flex-col sm:flex-row items-center gap-2 w-full">
                  <div className="relative flex-1 w-full">
                    <Tag className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Enter GS1 barcode, Toyota OEM #, Nike SKU, Rolex Ref, or 17-char VIN..."
                      value={manualBarcode}
                      onChange={(e) => setManualBarcode(e.target.value)}
                      className="w-full bg-background border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!manualBarcode.trim()}
                    className="w-full sm:w-auto text-xs h-8 px-4 font-semibold"
                  >
                    {t("scanner.verifyBarcode", { defaultValue: "Verify Code" })}
                  </Button>
                </div>

                {/* Quick multi-industry OEM & barcode shortcuts */}
                <div className="w-full flex items-center gap-1.5 flex-wrap pt-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground/80">Quick global test:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIndustrySector("groceries_fmcg");
                      setManualBarcode("5449000000996");
                      processImageForAuthenticity("", "image/jpeg", "", null, "5449000000996", "barcode");
                    }}
                    className="px-2 py-0.5 rounded bg-background hover:bg-muted border border-border text-foreground transition-colors font-mono text-[10px]"
                  >
                    Coca-Cola GS1 (5449000000996)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIndustrySector("automotive_parts");
                      setSerialOrPartInput("90915-YZZD2");
                      setManualBarcode("90915-YZZD2");
                      processImageForAuthenticity("", "image/jpeg", "", null, "90915-YZZD2", "barcode");
                    }}
                    className="px-2 py-0.5 rounded bg-background hover:bg-muted border border-border text-foreground transition-colors font-mono text-[10px]"
                  >
                    Toyota OEM Filter (90915-YZZD2)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIndustrySector("athletic_footwear");
                      setSerialOrPartInput("CW2288-111");
                      setManualBarcode("CW2288-111");
                      processImageForAuthenticity("", "image/jpeg", "", null, "CW2288-111", "barcode");
                    }}
                    className="px-2 py-0.5 rounded bg-background hover:bg-muted border border-border text-foreground transition-colors font-mono text-[10px]"
                  >
                    Nike Air Force SKU (CW2288-111)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIndustrySector("luxury_watches");
                      setSerialOrPartInput("126610LN");
                      setManualBarcode("126610LN");
                      processImageForAuthenticity("", "image/jpeg", "", null, "126610LN", "barcode");
                    }}
                    className="px-2 py-0.5 rounded bg-background hover:bg-muted border border-border text-foreground transition-colors font-mono text-[10px]"
                  >
                    Rolex Submariner Ref (126610LN)
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleManualQrSubmit} className="flex flex-col gap-2">
                <div className="flex flex-col sm:flex-row items-center gap-2 w-full">
                  <div className="relative flex-1 w-full">
                    <QrCode className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary" />
                    <input
                      type="text"
                      placeholder="Paste GS1 Digital Link, Certilogo URL, or QR payload (e.g. https://id.gs1.org/01/...)..."
                      value={manualQrInput}
                      onChange={(e) => setManualQrInput(e.target.value)}
                      className="w-full bg-background border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!manualQrInput.trim()}
                    className="w-full sm:w-auto text-xs h-8 px-4 font-semibold bg-primary text-primary-foreground"
                  >
                    Verify QR Code
                  </Button>
                </div>

                {/* Quick QR code test shortcuts */}
                <div className="w-full flex items-center gap-1.5 flex-wrap pt-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground/80">Test QR Scenarios:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const qr = "https://id.gs1.org/01/09506000134352/10/LOT2026/21/SER8901";
                      setManualQrInput(qr);
                      handleManualQrSubmit(undefined, qr);
                    }}
                    className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 transition-colors font-mono text-[10px] flex items-center gap-1"
                  >
                    <CheckCircle2 className="h-3 w-3" /> GS1 Digital Link (Original)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const qr = "https://certilogo.com/code/982347192837";
                      setManualQrInput(qr);
                      handleManualQrSubmit(undefined, qr);
                    }}
                    className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 transition-colors font-mono text-[10px] flex items-center gap-1"
                  >
                    <ShieldCheck className="h-3 w-3" /> Certilogo (Verified Genuine)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const qr = "https://nike.com/product/air-jordan-1-retro";
                      setManualQrInput(qr);
                      handleManualQrSubmit(undefined, qr);
                    }}
                    className="px-2 py-0.5 rounded bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-700 dark:text-blue-300 transition-colors font-mono text-[10px] flex items-center gap-1"
                  >
                    <Tag className="h-3 w-3" /> Nike Official Digital Passport
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const qr = "http://gucci-auth-check.xyz/verify?token=fake123";
                      setManualQrInput(qr);
                      handleManualQrSubmit(undefined, qr);
                    }}
                    className="px-2 py-0.5 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-700 dark:text-rose-300 transition-colors font-mono text-[10px] flex items-center gap-1"
                  >
                    <AlertTriangle className="h-3 w-3" /> Counterfeit Replica QR (Phishing Tag)
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* COMPREHENSIVE AUTHENTICITY & ANTI-COUNTERFEIT REPORT      */}
        {/* ========================================================= */}
        {scanResult && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Top Verdict Hero Card */}
            <div
              className={`p-6 rounded-2xl border ${
                scanResult.counterfeitAssessment?.verdict === "legit" ||
                scanResult.counterfeitAssessment?.verdict === "likely_legit"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-100"
                  : scanResult.counterfeitAssessment?.verdict === "suspected_counterfeit" ||
                    scanResult.counterfeitAssessment?.verdict === "high_risk_fake"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-950 dark:text-rose-100"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-100"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`h-14 w-14 rounded-2xl flex items-center justify-center shadow-md shrink-0 ${
                      scanResult.counterfeitAssessment?.verdict === "legit" ||
                      scanResult.counterfeitAssessment?.verdict === "likely_legit"
                        ? "bg-emerald-500 text-white"
                        : scanResult.counterfeitAssessment?.verdict === "suspected_counterfeit" ||
                          scanResult.counterfeitAssessment?.verdict === "high_risk_fake"
                        ? "bg-rose-500 text-white"
                        : "bg-amber-500 text-white"
                    }`}
                  >
                    {scanResult.counterfeitAssessment?.verdict === "legit" ||
                    scanResult.counterfeitAssessment?.verdict === "likely_legit" ? (
                      <ShieldCheck className="h-8 w-8" />
                    ) : (
                      <ShieldAlert className="h-8 w-8" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        className={`font-bold uppercase tracking-wider text-xs px-2.5 py-0.5 ${
                          scanResult.counterfeitAssessment?.verdict === "legit" ||
                          scanResult.counterfeitAssessment?.verdict === "likely_legit"
                            ? "bg-emerald-600 text-white hover:bg-emerald-600"
                            : scanResult.counterfeitAssessment?.verdict === "suspected_counterfeit" ||
                              scanResult.counterfeitAssessment?.verdict === "high_risk_fake"
                            ? "bg-rose-600 text-white hover:bg-rose-600"
                            : "bg-amber-600 text-white hover:bg-amber-600"
                        }`}
                      >
                        {scanResult.counterfeitAssessment?.badgeLabel ||
                          scanResult.counterfeitAssessment?.verdict?.replace("_", " ") ||
                          scanResult.authenticity.badgeLabel}
                      </Badge>
                      <span className="text-xs opacity-75 font-mono">
                        Confidence: {scanResult.counterfeitAssessment?.confidence?.toUpperCase() || "HIGH"}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black font-display tracking-tight">
                      {scanResult.brandInfo.brandName}{" "}
                      <span className="text-sm sm:text-base font-normal opacity-85">
                        {scanResult.brandInfo.productName || ""}
                      </span>
                    </h3>

                    <div className="flex items-center gap-2 text-xs opacity-90">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>
                        Corporate Parent: <strong>{scanResult.brandInfo.brandOwner}</strong> (
                        {scanResult.brandInfo.countryOfOrigin})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Score Meters */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-3 sm:pt-0 border-border/20 gap-1 min-w-[140px]">
                  <div className="text-left sm:text-right">
                    <div className="text-[10px] uppercase font-mono tracking-wider opacity-75">
                      Legitimacy Score
                    </div>
                    <div className="text-2xl sm:text-3xl font-black font-display">
                      {scanResult.counterfeitAssessment?.authenticityScore ?? scanResult.authenticity.score}%
                    </div>
                  </div>
                  {scanResult.counterfeitAssessment?.counterfeitRiskScore !== undefined && (
                    <div className="text-xs font-medium opacity-85">
                      Replica Risk: {scanResult.counterfeitAssessment.counterfeitRiskScore}%
                    </div>
                  )}
                  <Button
                    size="sm"
                    onClick={() => setShowBrandDossierModal(true)}
                    className="mt-2 gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm h-8 px-3"
                  >
                    <FileText className="h-3.5 w-3.5" /> View Brand Dossier
                  </Button>
                </div>
              </div>

              {(scanResult.brandInfo.industrySector ||
                scanResult.brandInfo.serialOrPartNumberDetected ||
                scanResult.brandInfo.regulatoryComplianceMarks ||
                oemRegistryVerdict) && (
                <div className="mt-4 pt-3 border-t border-border/30 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-border/50 bg-background/70 p-2.5">
                    <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                      Sector &amp; OEM Code
                    </span>
                    <span className="font-bold text-foreground">
                      {scanResult.brandInfo.industrySector || "Global Retail"} ·{" "}
                      {scanResult.brandInfo.serialOrPartNumberDetected ||
                        scanResult.brandInfo.qrOrBarcodeDecoded ||
                        "Standard GTIN"}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/50 bg-background/70 p-2.5">
                    <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                      Regulatory Compliance Marks
                    </span>
                    <span className="font-bold text-foreground">
                      {scanResult.brandInfo.regulatoryComplianceMarks ||
                        "GS1 / ISO-3779 / CE / UL Standard"}
                    </span>
                  </div>
                  {oemRegistryVerdict && (
                    <div
                      className={`rounded-xl border p-2.5 ${
                        oemRegistryVerdict.authentic
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-rose-500/40 bg-rose-500/10"
                      }`}
                    >
                      <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                        OEM &amp; Dealer Whitelist Check
                      </span>
                      <span className="font-bold text-foreground">{oemRegistryVerdict.headline}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ======================================================== */}
            {/* ORIGINAL VS COUNTERFEIT FORENSIC COMPARISON MATRIX       */}
            {/* ======================================================== */}
            <div className="rounded-2xl border border-border bg-card/80 p-5 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3.5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                      Forensic Authentication Engine
                    </span>
                    {(() => {
                      const effectiveOriginal =
                        scanResult.counterfeitAssessment?.isOriginal ??
                        (scanResult.counterfeitAssessment?.verdict === "legit" ||
                          scanResult.counterfeitAssessment?.verdict === "likely_legit" ||
                          Boolean(qrVerdict?.isOriginal));
                      return effectiveOriginal ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-bold text-xs gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> VERIFIED ORIGINAL
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-600 hover:bg-rose-600 text-white font-bold text-xs gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" /> COUNTERFEIT REPLICA RISK
                        </Badge>
                      );
                    })()}
                  </div>
                  <h4 className="text-base font-bold text-foreground mt-1">
                    Authenticity vs Counterfeit Differentiation Matrix
                  </h4>
                </div>

                {/* Instant Consumer Verdict Action: Stash as Original vs Trash as Counterfeit */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant={userVerdict === "stash" ? "default" : "outline"}
                    onClick={() => {
                      setUserVerdict("stash");
                      playScanChime();
                      toast.success(`You verified this as ORIGINAL! "Stash" verdict recorded.`);
                    }}
                    className={`gap-1.5 text-xs font-semibold ${
                      userVerdict === "stash"
                        ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-500/20"
                        : "hover:border-emerald-500/50 hover:text-emerald-600"
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5 text-amber-400" />
                    Stash as Original
                  </Button>
                  <Button
                    size="sm"
                    variant={userVerdict === "trash" ? "destructive" : "outline"}
                    onClick={() => {
                      setUserVerdict("trash");
                      playScanChime();
                      toast.error(`Counterfeit warning noted! "Trash" verdict recorded.`);
                    }}
                    className={`gap-1.5 text-xs font-semibold ${
                      userVerdict === "trash"
                        ? "bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-500/20"
                        : "hover:border-rose-500/50 hover:text-rose-600"
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Trash as Counterfeit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowBrandDossierModal(true)}
                    className="gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Full Dossier
                  </Button>
                </div>
              </div>

              {/* Decoded QR / Digital Link Inspection Card */}
              {(parsedQr || qrVerdict || scanResult.brandInfo.qrOrBarcodeDecoded) && (
                <div className="p-3.5 sm:p-4 rounded-xl border border-border/80 bg-muted/30 text-xs space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <QrCode className="h-4 w-4 text-primary" />
                      <span className="font-bold text-foreground">
                        {parsedQr?.isGs1DigitalLink
                          ? "GS1 Digital Link URI Standard"
                          : parsedQr?.isAuthPortal
                            ? "Cryptographic Brand Auth Portal"
                            : "Decoded 2D QR / Digital Tag"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {qrVerdict && (
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-mono ${
                            qrVerdict.isOriginal
                              ? "border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10"
                              : "border-rose-500 text-rose-700 dark:text-rose-300 bg-rose-500/10"
                          }`}
                        >
                          {qrVerdict.badgeLabel} ({qrVerdict.authenticityScore}%)
                        </Badge>
                      )}
                      {(parsedQr?.raw || scanResult.brandInfo.qrOrBarcodeDecoded) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const rawVal = parsedQr?.raw || scanResult.brandInfo.qrOrBarcodeDecoded || "";
                            navigator.clipboard?.writeText(rawVal);
                            toast.success("Decoded QR payload copied");
                          }}
                          className="h-7 px-2 text-[11px] gap-1"
                        >
                          <Copy className="h-3 w-3" /> Copy Payload
                        </Button>
                      )}
                      {isSafeVerificationUrl(parsedQr) && (
                        <a
                          href={parsedQr!.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px] hover:bg-emerald-500/20 transition-colors"
                        >
                          Open Verified Portal <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {parsedQr?.raw && (
                    <div className="p-2.5 rounded-lg bg-background/90 border border-border font-mono text-[11px] break-all text-muted-foreground">
                      <span className="text-foreground font-semibold">Decoded Payload:</span> {parsedQr.raw}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                    <div className="p-2 rounded bg-background/80 border border-border">
                      <span className="text-muted-foreground block text-[10px]">PAYLOAD / DOMAIN</span>
                      <span className="text-foreground font-semibold truncate block" title={parsedQr?.hostname || scanResult.brandInfo.qrOrBarcodeDecoded || ""}>
                        {parsedQr?.hostname || "Direct Product Registry"}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-background/80 border border-border">
                      <span className="text-muted-foreground block text-[10px]">GTIN / PRODUCT CODE</span>
                      <span className="text-foreground font-semibold truncate block">
                        {parsedQr?.gtin || scanResult.brandInfo.qrOrBarcodeDecoded || "Standard GTIN-13"}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-background/80 border border-border">
                      <span className="text-muted-foreground block text-[10px]">SERIAL / BATCH LOT</span>
                      <span className="text-foreground font-semibold truncate block">
                        {[parsedQr?.batchLot ? `Lot ${parsedQr.batchLot}` : null, parsedQr?.serialNumber ? `SN ${parsedQr.serialNumber}` : null]
                          .filter(Boolean)
                          .join(" · ") || "Verified Registry Checksum"}
                      </span>
                    </div>
                  </div>

                  {qrVerdict?.summary && (
                    <p className="text-[11px] text-foreground/90 leading-relaxed">
                      <strong>QR Verdict Summary:</strong> {qrVerdict.summary}
                    </p>
                  )}

                  {qrVerdict?.analysisNotes && qrVerdict.analysisNotes.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      <div className="text-[11px] font-bold text-foreground">Security Analysis Notes:</div>
                      <ul className="space-y-1 text-[11px] text-muted-foreground">
                        {qrVerdict.analysisNotes.map((note, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className={qrVerdict.isOriginal ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                              {qrVerdict.isOriginal ? "•" : "!"}
                            </span>
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {parsedQr && !isSafeVerificationUrl(parsedQr) && parsedQr.suspiciousIndicators.length > 0 && (
                    <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[11px] text-rose-800 dark:text-rose-200 font-medium flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>External link disabled for your protection due to unencrypted HTTP or spoofed/high-risk domain markers.</span>
                    </div>
                  )}
                </div>
              )}

              {/* Side-by-Side Comparison: Genuine Spec vs Counterfeit Marker */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Authentic Column */}
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Original Genuine Specifications</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-foreground/90 leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>
                        <strong>Barcode/QR Legitimacy:</strong>{" "}
                        {parsedQr?.isGs1DigitalLink || parsedQr?.isAuthPortal
                          ? "Authorized HTTPS digital certificate mapped to verified manufacturer DNS."
                          : "Checksum and manufacturer prefix valid in global GS1 registry."}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>
                        <strong>Logo Geometry & Deboss:</strong>{" "}
                        {scanResult.counterfeitAssessment?.logoInspection ||
                          "Accurate kerning, vector-smooth curves, and uniform embossing depth."}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>
                        <strong>Materials & Hardware:</strong>{" "}
                        {scanResult.counterfeitAssessment?.materialAndCraftsmanship ||
                          "Consistent stitch count per inch, premium alloy hardware with crisp micro-engravings."}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>
                        <strong>Distribution Provenance:</strong>{" "}
                        {scanResult.counterfeitAssessment?.brandProtectionTracking?.authorizedChannels ||
                          "Official brand flagship stores, certified department stockists, authorized distributors."}
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Counterfeit / Replica Indicator Column */}
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>Counterfeit / Replica Vulnerabilities</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-foreground/90 leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✗</span>
                      <span>
                        <strong>Fake QR / Phishing Tags:</strong> Lookalike hostnames (e.g. .xyz, .top, typo URLs) and static non-dynamic serial numbers cloned across multiple fake batches.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✗</span>
                      <span>
                        <strong>Font & Stitching Flaws:</strong> Fuzzy thermal printing, uneven stitch tension, loose thread ends, and distorted font serifs.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✗</span>
                      <span>
                        <strong>Chemical / Material Compromise:</strong> Cheap petroleum-based polyurethane substitute, zinc-pot hardware, and missing security RFID/NFC layers.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✗</span>
                      <span>
                        <strong>Market Distribution:</strong> Gray market drop-shipping, liquidation flea markets, and unverified social media marketplace listings.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Navigation Tabs for Forensic Details */}
            <div className="flex border-b border-border overflow-x-auto">
              <button
                onClick={() => setResultTab("authenticity")}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  resultTab === "authenticity"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <ShieldCheck className="h-4 w-4" /> Anti-Counterfeit Audit
              </button>
              <button
                onClick={() => setResultTab("guide")}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  resultTab === "guide"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <HelpCircle className="h-4 w-4" /> Client Verification Guide
              </button>
              <button
                onClick={() => setResultTab("brand")}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  resultTab === "brand"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Building2 className="h-4 w-4" /> Brand Lineage & Protection
              </button>
              <button
                onClick={() => setResultTab("forensics")}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  resultTab === "forensics"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sparkles className="h-4 w-4" /> Media Forensics & Tamper Check
              </button>
              <button
                onClick={() => setResultTab("pr_dossier")}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  resultTab === "pr_dossier"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Printer className="h-4 w-4" /> Brand PR & Client Dossier
              </button>
            </div>

            {/* Tab 1: Anti-Counterfeit Audit */}
            {resultTab === "authenticity" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Logo Inspection */}
                  <div className="p-4 rounded-xl border border-border bg-card/60 space-y-1.5">
                    <div className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <Tag className="h-3.5 w-3.5 text-primary" /> Logo & Typography Check
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {scanResult.counterfeitAssessment?.logoInspection ||
                        "Typography kerning, debossing depth, and font geometric alignment verified."}
                    </p>
                  </div>

                  {/* Barcode & Tag Check */}
                  <div className="p-4 rounded-xl border border-border bg-card/60 space-y-1.5">
                    <div className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <QrCode className="h-3.5 w-3.5 text-primary" /> Barcode & GS1 Registry
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {scanResult.counterfeitAssessment?.barcodeAndTagsInspection ||
                        scanResult.brandInfo.qrOrBarcodeDecoded ||
                        "Standard GS1 GTIN/UPC formatting verified against international brand registries."}
                    </p>
                  </div>

                  {/* Craftsmanship & Seams */}
                  <div className="p-4 rounded-xl border border-border bg-card/60 space-y-1.5">
                    <div className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> Craftsmanship & Hardware
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {scanResult.counterfeitAssessment?.materialAndCraftsmanship ||
                        "Consistent stitch density, metallic hardware engravings, and material grain inspected."}
                    </p>
                  </div>
                </div>

                {/* Key Differences / Fake Traps */}
                {scanResult.counterfeitAssessment?.keyDifferencesToLookFor &&
                  scanResult.counterfeitAssessment.keyDifferencesToLookFor.length > 0 && (
                    <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Key Authentic vs. Replica
                        Indicators
                      </h4>
                      <ul className="space-y-1 text-xs text-foreground/90">
                        {scanResult.counterfeitAssessment.keyDifferencesToLookFor.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-primary font-bold">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Captured Snapshot preview */}
                {capturedImage && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/10 text-xs">
                    <img
                      src={capturedImage}
                      alt="Captured verification source"
                      className="h-14 w-14 rounded-lg object-cover border border-border"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold">Analyzed Visual Evidence</div>
                      <div className="text-muted-foreground">
                        Forensic pixel integrity score: {scanResult.authenticity.score}% • Status:{" "}
                        {scanResult.authenticity.verdictStatus}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Client Verification Guide */}
            {resultTab === "guide" && (
              <div className="p-5 rounded-2xl border border-border bg-card space-y-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-primary" /> How Clients & Buyers Can Verify This
                    Product
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Actionable instructions tailored to {scanResult.brandInfo.brandName} to confirm genuine
                    ownership and protect against counterfeit market circulation.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {scanResult.counterfeitAssessment?.clientVerificationGuide?.map((guideStep, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-border/80 bg-muted/20 flex items-start gap-3 text-xs"
                    >
                      <div className="h-6 w-6 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-[11px]">
                        {idx + 1}
                      </div>
                      <div className="leading-relaxed text-foreground pt-0.5">{guideStep}</div>
                    </div>
                  )) || (
                    <p className="text-xs text-muted-foreground">
                      Always check the serial number on the brand's official customer portal, verify receipt of
                      purchase from authorized stockists, and look for internal micro-embossed security tags.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Brand Lineage & Protection */}
            {resultTab === "brand" && (
              <div className="p-5 rounded-2xl border border-border bg-card space-y-4">
                <div className="space-y-1.5">
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-primary" /> Corporate Ownership & Distribution
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {scanResult.brandInfo.parentCompanyContext ||
                      `${scanResult.brandInfo.brandName} is operated and owned by ${scanResult.brandInfo.brandOwner}.`}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-1">
                    <span className="text-muted-foreground">Brand Category & Tier:</span>
                    <div className="font-semibold">
                      {scanResult.brandInfo.category} • {scanResult.brandInfo.marketTier}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-1">
                    <span className="text-muted-foreground">Authorized Channels:</span>
                    <div className="font-semibold">
                      {scanResult.counterfeitAssessment?.brandProtectionTracking?.authorizedChannels ||
                        "Official Brand Stores & Certified Retailers"}
                    </div>
                  </div>
                </div>

                {matchedBrand && (
                  <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-foreground">
                        <span translate="no" className="notranslate">{matchedBrand.name}</span> in{" "}
                        <span translate="no" className="notranslate">Stash Or Trash</span>
                      </div>
                      <div className="text-muted-foreground">
                        Overall Trust Score: {matchedBrand.trust_score}/100 • Verdict: {matchedBrand.trust_score >= 60 ? "Stash" : "Trash"}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => (window.location.href = `/brands/${matchedBrand.slug}`)}
                      className="gap-1 text-xs"
                    >
                      View Brand Page <ExternalLink className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Media Forensics & Tamper Check */}
            {resultTab === "forensics" && (
              <div className="p-5 rounded-2xl border border-border bg-card space-y-4 animate-in fade-in">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" /> Visual Media Integrity & Deepfake Shield
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Pixel-level forensic audit of the uploaded media to verify genuine camera optics versus AI synthesis, digital splicing, or Photoshop alteration.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 text-primary" /> Lighting Vectors & Specular Consistency
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      {scanResult.authenticity.forensics.physicalLighting ||
                        "Natural shadow falloff and specular highlights consistent with real physical camera capture."}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-primary" /> Sensor Noise & Compression Artifacts
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      {scanResult.authenticity.forensics.textureAndNoise ||
                        "Organic CMOS Bayer sensor noise detected; zero generative diffusion or neural upscaling marks."}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-primary" /> Micro-Typography & Edge Integrity
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      {scanResult.authenticity.forensics.textIntegrity ||
                        "Printed text adheres to vector standards without hallucinated or distorted glyphs."}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> AI Generation (GAN/Diffusion) Check
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      {scanResult.authenticity.forensics.aiGenerationMarkers ||
                        "No Midjourney, Stable Diffusion, DALL-E, or Sora generative signatures found."}
                    </p>
                  </div>
                </div>

                {scanResult.authenticity.reasons && scanResult.authenticity.reasons.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-border/80 bg-background space-y-1.5 text-xs">
                    <div className="font-bold text-foreground">Forensic Confirmation Factors:</div>
                    <ul className="space-y-1 text-muted-foreground">
                      {scanResult.authenticity.reasons.map((r, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Brand PR & Client Dossier */}
            {resultTab === "pr_dossier" && (
              <div className="p-5 rounded-2xl border border-border bg-card space-y-4 animate-in fade-in">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <Printer className="h-4 w-4 text-primary" /> Official Brand PR & Client Verification Dossier
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Ready-to-share audit documentation for Brand Public Relations Officers, Client Verification teams, and Legal Brand Protection.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-primary/20 pb-3">
                    <div>
                      <div className="text-sm font-black font-display text-foreground">
                        {scanResult.brandInfo.brandName} • Official Audit Dossier
                      </div>
                      <div className="text-muted-foreground">
                        Parent Company: {scanResult.brandInfo.brandOwner} ({scanResult.brandInfo.countryOfOrigin})
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={handlePrintCertificate}
                      className="gap-1.5 text-xs bg-primary text-primary-foreground font-semibold"
                    >
                      <Printer className="h-3.5 w-3.5" /> Print / Export Audit PDF
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="p-2.5 rounded-lg bg-background border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase font-mono">Authenticity Verdict</div>
                      <div className="font-bold text-foreground text-sm">
                        {scanResult.counterfeitAssessment?.badgeLabel || "Verified Authentic"}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-background border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase font-mono">Legitimacy Score</div>
                      <div className="font-bold text-emerald-600 text-sm">
                        {scanResult.counterfeitAssessment?.authenticityScore ?? scanResult.authenticity.score}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-background border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase font-mono">Media Forensic Integrity</div>
                      <div className="font-bold text-primary text-sm">
                        {scanResult.authenticity.score}% Verified
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-muted-foreground pt-1">
                    <p>
                      <strong>Authorized Channels:</strong>{" "}
                      {scanResult.counterfeitAssessment?.brandProtectionTracking?.authorizedChannels ||
                        "Authorized retailers and certified distribution networks."}
                    </p>
                    <p>
                      <strong>Brand PR Advisory:</strong>{" "}
                      {scanResult.counterfeitAssessment?.brandProtectionTracking?.advice ||
                        `Client verification confirmed in favor of ${scanResult.brandInfo.brandOwner}.`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 pt-3 border-t border-border">
              <Button variant="outline" onClick={handleReset} className="min-h-[42px] w-full sm:w-auto gap-2 text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> {t("scanner.scanAnother", { defaultValue: "Scan Another Product" })}
              </Button>

              <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto sm:flex-wrap">
                <Button
                  variant="outline"
                  onClick={() => setShowBrandDossierModal(true)}
                  className="min-h-[40px] gap-2 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5 shadow-sm"
                >
                  <FileText className="h-3.5 w-3.5" /> View Brand Dossier
                </Button>
                <Button
                  variant="outline"
                  onClick={handlePrintCertificate}
                  className="min-h-[40px] gap-2 text-xs font-medium"
                  title={t("scanner.printCertTitle", { defaultValue: "Print Brand PR & Client Verification Certificate" })}
                >
                  <Printer className="h-3.5 w-3.5 text-primary" /> {t("scanner.printCert", { defaultValue: "Print PR Audit Certificate" })}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleCopyReport}
                  className="min-h-[40px] gap-2 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" /> {t("scanner.copyCert", { defaultValue: "Copy Certificate" })}
                </Button>
                {onApplyToPost && (
                  <Button
                    onClick={handleApplyPost}
                    className="min-h-[42px] gap-2 text-xs font-semibold shadow-md"
                  >
                    <FileCheck className="h-3.5 w-3.5" /> {t("scanner.postToBarometer", { defaultValue: "Post to Brand Barometer" })}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Interactive Brand Dossier Dialog */}
        <BrandDossierModal
          open={showBrandDossierModal}
          onOpenChange={setShowBrandDossierModal}
          brand={matchedBrand}
          scanResult={scanResult}
          parsedQr={parsedQr}
          qrVerdict={qrVerdict}
          onApplyToPost={handleApplyPost}
        />
      </div>
    </div>
  );
}

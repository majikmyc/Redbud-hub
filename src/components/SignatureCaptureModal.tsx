import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  PenTool,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CustomerSignature, QuoteItem } from '../types';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

interface SignatureCaptureModalProps {
  quote: QuoteItem;
  isOpen: boolean;
  onClose: () => void;
  onSaveSignature: (signature: CustomerSignature) => void;
}

export const SignatureCaptureModal: React.FC<SignatureCaptureModalProps> = ({
  quote,
  isOpen,
  onClose,
  onSaveSignature,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signerName, setSignerName] = useState(quote.customerName || '');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Set up canvas resolution & drawing context with Retina / high-DPI support
  useEffect(() => {
    if (!isOpen) return;

    // Small delay to ensure modal DOM is mounted and dimensions are computed
    const timeout = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#1a472a'; // Redbud deep forest ink
      }

      // If quote already had a signature, restore it onto the canvas
      if (quote.customerSignature?.dataUrl) {
        const img = new Image();
        img.onload = () => {
          if (ctx) {
            ctx.drawImage(img, 0, 0, rect.width, rect.height);
            setHasDrawn(true);
          }
        };
        img.src = quote.customerSignature.dataUrl;
      }
    }, 60);

    return () => clearTimeout(timeout);
  }, [isOpen, quote.customerSignature]);

  if (!isOpen) return null;

  // Pointer event coordinate extraction
  const getCoordinates = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    setValidationError(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
    setHasDrawn(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    setIsDrawing(false);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    setHasDrawn(false);
    setValidationError(null);
  };

  // Handy shortcut for testing on non-touch devices or quick acceptance
  const handleDrawDemoSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    ctx.beginPath();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#1a472a';

    const startX = 40;
    const baselineY = rect.height * 0.65;

    // Stylized cursive initial curve
    ctx.moveTo(startX, baselineY);
    ctx.bezierCurveTo(startX + 20, baselineY - 45, startX + 45, baselineY - 40, startX + 50, baselineY);
    ctx.bezierCurveTo(startX + 60, baselineY + 15, startX + 80, baselineY - 30, startX + 110, baselineY - 10);
    ctx.bezierCurveTo(startX + 130, baselineY + 10, startX + 160, baselineY - 25, startX + 190, baselineY - 5);
    ctx.bezierCurveTo(startX + 220, baselineY + 10, startX + 250, baselineY - 15, startX + 290, baselineY - 8);
    // Flourish underline
    ctx.moveTo(startX + 20, baselineY + 12);
    ctx.quadraticCurveTo(startX + 180, baselineY + 22, startX + 320, baselineY + 10);
    ctx.stroke();

    setHasDrawn(true);
    setValidationError(null);
  };

  const handleSave = () => {
    if (!hasDrawn) {
      setValidationError('Please draw your signature in the box above before confirming.');
      return;
    }

    const trimmedName = signerName.trim();
    if (!trimmedName) {
      setValidationError('Please enter the full legal name of the person signing.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    const signaturePayload: CustomerSignature = {
      dataUrl,
      signerName: trimmedName,
      signedAt: new Date().toISOString(),
    };

    onSaveSignature(signaturePayload);
    onClose();
  };

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-[#f4f8f2] border-2 border-[#1a472a] shadow-2xl overflow-hidden flex flex-col my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header Bar */}
        <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <RedbudTreeVector size={26} inverted={true} />
            <div>
              <h3 className="font-brand-serif font-bold text-lg leading-tight text-white flex items-center gap-2">
                <span>Customer Sign-Off & Approval</span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-800/80 text-emerald-200 border border-emerald-600/50">
                  On-Screen Sign
                </span>
              </h3>
              <p className="text-xs text-emerald-200 mt-0.5">
                Quote #{quote.id} · {quote.address}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close signature pad"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Quick Summary Banner */}
          <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-500 font-medium">Service Authorization:</span>
              <div className="font-bold text-slate-900 mt-0.5 font-brand-serif text-sm">
                {quote.grassType} · {quote.frequency}
              </div>
            </div>
            <div className="text-left sm:text-right font-mono tabular-nums">
              <span className="text-base font-bold text-[#1a472a]">
                ${quote.recurringPerVisit}
                <span className="text-xs font-normal text-slate-600">/visit</span>
              </span>
              <div className="text-[11px] text-slate-600">
                1st Cut Total: ${quote.firstVisitTotal}
              </div>
            </div>
          </div>

          {/* Signer Legal Name Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800 flex items-center justify-between">
              <span>Signer Full Name (Homeowner / Property Contact):</span>
              <span className="text-[11px] font-mono text-slate-500">{formattedDate}</span>
            </label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => {
                setSignerName(e.target.value);
                setValidationError(null);
              }}
              placeholder="e.g. Robert Henderson"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
            />
          </div>

          {/* Interactive Touch/Stylus Canvas Pad */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-[#1a472a]" />
                <span>Draw Signature Below (Touch, Pen, or Mouse):</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDrawDemoSignature}
                  className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1 cursor-pointer underline"
                  title="Generate a sample script signature"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Demo Sign</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[11px] font-semibold text-[#b91c1c] hover:text-rose-900 inline-flex items-center gap-1 cursor-pointer underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Canvas Container with Tactile Surface and Guide Line */}
            <div className="relative w-full h-44 sm:h-48 rounded-xl border-2 border-dashed border-[#c4d4c0] bg-[#fafcf9] overflow-hidden select-none touch-none shadow-inner">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-full cursor-crosshair touch-none"
                style={{ touchAction: 'none' }}
              />

              {/* Watermark / Baseline for Realistic Field Signatures */}
              {!hasDrawn && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400/80 gap-1.5 p-4 text-center">
                  <PenTool className="w-6 h-6 stroke-1 text-[#1a472a]/40" />
                  <span className="text-xs font-medium text-slate-500 font-brand-serif">
                    Sign with finger or stylus on this mobile screen
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Galaxy S26 Ultra S-Pen & touch supported
                  </span>
                </div>
              )}

              {/* Signature Baseline */}
              <div className="pointer-events-none absolute bottom-8 left-6 right-6 border-b border-slate-300/60 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>✕ Signature Line</span>
                <span>Date: {formattedDate}</span>
              </div>
            </div>
          </div>

          {/* Validation Notice */}
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-900 flex items-center gap-2">
              <span>{validationError}</span>
            </div>
          )}

          {/* Legal Acceptance Terms */}
          <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80 space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-[#1a472a]" />
              <span>Customer Agreement & Work Authorization</span>
            </div>
            <p>
              By signing above, I verify that I am authorized to approve services for{' '}
              <strong className="text-slate-900">{quote.address}</strong>. I accept RedBud Lawn Maintenance LLC's estimate of{' '}
              <strong className="text-[#1a472a]">${quote.recurringPerVisit} / visit</strong> ({quote.frequency}) and authorize services to be scheduled on RedBud's route.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-[#ebf0e6] border-t border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#dce7da] text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-[#f87171]" />
            <span>Adopt Signature & Approve Quote</span>
          </button>
        </div>
      </div>
    </div>
  );
};

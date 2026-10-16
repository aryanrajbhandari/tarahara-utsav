'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import jsQR from 'jsqr';
import { ticketsApi } from '@/lib/api';

interface GateStaffSession {
  staff_id: string;
  name: string;
  access_code: string;
  event_id?: string;
  event_title?: string;
  total_scanned: number;
}

interface ScanResult {
  status: 'admitted' | 'already_used' | 'invalid' | 'unpaid' | 'error';
  message: string;
  attendee_name?: string;
  attendee_phone?: string;
  category_name?: string;
  quantity?: number;
  ticket_number?: string;
  admitted_at?: string;
  total_staff_scans?: number;
}

export default function GateScannerPage() {
  // Staff Auth State
  const [session, setSession] = useState<GateStaffSession | null>(null);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Scanner State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);
  const processingRef = useRef(false);
  const lastFallbackScanRef = useRef<number>(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Auto-admit Feedback State
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<ScanResult[]>([]);
  const [manualTicket, setManualTicket] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualTabOpen, setManualTabOpen] = useState(false);

  // Load saved session on mount
  useEffect(() => {
    const saved = localStorage.getItem('gate_staff_session');
    if (saved) {
      try {
        setSession(JSON.parse(saved));
      } catch {
        localStorage.removeItem('gate_staff_session');
      }
    }
  }, []);

  // Web Audio Synthetic Sound Effects
  const playSound = useCallback(
    (type: 'success' | 'warning' | 'error') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();

        if (type === 'success') {
          // Cheerful chime: D5 (587Hz) -> A5 (880Hz)
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();

          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(587.33, ctx.currentTime);
          osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.1);

          gain.gain.setValueAtTime(0.15, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ctx.destination);

          osc1.start(ctx.currentTime);
          osc1.stop(ctx.currentTime + 0.1);
          osc2.start(ctx.currentTime + 0.1);
          osc2.stop(ctx.currentTime + 0.35);
        } else {
          // Low buzz for warning/error
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(type === 'warning' ? 320 : 180, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.3);

          gain.gain.setValueAtTime(0.2, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        }
      } catch {
        // audio context failed
      }
    },
    [soundEnabled]
  );

  // Haptic feedback
  const triggerHaptic = useCallback((type: 'success' | 'error') => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      if (type === 'success') {
        navigator.vibrate([100]);
      } else {
        navigator.vibrate([180, 80, 180]);
      }
    }
  }, []);

  // Handle Staff Gate Login
  async function handleStaffLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!staffIdInput.trim() || !pinInput.trim()) {
      return toast.error('Please enter your Staff ID and Access PIN');
    }

    setLoggingIn(true);
    try {
      const res = await ticketsApi.verifyGateStaff({
        staff_id: staffIdInput.trim().toUpperCase(),
        access_code: pinInput.trim(),
      });
      const data = res.data;
      const newSession: GateStaffSession = {
        staff_id: data.staff_id,
        name: data.name,
        access_code: pinInput.trim(),
        event_id: data.event_id,
        event_title: data.event_title,
        total_scanned: data.total_scanned,
      };
      setSession(newSession);
      localStorage.setItem('gate_staff_session', JSON.stringify(newSession));
      toast.success(`Welcome, ${data.name}! Scanner unlocked.`);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Invalid Staff ID or Access PIN');
    } finally {
      setLoggingIn(false);
    }
  }

  function handleStaffLogout() {
    stopCamera();
    setSession(null);
    localStorage.removeItem('gate_staff_session');
    toast.info('Gate scanner locked');
  }

  // Camera Management
  const startCamera = useCallback(async () => {
    if (!session) return;
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Check torch support
      const track = stream.getVideoTracks()[0];
      const capabilities = (track as any)?.getCapabilities?.();
      setHasTorch(Boolean(capabilities?.torch));

      setCameraActive(true);
      scanningRef.current = true;
      runBarcodeDetectionLoop();
    } catch (err) {
      console.error('Camera access error:', err);
      toast.error('Unable to access device camera. Please grant camera permissions.');
      setCameraActive(false);
    }
  }, [facingMode, session]);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    try {
      const nextTorch = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: nextTorch }],
      });
      setTorchOn(nextTorch);
    } catch {
      toast.error('Torch not supported on this camera');
    }
  };

  const flipCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Auto-Admit Ticket via API
  const executeAutoAdmit = useCallback(
    async (scannedText: string) => {
      if (!session || processingRef.current) return;
      processingRef.current = true;

      try {
        const res = await ticketsApi.autoAdmit({
          ticket_number: scannedText,
          staff_id: session.staff_id,
          access_code: session.access_code,
        });

        const data = res.data;
        const result: ScanResult = {
          status: 'admitted',
          message: data.message || `Admitted: ${data.attendee_name}`,
          attendee_name: data.attendee_name,
          attendee_phone: data.attendee_phone,
          category_name: data.category_name,
          quantity: data.quantity,
          ticket_number: data.ticket_number,
          admitted_at: data.admitted_at,
          total_staff_scans: data.total_staff_scans,
        };

        setLastResult(result);
        setRecentScans((prev) => [result, ...prev.slice(0, 9)]);
        setSession((prev) => (prev ? { ...prev, total_scanned: data.total_staff_scans } : null));

        playSound('success');
        triggerHaptic('success');
      } catch (err: any) {
        const detail = err?.response?.data?.detail || 'Could not verify ticket';
        const isAlreadyUsed = String(detail).toUpperCase().includes('ALREADY');

        const result: ScanResult = {
          status: isAlreadyUsed ? 'already_used' : 'invalid',
          message: String(detail),
          ticket_number: scannedText.slice(0, 24),
        };

        setLastResult(result);
        setRecentScans((prev) => [result, ...prev.slice(0, 9)]);

        playSound('warning');
        triggerHaptic('error');
      } finally {
        // Freeze for 1.8s so staff clearly sees feedback, then resume instant scanning
        setTimeout(() => {
          setLastResult(null);
          processingRef.current = false;
        }, 1800);
      }
    },
    [session, playSound, triggerHaptic]
  );

  // Continuous detection loop: native BarcodeDetector where available + jsQR fallback for Safari / Firefox
  const runBarcodeDetectionLoop = useCallback(() => {
    if (typeof window === 'undefined') return;

    const hasBarcodeDetector = 'BarcodeDetector' in window;
    let detector: any = null;
    if (hasBarcodeDetector) {
      try {
        detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    const checkFrame = async (timestamp: number) => {
      if (!scanningRef.current || !videoRef.current) return;

      const video = videoRef.current;
      if (!processingRef.current && video.readyState >= 2) {
        if (detector) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue.trim();
              if (code) {
                executeAutoAdmit(code);
              }
            }
          } catch {
            // detection frame error
          }
        } else if (canvasRef.current && timestamp - lastFallbackScanRef.current >= 120) {
          // Throttled 8-10 FPS fallback via jsQR
          lastFallbackScanRef.current = timestamp;
          try {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx && video.videoWidth > 0 && video.videoHeight > 0) {
              // Scale down slightly for snappy decoding performance
              const scale = Math.min(1, 640 / video.videoWidth);
              const targetW = Math.floor(video.videoWidth * scale);
              const targetH = Math.floor(video.videoHeight * scale);
              if (canvas.width !== targetW || canvas.height !== targetH) {
                canvas.width = targetW;
                canvas.height = targetH;
              }
              ctx.drawImage(video, 0, 0, targetW, targetH);
              const imgData = ctx.getImageData(0, 0, targetW, targetH);
              const qr = jsQR(imgData.data, targetW, targetH, {
                inversionAttempts: 'dontInvert',
              });
              if (qr && qr.data && qr.data.trim()) {
                executeAutoAdmit(qr.data.trim());
              }
            }
          } catch {
            // jsQR decode error
          }
        }
      }

      if (scanningRef.current) {
        requestAnimationFrame(checkFrame);
      }
    };

    requestAnimationFrame(checkFrame);
  }, [executeAutoAdmit]);

  // Handle manual ticket number submission
  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTicket.trim() || manualSubmitting) return;
    setManualSubmitting(true);
    await executeAutoAdmit(manualTicket.trim());
    setManualTicket('');
    setManualSubmitting(false);
  }

  // Start camera when session is active
  useEffect(() => {
    if (session) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [session, startCamera, stopCamera]);

  // ── Render Screen 1: Staff ID Login ─────────────────────────────────────────
  if (!session) {
    return (
      <div className="min-h-screen bg-[#0E0F12] text-white flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-[#18191E] border border-white/10 rounded-2xl p-8 shadow-2xl relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-amber-300 to-amber-600" />
          
          <div className="text-center mb-8">
            <span className="text-3xl mb-3 block">📱</span>
            <span className="text-[10px] uppercase tracking-[0.25em] text-amber-400 font-semibold block mb-1">
              Event Gate Portal
            </span>
            <h1 className="font-serif text-2xl font-light text-white">Staff Gate Access</h1>
            <p className="text-xs text-stone-400 mt-1.5 font-light">
              Enter your administrator-issued Staff ID and PIN to unlock the live ticket scanner.
            </p>
          </div>

          <form onSubmit={handleStaffLogin} className="space-y-4">
            <div>
              <label className="text-[10px] uppercase tracking-[0.16em] text-stone-400 font-semibold block mb-1.5">
                Assigned Staff ID
              </label>
              <input
                type="text"
                required
                value={staffIdInput}
                onChange={(e) => setStaffIdInput(e.target.value.toUpperCase())}
                placeholder="e.g. STAFF-9021"
                className="w-full bg-[#0E0F12] border border-white/15 rounded-xl px-4 py-3 text-sm font-mono tracking-wider text-amber-300 placeholder:text-stone-600 outline-none focus:border-amber-400 transition-colors uppercase"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-[0.16em] text-stone-400 font-semibold block mb-1.5">
                Staff Security PIN
              </label>
              <input
                type="password"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                maxLength={10}
                className="w-full bg-[#0E0F12] border border-white/15 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-white placeholder:text-stone-600 outline-none focus:border-amber-400 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold py-3.5 rounded-xl transition-all shadow-lg text-sm disabled:opacity-50 mt-4 cursor-pointer"
            >
              {loggingIn ? 'Authenticating…' : 'Unlock Gate Scanner →'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/5 text-center">
            <Link href="/" className="text-xs text-stone-500 hover:text-stone-300 transition-colors">
              ← Return to Main Website
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── Render Screen 2: Live Fullscreen Gate Scanner ───────────────────────────
  return (
    <div className="min-h-screen bg-black text-white flex flex-col select-none overflow-hidden">
      {/* Top Staff Navigation Header */}
      <header className="bg-[#121316]/90 backdrop-blur-md border-b border-white/10 px-4 py-3 flex items-center justify-between shrink-0 z-20">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-xs font-bold text-white tracking-wide">{session.name}</h2>
            <span className="text-[10px] font-mono text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
              {session.staff_id}
            </span>
          </div>
          <p className="text-[10px] text-stone-400 truncate max-w-[200px] sm:max-w-xs mt-0.5 font-light">
            {session.event_title || 'All Events'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Live Count Pill */}
          <div className="bg-white/5 border border-white/10 px-3 py-1 rounded-xl text-center">
            <span className="text-[9px] uppercase tracking-wider text-stone-400 block font-semibold">Admitted</span>
            <span className="font-mono text-xs font-bold text-amber-400 leading-none">
              {session.total_scanned}
            </span>
          </div>

          <button
            onClick={handleStaffLogout}
            className="text-[11px] text-stone-400 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 transition-colors"
          >
            Lock
          </button>
        </div>
      </header>

      {/* Main Viewfinder Area */}
      <main className="flex-1 relative flex items-center justify-center overflow-hidden bg-black">
        {/* Hidden Canvas for video frames */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Live Camera Video Stream */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Scanning Reticle / HUD Target */}
        <div className="relative z-10 pointer-events-none flex flex-col items-center">
          <div className="w-64 h-64 sm:w-72 sm:h-72 border-2 border-amber-400/60 rounded-3xl relative shadow-[0_0_40px_rgba(251,191,36,0.15)] flex items-center justify-center">
            {/* Corner Accent Brackets */}
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-amber-400 rounded-tl-xl" />
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-amber-400 rounded-tr-xl" />
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-amber-400 rounded-bl-xl" />
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-amber-400 rounded-br-xl" />

            {/* Pulsing Scan Beam */}
            <motion.div
              animate={{ y: [-110, 110, -110] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
              className="w-56 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_12px_#fbbf24]"
            />
          </div>

          <p className="text-stone-300 text-xs font-light mt-6 bg-black/60 px-4 py-1.5 rounded-full backdrop-blur-md border border-white/10 tracking-wider">
            Point camera at attendee QR pass
          </p>
        </div>

        {/* Fullscreen Instant Result Flash Overlay */}
        <AnimatePresence>
          {lastResult && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center backdrop-blur-xl ${
                lastResult.status === 'admitted'
                  ? 'bg-emerald-950/90 text-white border-4 border-emerald-500'
                  : lastResult.status === 'already_used'
                  ? 'bg-amber-950/90 text-white border-4 border-amber-500'
                  : 'bg-rose-950/90 text-white border-4 border-rose-500'
              }`}
            >
              <div
                className={`w-20 h-20 rounded-full flex items-center justify-center text-4xl mb-4 shadow-xl ${
                  lastResult.status === 'admitted'
                    ? 'bg-emerald-500 text-black'
                    : lastResult.status === 'already_used'
                    ? 'bg-amber-400 text-black'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {lastResult.status === 'admitted'
                  ? '✓'
                  : lastResult.status === 'already_used'
                  ? '⚠️'
                  : '✕'}
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-wide uppercase">
                {lastResult.status === 'admitted'
                  ? 'Admitted!'
                  : lastResult.status === 'already_used'
                  ? 'Already Used!'
                  : 'Verification Failed'}
              </h1>

              <p className="text-sm sm:text-base text-stone-200 mt-2 max-w-sm font-medium">
                {lastResult.message}
              </p>

              {lastResult.attendee_name && (
                <div className="mt-6 bg-black/40 border border-white/10 rounded-2xl p-4 max-w-xs w-full text-xs space-y-1 font-mono">
                  <p className="text-stone-300 font-sans text-sm font-bold text-white">
                    {lastResult.attendee_name}
                  </p>
                  <p className="text-amber-300">
                    {lastResult.category_name} ({lastResult.quantity} Persons)
                  </p>
                  <p className="text-stone-400 text-[11px]">Pass #{lastResult.ticket_number}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Floating Control Bar */}
      <footer className="bg-[#121316] border-t border-white/10 p-3 sm:p-4 shrink-0 z-20">
        <div className="max-w-md mx-auto flex items-center justify-between gap-3">
          {/* Torch toggle */}
          {hasTorch && (
            <button
              onClick={toggleTorch}
              className={`p-3 rounded-2xl border transition-all ${
                torchOn ? 'bg-amber-400 text-black border-amber-400' : 'bg-white/5 border-white/10 text-stone-300'
              }`}
              title="Toggle Flashlight"
            >
              {torchOn ? '🔦 On' : '🔦 Off'}
            </button>
          )}

          {/* Flip camera */}
          <button
            onClick={flipCamera}
            className="p-3 rounded-2xl bg-white/5 border border-white/10 text-stone-300 hover:text-white transition-all text-xs flex items-center gap-1.5"
          >
            <span>🔄 Flip Cam</span>
          </button>

          {/* Sound toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-3 rounded-2xl border transition-all text-xs ${
              soundEnabled ? 'bg-white/10 border-white/20 text-white' : 'bg-white/5 border-white/5 text-stone-500'
            }`}
          >
            {soundEnabled ? '🔔 Audio On' : '🔕 Muted'}
          </button>

          {/* Manual input toggle */}
          <button
            onClick={() => setManualTabOpen(!manualTabOpen)}
            className={`px-4 py-3 rounded-2xl text-xs font-semibold border transition-all ${
              manualTabOpen
                ? 'bg-amber-400 text-black border-amber-400'
                : 'bg-white/10 border-white/15 text-white'
            }`}
          >
            ⌨️ Manual
          </button>
        </div>

        {/* Manual Input Drawer */}
        <AnimatePresence>
          {manualTabOpen && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleManualSubmit}
              className="max-w-md mx-auto mt-3 overflow-hidden pt-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualTicket}
                  onChange={(e) => setManualTicket(e.target.value.toUpperCase())}
                  placeholder="Enter Ticket # (e.g. SN-XXXX)"
                  className="flex-1 bg-[#0E0F12] border border-white/20 rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-amber-400 font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={manualSubmitting || !manualTicket.trim()}
                  className="bg-amber-400 text-black font-bold px-4 py-2.5 rounded-xl text-xs disabled:opacity-40"
                >
                  {manualSubmitting ? 'Admitting…' : 'Admit'}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </footer>
    </div>
  );
}

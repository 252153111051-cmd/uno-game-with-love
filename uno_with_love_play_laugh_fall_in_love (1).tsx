import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  runTransaction,
  serverTimestamp,
  addDoc
} from 'firebase/firestore';
import {
  Heart,
  Play,
  Users,
  Plus,
  LogIn,
  Copy,
  Check,
  Send,
  Settings as SettingsIcon,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Music,
  Sparkles,
  Upload,
  FileText,
  ArrowLeft,
  RotateCcw,
  RotateCw,
  MessageCircle,
  Smile,
  Crown,
  AlertCircle,
  Lock,
  RefreshCw,
  LogOut,
  Trash2,
  Sliders,
  ShieldCheck,
  Clock,
  Share2,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';

// ============================================================================
// 1. FIREBASE INITIALIZATION (OUTSIDE COMPONENT - MANDATORY)
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined'
  ? JSON.parse(__firebase_config)
  : {
      apiKey: 'demo-api-key',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo-project'
    };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'uno-with-love-app';

// Strict Firestore Path Helpers (RULE 1)
const getRoomsCol = () => collection(db, 'artifacts', appId, 'public', 'data', 'rooms');
const getRoomDoc = (roomId) => doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);
const getRoomChatDoc = (roomId) => doc(db, 'artifacts', appId, 'public', 'data', 'room_chat', roomId);
const getPlayersCol = () => collection(db, 'artifacts', appId, 'public', 'data', 'players');
const getPlayerDoc = (playerId) => doc(db, 'artifacts', appId, 'public', 'data', 'players', playerId);
const getMatchesCol = () => collection(db, 'artifacts', appId, 'public', 'data', 'matches');

// ============================================================================
// 2. CONSTANTS, AVATARS, DECK STRUCTURE (108 STANDARD UNO CARDS)
// ============================================================================
const COLORS = ['red', 'yellow', 'green', 'blue'];

const COLOR_META = {
  red: {
    name: 'Merah',
    bg: 'from-rose-500 to-red-600',
    solid: '#EF4444',
    ring: 'ring-rose-400',
    pill: 'bg-rose-500 text-white'
  },
  yellow: {
    name: 'Kuning',
    bg: 'from-amber-400 to-yellow-500',
    solid: '#F59E0B',
    ring: 'ring-amber-300',
    pill: 'bg-amber-400 text-amber-950'
  },
  green: {
    name: 'Hijau',
    bg: 'from-emerald-400 to-green-600',
    solid: '#10B981',
    ring: 'ring-emerald-400',
    pill: 'bg-emerald-500 text-white'
  },
  blue: {
    name: 'Biru',
    bg: 'from-sky-400 to-blue-600',
    solid: '#3B82F6',
    ring: 'ring-sky-400',
    pill: 'bg-sky-500 text-white'
  },
  wild: {
    name: 'Wild',
    bg: 'from-slate-800 via-purple-900 to-slate-900',
    solid: '#1E1B4B',
    ring: 'ring-purple-400',
    pill: 'bg-purple-600 text-white'
  }
};

const AVATARS = [
  { id: 'av1', emoji: '💑', label: 'Sweet Couple', bg: 'from-pink-400 to-rose-500' },
  { id: 'av2', emoji: '🌹', label: 'Red Rose', bg: 'from-rose-400 to-pink-600' },
  { id: 'av3', emoji: '💘', label: 'Cupid Arrow', bg: 'from-purple-400 to-pink-500' },
  { id: 'av4', emoji: '🌸', label: 'Sakura', bg: 'from-pink-300 to-rose-400' },
  { id: 'av5', emoji: '🧸', label: 'Love Bear', bg: 'from-amber-300 to-orange-400' },
  { id: 'av6', emoji: '🦋', label: 'Butterfly', bg: 'from-violet-400 to-purple-500' },
  { id: 'av7', emoji: '💌', label: 'Love Letter', bg: 'from-rose-300 to-red-400' },
  { id: 'av8', emoji: '✨', label: 'Starlight', bg: 'from-fuchsia-400 to-purple-500' }
];

const REACTIONS = ['❤️', '😂', '😮', '👏', '😘', '🔥'];

/**
 * Generates the exact 108-card standard UNO deck matching the 12-page 3x3 PDF layout.
 * Each card has a deterministic slotIndex (0..107) so PDF extraction maps 1-to-1.
 */
function buildStandardDeck() {
  const deck = [];
  let slotIndex = 0;

  // 0s (4 cards: 1 per color)
  for (const color of COLORS) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: '0' });
    slotIndex++;
  }
  // 1-9 (72 cards: 2 per color per number)
  for (let n = 1; n <= 9; n++) {
    for (const color of COLORS) {
      deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: String(n) });
      slotIndex++;
      deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: String(n) });
      slotIndex++;
    }
  }
  // +2 (8 cards: 2 per color)
  for (const color of COLORS) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'draw2' });
    slotIndex++;
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'draw2' });
    slotIndex++;
  }
  // Wild +4 (4 cards)
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color: 'wild', value: 'wild4' });
    slotIndex++;
  }
  // Wild (4 cards)
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color: 'wild', value: 'wild' });
    slotIndex++;
  }
  // Skip (8 cards: 2 per color)
  for (const color of COLORS) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'skip' });
    slotIndex++;
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'skip' });
    slotIndex++;
  }
  // Reverse (8 cards: 2 per color)
  for (const color of COLORS) {
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'reverse' });
    slotIndex++;
    deck.push({ id: `c_${slotIndex}`, slotIndex, color, value: 'reverse' });
    slotIndex++;
  }

  return deck; // Total = 108 cards
}

const MASTER_DECK = buildStandardDeck();

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function formatCardLabel(value) {
  switch (value) {
    case 'draw2': return '+2';
    case 'wild4': return '+4';
    case 'wild': return 'WILD';
    case 'skip': return '⊘';
    case 'reverse': return '⇄';
    default: return value;
  }
}

/**
 * Strict UNO playability validator (used both on client UI and inside Firestore transactions).
 */
function canPlayCard(card, topCard, activeColor, playerHand) {
  if (!card || !topCard) return { valid: false, reason: 'Kartu tidak valid' };
  if (card.value === 'wild4') {
    const hasMatchingColor = (playerHand || []).some((c) => c.color === activeColor);
    if (hasMatchingColor) {
      return {
        valid: false,
        reason: `Kartu +4 hanya boleh dimainkan jika kamu tidak punya kartu warna ${COLOR_META[activeColor]?.name || activeColor}!`
      };
    }
    return { valid: true };
  }
  if (card.value === 'wild') return { valid: true };
  if (card.color === activeColor) return { valid: true };
  if (card.value === topCard.value) return { valid: true };
  return { valid: false, reason: 'Warna atau simbol kartu tidak cocok' };
}

// ============================================================================
// 3. WEB AUDIO API SOUND & ROMANTIC BGM SYNTHESIZER (ZERO EXTERNAL FILES)
// ============================================================================
class RomanticSoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.sfxVolume = 0.6;
    this.bgmEnabled = false;
    this.bgmVolume = 0.25;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.12, type = 'sine', volScale = 1, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, this.sfxVolume * volScale * 0.25), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCard() {
    this.playTone(520, 0.08, 'triangle', 0.8, 0);
    this.playTone(760, 0.1, 'sine', 0.6, 0.04);
  }

  playDraw() {
    this.playTone(340, 0.09, 'sine', 0.6, 0);
    this.playTone(420, 0.08, 'triangle', 0.4, 0.04);
  }

  playSpecial() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.18, 'triangle', 0.7, i * 0.055);
    });
  }

  playUno() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.playTone(f, 0.28, 'sine', 1.0, i * 0.07);
    });
  }

  playCatch() {
    this.playTone(280, 0.15, 'sawtooth', 0.5, 0);
    this.playTone(210, 0.25, 'sawtooth', 0.5, 0.12);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.35, 'triangle', 0.9, i * 0.11);
    });
  }

  startBgm() {
    this.stopBgm();
    if (!this.bgmEnabled) return;
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0]   // G6
    ];
    const playStep = () => {
      if (!this.bgmEnabled) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const chord = chords[this.bgmStep % chords.length];
      this.bgmStep++;
      const now = ctx.currentTime;
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
        gain.gain.linearRampToValueAtTime(this.bgmVolume * 0.06, now + idx * 0.12 + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 2.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 2.7);
      });
    };
    playStep();
    this.bgmTimer = setInterval(playStep, 2800);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

const soundEngine = new RomanticSoundEngine();

// ============================================================================
// 4. INDEXEDDB STORAGE FOR EXTRACTED PDF / PNG CARD ASSETS
// ============================================================================
const IDB_NAME = 'UnoWithLoveAssetsDB';
const IDB_STORE = 'cardTextures';

function openAssetDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB tidak tersedia'));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const idb = e.target.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveAssetsToIDB(assetsMap) {
  try {
    const idb = await openAssetDB();
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put(assetsMap, 'customCards');
    return new Promise((res) => {
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  } catch {
    return false;
  }
}

async function loadAssetsFromIDB() {
  try {
    const idb = await openAssetDB();
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get('customCards');
    return new Promise((res) => {
      req.onsuccess = () => res(req.result || {});
      req.onerror = () => res({});
    });
  } catch {
    return {};
  }
}

async function clearAssetsFromIDB() {
  try {
    const idb = await openAssetDB();
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete('customCards');
  } catch {
    // ignore
  }
}

// ============================================================================
// 5. REUSABLE UI COMPONENTS: CARD, AVATAR, BACKDROP
// ============================================================================
function RomanticBackdrop({ animationsEnabled }) {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-gradient-to-br from-[#FFE5F1] via-[#F3E1FF] to-[#FFE2D1]">
      {/* Soft sunlight bokeh */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-pink-300/30 blur-3xl" />
      <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-purple-300/30 blur-3xl" />
      <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-orange-200/40 blur-3xl" />

      {/* Subtle SVG Rose Corner Accents */}
      <svg className="absolute top-0 left-0 w-44 h-44 opacity-25 text-rose-400" viewBox="0 0 200 200" fill="currentColor">
        <circle cx="40" cy="40" r="32" />
        <circle cx="80" cy="25" r="22" className="text-pink-300" />
        <circle cx="25" cy="85" r="20" className="text-purple-300" />
      </svg>
      <svg className="absolute bottom-0 right-0 w-52 h-52 opacity-25 text-rose-400 rotate-180" viewBox="0 0 200 200" fill="currentColor">
        <circle cx="40" cy="40" r="34" />
        <circle cx="85" cy="28" r="24" className="text-pink-300" />
        <circle cx="28" cy="88" r="22" className="text-purple-300" />
      </svg>

      {/* Floating Hearts & Petals */}
      {animationsEnabled && (
        <div className="absolute inset-0 overflow-hidden">
          {[...Array(14)].map((_, i) => (
            <div
              key={i}
              className="absolute animate-pulse"
              style={{
                left: `${(i * 7.5 + 3) % 96}%`,
                top: `${(i * 13 + 5) % 90}%`,
                animationDuration: `${3 + (i % 4)}s`,
                opacity: 0.25 + (i % 3) * 0.1
              }}
            >
              <span className="text-lg md:text-2xl">
                {i % 3 === 0 ? '🌸' : i % 3 === 1 ? '💗' : '✨'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AvatarBadge({ avatarId, size = 'md', online, isTurn }) {
  const av = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  const sizeClass =
    size === 'sm' ? 'w-9 h-9 text-lg' :
    size === 'lg' ? 'w-16 h-16 text-3xl' :
    size === 'xl' ? 'w-20 h-20 text-4xl' :
    'w-12 h-12 text-2xl';

  return (
    <div className="relative inline-flex items-center justify-center">
      {isTurn && (
        <span className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-rose-400 via-pink-400 to-purple-400 opacity-85 blur-sm animate-pulse" />
      )}
      <div
        className={`relative ${sizeClass} rounded-full bg-gradient-to-br ${av.bg} flex items-center justify-center shadow-md border-2 border-white`}
      >
        <span>{av.emoji}</span>
      </div>
      {typeof online === 'boolean' && (
        <span
          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
            online ? 'bg-emerald-400' : 'bg-slate-400'
          }`}
          title={online ? 'Online' : 'Offline'}
        />
      )}
    </div>
  );
}

/**
 * Renders either the authentic extracted PDF card image (if imported) or
 * a crisp, romantic UNO With Love vector card.
 */
function UnoCard({
  card,
  faceDown = false,
  customAssets = {},
  playable = false,
  dimmed = false,
  size = 'md',
  onClick,
  lockedReason = ''
}) {
  const sizeClasses =
    size === 'xs' ? 'w-8 h-12 rounded-md text-xs' :
    size === 'sm' ? 'w-14 h-20 rounded-xl text-sm' :
    size === 'lg' ? 'w-24 h-36 sm:w-28 sm:h-40 rounded-2xl text-2xl' :
    'w-16 h-24 sm:w-20 sm:h-32 md:w-24 md:h-36 rounded-xl sm:rounded-2xl text-lg sm:text-2xl';

  const customBack = customAssets?.back;
  const customFront = card ? customAssets?.[card.slotIndex] : null;

  if (faceDown) {
    return (
      <div
        onClick={onClick}
        className={`${sizeClasses} relative overflow-hidden border-2 border-white shadow-lg select-none transition-transform duration-200 ${
          onClick ? 'cursor-pointer hover:scale-105 active:scale-95' : ''
        }`}
      >
        {customBack ? (
          <img src={customBack} alt="UNO Back" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-rose-950 to-purple-950 flex flex-col items-center justify-center p-1">
            <div className="w-full h-full rounded-lg border border-pink-400/40 flex flex-col items-center justify-center bg-gradient-to-tr from-rose-500/20 to-purple-500/20">
              <span className="font-black tracking-tighter text-amber-300 drop-shadow -rotate-12 text-xs sm:text-base">
                UNO
              </span>
              <span className="text-[8px] sm:text-[10px] text-pink-200 font-semibold -mt-0.5">
                with love
              </span>
              <Heart className="w-3 h-3 text-rose-400 fill-rose-400 mt-0.5" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const meta = COLOR_META[card?.color] || COLOR_META.wild;
  const label = formatCardLabel(card?.value);

  return (
    <button
      type="button"
      onClick={onClick}
      title={lockedReason || `${meta.name} ${label}`}
      className={`${sizeClasses} relative overflow-hidden border-2 sm:border-[3px] border-white shadow-lg select-none text-left transition-all duration-200 focus:outline-none ${
        playable
          ? 'cursor-pointer hover:-translate-y-4 hover:scale-105 ring-2 ring-pink-400/90 shadow-pink-400/40'
          : dimmed
          ? 'opacity-55 grayscale-[25%] cursor-not-allowed'
          : ''
      }`}
    >
      {customFront ? (
        <img src={customFront} alt={`${meta.name} ${label}`} className="w-full h-full object-cover" />
      ) : (
        <div className={`w-full h-full bg-gradient-to-br ${meta.bg} flex flex-col items-center justify-center relative p-1.5`}>
          {/* Top-left corner */}
          <span className="absolute top-1 left-1.5 font-black text-white drop-shadow text-[11px] sm:text-sm leading-none">
            {label}
          </span>
          {/* Center romantic oval */}
          <div className="w-[82%] h-[68%] bg-white/95 rounded-[50%] -rotate-12 flex flex-col items-center justify-center shadow-inner border border-white">
            {card?.color === 'wild' ? (
              <div className="flex flex-col items-center rotate-12">
                <div className="grid grid-cols-2 w-7 h-7 sm:w-9 sm:h-9 rounded-full overflow-hidden shadow">
                  <div className="bg-rose-500" />
                  <div className="bg-sky-500" />
                  <div className="bg-amber-400" />
                  <div className="bg-emerald-500" />
                </div>
                {card.value === 'wild4' && (
                  <span className="font-black text-slate-900 text-xs sm:text-base mt-0.5">+4</span>
                )}
              </div>
            ) : (
              <span
                className="font-black rotate-12 drop-shadow-sm text-xl sm:text-3xl"
                style={{ color: meta.solid }}
              >
                {label}
              </span>
            )}
          </div>
          {/* Bottom-right corner */}
          <span className="absolute bottom-1 right-1.5 font-black text-white drop-shadow text-[11px] sm:text-sm leading-none rotate-180">
            {label}
          </span>
        </div>
      )}

      {lockedReason && (
        <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center">
          <Lock className="w-5 h-5 text-white drop-shadow" />
        </div>
      )}
    </button>
  );
}

// ============================================================================
// 6. PDF & PNG CARD ASSET IMPORTER MODAL (REAL PDF.JS SLICING)
// ============================================================================
function PdfCardImporterModal({ isOpen, onClose, customAssets, onSaveAssets, onToast }) {
  const [pdfFile, setPdfFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [marginX, setMarginX] = useState(2);
  const [marginY, setMarginY] = useState(2);
  const [gapX, setGapX] = useState(1);
  const [gapY, setGapY] = useState(1);
  const [previewMap, setPreviewMap] = useState(customAssets || {});
  const [filterColor, setFilterColor] = useState('all');

  useEffect(() => {
    setPreviewMap(customAssets || {});
  }, [customAssets, isOpen]);

  if (!isOpen) return null;

  const loadPdfJs = () =>
    new Promise((resolve, reject) => {
      if (window.pdfjsLib) return resolve(window.pdfjsLib);
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('Gagal memuat pdf.js'));
        }
      };
      script.onerror = () => reject(new Error('Gagal mengunduh library pdf.js dari CDN'));
      document.head.appendChild(script);
    });

  const handleExtractPdf = async (fileToUse) => {
    const targetFile = fileToUse || pdfFile;
    if (!targetFile) {
      onToast('Pilih file PDF kartu UNO With Love terlebih dahulu.', 'error');
      return;
    }
    setExtracting(true);
    setProgress(5);
    try {
      const pdfjsLib = await loadPdfJs();
      const arrayBuffer = await targetFile.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;
      const nextAssets = { ...previewMap };
      let slot = 0;

      // Pages 1..12 -> 3x3 grid = 108 cards
      const cardPages = Math.min(12, numPages);
      for (let p = 1; p <= cardPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        const mX = (marginX / 100) * canvas.width;
        const mY = (marginY / 100) * canvas.height;
        const gX = (gapX / 100) * canvas.width;
        const gY = (gapY / 100) * canvas.height;
        const cellW = (canvas.width - mX * 2 - gX * 2) / 3;
        const cellH = (canvas.height - mY * 2 - gY * 2) / 3;

        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            if (slot >= 108) break;
            const sx = mX + c * (cellW + gX);
            const sy = mY + r * (cellH + gY);
            const cardCanvas = document.createElement('canvas');
            cardCanvas.width = 240;
            cardCanvas.height = 360;
            const cctx = cardCanvas.getContext('2d');
            cctx.drawImage(canvas, sx, sy, cellW, cellH, 0, 0, 240, 360);
            nextAssets[slot] = cardCanvas.toDataURL('image/jpeg', 0.82);
            slot++;
          }
        }
        setProgress(Math.round((p / Math.min(numPages, 13)) * 90));
      }

      // Page 13 (or last page if >= 13) -> Card Back
      if (numPages >= 13) {
        const backPage = await pdf.getPage(13);
        const viewport = backPage.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await backPage.render({ canvasContext: ctx, viewport }).promise;

        const mX = (marginX / 100) * canvas.width;
        const mY = (marginY / 100) * canvas.height;
        const gX = (gapX / 100) * canvas.width;
        const gY = (gapY / 100) * canvas.height;
        const cellW = (canvas.width - mX * 2 - gX * 2) / 3;
        const cellH = (canvas.height - mY * 2 - gY * 2) / 3;

        const backCanvas = document.createElement('canvas');
        backCanvas.width = 240;
        backCanvas.height = 360;
        backCanvas.getContext('2d').drawImage(canvas, mX, mY, cellW, cellH, 0, 0, 240, 360);
        nextAssets.back = backCanvas.toDataURL('image/jpeg', 0.85);
      }

      setPreviewMap(nextAssets);
      setProgress(100);
      onToast(`Berhasil mengekstrak ${slot} kartu & desain belakang dari PDF!`, 'success');
    } catch (err) {
      onToast(`Ekstraksi PDF gagal: ${err.message}`, 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleSingleImageUpload = (slotKey, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewMap((prev) => ({ ...prev, [slotKey]: e.target.result }));
    };
    reader.readAsDataURL(file);
  };

  const extractedCount = Object.keys(previewMap).filter((k) => k !== 'back').length;

  const filteredDeck = MASTER_DECK.filter((c) =>
    filterColor === 'all' ? true : c.color === filterColor
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white/95 backdrop-blur-xl w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl border border-pink-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText className="w-6 h-6" />
            <div>
              <h2 className="font-bold text-lg leading-tight">Impor Kartu PDF Asli UNO With Love</h2>
              <p className="text-xs text-pink-100">
                Status: {extractedCount > 0 ? `Kartu PDF Asli Terpasang (${extractedCount}/108)` : 'Menggunakan Template Bawaan'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Upload & Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-pink-50/80 p-4 rounded-2xl border border-pink-100">
            <div className="space-y-3">
              <label className="block text-sm font-bold text-rose-900">
                1. Unggah PDF Kartu (Desain tanpa judul (1).pdf)
              </label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPdfFile(f);
                    handleExtractPdf(f);
                  }
                }}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-rose-500 file:text-white hover:file:bg-rose-600 cursor-pointer"
              />
              <p className="text-xs text-slate-500">
                Otomatis memotong halaman 1–12 (grid 3×3 = 108 kartu) dan halaman 13 sebagai bagian belakang kartu langsung di browser tanpa mengubah foto asli.
              </p>
              {extracting && (
                <div className="w-full bg-pink-200 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-rose-500 to-purple-500 h-2.5 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-rose-900 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4" /> Kalibrasi Potongan Grid (3×3)
                </span>
                {pdfFile && (
                  <button
                    onClick={() => handleExtractPdf(pdfFile)}
                    disabled={extracting}
                    className="text-xs px-3 py-1 rounded-full bg-purple-600 text-white font-semibold hover:bg-purple-700 disabled:opacity-50"
                  >
                    Potong Ulang
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                <label>
                  Margin Kiri/Kanan: {marginX}%
                  <input type="range" min="0" max="10" step="0.5" value={marginX} onChange={(e) => setMarginX(Number(e.target.value))} className="w-full accent-rose-500" />
                </label>
                <label>
                  Margin Atas/Bawah: {marginY}%
                  <input type="range" min="0" max="10" step="0.5" value={marginY} onChange={(e) => setMarginY(Number(e.target.value))} className="w-full accent-rose-500" />
                </label>
                <label>
                  Jarak Kolom: {gapX}%
                  <input type="range" min="0" max="6" step="0.5" value={gapX} onChange={(e) => setGapX(Number(e.target.value))} className="w-full accent-rose-500" />
                </label>
                <label>
                  Jarak Baris: {gapY}%
                  <input type="range" min="0" max="6" step="0.5" value={gapY} onChange={(e) => setGapY(Number(e.target.value))} className="w-full accent-rose-500" />
                </label>
              </div>
            </div>
          </div>

          {/* Card Back Preview */}
          <div className="flex items-center gap-4 bg-purple-50/70 p-3 rounded-2xl border border-purple-100">
            <UnoCard faceDown customAssets={previewMap} size="sm" />
            <div className="flex-1">
              <h4 className="font-bold text-sm text-purple-950">Desain Bagian Belakang Kartu</h4>
              <p className="text-xs text-slate-600">Otomatis diambil dari halaman 13 PDF, atau unggah PNG/JPG khusus:</p>
            </div>
            <label className="px-3 py-1.5 rounded-full bg-white border border-purple-200 text-xs font-bold text-purple-700 hover:bg-purple-100 cursor-pointer">
              Ganti Gambar
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSingleImageUpload('back', e.target.files?.[0])} />
            </label>
          </div>

          {/* Filter & Preview Grid */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="font-bold text-sm text-slate-800">Pratinjau 108 Kartu (Klik kartu untuk ganti PNG/JPG satuan)</h4>
              <div className="flex gap-1.5">
                {['all', 'red', 'yellow', 'green', 'blue', 'wild'].map((col) => (
                  <button
                    key={col}
                    onClick={() => setFilterColor(col)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize transition ${
                      filterColor === col ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {col === 'all' ? 'Semua' : COLOR_META[col]?.name || col}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5 max-h-64 overflow-y-auto p-1">
              {filteredDeck.map((card) => (
                <label key={card.id} className="flex flex-col items-center gap-1 cursor-pointer group">
                  <div className="pointer-events-none group-hover:scale-105 transition">
                    <UnoCard card={card} customAssets={previewMap} size="sm" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-600">
                    #{card.slotIndex + 1} {COLOR_META[card.color]?.name} {formatCardLabel(card.value)}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSingleImageUpload(card.slotIndex, e.target.files?.[0])}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-pink-100 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={async () => {
              await clearAssetsFromIDB();
              setPreviewMap({});
              onSaveAssets({});
              onToast('Kembali menggunakan template kartu bawaan.', 'info');
            }}
            className="px-4 py-2 rounded-full text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" /> Reset ke Template Bawaan
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-full text-sm font-semibold text-slate-600 hover:bg-slate-200">
              Batal
            </button>
            <button
              onClick={async () => {
                await saveAssetsToIDB(previewMap);
                onSaveAssets(previewMap);
                onToast('Aset kartu berhasil disimpan & dipasang ke meja permainan!', 'success');
                onClose();
              }}
              className="px-6 py-2 rounded-full text-sm font-bold bg-gradient-to-r from-rose-500 to-purple-500 text-white shadow-md hover:opacity-95"
            >
              Simpan & Gunakan Kartu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Auth & Per-Tab Player Identity (supports 2-4 tabs in same browser!)
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [playerId] = useState(() => {
    try {
      const existing = sessionStorage.getItem('uwl_tab_player_id');
      if (existing) return existing;
      const fresh = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem('uwl_tab_player_id', fresh);
      return fresh;
    } catch {
      return 'p_' + Math.random().toString(36).slice(2, 10);
    }
  });

  // Navigation: landing | login | lobby | create_join | waiting | arena | result | profile | settings
  const [screen, setScreen] = useState('landing');
  const [profile, setProfile] = useState(() => {
    try {
      const saved = sessionStorage.getItem('uwl_profile');
      return saved ? JSON.parse(saved) : { name: '', avatar: 'av1' };
    } catch {
      return { name: '', avatar: 'av1' };
    }
  });

  // Room & Multiplayer State
  const [activeRoomId, setActiveRoomId] = useState(() => {
    try {
      return sessionStorage.getItem('uwl_active_room') || '';
    } catch {
      return '';
    }
  });
  const [roomData, setRoomData] = useState(null);
  const [publicRooms, setPublicRooms] = useState([]);
  const [chatData, setChatData] = useState({ messages: [], reactions: [] });
  const [leaderboard, setLeaderboard] = useState([]);
  const [matchHistory, setMatchHistory] = useState([]);
  const [myStats, setMyStats] = useState({ gamesPlayed: 0, wins: 0, losses: 0, unoCalls: 0 });

  // UI & Game Controls
  const [createMaxPlayers, setCreateMaxPlayers] = useState(4);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [wildPickerCard, setWildPickerCard] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedText, setCopiedText] = useState('');
  const [toast, setToast] = useState(null);
  const [importerOpen, setImporterOpen] = useState(false);
  const [customAssets, setCustomAssets] = useState({});
  const [busyAction, setBusyAction] = useState(false);

  // Settings
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [sfxVolume, setSfxVolume] = useState(0.6);
  const [bgmEnabled, setBgmEnabled] = useState(false);
  const [bgmVolume, setBgmVolume] = useState(0.25);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync audio settings with SoundEngine
  useEffect(() => {
    soundEngine.sfxEnabled = sfxEnabled;
    soundEngine.sfxVolume = sfxVolume;
  }, [sfxEnabled, sfxVolume]);

  useEffect(() => {
    soundEngine.bgmEnabled = bgmEnabled;
    soundEngine.bgmVolume = bgmVolume;
    if (bgmEnabled) soundEngine.startBgm();
    else soundEngine.stopBgm();
    return () => soundEngine.stopBgm();
  }, [bgmEnabled, bgmVolume]);

  // Load saved PDF card assets from IndexedDB
  useEffect(() => {
    loadAssetsFromIDB().then((data) => {
      if (data && Object.keys(data).length > 0) setCustomAssets(data);
    });
  }, []);

  // Detect ?room=CODE invite link on load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('room');
      if (code) {
        setJoinCodeInput(code.toUpperCase().slice(0, 6));
      }
    } catch {
      // ignore
    }
  }, []);

  // --------------------------------------------------------------------------
  // FIREBASE AUTH (RULE 3: Auth FIRST before any Firestore query)
  // --------------------------------------------------------------------------
  useEffect(() => {
    let mounted = true;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      if (mounted) {
        setFirebaseUser(u);
        setAuthReady(true);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // --------------------------------------------------------------------------
  // FIRESTORE REAL-TIME LISTENERS (Guarded by firebaseUser)
  // --------------------------------------------------------------------------
  // 1. Public Rooms, Leaderboard & Match History
  useEffect(() => {
    if (!firebaseUser) return;

    const unsubRooms = onSnapshot(
      getRoomsCol(),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => r.status === 'waiting')
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setPublicRooms(list);
      },
      (err) => console.error('Rooms listener error:', err)
    );

    const unsubPlayers = onSnapshot(
      getPlayersCol(),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.wins || 0) - (a.wins || 0) || (b.gamesPlayed || 0) - (a.gamesPlayed || 0));
        setLeaderboard(list);
        const me = list.find((p) => p.id === playerId);
        if (me) setMyStats(me);
      },
      (err) => console.error('Players listener error:', err)
    );

    const unsubMatches = onSnapshot(
      getMatchesCol(),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.finishedAtMs || 0) - (a.finishedAtMs || 0))
          .slice(0, 20);
        setMatchHistory(list);
      },
      (err) => console.error('Matches listener error:', err)
    );

    return () => {
      unsubRooms();
      unsubPlayers();
      unsubMatches();
    };
  }, [firebaseUser, playerId]);

  // 2. Active Room & Chat Listener
  useEffect(() => {
    if (!firebaseUser || !activeRoomId) {
      setRoomData(null);
      setChatData({ messages: [], reactions: [] });
      return;
    }

    try {
      sessionStorage.setItem('uwl_active_room', activeRoomId);
    } catch {}

    const unsubRoom = onSnapshot(
      getRoomDoc(activeRoomId),
      (snap) => {
        if (!snap.exists()) {
          setRoomData(null);
          return;
        }
        const data = { id: snap.id, ...snap.data() };
        setRoomData(data);

        // Auto-sync screen with room status
        if (data.status === 'waiting' && (screen === 'arena' || screen === 'result')) {
          setScreen('waiting');
        } else if (data.status === 'playing' && screen === 'waiting') {
          setScreen('arena');
          soundEngine.playSpecial();
        } else if (data.status === 'finished' && screen === 'arena') {
          setScreen('result');
          soundEngine.playWin();
        }
      },
      (err) => console.error('Active room listener error:', err)
    );

    const unsubChat = onSnapshot(
      getRoomChatDoc(activeRoomId),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setChatData({
            messages: d.messages || [],
            reactions: d.reactions || []
          });
        }
      },
      (err) => console.error('Chat listener error:', err)
    );

    return () => {
      unsubRoom();
      unsubChat();
    };
  }, [firebaseUser, activeRoomId, screen]);

  // 3. Presence Heartbeat (every 15s)
  useEffect(() => {
    if (!firebaseUser || !activeRoomId || !roomData) return;
    const updatePresence = async () => {
      try {
        await runTransaction(db, async (tx) => {
          const ref = getRoomDoc(activeRoomId);
          const snap = await tx.get(ref);
          if (!snap.exists()) return;
          const data = snap.data();
          const players = (data.players || []).map((p) =>
            p.id === playerId ? { ...p, connected: true, lastSeen: Date.now() } : p
          );
          tx.update(ref, { players });
        });
      } catch {
        // silent heartbeat failure
      }
    };
    const timer = setInterval(updatePresence, 15000);
    return () => clearInterval(timer);
  }, [firebaseUser, activeRoomId, playerId, !!roomData]);

  // --------------------------------------------------------------------------
  // PROFILE & ROOM ACTIONS
  // --------------------------------------------------------------------------
  const saveProfile = async (nextName, nextAvatar) => {
    const cleanName = (nextName || '').trim().slice(0, 18);
    if (!cleanName) {
      showToast('Masukkan nama panggilanmu dulu ya!', 'error');
      return false;
    }
    const updated = { name: cleanName, avatar: nextAvatar || 'av1' };
    setProfile(updated);
    try {
      sessionStorage.setItem('uwl_profile', JSON.stringify(updated));
    } catch {}

    if (firebaseUser) {
      try {
        await setDoc(
          getPlayerDoc(playerId),
          {
            name: cleanName,
            avatar: updated.avatar,
            updatedAtMs: Date.now()
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Save profile error:', err);
      }
    }
    return true;
  };

  const handleCreateRoom = async () => {
    if (!firebaseUser || !profile.name) return;
    setBusyAction(true);
    try {
      const code = generateRoomCode();
      const roomRef = getRoomDoc(code);
      const initialPlayer = {
        id: playerId,
        name: profile.name,
        avatar: profile.avatar,
        connected: true,
        lastSeen: Date.now(),
        handCount: 0,
        calledUno: false
      };
      await setDoc(roomRef, {
        roomCode: code,
        hostId: playerId,
        status: 'waiting',
        maxPlayers: createMaxPlayers,
        players: [initialPlayer],
        gameState: null,
        createdAtMs: Date.now()
      });
      await setDoc(getRoomChatDoc(code), { messages: [], reactions: [] });
      setActiveRoomId(code);
      setScreen('waiting');
      showToast(`Room ${code} berhasil dibuat!`, 'success');
    } catch (err) {
      showToast(`Gagal membuat room: ${err.message}`, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinRoom = async (codeOverride) => {
    if (!firebaseUser || !profile.name) return;
    const code = (codeOverride || joinCodeInput || '').trim().toUpperCase();
    if (code.length < 4) {
      showToast('Masukkan kode room yang valid.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      let targetStatus = 'waiting';
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(code);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Room tidak ditemukan!');
        const data = snap.data();
        const players = data.players || [];
        const existingIdx = players.findIndex((p) => p.id === playerId);

        if (existingIdx >= 0) {
          // Reconnect!
          players[existingIdx] = {
            ...players[existingIdx],
            name: profile.name,
            avatar: profile.avatar,
            connected: true,
            lastSeen: Date.now()
          };
          tx.update(ref, { players });
          targetStatus = data.status;
          return;
        }

        if (data.status !== 'waiting') throw new Error('Pertandingan sudah dimulai!');
        if (players.length >= (data.maxPlayers || 4)) throw new Error('Room sudah penuh!');

        players.push({
          id: playerId,
          name: profile.name,
          avatar: profile.avatar,
          connected: true,
          lastSeen: Date.now(),
          handCount: 0,
          calledUno: false
        });
        tx.update(ref, { players });
        targetStatus = 'waiting';
      });

      setActiveRoomId(code);
      setScreen(targetStatus === 'playing' ? 'arena' : targetStatus === 'finished' ? 'result' : 'waiting');
      showToast(`Berhasil bergabung ke room ${code}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (firebaseUser && activeRoomId) {
      try {
        await runTransaction(db, async (tx) => {
          const ref = getRoomDoc(activeRoomId);
          const snap = await tx.get(ref);
          if (!snap.exists()) return;
          const data = snap.data();
          if (data.status === 'waiting') {
            const remaining = (data.players || []).filter((p) => p.id !== playerId);
            const nextHost = remaining.length > 0 ? remaining[0].id : data.hostId;
            tx.update(ref, { players: remaining, hostId: nextHost });
          } else {
            const players = (data.players || []).map((p) =>
              p.id === playerId ? { ...p, connected: false } : p
            );
            tx.update(ref, { players });
          }
        });
      } catch {}
    }
    setActiveRoomId('');
    setRoomData(null);
    try {
      sessionStorage.removeItem('uwl_active_room');
    } catch {}
    setScreen('lobby');
  };

  // --------------------------------------------------------------------------
  // ATOMIC UNO GAME ENGINE (FIRESTORE TRANSACTIONS)
  // --------------------------------------------------------------------------
  const recordMatchStats = async (roomCode, players, winnerId, startedAtMs) => {
    try {
      const winner = players.find((p) => p.id === winnerId);
      const durationSec = startedAtMs ? Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)) : 0;
      await addDoc(getMatchesCol(), {
        roomCode,
        winnerId,
        winnerName: winner?.name || 'Pemain',
        players: players.map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          handCount: p.handCount
        })),
        durationSec,
        finishedAtMs: Date.now()
      });

      // Update each player's leaderboard stats
      for (const p of players) {
        const pRef = getPlayerDoc(p.id);
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(pRef);
          const prev = snap.exists() ? snap.data() : { gamesPlayed: 0, wins: 0, losses: 0, unoCalls: 0 };
          const isWin = p.id === winnerId;
          tx.set(
            pRef,
            {
              name: p.name,
              avatar: p.avatar,
              gamesPlayed: (prev.gamesPlayed || 0) + 1,
              wins: (prev.wins || 0) + (isWin ? 1 : 0),
              losses: (prev.losses || 0) + (isWin ? 0 : 1),
              unoCalls: prev.unoCalls || 0,
              updatedAtMs: Date.now()
            },
            { merge: true }
          );
        });
      }
    } catch (err) {
      console.error('Record stats error:', err);
    }
  };

  const handleStartGame = async () => {
    if (!firebaseUser || !activeRoomId) return;
    setBusyAction(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Room tidak ditemukan');
        const data = snap.data();
        if (data.hostId !== playerId) throw new Error('Hanya Host yang dapat memulai permainan');
        const players = data.players || [];
        if (players.length < 2) throw new Error('Minimal 2 pemain untuk memulai!');

        let deck = shuffleArray(MASTER_DECK);
        const hands = {};
        const updatedPlayers = players.map((p) => {
          const hand = deck.splice(0, 7);
          hands[p.id] = hand;
          return { ...p, handCount: hand.length, calledUno: false };
        });

        // Pick a non-wild number card for starting discard
        const startIdx = deck.findIndex(
          (c) => c.color !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.value)
        );
        const firstCard = deck.splice(startIdx >= 0 ? startIdx : 0, 1)[0];

        tx.update(ref, {
          status: 'playing',
          players: updatedPlayers,
          gameState: {
            turnIndex: 0,
            direction: 1,
            activeColor: firstCard.color,
            discardPile: [firstCard],
            drawPile: deck,
            hands,
            pendingDrawPlayerId: null,
            pendingDrawnCardId: null,
            turnSeq: 1,
            winnerId: null,
            canCatchUnoPlayerId: null,
            lastActionText: `Permainan dimulai! Giliran ${updatedPlayers[0].name}`,
            lastActionTimestamp: Date.now(),
            startedAtMs: Date.now()
          }
        });
      });
      setScreen('arena');
      soundEngine.playSpecial();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const ensureDrawPile = (drawPile, discardPile, minNeeded = 5) => {
    let nextDraw = [...drawPile];
    let nextDiscard = [...discardPile];
    if (nextDraw.length < minNeeded && nextDiscard.length > 1) {
      const top = nextDiscard[nextDiscard.length - 1];
      const recycled = shuffleArray(nextDiscard.slice(0, -1));
      nextDraw = [...nextDraw, ...recycled];
      nextDiscard = [top];
    }
    return { nextDraw, nextDiscard };
  };

  const handlePlayCard = async (card, chosenColor = null) => {
    if (!firebaseUser || !activeRoomId || !roomData?.gameState) return;
    if ((card.value === 'wild' || card.value === 'wild4') && !chosenColor) {
      setWildPickerCard(card);
      return;
    }

    setBusyAction(true);
    setWildPickerCard(null);
    let finishedPayload = null;

    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Room tidak ditemukan');
        const data = snap.data();
        if (data.status !== 'playing') throw new Error('Permainan tidak aktif');

        const gs = data.gameState;
        const players = [...data.players];
        const currentPlayer = players[gs.turnIndex];
        if (!currentPlayer || currentPlayer.id !== playerId) {
          throw new Error('Bukan giliranmu!');
        }

        const myHand = [...(gs.hands[playerId] || [])];
        const cardIdx = myHand.findIndex((c) => c.id === card.id);
        if (cardIdx < 0) throw new Error('Kartu tidak ada di tanganmu');

        // If player just drew a playable card, they may only play that drawn card
        if (gs.pendingDrawPlayerId === playerId && gs.pendingDrawnCardId && card.id !== gs.pendingDrawnCardId) {
          throw new Error('Kamu hanya bisa memainkan kartu yang baru diambil atau lewati giliran.');
        }

        const topCard = gs.discardPile[gs.discardPile.length - 1];
        const check = canPlayCard(card, topCard, gs.activeColor, myHand);
        if (!check.valid) throw new Error(check.reason);

        // Remove played card
        myHand.splice(cardIdx, 1);
        const hands = { ...gs.hands, [playerId]: myHand };
        let { nextDraw, nextDiscard } = ensureDrawPile(gs.drawPile, [...gs.discardPile, card], 5);

        let nextDirection = gs.direction;
        let nextColor = card.color === 'wild' ? (chosenColor || 'red') : card.color;
        let step = 1;
        let actionText = `${currentPlayer.name} memainkan ${COLOR_META[nextColor]?.name} ${formatCardLabel(card.value)}`;

        // Update current player's handCount & UNO check
        players[gs.turnIndex] = {
          ...currentPlayer,
          handCount: myHand.length,
          calledUno: myHand.length <= 1 ? currentPlayer.calledUno : false
        };

        // Check Winner
        if (myHand.length === 0) {
          tx.update(ref, {
            status: 'finished',
            players,
            gameState: {
              ...gs,
              activeColor: nextColor,
              discardPile: nextDiscard,
              drawPile: nextDraw,
              hands,
              winnerId: playerId,
              pendingDrawPlayerId: null,
              pendingDrawnCardId: null,
              canCatchUnoPlayerId: null,
              turnSeq: gs.turnSeq + 1,
              lastActionText: `🎉 ${currentPlayer.name} MENANG!`,
              lastActionTimestamp: Date.now()
            }
          });
          finishedPayload = { roomCode: data.roomCode, players, winnerId: playerId, startedAtMs: gs.startedAtMs };
          return;
        }

        // Check if current player forgot to call UNO (now at 1 card without calling UNO)
        let canCatchUnoPlayerId = null;
        if (myHand.length === 1 && !currentPlayer.calledUno) {
          canCatchUnoPlayerId = playerId;
        }

        const n = players.length;
        const getNextIndex = (from, dir, offset) => ((from + dir * offset) % n + n) % n;

        if (card.value === 'skip') {
          const skipped = players[getNextIndex(gs.turnIndex, nextDirection, 1)];
          step = 2;
          actionText = `${currentPlayer.name} melewati giliran ${skipped.name}! ⊘`;
        } else if (card.value === 'reverse') {
          nextDirection = -nextDirection;
          if (n === 2) {
            step = 2; // In 2-player UNO, Reverse acts as Skip
            actionText = `${currentPlayer.name} membalik arah (giliran lagi)! ⇄`;
          } else {
            step = 1;
            actionText = `${currentPlayer.name} membalik arah permainan! ⇄`;
          }
        } else if (card.value === 'draw2') {
          const victimIdx = getNextIndex(gs.turnIndex, nextDirection, 1);
          const victim = players[victimIdx];
          ({ nextDraw, nextDiscard } = ensureDrawPile(nextDraw, nextDiscard, 3));
          const drawn = nextDraw.splice(0, 2);
          hands[victim.id] = [...(hands[victim.id] || []), ...drawn];
          players[victimIdx] = { ...victim, handCount: hands[victim.id].length, calledUno: false };
          step = 2;
          actionText = `${victim.name} mengambil +2 kartu & kehilangan giliran!`;
        } else if (card.value === 'wild4') {
          const victimIdx = getNextIndex(gs.turnIndex, nextDirection, 1);
          const victim = players[victimIdx];
          ({ nextDraw, nextDiscard } = ensureDrawPile(nextDraw, nextDiscard, 5));
          const drawn = nextDraw.splice(0, 4);
          hands[victim.id] = [...(hands[victim.id] || []), ...drawn];
          players[victimIdx] = { ...victim, handCount: hands[victim.id].length, calledUno: false };
          step = 2;
          actionText = `${currentPlayer.name} memilih ${COLOR_META[nextColor].name}! ${victim.name} ambil +4 kartu!`;
        } else if (card.value === 'wild') {
          actionText = `${currentPlayer.name} mengganti warna ke ${COLOR_META[nextColor].name}!`;
        }

        const nextTurnIndex = getNextIndex(gs.turnIndex, nextDirection, step);

        tx.update(ref, {
          players,
          gameState: {
            ...gs,
            turnIndex: nextTurnIndex,
            direction: nextDirection,
            activeColor: nextColor,
            discardPile: nextDiscard,
            drawPile: nextDraw,
            hands,
            pendingDrawPlayerId: null,
            pendingDrawnCardId: null,
            canCatchUnoPlayerId,
            turnSeq: gs.turnSeq + 1,
            lastActionText: actionText,
            lastActionTimestamp: Date.now()
          }
        });
      });

      if (['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(card.value)) {
        soundEngine.playSpecial();
      } else {
        soundEngine.playCard();
      }

      if (finishedPayload) {
        recordMatchStats(
          finishedPayload.roomCode,
          finishedPayload.players,
          finishedPayload.winnerId,
          finishedPayload.startedAtMs
        );
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDrawCard = async () => {
    if (!firebaseUser || !activeRoomId || !roomData?.gameState) return;
    setBusyAction(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Room tidak ditemukan');
        const data = snap.data();
        const gs = data.gameState;
        const players = [...data.players];
        const currentPlayer = players[gs.turnIndex];
        if (!currentPlayer || currentPlayer.id !== playerId) throw new Error('Bukan giliranmu!');
        if (gs.pendingDrawPlayerId === playerId) throw new Error('Kamu sudah mengambil kartu di giliran ini.');

        const { nextDraw, nextDiscard } = ensureDrawPile(gs.drawPile, gs.discardPile, 2);
        if (nextDraw.length === 0) throw new Error('Tumpukan kartu kosong!');

        const drawnCard = nextDraw.shift();
        const myHand = [...(gs.hands[playerId] || []), drawnCard];
        const hands = { ...gs.hands, [playerId]: myHand };
        players[gs.turnIndex] = { ...currentPlayer, handCount: myHand.length, calledUno: false };

        const topCard = nextDiscard[nextDiscard.length - 1];
        const playableCheck = canPlayCard(drawnCard, topCard, gs.activeColor, myHand);

        if (playableCheck.valid) {
          tx.update(ref, {
            players,
            gameState: {
              ...gs,
              drawPile: nextDraw,
              discardPile: nextDiscard,
              hands,
              pendingDrawPlayerId: playerId,
              pendingDrawnCardId: drawnCard.id,
              turnSeq: gs.turnSeq + 1,
              lastActionText: `${currentPlayer.name} mengambil kartu (bisa dimainkan!)`,
              lastActionTimestamp: Date.now()
            }
          });
        } else {
          const n = players.length;
          const nextTurnIndex = ((gs.turnIndex + gs.direction) % n + n) % n;
          tx.update(ref, {
            players,
            gameState: {
              ...gs,
              turnIndex: nextTurnIndex,
              drawPile: nextDraw,
              discardPile: nextDiscard,
              hands,
              pendingDrawPlayerId: null,
              pendingDrawnCardId: null,
              turnSeq: gs.turnSeq + 1,
              lastActionText: `${currentPlayer.name} mengambil 1 kartu & giliran berpindah.`,
              lastActionTimestamp: Date.now()
            }
          });
        }
      });
      soundEngine.playDraw();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePassAfterDraw = async () => {
    if (!firebaseUser || !activeRoomId) return;
    setBusyAction(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const gs = data.gameState;
        if (gs.pendingDrawPlayerId !== playerId) return;
        const n = data.players.length;
        const nextTurnIndex = ((gs.turnIndex + gs.direction) % n + n) % n;
        tx.update(ref, {
          gameState: {
            ...gs,
            turnIndex: nextTurnIndex,
            pendingDrawPlayerId: null,
            pendingDrawnCardId: null,
            turnSeq: gs.turnSeq + 1,
            lastActionText: `${data.players[gs.turnIndex].name} melewati giliran.`,
            lastActionTimestamp: Date.now()
          }
        });
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCallUno = async () => {
    if (!firebaseUser || !activeRoomId) return;
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const gs = data.gameState;
        const myHand = gs?.hands?.[playerId] || [];
        if (myHand.length > 2) throw new Error('CALL UNO hanya bisa ditekan saat kartu tersisa 1 atau 2!');
        const players = data.players.map((p) =>
          p.id === playerId ? { ...p, calledUno: true } : p
        );
        const clearCatch = gs.canCatchUnoPlayerId === playerId ? null : gs.canCatchUnoPlayerId;
        tx.update(ref, {
          players,
          gameState: {
            ...gs,
            canCatchUnoPlayerId: clearCatch,
            lastActionText: `💘 ${profile.name} meneriakkan UNO WITH LOVE!`,
            lastActionTimestamp: Date.now()
          }
        });
      });
      soundEngine.playUno();
      showToast('UNO WITH LOVE! Kamu aman!', 'success');

      // Increment unoCalls stat
      const pRef = getPlayerDoc(playerId);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(pRef);
        const prev = snap.exists() ? snap.data() : {};
        tx.set(pRef, { unoCalls: (prev.unoCalls || 0) + 1 }, { merge: true });
      }).catch(() => {});
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCatchUno = async () => {
    if (!firebaseUser || !activeRoomId) return;
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const gs = data.gameState;
        const targetId = gs?.canCatchUnoPlayerId;
        if (!targetId || targetId === playerId) throw new Error('Tidak ada pemain yang bisa ditangkap.');

        const players = [...data.players];
        const targetIdx = players.findIndex((p) => p.id === targetId);
        if (targetIdx < 0) return;

        const { nextDraw, nextDiscard } = ensureDrawPile(gs.drawPile, gs.discardPile, 3);
        const penalty = nextDraw.splice(0, 2);
        const targetHand = [...(gs.hands[targetId] || []), ...penalty];
        const hands = { ...gs.hands, [targetId]: targetHand };
        players[targetIdx] = { ...players[targetIdx], handCount: targetHand.length, calledUno: false };

        tx.update(ref, {
          players,
          gameState: {
            ...gs,
            drawPile: nextDraw,
            discardPile: nextDiscard,
            hands,
            canCatchUnoPlayerId: null,
            turnSeq: gs.turnSeq + 1,
            lastActionText: `🚨 ${profile.name} menangkap ${players[targetIdx].name} lupa UNO! Penalti +2 kartu!`,
            lastActionTimestamp: Date.now()
          }
        });
      });
      soundEngine.playCatch();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRematch = async () => {
    if (!firebaseUser || !activeRoomId) return;
    setBusyAction(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomDoc(activeRoomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const players = (data.players || []).map((p) => ({ ...p, handCount: 0, calledUno: false }));
        tx.update(ref, { status: 'waiting', players, gameState: null });
      });
      setScreen('waiting');
      showToast('Kembali ke Waiting Room untuk Rematch!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  // --------------------------------------------------------------------------
  // LIVE CHAT & EMOJI REACTIONS
  // --------------------------------------------------------------------------
  const handleSendChat = async (e) => {
    e?.preventDefault();
    const text = chatInput.trim();
    if (!text || !firebaseUser || !activeRoomId) return;
    setChatInput('');
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomChatDoc(activeRoomId);
        const snap = await tx.get(ref);
        const prev = snap.exists() ? snap.data().messages || [] : [];
        const next = [
          ...prev.slice(-49),
          {
            id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            senderId: playerId,
            senderName: profile.name,
            avatar: profile.avatar,
            text,
            createdAtMs: Date.now()
          }
        ];
        tx.set(ref, { messages: next }, { merge: true });
      });
    } catch {}
  };

  const handleSendReaction = async (emoji) => {
    if (!firebaseUser || !activeRoomId) return;
    soundEngine.playTone(660, 0.08, 'sine', 0.5);
    try {
      await runTransaction(db, async (tx) => {
        const ref = getRoomChatDoc(activeRoomId);
        const snap = await tx.get(ref);
        const prev = snap.exists() ? snap.data().reactions || [] : [];
        const next = [
          ...prev.slice(-9),
          {
            id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            senderId: playerId,
            senderName: profile.name,
            emoji,
            createdAtMs: Date.now()
          }
        ];
        tx.set(ref, { reactions: next }, { merge: true });
      });
    } catch {}
  };

  const copyToClipboard = (text, label) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedText(label);
    showToast(`${label} berhasil disalin!`, 'success');
    setTimeout(() => setCopiedText(''), 2000);
  };

  // Derived Arena Data
  const gs = roomData?.gameState;
  const players = roomData?.players || [];
  const myHand = gs?.hands?.[playerId] || [];
  const topCard = gs?.discardPile?.[gs.discardPile.length - 1];
  const activeTurnPlayer = gs ? players[gs.turnIndex] : null;
  const isMyTurn = activeTurnPlayer?.id === playerId;
  const myPlayerObj = players.find((p) => p.id === playerId);
  const customCardCount = Object.keys(customAssets).filter((k) => k !== 'back').length;

  // Arrange opponents relative to local player (clockwise)
  const opponents = useMemo(() => {
    if (!players.length) return [];
    const myIdx = players.findIndex((p) => p.id === playerId);
    if (myIdx < 0) return players;
    const ordered = [];
    for (let i = 1; i < players.length; i++) {
      ordered.push(players[(myIdx + i) % players.length]);
    }
    return ordered;
  }, [players, playerId]);

  const getRecentReaction = (pId) => {
    const now = Date.now();
    const list = (chatData.reactions || []).filter(
      (r) => r.senderId === pId && now - r.createdAtMs < 4000
    );
    return list[list.length - 1];
  };

  // ============================================================================
  // 8. SCREEN RENDERERS (ALL 9 REQUIRED SCREENS)
  // ============================================================================

  // 1) LANDING PAGE
  const renderLanding = () => (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 text-center">
      <div className="max-w-2xl w-full bg-white/75 backdrop-blur-xl rounded-[2.5rem] p-8 sm:p-12 shadow-2xl border border-white/80 space-y-6">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-100 text-rose-600 text-xs font-bold tracking-wide">
          <Sparkles className="w-4 h-4" /> REAL-TIME ONLINE MULTIPLAYER
        </div>

        {/* Floating Preview Cards */}
        <div className="flex items-center justify-center -space-x-4 py-2">
          <div className="-rotate-12 transform hover:-translate-y-2 transition">
            <UnoCard card={MASTER_DECK[10]} customAssets={customAssets} size="sm" />
          </div>
          <div className="-rotate-6 transform hover:-translate-y-2 transition z-10">
            <UnoCard card={MASTER_DECK[88]} customAssets={customAssets} size="sm" />
          </div>
          <div className="rotate-6 transform hover:-translate-y-2 transition z-20">
            <UnoCard faceDown customAssets={customAssets} size="sm" />
          </div>
          <div className="rotate-12 transform hover:-translate-y-2 transition">
            <UnoCard card={MASTER_DECK[84]} customAssets={customAssets} size="sm" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 bg-clip-text text-transparent drop-shadow-sm">
            UNO WITH LOVE
          </h1>
          <p className="text-base sm:text-xl font-semibold text-purple-900/80">
            Play, Laugh &amp; Fall in Love 💘
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Mainkan kartu UNO romantis bersama pasangan, sahabat, atau kelompok secara real-time di HP maupun laptop.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={() => {
              soundEngine.playSpecial();
              setScreen(profile.name ? 'lobby' : 'login');
            }}
            className="w-full sm:w-auto px-10 py-4 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 text-white font-black text-lg shadow-xl shadow-rose-300/60 hover:scale-105 active:scale-95 transition flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-white" /> Play Now
          </button>

          <button
            onClick={() => setImporterOpen(true)}
            className="w-full sm:w-auto px-6 py-4 rounded-full bg-white text-rose-600 font-bold text-sm border-2 border-rose-200 hover:bg-rose-50 transition flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" />
            {customCardCount > 0 ? `Kartu PDF Aktif (${customCardCount}/108)` : 'Impor Kartu PDF Asli'}
          </button>
        </div>

        <div className="pt-2 flex items-center justify-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-rose-400" /> 2–4 Pemain</span>
          <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-purple-400" /> Aturan UNO Resmi</span>
          <span className="flex items-center gap-1"><Heart className="w-3.5 h-3.5 text-pink-400" /> Tema Sky Garden</span>
        </div>
      </div>
    </div>
  );

  // 2) GUEST LOGIN / PROFILE SETUP
  const renderLogin = () => (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/85 backdrop-blur-xl rounded-3xl p-7 shadow-2xl border border-white space-y-6">
        <div className="flex items-center justify-between">
          <button onClick={() => setScreen('landing')} className="p-2 rounded-full hover:bg-pink-50 text-slate-500">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-xs font-bold text-rose-500 uppercase tracking-wider">Masuk Sebagai Tamu</span>
          <div className="w-9" />
        </div>

        <div className="text-center space-y-2">
          <AvatarBadge avatarId={profile.avatar} size="xl" />
          <h2 className="text-2xl font-black text-slate-800">Siapa Namamu?</h2>
          <p className="text-xs text-slate-500">Pilih nama panggilan &amp; avatar romantis untuk mulai bermain.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Nama Panggilan</label>
            <input
              type="text"
              maxLength={18}
              value={profile.name}
              onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              placeholder="Contoh: Naya, Raka, Mira..."
              className="w-full px-4 py-3 rounded-2xl border-2 border-pink-200 focus:border-rose-400 focus:outline-none text-slate-800 font-semibold bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">Pilih Avatar</label>
            <div className="grid grid-cols-4 gap-2.5">
              {AVATARS.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setProfile((p) => ({ ...p, avatar: av.id }))}
                  className={`p-2 rounded-2xl flex flex-col items-center gap-1 border-2 transition ${
                    profile.avatar === av.id
                      ? 'border-rose-500 bg-rose-50 scale-105 shadow-md'
                      : 'border-transparent bg-slate-50 hover:bg-pink-50/50'
                  }`}
                >
                  <span className="text-2xl">{av.emoji}</span>
                  <span className="text-[10px] font-semibold text-slate-600 truncate w-full text-center">
                    {av.label.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            disabled={!authReady}
            onClick={async () => {
              const ok = await saveProfile(profile.name, profile.avatar);
              if (ok) {
                soundEngine.playCard();
                if (joinCodeInput) setScreen('create_join');
                else setScreen('lobby');
              }
            }}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white font-black shadow-lg hover:opacity-95 transition disabled:opacity-50"
          >
            {authReady ? 'Masuk ke Lobby' : 'Menghubungkan...'}
          </button>
        </div>
      </div>
    </div>
  );

  // 3) LOBBY
  const renderLobby = () => (
    <div className="min-h-screen max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Top Bar */}
      <header className="bg-white/80 backdrop-blur-xl rounded-3xl px-5 py-3.5 shadow-lg border border-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AvatarBadge avatarId={profile.avatar} size="md" online />
          <div>
            <h2 className="font-black text-slate-800 leading-tight">{profile.name}</h2>
            <p className="text-xs text-rose-500 font-semibold">
              Menang: {myStats.wins || 0} • Main: {myStats.gamesPlayed || 0}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setImporterOpen(true)}
            className="px-3.5 py-2 rounded-full bg-pink-50 text-rose-600 text-xs font-bold border border-pink-200 hover:bg-pink-100 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{customCardCount > 0 ? `PDF (${customCardCount}/108)` : 'Impor PDF'}</span>
          </button>
          <button
            onClick={() => setScreen('profile')}
            className="p-2.5 rounded-full bg-purple-50 text-purple-600 hover:bg-purple-100"
            title="Profil & Leaderboard"
          >
            <Trophy className="w-5 h-5" />
          </button>
          <button
            onClick={() => setScreen('settings')}
            className="p-2.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
            title="Pengaturan"
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Reconnect Banner if activeRoomId exists */}
      {activeRoomId && (
        <div className="bg-gradient-to-r from-amber-100 to-pink-100 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow">
          <div className="flex items-center gap-2 text-amber-950 text-sm font-bold">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Kamu masih terhubung ke Room <span className="font-black">{activeRoomId}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleJoinRoom(activeRoomId)}
              className="px-4 py-1.5 rounded-full bg-rose-500 text-white text-xs font-bold hover:bg-rose-600"
            >
              Gabung Kembali
            </button>
            <button
              onClick={handleLeaveRoom}
              className="px-3 py-1.5 rounded-full bg-white text-slate-600 text-xs font-bold"
            >
              Keluar
            </button>
          </div>
        </div>
      )}

      {/* Main Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => setScreen('create_join')}
          className="group bg-gradient-to-br from-rose-500 via-pink-500 to-purple-500 text-white rounded-3xl p-6 text-left shadow-xl hover:scale-[1.02] transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
              HOST ROOM
            </span>
            <h3 className="text-2xl font-black">Buat Room Baru</h3>
            <p className="text-xs text-pink-100">Undang pasangan &amp; teman pakai kode unik.</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center group-hover:rotate-12 transition">
            <Plus className="w-8 h-8" />
          </div>
        </button>

        <button
          onClick={() => setScreen('create_join')}
          className="group bg-white/85 backdrop-blur-xl text-slate-800 rounded-3xl p-6 text-left shadow-xl border-2 border-pink-200 hover:scale-[1.02] transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-purple-100 text-purple-700 px-2.5 py-0.5 rounded-full">
              JOIN WITH CODE
            </span>
            <h3 className="text-2xl font-black">Gabung Room</h3>
            <p className="text-xs text-slate-500">Masukkan 6 kode room dari temanmu.</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center group-hover:translate-x-1 transition">
            <LogIn className="w-7 h-7" />
          </div>
        </button>
      </div>

      {/* Public Waiting Rooms */}
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-5 shadow-xl border border-white space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-rose-500" /> Room Publik yang Tersedia
          </h3>
          <span className="text-xs font-semibold text-slate-500">{publicRooms.length} room aktif</span>
        </div>

        {publicRooms.length === 0 ? (
          <div className="text-center py-10 text-slate-400 space-y-2">
            <Heart className="w-10 h-10 mx-auto text-pink-200" />
            <p className="text-sm font-semibold">Belum ada room yang menunggu. Yuk buat room pertamamu!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {publicRooms.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-pink-50/70 border border-pink-100 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-rose-600 tracking-wider">{r.roomCode}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white text-slate-600 font-bold">
                      {r.players?.length || 0}/{r.maxPlayers || 4} Pemain
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Host: {r.players?.[0]?.name || 'Pemain'}
                  </p>
                </div>
                <button
                  disabled={busyAction || (r.players?.length || 0) >= (r.maxPlayers || 4)}
                  onClick={() => handleJoinRoom(r.roomCode)}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white text-xs font-bold shadow hover:opacity-95 disabled:opacity-40"
                >
                  Gabung
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  // 4) CREATE ROOM & JOIN ROOM
  const renderCreateJoin = () => (
    <div className="min-h-screen max-w-3xl mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <button
        onClick={() => setScreen('lobby')}
        className="self-start px-4 py-2 rounded-full bg-white/80 text-slate-700 font-bold text-sm shadow flex items-center gap-1.5 hover:bg-white"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali ke Lobby
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Create Room */}
        <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-5">
          <div className="space-y-1">
            <h3 className="text-xl font-black text-rose-600">Buat Room Baru</h3>
            <p className="text-xs text-slate-500">Pilih jumlah maksimal pemain (2–4 orang).</p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-600">Jumlah Pemain</label>
            <div className="grid grid-cols-3 gap-2">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  onClick={() => setCreateMaxPlayers(n)}
                  className={`py-3 rounded-2xl font-black text-sm border-2 transition ${
                    createMaxPlayers === n
                      ? 'border-rose-500 bg-rose-50 text-rose-600'
                      : 'border-slate-100 bg-slate-50 text-slate-500'
                  }`}
                >
                  {n} Pemain
                </button>
              ))}
            </div>
          </div>

          <button
            disabled={busyAction}
            onClick={handleCreateRoom}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white font-black shadow-lg hover:opacity-95 disabled:opacity-50"
          >
            {busyAction ? 'Membuat...' : 'Buat Room Sekarang'}
          </button>
        </div>

        {/* Join Room */}
        <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-5">
          <div className="space-y-1">
            <h3 className="text-xl font-black text-purple-700">Gabung dengan Kode</h3>
            <p className="text-xs text-slate-500">Masukkan 6 huruf/angka kode room.</p>
          </div>

          <div>
            <input
              type="text"
              maxLength={6}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="CONTOH: LOVE24"
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-purple-200 focus:border-purple-500 focus:outline-none text-center text-2xl font-black tracking-widest uppercase text-purple-900"
            />
          </div>

          <button
            disabled={busyAction || joinCodeInput.length < 4}
            onClick={() => handleJoinRoom()}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black shadow-lg hover:opacity-95 disabled:opacity-50"
          >
            {busyAction ? 'Menghubungkan...' : 'Masuk ke Room'}
          </button>
        </div>
      </div>
    </div>
  );

  // 5) WAITING ROOM
  const renderWaitingRoom = () => {
    const isHost = roomData?.hostId === playerId;
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${activeRoomId}`;

    return (
      <div className="min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <button
            onClick={handleLeaveRoom}
            className="px-4 py-2 rounded-full bg-white/85 text-rose-600 font-bold text-sm shadow flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" /> Keluar Room
          </button>
          <span className="px-4 py-1.5 rounded-full bg-white/85 text-purple-700 font-bold text-xs shadow">
            Menunggu Pemain ({players.length}/{roomData?.maxPlayers || 4})
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Room Code & Players */}
          <div className="lg:col-span-2 bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-6">
            <div className="text-center space-y-2 bg-gradient-to-r from-pink-50 to-purple-50 p-5 rounded-2xl border border-pink-100">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Kode Room</p>
              <div className="text-4xl font-black tracking-[0.2em] text-rose-600">{activeRoomId}</div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => copyToClipboard(activeRoomId, 'Kode Room')}
                  className="px-4 py-2 rounded-full bg-white text-rose-600 text-xs font-bold border border-rose-200 flex items-center gap-1.5 hover:bg-rose-50"
                >
                  {copiedText === 'Kode Room' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin Kode
                </button>
                <button
                  onClick={() => copyToClipboard(inviteUrl, 'Link Undangan')}
                  className="px-4 py-2 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-purple-700"
                >
                  <Share2 className="w-3.5 h-3.5" /> Salin Link Undangan
                </button>
              </div>
            </div>

            {/* Player Slots */}
            <div className="grid grid-cols-2 gap-3">
              {[...Array(roomData?.maxPlayers || 4)].map((_, idx) => {
                const p = players[idx];
                const isOnline = p ? p.connected && Date.now() - (p.lastSeen || 0) < 45000 : false;
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border-2 flex items-center gap-3 ${
                      p ? 'bg-white border-pink-200 shadow-sm' : 'bg-slate-50/60 border-dashed border-slate-200'
                    }`}
                  >
                    {p ? (
                      <>
                        <AvatarBadge avatarId={p.avatar} size="md" online={isOnline} />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-800 truncate flex items-center gap-1">
                            {p.name}
                            {p.id === roomData?.hostId && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                          </div>
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            {isOnline ? <Wifi className="w-3 h-3 text-emerald-500" /> : <WifiOff className="w-3 h-3 text-slate-400" />}
                            {p.id === playerId ? 'Kamu' : isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs font-semibold text-slate-400 w-full text-center py-2">
                        Menunggu pemain...
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isHost ? (
              <button
                disabled={busyAction || players.length < 2}
                onClick={handleStartGame}
                className="w-full py-4 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 text-white font-black text-lg shadow-xl hover:opacity-95 disabled:opacity-40 transition"
              >
                {players.length < 2 ? 'Menunggu Minimal 2 Pemain...' : 'Mulai Pertandingan! 💘'}
              </button>
            ) : (
              <div className="text-center py-3 rounded-2xl bg-purple-50 text-purple-700 font-bold text-sm">
                Menunggu Host memulai pertandingan...
              </div>
            )}
          </div>

          {/* Right: Pre-game Live Chat */}
          <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-4 shadow-xl border border-white flex flex-col h-96 lg:h-auto">
            <h4 className="font-bold text-sm text-slate-800 pb-2 border-b border-pink-100 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-rose-500" /> Obrolan Room
            </h4>
            <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs">
              {chatData.messages.length === 0 ? (
                <p className="text-slate-400 text-center pt-10">Sapa teman-temanmu di sini! 💬</p>
              ) : (
                chatData.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2 rounded-xl ${
                      m.senderId === playerId ? 'bg-rose-500 text-white ml-6' : 'bg-pink-50 text-slate-700 mr-6'
                    }`}
                  >
                    <span className="font-bold block text-[10px] opacity-80">{m.senderName}</span>
                    {m.text}
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-1.5 pt-2 border-t border-pink-100">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tulis pesan..."
                className="flex-1 px-3 py-2 rounded-full bg-slate-100 text-xs focus:outline-none"
              />
              <button type="submit" className="p-2 rounded-full bg-rose-500 text-white">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  };

  // 6) MULTIPLAYER UNO ARENA
  const renderArena = () => {
    const canCallUno = myHand.length <= 2 && myHand.length >= 1 && !myPlayerObj?.calledUno;
    const catchTargetId = gs?.canCatchUnoPlayerId;
    const canCatch = catchTargetId && catchTargetId !== playerId;
    const catchTargetName = players.find((p) => p.id === catchTargetId)?.name;

    const renderOpponentSeat = (opp, positionClass) => {
      if (!opp) return null;
      const isTurn = activeTurnPlayer?.id === opp.id;
      const isOnline = opp.connected && Date.now() - (opp.lastSeen || 0) < 45000;
      const reaction = getRecentReaction(opp.id);

      return (
        <div className={`flex flex-col items-center gap-1 relative ${positionClass}`}>
          {reaction && (
            <div className="absolute -top-8 z-30 text-3xl animate-bounce drop-shadow-md">
              {reaction.emoji}
            </div>
          )}
          <div className="flex items-center gap-2 bg-white/85 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg border border-white">
            <AvatarBadge avatarId={opp.avatar} size="sm" online={isOnline} isTurn={isTurn} />
            <div className="leading-tight">
              <div className="text-xs font-black text-slate-800 max-w-[80px] truncate">{opp.name}</div>
              <div className="text-[10px] font-bold text-rose-500">
                {opp.handCount} Kartu {opp.calledUno && opp.handCount === 1 ? '• UNO!' : ''}
              </div>
            </div>
          </div>
          {/* Miniature Fanned Card Backs */}
          <div className="flex -space-x-5 mt-0.5">
            {[...Array(Math.min(opp.handCount || 0, 5))].map((_, i) => (
              <div key={i} style={{ transform: `rotate(${(i - 2) * 8}deg)` }}>
                <UnoCard faceDown customAssets={customAssets} size="xs" />
              </div>
            ))}
          </div>
        </div>
      );
    };

    const myReaction = getRecentReaction(playerId);

    return (
      <div className="min-h-screen flex flex-col justify-between p-2 sm:p-4 max-w-6xl mx-auto select-none">
        {/* Top HUD */}
        <div className="flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2">
            <button
              onClick={handleLeaveRoom}
              className="px-3 py-1.5 rounded-full bg-white/85 text-slate-700 text-xs font-bold shadow flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Lobby
            </button>
            <span className="px-3 py-1.5 rounded-full bg-purple-900/80 text-white text-xs font-bold shadow">
              ROOM: {activeRoomId}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setChatOpen((o) => !o)}
              className="p-2 rounded-full bg-white/85 text-rose-500 shadow hover:bg-white relative"
              title="Live Chat"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSfxEnabled((s) => !s)}
              className="p-2 rounded-full bg-white/85 text-purple-600 shadow hover:bg-white"
              title="Suara"
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Opponent Top Seat */}
        <div className="flex justify-center pt-1">
          {opponents.length === 1 && renderOpponentSeat(opponents[0], '')}
          {opponents.length >= 2 && renderOpponentSeat(opponents[1], '')}
        </div>

        {/* Middle: Left Opponent + Romantic Oval Table + Right Opponent */}
        <div className="flex items-center justify-between gap-2 my-2 flex-1">
          <div className="hidden sm:flex flex-col justify-center">
            {opponents.length >= 2 && renderOpponentSeat(opponents[0], '')}
          </div>

          {/* Center Oval Sky Garden Table */}
          <div className="flex-1 max-w-xl mx-auto bg-gradient-to-br from-pink-200/80 via-rose-100/85 to-purple-200/80 backdrop-blur-xl rounded-[4rem] sm:rounded-[6rem] p-5 sm:p-8 shadow-2xl border-4 border-white/90 relative flex flex-col items-center justify-center gap-4">
            {/* Turn Banner */}
            <div
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-black shadow-md transition ${
                isMyTurn
                  ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white animate-pulse'
                  : 'bg-white/90 text-purple-800'
              }`}
            >
              {isMyTurn ? '✨ Giliranmu Sekarang! ✨' : `Giliran ${activeTurnPlayer?.name || '...'}`}
            </div>

            {/* Draw Pile + Discard Pile + Direction */}
            <div className="flex items-center justify-center gap-5 sm:gap-8">
              {/* Draw Pile */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="relative">
                  <UnoCard
                    faceDown
                    customAssets={customAssets}
                    size="lg"
                    onClick={isMyTurn && !busyAction && gs?.pendingDrawPlayerId !== playerId ? handleDrawCard : undefined}
                  />
                  <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-black shadow">
                    {gs?.drawPile?.length || 0}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-rose-900">
                  {isMyTurn && gs?.pendingDrawPlayerId !== playerId ? 'Ambil Kartu' : 'Tumpukan'}
                </span>
              </div>

              {/* Direction & Active Color */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-white/90 shadow flex items-center justify-center text-rose-500">
                  {gs?.direction === 1 ? (
                    <RotateCw className="w-5 h-5 animate-spin" style={{ animationDuration: '6s' }} />
                  ) : (
                    <RotateCcw className="w-5 h-5 animate-spin" style={{ animationDuration: '6s' }} />
                  )}
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-black shadow ${
                    COLOR_META[gs?.activeColor]?.pill || 'bg-slate-700 text-white'
                  }`}
                >
                  {COLOR_META[gs?.activeColor]?.name || 'Warna'}
                </span>
              </div>

              {/* Active Discard Pile */}
              <div className="flex flex-col items-center gap-1.5">
                {topCard && <UnoCard card={topCard} customAssets={customAssets} size="lg" />}
                <span className="text-[11px] font-bold text-rose-900">Kartu Aktif</span>
              </div>
            </div>

            {/* Last Action Ticker */}
            <p className="text-xs font-semibold text-purple-900/80 text-center bg-white/60 px-4 py-1 rounded-full max-w-full truncate">
              {gs?.lastActionText || 'Selamat bermain UNO With Love!'}
            </p>
          </div>

          <div className="hidden sm:flex flex-col justify-center">
            {opponents.length >= 3 && renderOpponentSeat(opponents[2], '')}
          </div>
        </div>

        {/* Mobile Opponents Strip (for 3-4 players on small screens) */}
        {opponents.length >= 2 && (
          <div className="flex sm:hidden justify-around gap-2 mb-2">
            {renderOpponentSeat(opponents[0], '')}
            {opponents[2] && renderOpponentSeat(opponents[2], '')}
          </div>
        )}

        {/* Bottom Area: Action Controls + Reactions + Local Player's Fanned Hand */}
        <div className="space-y-2.5 z-20">
          {/* Action Buttons Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isMyTurn && gs?.pendingDrawPlayerId === playerId && (
              <button
                disabled={busyAction}
                onClick={handlePassAfterDraw}
                className="px-5 py-2.5 rounded-full bg-slate-800 text-white text-xs sm:text-sm font-black shadow-lg hover:bg-slate-700"
              >
                Lewati Giliran
              </button>
            )}

            {canCallUno && (
              <button
                onClick={handleCallUno}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white text-sm font-black shadow-xl shadow-rose-400/60 animate-bounce"
              >
                💘 CALL UNO!
              </button>
            )}

            {canCatch && (
              <button
                onClick={handleCatchUno}
                className="px-5 py-2.5 rounded-full bg-amber-400 text-amber-950 text-xs sm:text-sm font-black shadow-xl animate-pulse flex items-center gap-1"
              >
                <AlertCircle className="w-4 h-4" /> Tangkap {catchTargetName}! (+2)
              </button>
            )}

            {/* Quick Reaction Bar */}
            <div className="flex items-center gap-1 bg-white/85 backdrop-blur-md px-2.5 py-1.5 rounded-full shadow border border-white">
              {REACTIONS.map((em) => (
                <button
                  key={em}
                  onClick={() => handleSendReaction(em)}
                  className="text-base sm:text-lg hover:scale-125 transition px-0.5"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Local Player Info & Hand */}
          <div className="relative bg-white/70 backdrop-blur-xl rounded-3xl p-3 sm:p-4 shadow-xl border border-white">
            {myReaction && (
              <div className="absolute -top-9 left-8 text-3xl animate-bounce">{myReaction.emoji}</div>
            )}
            <div className="flex items-center justify-between mb-2 px-1">
              <div className="flex items-center gap-2">
                <AvatarBadge avatarId={profile.avatar} size="sm" online isTurn={isMyTurn} />
                <span className="text-xs sm:text-sm font-black text-slate-800">
                  {profile.name} (Kamu) • {myHand.length} Kartu
                </span>
              </div>
              {myHand.length === 1 && (
                <span className="text-xs font-black text-rose-600 bg-rose-100 px-2.5 py-0.5 rounded-full">
                  1 KARTU TERSISA!
                </span>
              )}
            </div>

            {/* Fanned Scrollable Hand */}
            <div className="flex items-end justify-start sm:justify-center overflow-x-auto pb-2 pt-4 px-2 -space-x-4 sm:-space-x-5">
              {myHand.map((card) => {
                const check = canPlayCard(card, topCard, gs?.activeColor, myHand);
                const restrictedToDrawn =
                  gs?.pendingDrawPlayerId === playerId &&
                  gs?.pendingDrawnCardId &&
                  card.id !== gs.pendingDrawnCardId;
                const isPlayable = isMyTurn && !busyAction && check.valid && !restrictedToDrawn;
                const lockedReason =
                  isMyTurn && card.value === 'wild4' && !check.valid ? check.reason : '';

                return (
                  <div key={card.id} className="shrink-0 hover:z-30 transition-all">
                    <UnoCard
                      card={card}
                      customAssets={customAssets}
                      playable={isPlayable}
                      dimmed={!isPlayable}
                      lockedReason={lockedReason}
                      onClick={() => {
                        if (isPlayable) handlePlayCard(card);
                        else if (lockedReason) showToast(lockedReason, 'error');
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Wild Color Picker Modal */}
        {wildPickerCard && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4 border-2 border-pink-200">
              <h3 className="text-xl font-black text-slate-800">Pilih Warna Berikutnya 🎨</h3>
              <div className="grid grid-cols-2 gap-3">
                {COLORS.map((col) => (
                  <button
                    key={col}
                    onClick={() => handlePlayCard(wildPickerCard, col)}
                    className={`py-4 rounded-2xl bg-gradient-to-br ${COLOR_META[col].bg} text-white font-black shadow-lg hover:scale-105 transition`}
                  >
                    {COLOR_META[col].name}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setWildPickerCard(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* Live Chat Drawer */}
        {chatOpen && (
          <div className="fixed right-3 bottom-20 z-40 w-72 sm:w-80 h-80 bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-pink-200 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 bg-gradient-to-r from-rose-500 to-purple-500 text-white flex items-center justify-between">
              <span className="font-bold text-xs flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4" /> Live Chat
              </span>
              <button onClick={() => setChatOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
              {chatData.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2 rounded-xl ${
                    m.senderId === playerId ? 'bg-rose-500 text-white ml-6' : 'bg-pink-50 text-slate-700 mr-6'
                  }`}
                >
                  <span className="font-bold block text-[10px] opacity-80">{m.senderName}</span>
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="p-2 border-t border-pink-100 flex gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ketik pesan..."
                className="flex-1 px-3 py-1.5 rounded-full bg-slate-100 text-xs focus:outline-none"
              />
              <button type="submit" className="p-2 rounded-full bg-rose-500 text-white">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    );
  };

  // 7) MATCH RESULT PAGE
  const renderResult = () => {
    const winner = players.find((p) => p.id === gs?.winnerId);
    const sorted = [...players].sort((a, b) => (a.handCount || 0) - (b.handCount || 0));

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white/90 backdrop-blur-xl rounded-[2.5rem] p-7 sm:p-9 shadow-2xl border-2 border-pink-200 text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-black">
            <Crown className="w-4 h-4" /> PERTANDINGAN SELESAI
          </div>

          <div className="space-y-2">
            <AvatarBadge avatarId={winner?.avatar || 'av1'} size="xl" isTurn />
            <h2 className="text-3xl font-black bg-gradient-to-r from-rose-500 to-purple-600 bg-clip-text text-transparent">
              {winner?.id === playerId ? 'Kamu Menang! 🎉' : `${winner?.name || 'Pemain'} Menang!`}
            </h2>
            <p className="text-xs text-slate-500">Selamat! Cinta dan keberuntungan berpihak padamu hari ini 💘</p>
          </div>

          <div className="space-y-2 text-left">
            {sorted.map((p, i) => (
              <div
                key={p.id}
                className={`p-3 rounded-2xl flex items-center justify-between ${
                  i === 0 ? 'bg-amber-50 border border-amber-200' : 'bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-black text-sm w-5 text-slate-400">#{i + 1}</span>
                  <AvatarBadge avatarId={p.avatar} size="sm" />
                  <span className="font-bold text-sm text-slate-800">{p.name}</span>
                </div>
                <span className="text-xs font-black text-rose-500">
                  {p.handCount === 0 ? '🏆 Pemenang' : `${p.handCount} Kartu`}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              disabled={busyAction}
              onClick={handleRematch}
              className="flex-1 py-3.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white font-black shadow-lg hover:opacity-95"
            >
              Rematch 🔁
            </button>
            <button
              onClick={handleLeaveRoom}
              className="flex-1 py-3.5 rounded-full bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
            >
              Kembali ke Lobby
            </button>
          </div>
        </div>
      </div>
    );
  };

  // 8) PROFILE & LEADERBOARD
  const renderProfile = () => {
    const winRate = myStats.gamesPlayed
      ? Math.round(((myStats.wins || 0) / myStats.gamesPlayed) * 100)
      : 0;

    return (
      <div className="min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        <button
          onClick={() => setScreen('lobby')}
          className="px-4 py-2 rounded-full bg-white/85 text-slate-700 font-bold text-sm shadow flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Lobby
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* My Profile & Stats */}
          <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-5">
            <div className="flex items-center gap-4">
              <AvatarBadge avatarId={profile.avatar} size="lg" online />
              <div>
                <h3 className="text-xl font-black text-slate-800">{profile.name}</h3>
                <button
                  onClick={() => setScreen('login')}
                  className="text-xs font-bold text-rose-500 hover:underline"
                >
                  Ubah Nama / Avatar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Total Main', val: myStats.gamesPlayed || 0 },
                { label: 'Menang', val: myStats.wins || 0 },
                { label: 'Win Rate', val: `${winRate}%` },
                { label: 'UNO Calls', val: myStats.unoCalls || 0 }
              ].map((s) => (
                <div key={s.label} className="p-3.5 rounded-2xl bg-pink-50/80 border border-pink-100 text-center">
                  <div className="text-2xl font-black text-rose-600">{s.val}</div>
                  <div className="text-xs font-semibold text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Match History */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-purple-500" /> Riwayat Pertandingan Terbaru
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {matchHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada riwayat pertandingan.</p>
                ) : (
                  matchHistory.map((m) => (
                    <div key={m.id} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-700">Room {m.roomCode}</span>
                        <span className="text-slate-400 ml-2">{m.durationSec}d</span>
                      </div>
                      <span className="font-bold text-rose-500">🏆 {m.winnerName}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Leaderboard */}
          <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-4">
            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" /> Leaderboard Pemain
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada data leaderboard.</p>
              ) : (
                leaderboard.slice(0, 15).map((p, idx) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-2xl flex items-center justify-between ${
                      p.id === playerId ? 'bg-rose-50 border border-rose-200' : 'bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-black text-sm w-6 text-slate-400">#{idx + 1}</span>
                      <AvatarBadge avatarId={p.avatar} size="sm" />
                      <div>
                        <div className="font-bold text-sm text-slate-800">{p.name}</div>
                        <div className="text-[10px] text-slate-500">{p.gamesPlayed || 0} pertandingan</div>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black">
                      {p.wins || 0} Menang
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // 9) SETTINGS
  const renderSettings = () => (
    <div className="min-h-screen max-w-xl mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <button
        onClick={() => setScreen('lobby')}
        className="self-start px-4 py-2 rounded-full bg-white/85 text-slate-700 font-bold text-sm shadow flex items-center gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali ke Lobby
      </button>

      <div className="bg-white/85 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white space-y-6">
        <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-rose-500" /> Pengaturan Permainan
        </h2>

        {/* SFX */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-slate-700 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-rose-500" /> Efek Suara Kartu
            </span>
            <button
              onClick={() => setSfxEnabled((v) => !v)}
              className={`px-4 py-1 rounded-full text-xs font-bold ${
                sfxEnabled ? 'bg-rose-500 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {sfxEnabled ? 'Aktif' : 'Mati'}
            </button>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={sfxVolume}
            onChange={(e) => setSfxVolume(Number(e.target.value))}
            className="w-full accent-rose-500"
          />
        </div>

        {/* BGM */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-slate-700 flex items-center gap-2">
              <Music className="w-4 h-4 text-purple-500" /> Musik Latar Romantis
            </span>
            <button
              onClick={() => setBgmEnabled((v) => !v)}
              className={`px-4 py-1 rounded-full text-xs font-bold ${
                bgmEnabled ? 'bg-purple-500 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {bgmEnabled ? 'Aktif' : 'Mati'}
            </button>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={bgmVolume}
            onChange={(e) => setBgmVolume(Number(e.target.value))}
            className="w-full accent-purple-500"
          />
        </div>

        {/* Animations */}
        <div className="flex items-center justify-between pt-2 border-t border-pink-100">
          <span className="font-bold text-sm text-slate-700 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-500" /> Animasi &amp; Partikel Hati
          </span>
          <button
            onClick={() => setAnimationsEnabled((v) => !v)}
            className={`px-4 py-1 rounded-full text-xs font-bold ${
              animationsEnabled ? 'bg-pink-500 text-white' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {animationsEnabled ? 'Aktif' : 'Mati'}
          </button>
        </div>

        {/* PDF Importer Shortcut */}
        <div className="pt-4 border-t border-pink-100 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold text-sm text-slate-800">Aset Kartu PDF Asli</h4>
              <p className="text-xs text-slate-500">
                {customCardCount > 0 ? `Terpasang ${customCardCount}/108 kartu` : 'Menggunakan template bawaan'}
              </p>
            </div>
            <button
              onClick={() => setImporterOpen(true)}
              className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-bold shadow hover:bg-rose-600"
            >
              Buka Importer
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // 9. ROOT RENDER
  // ============================================================================
  const renderCurrentScreen = () => {
    switch (screen) {
      case 'login': return renderLogin();
      case 'lobby': return renderLobby();
      case 'create_join': return renderCreateJoin();
      case 'waiting': return renderWaitingRoom();
      case 'arena': return renderArena();
      case 'result': return renderResult();
      case 'profile': return renderProfile();
      case 'settings': return renderSettings();
      case 'landing':
      default:
        return renderLanding();
    }
  };

  return (
    <div className="min-h-screen font-sans text-slate-800 relative">
      <RomanticBackdrop animationsEnabled={animationsEnabled} />
      {renderCurrentScreen()}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full shadow-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-rose-500 to-purple-600 animate-bounce">
          {toast.message}
        </div>
      )}

      {/* PDF Card Importer Modal */}
      <PdfCardImporterModal
        isOpen={importerOpen}
        onClose={() => setImporterOpen(false)}
        customAssets={customAssets}
        onSaveAssets={setCustomAssets}
        onToast={showToast}
      />
    </div>
  );
}
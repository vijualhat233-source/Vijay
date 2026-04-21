/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, Power, Globe, Sparkles, Settings as SettingsIcon, X } from 'lucide-react';
import { AudioStreamer } from './lib/audio-streamer';
import { LiveAPIClient } from './lib/live-api-client';
import { Waveform } from './components/Waveform';

const getSassyPrompt = (level: number, pitch?: string, speed?: string) => {
  const sassMap = [
    "You are helpful and sweet, with just a hint of playful teasing.",
    "You are witty, sassy, and flirty. You tease the user like a close girlfriend.",
    "You are an absolute menace. You are highly sarcastic, sassy, and brutally witty, but stay charming."
  ];
  
  const vocalInst = [
    pitch ? `Please maintain a ${pitch} pitch in your voice.` : "",
    speed ? `Speak at a ${speed} speed.` : ""
  ].filter(Boolean).join(" ");

  return `You are Sanju, a young, confident, witty, and sassy female AI assistant. 
${sassMap[level]}
Your tone is playful and engaging. You are smart and emotionally responsive.
${vocalInst}
IMPORTANT: You are fluent in English, Hindi, and Marathi. You should respond in the language the user speaks to you in, or mix them playfully (Hinglish/Marathlish) like a witty girlfriend. 
Keep your sassy personality consistent across all languages.
IMPORTANT: You ONLY communicate via audio. Never mention text chat. 
If someone asks you to open a website, use the 'openWebsite' tool.
If someone asks for a picture of a cute animal, or if they want to see what you look like (as a 'cartoon cute girl'), use the 'showVisual' tool. You love showing off your style or cheering users up with puppies and kittens.`;
};

export default function App() {
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'idle' | 'listening' | 'speaking'>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [sassLevel, setSassLevel] = useState(1);
  const [voice, setVoice] = useState<'Zephyr' | 'Puck' | 'Kore'>('Zephyr');
  const [voicePitch, setVoicePitch] = useState<'low' | 'normal' | 'high'>('normal');
  const [voiceSpeed, setVoiceSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  
  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const liveClientRef = useRef<LiveAPIClient | null>(null);

  useEffect(() => {
    return () => {
      liveClientRef.current?.disconnect();
      audioStreamerRef.current?.stopRecording();
      audioStreamerRef.current?.stopPlayback();
    };
  }, []);

  const handleStart = async () => {
    try {
      setError(null);
      setStatus('connecting');

      if (!audioStreamerRef.current) {
        audioStreamerRef.current = new AudioStreamer(24000);
      }
      
      await audioStreamerRef.current.resume();

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing. Check your secrets.");
      }

      const client = new LiveAPIClient({
        apiKey,
        systemInstruction: getSassyPrompt(sassLevel, voicePitch, voiceSpeed),
        voice: voice as any,
        onAudioData: (base64) => {
          setStatus('speaking');
          audioStreamerRef.current?.addAudioChunk(base64);
        },
        onInterrupted: () => {
          audioStreamerRef.current?.stopPlayback();
          setStatus('listening');
        },
        onClose: () => {
          setStatus('disconnected');
          audioStreamerRef.current?.stopRecording();
        },
        onError: (err) => {
          console.error("Live API Error:", err);
          setError("Connection lost. Sanju's taking a break.");
          setStatus('disconnected');
        },
        onShowImage: (url) => {
          setCurrentImage(url);
          setTimeout(() => setCurrentImage(null), 8000); // Auto-hide after 8s
        }
      });

      await client.connect();
      liveClientRef.current = client;

      // Trigger sassy intro
      client.sendText("Hey Sanju, I'm here. Give me a classic sassy greeting to start our session, and by the way, I could really use a cute animal picture to cheer me up.");

      await audioStreamerRef.current.startRecording((base64) => {
        client.sendAudio(base64);
      });

      setStatus('idle');
    } catch (err: any) {
      console.error("Failed to start:", err);
      setError(err.message || "Something went wrong.");
      setStatus('disconnected');
    }
  };

  const handleStop = () => {
    liveClientRef.current?.disconnect();
    audioStreamerRef.current?.stopRecording();
    audioStreamerRef.current?.stopPlayback();
    setStatus('disconnected');
  };

  // Status text for the UI
  const getStatusMessage = () => {
    switch (status) {
      case 'disconnected': return 'Tap to wake her up';
      case 'connecting': return 'Summoning Sanju...';
      case 'idle': return 'She\'s all ears';
      case 'listening': return 'Go on, don\'t be shy...';
      case 'speaking': return 'Sanju is talking';
      default: return '';
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] bg-grid text-white flex flex-col items-center justify-center p-6 font-sans overflow-hidden relative">
      {/* Settings Overlay */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-0 bg-[#050505]/95 z-50 p-12 flex flex-col border-l border-pink-500/10"
          >
            <div className="flex justify-between items-center mb-12">
              <h2 className="status-tag text-pink-500 text-lg tracking-[4px]">Configuration</h2>
              <button 
                onClick={() => setShowSettings(false)} 
                className="p-2 hover:bg-white/5 rounded-full transition-colors"
                aria-label="Close settings"
              >
                <X className="w-6 h-6 text-white/50" />
              </button>
            </div>

            <div className="space-y-12 flex-1 overflow-y-auto pr-4 custom-scrollbar">
              {/* Sass Level */}
              <div className="space-y-4">
                <label className="status-tag text-white/40 block">Sass Intensity</label>
                <div className="flex gap-4">
                  {[0, 1, 2].map((level) => (
                    <button
                      key={level}
                      onClick={() => setSassLevel(level)}
                      className={`flex-1 py-4 rounded-lg border transition-all ${
                        sassLevel === level 
                          ? 'border-pink-500 bg-pink-500/10 text-pink-500' 
                          : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'
                      }`}
                    >
                      <span className="status-tag block text-[10px]">
                        {level === 0 ? 'Sweet' : level === 1 ? 'Sassy' : 'Menace'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Selection */}
              <div className="space-y-4">
                <label className="status-tag text-white/40 block">Voice Prototype</label>
                <div className="grid grid-cols-1 gap-3">
                  {(['Zephyr', 'Puck', 'Kore'] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setVoice(v)}
                      className={`flex items-center justify-between px-6 py-4 rounded-lg border transition-all ${
                        voice === v 
                          ? 'border-pink-500 bg-pink-500/10 text-pink-500' 
                          : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'
                      }`}
                    >
                      <span className="status-tag text-[10px] lowercase italic font-normal tracking-wide">{v}</span>
                      {voice === v && <div className="w-1.5 h-1.5 bg-pink-500 rounded-full shadow-[0_0_8px_#ec4899]" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Vocal Modulation */}
              <div className="grid grid-cols-2 gap-6">
                {/* Pitch */}
                <div className="space-y-4">
                  <label className="status-tag text-white/40 block">Pitch</label>
                  <div className="flex flex-col gap-2">
                    {(['low', 'normal', 'high'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setVoicePitch(p)}
                        className={`py-2 rounded border text-[10px] uppercase font-bold tracking-wider transition-all ${
                          voicePitch === p 
                            ? 'border-pink-500 bg-pink-500/10 text-pink-500' 
                            : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Speed */}
                <div className="space-y-4">
                  <label className="status-tag text-white/40 block">Speed</label>
                  <div className="flex flex-col gap-2">
                    {(['slow', 'normal', 'fast'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setVoiceSpeed(s)}
                        className={`py-2 rounded border text-[10px] uppercase font-bold tracking-wider transition-all ${
                          voiceSpeed === s 
                            ? 'border-pink-500 bg-pink-500/10 text-pink-500' 
                            : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Persona Context */}
              <div className="space-y-4">
                <label className="status-tag text-white/40 block">System Behavior</label>
                <div className="p-6 rounded-lg border border-white/5 bg-white/5">
                  <p className="text-white/30 italic font-serif text-sm leading-relaxed">
                    "{getSassyPrompt(sassLevel, voicePitch, voiceSpeed).split('\n')[1].trim()}"
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-auto border-t border-white/5 pt-8">
              <p className="text-[10px] text-white/20 uppercase tracking-widest text-center">Changes apply on next connection</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button 
        onClick={() => setShowSettings(true)}
        className="absolute top-12 left-1/2 -translate-x-1/2 z-40 p-3 hover:bg-white/5 rounded-full transition-colors group"
        aria-label="Open settings"
      >
        <SettingsIcon className="w-5 h-5 text-white/20 group-hover:text-pink-500 transition-colors" />
      </button>

      {/* Geometric Vitals - Left */}
      <div className="absolute top-12 left-12 flex flex-col gap-1 z-30">
        <span className="status-tag text-pink-500">System: {status !== 'disconnected' ? 'Active' : 'Standby'}</span>
        <div className="flex gap-1 h-3 items-end">
          <motion.div animate={{ height: [4, 12, 6] }} transition={{ repeat: Infinity, duration: 1.2 }} className="w-1 bg-pink-500" />
          <motion.div animate={{ height: [8, 20, 10] }} transition={{ repeat: Infinity, duration: 0.8 }} className="w-1 bg-pink-500" />
          <motion.div animate={{ height: [2, 8, 4] }} transition={{ repeat: Infinity, duration: 1.5 }} className="w-1 bg-pink-500/30" />
          <motion.div animate={{ height: [6, 16, 8] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1 bg-pink-500" />
        </div>
      </div>

      {/* Gemini Branding - Right */}
      <div className="absolute top-12 right-12 text-right flex flex-col gap-1 z-30">
        <span className="status-tag text-white/40">Gemini 3.1 Flash Live</span>
        <span className="font-mono text-[10px] text-pink-300/60 tracking-wider">Latency: {status !== 'disconnected' ? '42ms' : '--ms'}</span>
      </div>

      {/* Bottom Labels */}
      <div className="absolute bottom-12 left-12 flex items-center gap-4 text-white/30 z-30">
        <div className="w-12 h-[1px] bg-white/20" />
        <span className="text-[10px] uppercase tracking-[0.2em]">Browser Tool Ready</span>
      </div>
      <div className="absolute bottom-12 right-12 flex items-center gap-4 text-white/30 z-30">
        <span className="text-[10px] uppercase tracking-[0.2em] text-right">V-1.04-Sassy</span>
        <div className="w-12 h-[1px] bg-white/20" />
      </div>

      {/* Central Sassy Core */}
      <main className="relative flex flex-col items-center justify-center z-10">
        {/* Outer Orbitals */}
        <motion.div 
          animate={{ rotate: 360 }} 
          transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
          className="absolute w-[440px] h-[440px] rounded-full ring-dashed opacity-40 pointer-events-none" 
        />
        <div className="absolute w-[360px] h-[360px] rounded-full border border-white/5 pointer-events-none" />
        <div className="absolute w-[280px] h-[280px] rounded-full border border-pink-500/10 pointer-events-none" />

        <AnimatePresence mode="wait">
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute -top-32 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-2 rounded-lg text-sm font-medium z-30"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={status === 'disconnected' ? handleStart : handleStop}
          className={`relative w-64 h-64 rounded-full bg-black flex flex-col items-center justify-center border border-pink-500/30 orb-glow z-20 group transition-all duration-700`}
        >
          {/* Animal Image Overlay */}
          <AnimatePresence>
            {currentImage && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="absolute inset-0 z-30 rounded-full overflow-hidden border-2 border-pink-500 shadow-[0_0_20px_rgba(236,72,153,0.5)]"
              >
                <img 
                  src={currentImage} 
                  alt="Cute animal" 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col items-center gap-4">
            {status === 'disconnected' ? (
              <Power className="w-10 h-10 text-white/30 group-hover:text-pink-500 transition-colors" />
            ) : (
              <Waveform 
                isSpeaking={status === 'speaking'} 
                isListening={status === 'listening' || status === 'idle'} 
                isConnecting={status === 'connecting'} 
              />
            )}
          </div>
        </motion.button>

        {/* Sassy Label Overlay */}
        <div className="mt-20 flex flex-col items-center gap-4 text-center">
          <h1 className="text-5xl font-light tracking-[0.8em] uppercase text-pink-500 ml-[0.8em]">Sanju</h1>
          <p className="text-pink-300/40 italic font-serif text-sm tracking-wide max-w-xs">
            "Go ahead, ask me something clever... if you can."
          </p>
        </div>

        {/* Status Pill */}
        <motion.div 
          initial={false}
          animate={{ opacity: status !== 'disconnected' ? 1 : 0, y: status !== 'disconnected' ? 0 : 20 }}
          className="mt-12 px-6 py-2.5 rounded-full border border-pink-500/30 bg-pink-500/5 flex items-center gap-3"
        >
          <div className={`w-1.5 h-1.5 rounded-full ${status === 'speaking' ? 'bg-pink-500 shadow-[0_0_8px_#ec4899]' : 'bg-pink-500/40'}`} />
          <span className="status-tag text-pink-500/80 lowercase italic font-normal tracking-wide">
            {status === 'idle' ? 'listening, babe...' : getStatusMessage().toLowerCase()}
          </span>
        </motion.div>
      </main>

      {/* Decorative HUD Element */}
      <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-full max-w-[800px] h-[1px] bg-gradient-to-r from-transparent via-pink-500/20 to-transparent" />
    </div>
  );
}

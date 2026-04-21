/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from "motion/react";

interface WaveformProps {
  isSpeaking: boolean;
  isListening: boolean;
  isConnecting: boolean;
}

export function Waveform({ isSpeaking, isListening, isConnecting }: WaveformProps) {
  const barCount = 10;
  
  if (isConnecting) {
    return (
      <div className="flex items-center justify-center gap-2 h-8">
        {[...Array(3)].map((_, i) => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-pink-500"
            animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-1.5 h-24">
      {[...Array(barCount)].map((_, i) => (
        <motion.div
          key={i}
          className={`w-1 rounded-full ${
            isSpeaking ? 'bg-pink-500' : 
            isListening ? 'bg-pink-400/40' : 
            'bg-pink-500/20'
          }`}
          animate={{
            height: (isSpeaking || isListening) 
              ? [
                  `${20 + Math.random() * 20}%`, 
                  `${60 + Math.random() * 40}%`, 
                  `${20 + Math.random() * 20}%`
                ] 
              : "15%"
          }}
          transition={{
            duration: 0.4 + Math.random() * 0.4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

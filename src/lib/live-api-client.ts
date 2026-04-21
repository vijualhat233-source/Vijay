/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Modality, Type } from "@google/genai";

export interface LiveSessionConfig {
  apiKey: string;
  model?: string;
  systemInstruction?: string;
  voice?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  onAudioData?: (base64: string) => void;
  onInterrupted?: () => void;
  onClose?: () => void;
  onError?: (error: any) => void;
  onTranscription?: (text: string, role: 'user' | 'model') => void;
  onShowImage?: (url: string) => void;
}

export class LiveAPIClient {
  private ai: GoogleGenAI;
  private session: any | null = null;
  private config: LiveSessionConfig;

  constructor(config: LiveSessionConfig) {
    this.ai = new GoogleGenAI({ apiKey: config.apiKey });
    this.config = config;
  }

  async connect() {
    const sessionPromise = this.ai.live.connect({
      model: this.config.model || "gemini-3.1-flash-live-preview",
      callbacks: {
        onopen: () => {
          console.log("Live session connected");
        },
        onmessage: async (message: any) => {
          // Handle Audio
          const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            this.config.onAudioData?.(base64Audio);
          }

          // Handle Interruption
          if (message.serverContent?.interrupted) {
            this.config.onInterrupted?.();
          }

          // Handle Transcription
          if (message.serverContent?.modelTurn?.parts?.[0]?.text) {
             this.config.onTranscription?.(message.serverContent.modelTurn.parts[0].text, 'model');
          }

          // Handle Tool Calls
          const toolCall = message.toolCall;
          if (toolCall) {
            for (const call of toolCall.functionCalls) {
              if (call.name === 'openWebsite') {
                window.open(call.args.url, '_blank');
                const sessionReady = await this.session;
                sessionReady.sendToolResponse({
                  functionResponses: [{
                    name: 'openWebsite',
                    id: call.id,
                    response: { success: true, message: `Opened website ${call.args.url}` }
                  }]
                });
              } else if (call.name === 'showVisual') {
                const category = call.args.category || 'animal';
                const imageUrl = `https://picsum.photos/seed/${category}/400/400`;
                this.config.onShowImage?.(imageUrl);
                const sessionReady = await this.session;
                sessionReady.sendToolResponse({
                  functionResponses: [{
                    name: 'showVisual',
                    id: call.id,
                    response: { success: true, message: `Showing a ${category} visual` }
                  }]
                });
              }
            }
          }
        },
        onclose: () => {
          this.config.onClose?.();
        },
        onerror: (error: any) => {
          this.config.onError?.(error);
        }
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: this.config.voice || "Zephyr" } },
        },
        systemInstruction: this.config.systemInstruction,
        tools: [{
          functionDeclarations: [{
            name: "openWebsite",
            description: "Open a website in a new tab.",
            parameters: {
              type: Type.OBJECT,
              properties: {
                url: {
                  type: Type.STRING,
                  description: "The full URL starting with http or https"
                }
              },
              required: ["url"]
            }
          },
          {
            name: "showVisual",
            description: "Display a visual representation (animal or current persona) in the UI.",
            parameters: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: "The type of visual to show (e.g. puppy, kitten, panda, 'cartoon girl' for Sanju)"
                }
              },
              required: ["category"]
            }
          }]
        }]
      }
    });

    this.session = sessionPromise;
    return sessionPromise;
  }

  async sendAudio(base64Data: string) {
    if (!this.session) return;
    const session = await this.session;
    session.sendRealtimeInput({
      audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
    });
  }

  async sendText(text: string) {
    if (!this.session) return;
    const session = await this.session;
    session.sendRealtimeInput({
      text: text
    });
  }

  async disconnect() {
    if (this.session) {
      const session = await this.session;
      session.close();
      this.session = null;
    }
  }
}

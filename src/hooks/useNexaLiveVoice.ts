"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleGenAI, Modality } from "@google/genai";
import { buildNexaSystemInstruction } from "@/lib/nexa-persona";
import type { NexaLanguage } from "@/types/nexa";

interface UseNexaLiveVoiceOptions {
  visitorName: string | null;
  language: NexaLanguage;
  onTranscriptTurn?: (role: "user" | "nexa", text: string) => void;
}

function floatTo16BitPCM(input: Float32Array): Uint8Array {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    output[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return new Uint8Array(output.buffer);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    );
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function useNexaLiveVoice({
  visitorName,
  language,
  onTranscriptTurn,
}: UseNexaLiveVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);

  const sessionRef = useRef<Awaited<
    ReturnType<GoogleGenAI["live"]["connect"]>
  > | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextPlayTimeRef = useRef(0);
  const mutedRef = useRef(false);
  const activeRef = useRef(false);

  const userTranscriptBufRef = useRef("");
  const nexaTranscriptBufRef = useRef("");
  const onTranscriptTurnRef = useRef(onTranscriptTurn);

  useEffect(() => {
    onTranscriptTurnRef.current = onTranscriptTurn;
  }, [onTranscriptTurn]);

  const flushTranscripts = useCallback(() => {
    const userText = userTranscriptBufRef.current.trim();
    if (userText) {
      onTranscriptTurnRef.current?.("user", userText);
      userTranscriptBufRef.current = "";
    }
    const nexaText = nexaTranscriptBufRef.current.trim();
    if (nexaText) {
      onTranscriptTurnRef.current?.("nexa", nexaText);
      nexaTranscriptBufRef.current = "";
    }
  }, []);

  const stopPlayback = useCallback(() => {
    const context = outputContextRef.current;
    if (context) {
      void context.close().catch(() => {});
      outputContextRef.current = null;
    }
    nextPlayTimeRef.current = 0;
    setIsSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    activeRef.current = false;
    flushTranscripts();

    try {
      sessionRef.current?.sendRealtimeInput({ audioStreamEnd: true });
    } catch {}
    try {
      sessionRef.current?.close();
    } catch {}
    sessionRef.current = null;

    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();
    processorRef.current = null;
    sourceRef.current = null;

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    void inputContextRef.current?.close().catch(() => {});
    inputContextRef.current = null;

    stopPlayback();
    setIsListening(false);
    setAudioLevel(0);
  }, [flushTranscripts, stopPlayback]);

  const startListening = useCallback(async () => {
    if (activeRef.current) return false;

    setVoiceError("");
    setIsListening(true);

    try {
      const response = await fetch("/api/live-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorName, language }),
      });

      const tokenData = (await response.json()) as {
        demoFallback?: boolean;
        token?: string;
        model?: string;
        error?: string;
      };

      if (tokenData.demoFallback) {
        setIsListening(false);
        return false;
      }

      if (!response.ok || !tokenData.token || !tokenData.model) {
        throw new Error(tokenData.error || "Couldn't connect to NEXA Live Voice.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const ai = new GoogleGenAI({
        apiKey: tokenData.token,
        httpOptions: { apiVersion: "v1alpha" },
      });

      const session = await ai.live.connect({
        model: tokenData.model,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: {
            parts: [
              {
                text: buildNexaSystemInstruction({ visitorName, language }),
              },
            ],
          },
          sessionResumption: {},
        },
        callbacks: {
          onmessage: (message) => {
            const content = message.serverContent;

            if (content?.interrupted) {
              stopPlayback();
            }

            if (content?.inputTranscription?.text) {
              userTranscriptBufRef.current += content.inputTranscription.text;
            }
            if (content?.outputTranscription?.text) {
              if (userTranscriptBufRef.current.trim()) {
                onTranscriptTurnRef.current?.(
                  "user",
                  userTranscriptBufRef.current.trim()
                );
                userTranscriptBufRef.current = "";
              }
              nexaTranscriptBufRef.current += content.outputTranscription.text;
            }
            if (content?.turnComplete) {
              flushTranscripts();
            }

            if (mutedRef.current) return;

            const parts = content?.modelTurn?.parts ?? [];
            for (const part of parts) {
              const encoded = part.inlineData?.data;
              if (!encoded) continue;

              const bytes = base64ToBytes(encoded);
              const samples = new Int16Array(
                bytes.buffer,
                bytes.byteOffset,
                Math.floor(bytes.byteLength / 2)
              );

              const audio = new Float32Array(samples.length);
              for (let i = 0; i < samples.length; i += 1) {
                audio[i] = samples[i] / 32768;
              }

              let context = outputContextRef.current;
              if (!context || context.state === "closed") {
                context = new AudioContext({ sampleRate: 24000 });
                outputContextRef.current = context;
                nextPlayTimeRef.current = context.currentTime;
              }

              const buffer = context.createBuffer(1, audio.length, 24000);
              buffer.copyToChannel(audio, 0);

              const source = context.createBufferSource();
              source.buffer = buffer;
              source.connect(context.destination);

              const startAt = Math.max(
                context.currentTime,
                nextPlayTimeRef.current
              );
              source.start(startAt);
              nextPlayTimeRef.current = startAt + buffer.duration;

              setIsSpeaking(true);
              source.onended = () => {
                if (
                  outputContextRef.current === context &&
                  context.currentTime >= nextPlayTimeRef.current - 0.05
                ) {
                  setIsSpeaking(false);
                }
              };
            }
          },
          onerror: (event) => {
            console.error("NEXA Live:", event);
            setVoiceError("Voice connection interrupted. Please reconnect.");
          },
          onclose: () => {
            if (activeRef.current) {
              setVoiceError("Voice connection closed. Tap the mic to reconnect.");
              stopListening();
            }
          },
        },
      });

      if (streamRef.current !== stream) {
        session.close();
        return false;
      }

      sessionRef.current = session;
      activeRef.current = true;

      const inputContext = new AudioContext({ sampleRate: 16000 });
      inputContextRef.current = inputContext;
      await inputContext.resume();

      const microphone = inputContext.createMediaStreamSource(stream);
      const processor = inputContext.createScriptProcessor(4096, 1, 1);

      sourceRef.current = microphone;
      processorRef.current = processor;

      processor.onaudioprocess = (event) => {
        if (!activeRef.current || mutedRef.current) return;

        const input = event.inputBuffer.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < input.length; i += 1) {
          peak = Math.max(peak, Math.abs(input[i]));
        }
        setAudioLevel(peak);

        const pcm = floatTo16BitPCM(input);
        session.sendRealtimeInput({
          audio: {
            data: bytesToBase64(pcm),
            mimeType: "audio/pcm;rate=16000",
          },
        });
      };

      microphone.connect(processor);
      processor.connect(inputContext.destination);
      setIsListening(true);
      return true;
    } catch (error) {
      console.error("NEXA voice setup:", error);
      setVoiceError(
        error instanceof Error
          ? error.message
          : "Couldn't start voice chat. Check microphone permission."
      );
      stopListening();
      return true;
    }
  }, [flushTranscripts, language, stopListening, stopPlayback, visitorName]);

  const toggleListening = useCallback(async () => {
    if (activeRef.current) {
      stopListening();
      return true;
    }
    return startListening();
  }, [startListening, stopListening]);

  const setMuted = useCallback(
    (value: boolean) => {
      mutedRef.current = value;
      setIsMuted(value);
      if (value) {
        stopPlayback();
        try {
          sessionRef.current?.sendRealtimeInput({ audioStreamEnd: true });
        } catch {}
      }
    },
    [stopPlayback]
  );

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    isListening,
    isSpeaking,
    isMuted,
    setIsMuted: setMuted,
    audioLevel,
    voiceError,
    startListening,
    stopListening,
    toggleListening,
    stopSpeaking: stopPlayback,
  };
}

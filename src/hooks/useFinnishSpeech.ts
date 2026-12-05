import { useCallback, useEffect, useRef, useState } from "react";

export type FinnishSpeechRate = 1 | 0.75;

function selectFinnishVoice(
  synth: SpeechSynthesis
): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices || voices.length === 0) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === "fi-fi");
  if (exact) return exact;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith("fi")) ?? null
  );
}

export function useFinnishSpeech() {
  const [isSupported, setIsSupported] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<FinnishSpeechRate>(1);
  const activeKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.speechSynthesis === "undefined" ||
      typeof window.SpeechSynthesisUtterance === "undefined"
    ) {
      setIsSupported(false);
      return;
    }

    setIsSupported(true);
    const synth = window.speechSynthesis;
    // Warm up voices list asynchronously where browsers emit voiceschanged
    const handleVoicesChanged = () => {
      selectFinnishVoice(synth);
    };
    synth.getVoices();
    synth.addEventListener?.("voiceschanged", handleVoicesChanged);

    return () => {
      synth.removeEventListener?.("voiceschanged", handleVoicesChanged);
      try {
        synth.cancel();
      } catch {
        // Ignore cleanup errors in headless browsers
      }
      activeKeyRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    if (
      typeof window === "undefined" ||
      typeof window.speechSynthesis === "undefined"
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel errors
    }
    activeKeyRef.current = null;
    setSpeakingKey(null);
  }, []);

  const toggleSpeak = useCallback(
    (key: string, text: string, overrideRate?: FinnishSpeechRate) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      if (
        typeof window === "undefined" ||
        typeof window.speechSynthesis === "undefined" ||
        typeof window.SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }

      if (activeKeyRef.current === key && overrideRate === undefined) {
        stop();
        return;
      }

      const synth = window.speechSynthesis;
      try {
        synth.cancel();
      } catch {
        // Ignore cancel failures
      }

      const utterance = new window.SpeechSynthesisUtterance(cleaned);
      utterance.lang = "fi-FI";
      utterance.rate = overrideRate ?? speechRate;
      const fiVoice = selectFinnishVoice(synth);
      if (fiVoice) {
        utterance.voice = fiVoice;
      }

      activeKeyRef.current = key;
      setSpeakingKey(key);

      const clearIfCurrent = () => {
        if (activeKeyRef.current === key) {
          activeKeyRef.current = null;
          setSpeakingKey(null);
        }
      };

      utterance.onend = clearIfCurrent;
      utterance.onerror = clearIfCurrent;

      try {
        synth.speak(utterance);
      } catch {
        clearIfCurrent();
      }
    },
    [speechRate, stop]
  );

  const toggleSpeechRate = useCallback(() => {
    setSpeechRate((prev) => (prev === 1 ? 0.75 : 1));
  }, []);

  return {
    isSupported,
    speakingKey,
    speechRate,
    setSpeechRate,
    toggleSpeechRate,
    toggleSpeak,
    stop,
  };
}

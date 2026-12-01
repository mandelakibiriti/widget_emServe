import { useState, useEffect } from 'react';

export function useStreamingText(
protocols: string[],
typingSpeed = 20,
isActive = true)
{
  const [streamedIndices, setStreamedIndices] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentText, setCurrentText] = useState('');

  useEffect(() => {
    if (!isActive || currentIndex >= protocols.length) return;

    const targetText = protocols[currentIndex];
    let charIndex = 0;

    const interval = setInterval(() => {
      if (charIndex < targetText.length) {
        setCurrentText(targetText.slice(0, charIndex + 1));
        charIndex++;
      } else {
        clearInterval(interval);
        setStreamedIndices((prev) => [...prev, currentIndex]);
        setCurrentIndex((prev) => prev + 1);
        setCurrentText('');
      }
    }, typingSpeed);

    return () => clearInterval(interval);
  }, [currentIndex, protocols, typingSpeed, isActive]);

  return {
    streamedProtocols: streamedIndices.map((i) => protocols[i]),
    currentlyStreaming: currentText,
    isDone: currentIndex >= protocols.length
  };
}
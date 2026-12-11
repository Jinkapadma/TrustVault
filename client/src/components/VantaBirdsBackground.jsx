import React, { useRef } from 'react';
import useVantaBirds from '../hooks/useVantaBirds';

/**
 * Renders the Vanta.js Birds WebGL layer behind the TrustVault homepage hero.
 * Stays non-interactive (pointer-events-none) behind hero content and falls back
 * seamlessly to TrustVault's static gradient and WaveBackground if WebGL or CDN
 * loading fails or reduced motion is preferred.
 */
export default function VantaBirdsBackground({ className = '' }) {
  const containerRef = useRef(null);
  const { isReady } = useVantaBirds(containerRef);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-vanta-birds={isReady ? 'active' : 'fallback'}
      className={`pointer-events-none fixed inset-0 z-0 w-full h-full overflow-hidden transition-opacity duration-700 ${
        isReady ? 'opacity-85' : 'opacity-0'
      } ${className}`}
    />
  );
}

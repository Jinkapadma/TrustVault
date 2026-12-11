import { useCallback, useEffect, useRef, useState } from 'react';

export const THREE_CDN_URL =
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js';
export const VANTA_BIRDS_CDN_URL =
  'https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.birds.min.js';

const scriptPromises = new Map();
let vantaBundlePromise = null;

function isWebGLSupported() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function loadScriptOnce(src, key, isReady) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Document unavailable'));
  }
  if (isReady()) {
    return Promise.resolve();
  }
  if (scriptPromises.has(key)) {
    return scriptPromises.get(key);
  }

  const promise = new Promise((resolve, reject) => {
    const existing =
      document.querySelector(`script[data-vanta-script="${key}"]`) ||
      document.querySelector(`script[src="${src}"]`);

    const finishSuccess = () => {
      if (isReady()) {
        resolve();
      } else {
        scriptPromises.delete(key);
        reject(new Error(`Loaded script ${key} without exposing global API`));
      }
    };

    const finishError = () => {
      scriptPromises.delete(key);
      reject(new Error(`Failed to load script: ${src}`));
    };

    if (existing) {
      if (existing.dataset.loaded === 'true' || isReady()) {
        finishSuccess();
        return;
      }
      existing.addEventListener('load', finishSuccess, { once: true });
      existing.addEventListener('error', finishError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.vantaScript = key;

    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true';
        finishSuccess();
      },
      { once: true }
    );
    script.addEventListener('error', finishError, { once: true });

    document.head.appendChild(script);
  });

  scriptPromises.set(key, promise);
  return promise;
}

function ensureVantaBirdsLoaded() {
  if (typeof window !== 'undefined' && window.THREE && window.VANTA?.BIRDS) {
    return Promise.resolve();
  }
  if (vantaBundlePromise) {
    return vantaBundlePromise;
  }

  // Three.js r134 must finish executing before Vanta Birds initializes
  vantaBundlePromise = loadScriptOnce(
    THREE_CDN_URL,
    'three-r134',
    () => Boolean(window.THREE)
  )
    .then(() =>
      loadScriptOnce(
        VANTA_BIRDS_CDN_URL,
        'vanta-birds',
        () => Boolean(window.VANTA && typeof window.VANTA.BIRDS === 'function')
      )
    )
    .catch((err) => {
      vantaBundlePromise = null;
      throw err;
    });

  return vantaBundlePromise;
}

/**
 * Safely manages the lifecycle of a Vanta.js Birds background inside a DOM ref.
 * Handles sequential CDN script loading, React StrictMode double-mounts,
 * reduced-motion preferences, responsive resizing, and static WebGL fallback.
 */
export default function useVantaBirds(containerRef) {
  const effectRef = useRef(null);
  const [status, setStatus] = useState('idle');

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mobileMedia = window.matchMedia('(max-width: 767px)');
    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onMobileChange = (e) => setIsMobile(e.matches);
    const onMotionChange = (e) => setPrefersReducedMotion(e.matches);

    setIsMobile(mobileMedia.matches);
    setPrefersReducedMotion(motionMedia.matches);

    mobileMedia.addEventListener('change', onMobileChange);
    motionMedia.addEventListener('change', onMotionChange);

    return () => {
      mobileMedia.removeEventListener('change', onMobileChange);
      motionMedia.removeEventListener('change', onMotionChange);
    };
  }, []);

  const destroyEffect = useCallback(() => {
    if (effectRef.current) {
      try {
        effectRef.current.destroy();
      } catch {
        // Ignore teardown errors if DOM node already detached
      }
      effectRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver = null;
    let resizeRaf = null;

    const targetEl = containerRef.current;
    if (!targetEl || prefersReducedMotion || !isWebGLSupported()) {
      destroyEffect();
      setStatus('fallback');
      return undefined;
    }

    ensureVantaBirdsLoaded()
      .then(() => {
        if (cancelled) return;

        const el = containerRef.current;
        if (!el || !window.VANTA || typeof window.VANTA.BIRDS !== 'function') {
          setStatus('fallback');
          return;
        }

        // Prevent duplicate Vanta instances or canvases across StrictMode remounts
        destroyEffect();
        el.querySelectorAll('canvas').forEach((canvas) => canvas.remove());

        const instance = window.VANTA.BIRDS({
          el,
          ...(window.THREE ? { THREE: window.THREE } : {}),
          mouseControls: !isMobile,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          scale: 1.0,
          scaleMobile: 1.0,
          backgroundColor: 0xf8fafc,
          color1: 0x00968c,
          color2: 0x34123a,
          colorMode: 'varianceGradient',
          wingSpan: isMobile ? 34.0 : 40.0,
          speedLimit: isMobile ? 6.5 : 9.0,
          separation: 17.0,
          alignment: 19.0,
          cohesion: 13.0,
          backgroundAlpha: 0.0,
          quantity: isMobile ? 3.0 : 4.0,
        });

        if (cancelled) {
          try {
            instance?.destroy?.();
          } catch {
            // Ignore cleanup if unmounted before setup returned
          }
          return;
        }

        effectRef.current = instance;
        setStatus('ready');

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            if (resizeRaf) cancelAnimationFrame(resizeRaf);
            resizeRaf = requestAnimationFrame(() => {
              effectRef.current?.resize?.();
            });
          });
          resizeObserver.observe(el);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('fallback');
        }
      });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      destroyEffect();
    };
  }, [containerRef, destroyEffect, isMobile, prefersReducedMotion]);

  return {
    status,
    isReady: status === 'ready',
  };
}

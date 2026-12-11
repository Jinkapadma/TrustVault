import React, { useCallback, useState } from 'react';
import { MengToSketchbookLandingPage } from '@designcodeio/threeui';
import '@designcodeio/threeui/style.css';

const BACKGROUND_STYLE_ID = 'trustvault-threeui-sketchbook-bg';

function installSketchbookBackgroundScene(frame) {
  const doc = frame?.contentDocument;
  if (!doc || !doc.body) return false;

  doc.getElementById(BACKGROUND_STYLE_ID)?.remove();
  doc.querySelectorAll('[data-threeui-background-layer]').forEach((el) => {
    el.removeAttribute('data-threeui-background-layer');
    el.removeAttribute('data-threeui-background-fill');
  });

  const wash = doc.querySelector('.wash');
  if (!wash) return false;

  wash.setAttribute('data-threeui-background-layer', '');
  wash.setAttribute('data-threeui-background-fill', '');

  doc.querySelectorAll('.botany').forEach((el) => {
    el.setAttribute('data-threeui-background-layer', '');
  });

  doc.documentElement.setAttribute('data-threeui-presentation', 'background');

  const styleEl = doc.createElement('style');
  styleEl.id = BACKGROUND_STYLE_ID;
  styleEl.textContent = `
    html[data-threeui-presentation="background"],
    html[data-threeui-presentation="background"] body {
      width: 100% !important;
      height: 100% !important;
      min-height: 100% !important;
      overflow: hidden !important;
      background: #ece7dc !important;
    }
    html[data-threeui-presentation="background"] body * {
      visibility: hidden !important;
      pointer-events: none !important;
    }
    html[data-threeui-presentation="background"] [data-threeui-background-layer],
    html[data-threeui-presentation="background"] [data-threeui-background-layer] * {
      visibility: visible !important;
    }
    html[data-threeui-presentation="background"] [data-threeui-background-fill] {
      position: fixed !important;
      inset: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      max-width: none !important;
      max-height: none !important;
      margin: 0 !important;
      z-index: 0 !important;
      opacity: 0.9 !important;
    }
    html[data-threeui-presentation="background"] .botany {
      position: fixed !important;
      z-index: 1 !important;
      opacity: 0.42 !important;
    }
  `;
  doc.head.appendChild(styleEl);

  frame.style.background = '#ece7dc';
  frame.contentWindow?.requestAnimationFrame(() => {
    frame.contentWindow?.dispatchEvent(new Event('resize'));
  });
  return true;
}

export default function SketchbookBackground() {
  const [sceneReady, setSceneReady] = useState(false);

  const handleApplyScene = useCallback((frame) => {
    const applied = installSketchbookBackgroundScene(frame);
    if (applied) {
      requestAnimationFrame(() => setSceneReady(true));
    }
  }, []);

  return (
    <div
      aria-hidden="true"
      className="shader-frame fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{ background: '#ece7dc' }}
    >
      <MengToSketchbookLandingPage
        headingFont="instrument-serif"
        bodyFont="newsreader"
        headingWeight="400"
        bodyWeight="400"
        primaryColor="#2b2721"
        headingSize={30}
        bodySize={20}
        headingLetterSpacing={0.01}
        applyScene={handleApplyScene}
        className={`w-full h-full transition-opacity duration-500 ${
          sceneReady ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ width: '100%', height: '100%', background: '#ece7dc', pointerEvents: 'none' }}
      />
    </div>
  );
}

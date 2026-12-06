import { useSyncExternalStore } from 'react';

// Plotly parses concrete colors. Subscribe to the applied class so a theme
// switch reads the new CSS variables after ThemeProvider updates the document.
function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function readThemeClass() {
  return document.documentElement.className;
}

export function useChartPalette() {
  useSyncExternalStore(subscribe, readThemeClass);
  const style = getComputedStyle(document.documentElement);
  const color = (token: string, alpha?: number) => {
    const channels = style.getPropertyValue('--' + token).trim().split(/\s+/);
    return alpha === undefined ? `hsl(${channels.join(',')})` : `hsla(${channels.join(',')},${alpha})`;
  };
  return {
    color,
    foreground: color('foreground'),
    surface: color('surface-raised'),
    border: color('border'),
    muted: color('muted-foreground'),
    primary: color('primary'),
    categories: [1, 2, 3, 4, 5].map(n => color('chart-' + n)),
  };
}

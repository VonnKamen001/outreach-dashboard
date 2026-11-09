// TradingView's free embeddable widgets (live quotes and charts, can be slightly delayed).
// Each widget is a script tag TradingView turns into an iframe; we rebuild it when the symbol or theme changes.
import { memo, useEffect, useRef, useState } from "react";

const SRC = {
  mini: "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js",
  info: "https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js",
  chart: "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
};

// Follows the app's light/dark switch (the "light" class on <html>).
export function useIsLight() {
  const [light, setLight] = useState(() => document.documentElement.classList.contains("light"));
  useEffect(() => {
    const o = new MutationObserver(() => setLight(document.documentElement.classList.contains("light")));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => o.disconnect();
  }, []);
  return light;
}

export const tvSymbolUrl = (ticker) => `https://www.tradingview.com/symbols/${encodeURIComponent(ticker.replace(":", "-"))}/`;

function TradingViewWidget({ kind, symbol, height, range = "3M" }) {
  const box = useRef(null);
  const light = useIsLight();

  useEffect(() => {
    const el = box.current;
    if (!el || !symbol) return;
    const theme = light ? "light" : "dark";
    const config = {
      mini: { symbol, width: "100%", height, locale: "en", dateRange: range, colorTheme: theme, isTransparent: true, autosize: false, largeChartUrl: "", chartOnly: false, noTimeScale: false },
      info: { symbol, width: "100%", locale: "en", colorTheme: theme, isTransparent: true },
      chart: { symbol, width: "100%", height, interval: "D", range: "6M", timezone: "America/Los_Angeles", theme, style: "3", locale: "en", allow_symbol_change: false, hide_side_toolbar: true, hide_top_toolbar: false, withdateranges: true, save_image: false, backgroundColor: "rgba(0,0,0,0)", gridColor: light ? "rgba(17,27,61,0.06)" : "rgba(255,255,255,0.06)", support_host: "https://www.tradingview.com" },
    }[kind];
    el.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement("script");
    s.src = SRC[kind];
    s.async = true;
    s.type = "text/javascript";
    s.innerHTML = JSON.stringify(config);
    el.appendChild(s);
    return () => { el.innerHTML = ""; };
  }, [kind, symbol, height, range, light]);

  return <div ref={box} className="tradingview-widget-container w-full" style={{ minHeight: height }} />;
}

export default memo(TradingViewWidget);

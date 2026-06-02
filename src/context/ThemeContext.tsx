import { createContext, useContext, useEffect, useState, ReactNode } from "react";

const API_BASE = 'http://localhost:8080/api';

interface OrgTheme {
  themeColor: string;
  themeTextColor: string;
  logoUrl: string | null;
  reportBgUrl: string | null;
  orgName: string;
}

interface ThemeContextType {
  theme: OrgTheme;
  loading: boolean;
}

const defaultTheme: OrgTheme = {
  themeColor: '#d7b08e',
  themeTextColor: '#ffffff',
  logoUrl: null,
  reportBgUrl: null,
  orgName: '',
};

const ThemeContext = createContext<ThemeContextType>({
  theme: defaultTheme,
  loading: true,
});

// ─── Color Utilities ──────────────────────────────────────────────────────────

const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const num = parseInt(hex.replace('#', ''), 16);
  return {
    r: (num >> 16) & 0xff,
    g: (num >> 8) & 0xff,
    b: num & 0xff,
  };
};

const rgbToHex = (r: number, g: number, b: number): string =>
  `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;

const darken = (hex: string, amount: number): string => {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    Math.max(0, r - amount),
    Math.max(0, g - amount),
    Math.max(0, b - amount)
  );
};

const lighten = (hex: string, amount: number): string => {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    Math.min(255, r + amount),
    Math.min(255, g + amount),
    Math.min(255, b + amount)
  );
};

// Mix color with white at a given opacity (0–1)
const tint = (hex: string, opacity: number): string => {
  const { r, g, b } = hexToRgb(hex);
  const mix = (channel: number) => Math.round(channel * opacity + 255 * (1 - opacity));
  return rgbToHex(mix(r), mix(g), mix(b));
};

// Convert hex to raw rgb string for rgba() usage
const toRgbString = (hex: string): string => {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
};

// ─── CSS Variable Injection ───────────────────────────────────────────────────

const applyCSSVars = (theme: OrgTheme) => {
  const root = document.documentElement;
  const c = theme.themeColor;

  // Core palette
  root.style.setProperty('--theme-color',       c);
  root.style.setProperty('--theme-text',        theme.themeTextColor);
  root.style.setProperty('--theme-hover',       darken(c, 14));
  root.style.setProperty('--theme-active',      darken(c, 24));
  root.style.setProperty('--theme-rgb',         toRgbString(c));  // for rgba()

  // Surface tints — ultra-light for page backgrounds
  root.style.setProperty('--theme-surface-1',   tint(c, 0.06));   // barely-there page bg
  root.style.setProperty('--theme-surface-2',   tint(c, 0.10));   // card bg
  root.style.setProperty('--theme-surface-3',   tint(c, 0.18));   // sidebar / panel

  // Gradient stops
  root.style.setProperty('--theme-bg-from',     tint(c, 0.07));
  root.style.setProperty('--theme-bg-mid',      tint(c, 0.04));
  root.style.setProperty('--theme-bg-to',       '#f8f8f8');        // near-white anchor

  // Border & ring
  root.style.setProperty('--theme-border',      tint(c, 0.35));
  root.style.setProperty('--theme-border-strong', tint(c, 0.55));
  root.style.setProperty('--theme-ring',        `rgba(${toRgbString(c)}, 0.25)`);

  // Accent glow for shadows
  root.style.setProperty('--theme-shadow',      `rgba(${toRgbString(c)}, 0.18)`);
  root.style.setProperty('--theme-shadow-lg',   `rgba(${toRgbString(c)}, 0.28)`);

  // Text on light surfaces
  root.style.setProperty('--theme-text-on-light', darken(c, 50));

  // Sidebar uses a deep, rich tone
  root.style.setProperty('--theme-sidebar',     darken(c, 30));
  root.style.setProperty('--theme-sidebar-text', lighten(c, 80));
};

// ─── Provider ─────────────────────────────────────────────────────────────────

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useState<OrgTheme>(defaultTheme);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Apply defaults immediately so there's no flash of unstyled content
    applyCSSVars(defaultTheme);

    const fetchTheme = async () => {
      try {
        const res = await fetch(`${API_BASE}/organizations/`);
        if (!res.ok) return;
        const data = await res.json();
        const org = data.organizations?.[0];
        if (!org) return;

        const loaded: OrgTheme = {
          themeColor:      org.theme_color      || defaultTheme.themeColor,
          themeTextColor:  org.theme_text_color || defaultTheme.themeTextColor,
          logoUrl:         org.logo_url         || null,
          reportBgUrl:     org.report_bg_url    || null,
          orgName:         org.name             || '',
        };

        setTheme(loaded);
        applyCSSVars(loaded);
      } catch (err) {
        console.error('Failed to load org theme:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTheme();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, loading }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
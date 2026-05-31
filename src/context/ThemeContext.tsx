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

// Applies CSS variables to :root so Tailwind arbitrary values and inline styles
// both pick up the live theme without any extra prop drilling
const applyCSSVars = (theme: OrgTheme) => {
  const root = document.documentElement;
  root.style.setProperty('--theme-color', theme.themeColor);
  root.style.setProperty('--theme-text', theme.themeTextColor);

  // Derive a slightly darker shade for hover states automatically
  root.style.setProperty('--theme-hover', darken(theme.themeColor, 12));
};

// Simple hex darkener — no external dependency needed
const darken = (hex: string, amount: number): string => {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, (num >> 16) - amount);
  const g = Math.max(0, ((num >> 8) & 0xff) - amount);
  const b = Math.max(0, (num & 0xff) - amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useState<OrgTheme>(defaultTheme);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTheme = async () => {
      try {
        const res = await fetch(`${API_BASE}/organizations/`);
        if (!res.ok) return;
        const data = await res.json();
        const org = data.organizations?.[0];
        if (!org) return;

        const loaded: OrgTheme = {
          themeColor: org.theme_color || defaultTheme.themeColor,
          themeTextColor: org.theme_text_color || defaultTheme.themeTextColor,
          logoUrl: org.logo_url || null,
          reportBgUrl: org.report_bg_url || null,
          orgName: org.name || '',
        };

        setTheme(loaded);
        applyCSSVars(loaded);
      } catch (err) {
        console.error('Failed to load org theme:', err);
        applyCSSVars(defaultTheme); // fall back to defaults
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
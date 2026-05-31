import { useTheme } from "../context/ThemeContext";

interface OrgLogoProps {
  className?: string;
  fallbackSrc?: string;
}

/**
 * Renders the org logo from ThemeContext.
 * Falls back to the static /logo.png if no logo is set in the org.
 */
export const OrgLogo = ({ className = "w-32 h-32 object-contain", fallbackSrc = "/logo.png" }: OrgLogoProps) => {
  const { theme } = useTheme();
  const src = theme.logoUrl || fallbackSrc;
  return <img src={src} alt="شعار المنظمة" className={className} />;
};
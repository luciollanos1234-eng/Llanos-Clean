import darkLogo from '@/assets/llanos-clean-logo.svg';
import lightLogo from '@/assets/llanos-clean-logo-light.svg';
import { useTheme } from '@/theme/ThemeProvider';

interface BrandLogoProps {
  alt: string;
  className: string;
  srcOverride?: string;
}

export function BrandLogo({ alt, className, srcOverride }: BrandLogoProps) {
  const { isDark } = useTheme();
  return <img src={srcOverride || (isDark ? lightLogo : darkLogo)} alt={alt} className={className} />;
}

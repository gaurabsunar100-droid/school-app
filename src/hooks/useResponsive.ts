import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isPhone = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;
  const isWide = width >= 768;
  const contentMaxWidth = isDesktop ? 1080 : isTablet ? 820 : width;
  const columns = isDesktop ? 2 : isTablet ? 2 : 1;

  return {
    width,
    height,
    isPhone,
    isTablet,
    isDesktop,
    isWide,
    contentMaxWidth,
    columns,
  };
}

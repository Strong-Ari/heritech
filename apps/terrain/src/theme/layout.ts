import { useWindowDimensions } from 'react-native';

/**
 * One layout for the phone and the tablet. `compact` = phone or tablet in split screen.
 * Screens read this instead of fixed widths.
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const compact = width < 600;
  const gutter = compact ? 16 : 24;
  return {
    width,
    height,
    compact,
    gutter,
    /** content width inside the gutters */
    inner: width - gutter * 2,
    /** number of columns for a grid of tiles, capped on phones */
    cols: (tablet: number, phone = 2) => (compact ? Math.min(tablet, phone) : tablet),
  };
}

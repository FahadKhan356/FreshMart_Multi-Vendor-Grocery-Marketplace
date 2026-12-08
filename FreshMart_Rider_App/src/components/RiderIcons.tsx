import React from "react";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { COLORS } from "../theme/theme";

interface IconProps {
  focused?: boolean;
  size?: number;
}

export function JobsTabIcon({ focused = false, size = 24 }: IconProps) {
  const stroke = focused ? COLORS.primary : COLORS.textMuted;
  const fill = focused ? COLORS.primaryLight : "none";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="7" width="18" height="13" rx="3.5" fill={fill} stroke={stroke} strokeWidth={2} />
      <Path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
      <Path d="M3 12h18" stroke={stroke} strokeWidth={2} />
      <Circle cx="12" cy="12" r="1.5" fill={stroke} />
    </Svg>
  );
}

export function RouteTabIcon({ focused = false, size = 24 }: IconProps) {
  const stroke = focused ? COLORS.primary : COLORS.textMuted;
  const fill = focused ? COLORS.primaryLight : "none";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="10" r="2.5" fill={focused ? COLORS.primary : "none"} stroke={stroke} strokeWidth={2} />
    </Svg>
  );
}

export function EarningsTabIcon({ focused = false, size = 24 }: IconProps) {
  const stroke = focused ? COLORS.primary : COLORS.textMuted;
  const fill = focused ? COLORS.primaryLight : "none";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5" width="19" height="14" rx="3.5" fill={fill} stroke={stroke} strokeWidth={2} />
      <Path d="M15.5 12h6" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="16.5" cy="12" r="1.5" fill={stroke} />
      <Path d="M6.5 9.5h4" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ProfileTabIcon({ focused = false, size = 24 }: IconProps) {
  const stroke = focused ? COLORS.primary : COLORS.textMuted;
  const fill = focused ? COLORS.primaryLight : "none";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="4" fill={fill} stroke={stroke} strokeWidth={2} />
      <Path
        d="M4.5 20a7.5 7.5 0 0 1 15 0"
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function RiderBrandEmblem({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect width="64" height="64" rx="18" fill={COLORS.primary} />
      <Path
        d="M46 18C33 18 22 26 19 39C18.5 41.5 20.5 44 23 44C36 44 46 34 46 18Z"
        fill="#FFFFFF"
      />
      <Path
        d="M19 45C25 39 32 33 41 26"
        stroke={COLORS.primary}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <Circle cx="46" cy="46" r="6" fill={COLORS.amber} />
    </Svg>
  );
}

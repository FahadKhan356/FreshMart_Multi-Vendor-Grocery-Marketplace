import React from "react";
import Svg, { Path, Rect, Circle } from "react-native-svg";
import { COLORS } from "../theme/theme";

interface IconProps {
  focused: boolean;
  size?: number;
}

const ACTIVE_MAIN = COLORS.fresh[600];
const ACTIVE_SOFT = COLORS.fresh[200];
const INACTIVE_STROKE = COLORS.slate[400];
const INACTIVE_SOFT = COLORS.slate[100];

export function ModernHomeIcon({ focused, size = 23 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 10.6C3.5 9.65 3.94 8.75 4.7 8.17L10.2 3.96C11.27 3.15 12.73 3.15 13.8 3.96L19.3 8.17C20.06 8.75 20.5 9.65 20.5 10.6V17.5C20.5 19.43 18.93 21 17 21H7C5.07 21 3.5 19.43 3.5 17.5V10.6Z"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 21V15.5C9.5 14.4 10.4 13.5 11.5 13.5H12.5C13.6 13.5 14.5 14.4 14.5 15.5V21"
        fill={focused ? COLORS.white : "none"}
        stroke={focused ? COLORS.white : INACTIVE_STROKE}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ModernAislesIcon({ focused, size = 23 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Top-left squircle */}
      <Rect
        x="3.2"
        y="3.2"
        width="7.6"
        height="7.6"
        rx="2.6"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
      />
      {/* Bottom-left squircle */}
      <Rect
        x="3.2"
        y="13.2"
        width="7.6"
        height="7.6"
        rx="2.6"
        fill={focused ? ACTIVE_SOFT : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
      />
      {/* Bottom-right squircle */}
      <Rect
        x="13.2"
        y="13.2"
        width="7.6"
        height="7.6"
        rx="2.6"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
      />
      {/* Top-right organic leaf/pill badge */}
      <Path
        d="M17 3.2C19.1 3.2 20.8 4.9 20.8 7C20.8 9.1 19.1 10.8 17 10.8C14.9 10.8 13.2 9.1 13.2 7C13.2 4.9 14.9 3.2 17 3.2Z"
        fill={focused ? COLORS.harvest[400] : INACTIVE_SOFT}
        stroke={focused ? COLORS.harvest[600] : INACTIVE_STROKE}
        strokeWidth={1.75}
      />
    </Svg>
  );
}

export function ModernStoresIcon({ focused, size = 23 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Store body */}
      <Path
        d="M4.5 10.5H19.5V18C19.5 19.66 18.16 21 16.5 21H7.5C5.84 21 4.5 19.66 4.5 18V10.5Z"
        fill={focused ? ACTIVE_SOFT : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
        strokeLinejoin="round"
      />
      {/* Modern curved awning canopy */}
      <Path
        d="M3.2 8.2L4.6 4.4C4.92 3.55 5.73 3 6.64 3H17.36C18.27 3 19.08 3.55 19.4 4.4L20.8 8.2C21.15 9.15 20.45 10.2 19.43 10.2H4.57C3.55 10.2 2.85 9.15 3.2 8.2Z"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
        strokeLinejoin="round"
      />
      {/* Arched entrance door */}
      <Path
        d="M9.75 21V16.2C9.75 15.1 10.65 14.2 11.75 14.2H12.25C13.35 14.2 14.25 15.1 14.25 16.2V21"
        fill={focused ? ACTIVE_MAIN : "none"}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.75}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ModernCartIcon({ focused, size = 23 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Sleek tote/market bag body */}
      <Path
        d="M5.2 8.8C5.38 7.5 6.49 6.5 7.8 6.5H16.2C17.51 6.5 18.62 7.5 18.8 8.8L19.9 17.3C20.12 19.02 18.78 20.5 17.05 20.5H6.95C5.22 20.5 3.88 19.02 4.1 17.3L5.2 8.8Z"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      {/* Bag handle arch */}
      <Path
        d="M8.8 8.2V6.3C8.8 4.53 10.23 3.1 12 3.1C13.77 3.1 15.2 4.53 15.2 6.3V8.2"
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.85}
        strokeLinecap="round"
      />
      {/* Modern fresh smile curve inside bag */}
      <Path
        d="M9.3 12.2C9.8 13.7 10.8 14.5 12 14.5C13.2 14.5 14.2 13.7 14.7 12.2"
        stroke={focused ? COLORS.white : INACTIVE_STROKE}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ModernAccountIcon({ focused, size = 23 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Head circle */}
      <Circle
        cx="12"
        cy="8"
        r="4"
        fill={focused ? ACTIVE_MAIN : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.8}
      />
      {/* Modern soft rounded shoulders */}
      <Path
        d="M4.8 19.2C5.4 15.9 8.3 14 12 14C15.7 14 18.6 15.9 19.2 19.2C19.35 20.05 18.68 20.8 17.82 20.8H6.18C5.32 20.8 4.65 20.05 4.8 19.2Z"
        fill={focused ? ACTIVE_SOFT : INACTIVE_SOFT}
        stroke={focused ? ACTIVE_MAIN : INACTIVE_STROKE}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

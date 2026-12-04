import React from "react";
import {
  Salad,
  Milk,
  Fish,
  Croissant,
  Coffee,
  Cookie,
  Sparkles,
  Snowflake,
  Heart,
  Leaf,
} from "lucide-react-native";

interface CategoryIconProps {
  name: string;
  size?: number;
  color: string;
}

export function CategoryIcon({ name, size = 22, color }: CategoryIconProps) {
  switch (name) {
    case "Salad":
      return <Salad size={size} color={color} />;
    case "Milk":
      return <Milk size={size} color={color} />;
    case "Fish":
      return <Fish size={size} color={color} />;
    case "Croissant":
      return <Croissant size={size} color={color} />;
    case "Coffee":
      return <Coffee size={size} color={color} />;
    case "Cookie":
      return <Cookie size={size} color={color} />;
    case "Sparkles":
      return <Sparkles size={size} color={color} />;
    case "Snowflake":
      return <Snowflake size={size} color={color} />;
    case "Heart":
      return <Heart size={size} color={color} />;
    default:
      return <Leaf size={size} color={color} />;
  }
}

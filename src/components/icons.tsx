import {
  Apple,
  Candy,
  CookingPot,
  CupSoda,
  Drumstick,
  Flame,
  GlassWater,
  Leaf,
  Milk,
  PenLine,
  Pizza,
  Scale,
  Sandwich,
  Soup,
  Sparkles,
  Star,
  Store,
  Sunrise,
  Tag,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import type { Meal } from "@/lib/types";
import type { PlateGroupKey } from "@/lib/plate";

/**
 * Crisp vector glyphs for places we used to show emoji. Linux/Android builds
 * without a colour emoji font would render tofu; Lucide never does.
 */

const MEAL_ICONS: Record<Meal, LucideIcon> = {
  breakfast: Sunrise,
  lunch: Sandwich,
  dinner: Soup,
  snack: Apple,
};

export function MealGlyph({ meal, size = 16, className = "" }: { meal: Meal; size?: number; className?: string }) {
  const Icon = MEAL_ICONS[meal] ?? UtensilsCrossed;
  return <Icon size={size} strokeWidth={2.2} className={className} aria-hidden />;
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  all: UtensilsCrossed,
  favourites: Star,
  staples: Wheat,
  braai: Flame,
  street: Store,
  classics: CookingPot,
  branded: Tag,
  snacks: Candy,
  drinks: CupSoda,
  fresh: Leaf,
  dairy: Milk,
  fastfood: Pizza,
  custom: PenLine,
};

export function CategoryGlyph({ category, size = 14, className = "" }: { category: string; size?: number; className?: string }) {
  const Icon = CATEGORY_ICONS[category] ?? UtensilsCrossed;
  return <Icon size={size} strokeWidth={2.2} className={className} aria-hidden />;
}

const PLATE_ICONS: Record<PlateGroupKey, LucideIcon> = {
  veg: Leaf,
  starch: Wheat,
  protein: Drumstick,
  dairy: Milk,
  extras: Candy,
};

export function PlateGlyph({ groupKey, size = 16, className = "" }: { groupKey: PlateGroupKey | string; size?: number; className?: string }) {
  const Icon = PLATE_ICONS[groupKey as PlateGroupKey] ?? UtensilsCrossed;
  return <Icon size={size} strokeWidth={2.2} className={className} aria-hidden />;
}

export function CupGlyph({ ml, size = 22, className = "" }: { ml: number; size?: number; className?: string }) {
  const Icon = ml >= 500 ? CupSoda : GlassWater;
  return <Icon size={size} strokeWidth={2.1} className={className} aria-hidden />;
}

const GOAL_ICONS: Record<string, LucideIcon> = {
  just: Sparkles,
  lose: TrendingDown,
  maintain: Scale,
  gain: TrendingUp,
};

export function GoalGlyph({ goal, size = 18, className = "" }: { goal: string; size?: number; className?: string }) {
  const Icon = GOAL_ICONS[goal] ?? Sparkles;
  return <Icon size={size} strokeWidth={2.2} className={className} aria-hidden />;
}

/** Plate builder group keys are starch / protein / veg / sauce → map sauce to extras. */
export function BuilderGroupGlyph({ groupKey, size = 16, className = "" }: { groupKey: string; size?: number; className?: string }) {
  const mapped = groupKey === "sauce" ? "extras" : groupKey;
  return <PlateGlyph groupKey={mapped} size={size} className={className} />;
}

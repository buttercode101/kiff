import type { FoodCategory, FoodItem } from "@/lib/types";

/**
 * Kiff's South African food table.
 *
 * Values are typical per 100 g (or 100 ml for drinks), compiled from South
 * African nutrition labels and standard food-composition values. Brands
 * reformulate and cooking changes everything, so these are honest estimates
 * rather than lab results — every entry can be copied and edited under
 * "My foods". Barcoded items include real Open Food Facts product codes so
 * scanning works offline for everyday staples.
 */

export const CATEGORY_META: Record<string, { label: string; emoji: string; blurb: string }> = {
  all: { label: "Everything", emoji: "🍽️", blurb: "The whole pantry" },
  favourites: { label: "Favourites", emoji: "⭐", blurb: "Your usual suspects" },
  staples: { label: "Staples", emoji: "🍚", blurb: "Pap, rice, bread, mielies" },
  braai: { label: "Braai & meat", emoji: "🔥", blurb: "Wors, tjops, chicken, fish" },
  street: { label: "Street food", emoji: "🌯", blurb: "Kotas, bunnies, gatsbys" },
  classics: { label: "SA classics", emoji: "🍲", blurb: "Home-cooked legend food" },
  branded: { label: "Branded", emoji: "🏷️", blurb: "Familiar labels & shops" },
  snacks: { label: "Snacks & sweets", emoji: "🍫", blurb: "Biltong, chips, desserts" },
  drinks: { label: "Drinks", emoji: "🥤", blurb: "Cold ones & hot ones" },
  fresh: { label: "Fruit & veg", emoji: "🥬", blurb: "Fresh produce" },
  dairy: { label: "Dairy & breakfast", emoji: "🥛", blurb: "Milk, eggs, cereal" },
  fastfood: { label: "Fast food", emoji: "🍔", blurb: "Burgers, pizza, fries" },
  custom: { label: "My foods", emoji: "✍️", blurb: "Foods you added" },
};

export const CATEGORY_ORDER: string[] = [
  "all",
  "favourites",
  "staples",
  "braai",
  "street",
  "classics",
  "branded",
  "snacks",
  "drinks",
  "fresh",
  "dairy",
  "fastfood",
  "custom",
];

type Row = [
  id: string,
  name: string,
  category: FoodCategory,
  kj: number,
  protein: number,
  carbs: number,
  fat: number,
  fibre: number,
  servingG: number,
  servingLabel: string,
  brand?: string,
  barcode?: string,
];

const ROWS: Row[] = [
  // ---------------- Staples ----------------
  ["pap-soft", "Pap, soft (maize porridge)", "staples", 280, 2.0, 14.5, 0.5, 1.0, 250, "1 bowl (250 g)"],
  ["phutu", "Phutu (crumbly pap)", "staples", 420, 2.5, 21.5, 0.7, 1.2, 200, "1 scoop (200 g)"],
  ["samp-beans", "Samp & beans", "staples", 560, 5.5, 24.0, 2.0, 4.5, 250, "1 bowl (250 g)"],
  ["rice-white", "Rice, white, cooked", "staples", 540, 2.5, 28.5, 0.3, 0.4, 200, "1 cup cooked (200 g)"],
  ["rice-brown", "Rice, brown, cooked", "staples", 500, 2.7, 25.0, 0.9, 1.6, 200, "1 cup cooked (200 g)"],
  ["mielie", "Mielie on the cob, cooked", "staples", 440, 3.3, 21.0, 1.2, 2.4, 150, "1 mielie (150 g)"],
  ["potato-boiled", "Potatoes, boiled", "staples", 360, 2.0, 17.5, 1.0, 1.5, 150, "2 medium (150 g)"],
  ["sweet-potato", "Sweet potato, cooked", "staples", 400, 1.6, 20.0, 0.6, 2.5, 150, "1 medium (150 g)"],
  ["bread-white", "Bread, white", "staples", 1000, 8.5, 46.0, 2.0, 2.5, 30, "1 slice (30 g)"],
  ["bread-brown", "Bread, brown / wholewheat", "staples", 1000, 9.5, 42.0, 2.2, 5.5, 30, "1 slice (30 g)"],
  ["dombolo", "Dombolo (steamed bread)", "staples", 1050, 7.0, 47.0, 3.0, 2.0, 80, "1 piece (80 g)"],
  ["vetkoek", "Vetkoek (plain)", "staples", 1340, 7.5, 44.0, 12.5, 2.0, 80, "1 vetkoek (80 g)"],
  ["roti", "Roti / flapjack", "staples", 1250, 8.0, 50.0, 6.5, 2.5, 60, "1 roti (60 g)"],
  ["pasta", "Pasta, cooked", "staples", 570, 5.0, 25.0, 1.5, 1.5, 200, "1 cup cooked (200 g)"],
  ["sorghum-porridge", "Sorghum porridge, cooked", "staples", 300, 2.2, 15.5, 0.4, 1.6, 250, "1 bowl (250 g)"],
  ["mielie-meal-dry", "Maize meal, dry", "staples", 1440, 8.0, 75.0, 1.5, 3.5, 50, "½ cup (50 g)"],

  // ---------------- Braai & meat ----------------
  ["boerewors", "Boerewors, grilled", "braai", 1180, 17.5, 1.2, 23.5, 0.2, 120, "1 piece (120 g)"],
  ["beef-steak", "Beef steak, grilled, lean", "braai", 840, 26.5, 0.0, 10.5, 0, 150, "1 steak (150 g)"],
  ["lamb-chops", "Lamb chops, grilled", "braai", 1260, 22.0, 0.0, 24.0, 0, 120, "2 chops (120 g)"],
  ["chicken-breast", "Chicken breast, grilled, no skin", "braai", 690, 31.0, 0.0, 4.5, 0, 120, "1 breast (120 g)"],
  ["chicken-thigh", "Chicken thigh, roasted, skin on", "braai", 1040, 24.0, 0.0, 17.0, 0, 120, "1 thigh (120 g)"],
  ["chicken-drumstick", "Chicken drumstick, roasted", "braai", 890, 24.0, 0.0, 13.0, 0, 80, "1 drumstick (80 g)"],
  ["pork-chop", "Pork chop, grilled", "braai", 1090, 25.0, 0.0, 18.0, 0, 120, "1 chop (120 g)"],
  ["beef-mince", "Beef mince, lean, cooked", "braai", 1070, 26.0, 0.0, 17.0, 0, 100, "½ cup (100 g)"],
  ["bacon", "Bacon, streaky, grilled", "braai", 1850, 21.0, 0.5, 40.0, 0, 25, "2 rashers (25 g)"],
  ["oxtail", "Oxtail, cooked", "braai", 1150, 24.0, 0.0, 21.0, 0, 150, "1 portion (150 g)"],
  ["liver-fried", "Liver, beef, fried", "braai", 840, 24.0, 3.5, 10.0, 0, 120, "1 portion (120 g)"],
  ["mutton-stew", "Mutton stew / bredie", "braai", 800, 15.0, 4.0, 13.0, 0.8, 250, "1 bowl (250 g)"],
  ["hake-grilled", "Hake, grilled", "braai", 420, 19.0, 0.0, 2.5, 0, 150, "1 fillet (150 g)"],
  ["snoek-grilled", "Snoek, grilled", "braai", 590, 24.0, 0.0, 5.0, 0, 150, "1 portion (150 g)"],
  ["pilchards-tin", "Pilchards in tomato sauce", "braai", 550, 17.0, 4.3, 5.1, 0.6, 120, "1 tin (120 g)", "Lucky Star", "6001115001535"],
  ["egg-fried", "Egg, fried", "braai", 800, 13.5, 0.8, 15.5, 0, 50, "1 large egg (50 g)"],
  ["egg-boiled", "Egg, boiled", "braai", 620, 13.0, 1.1, 11.0, 0, 50, "1 large egg (50 g)"],
  ["chicken-feet", "Chicken feet (walkie talkies), cooked", "braai", 810, 19.0, 0.5, 13.0, 0, 100, "1 portion (100 g)"],
  ["braaibroodjie", "Braaibroodjie", "braai", 1150, 7.0, 30.0, 14.0, 2.5, 150, "1 sandwich (150 g)"],

  // ---------------- Street food ----------------
  ["bunny-mutton", "Bunny chow, mutton (quarter loaf)", "street", 780, 8.0, 18.0, 9.0, 1.8, 400, "¼ loaf (400 g)"],
  ["bunny-chicken", "Bunny chow, chicken (quarter loaf)", "street", 700, 9.0, 18.0, 7.0, 1.8, 400, "¼ loaf (400 g)"],
  ["kota", "Kota (quarter loaf, chips, polony, egg, cheese, atchar)", "street", 1390, 10.0, 24.0, 22.0, 2.5, 380, "1 kota (380 g)"],
  ["gatsby", "Gatsby, masala steak (quarter)", "street", 1150, 11.0, 22.0, 17.0, 2.0, 350, "¼ gatsby (350 g)"],
  ["vetkoek-mince", "Vetkoek & mince", "street", 1190, 8.5, 33.0, 13.0, 1.8, 180, "1 vetkoek & mince (180 g)"],
  ["boerie-roll", "Boerie roll", "street", 1080, 10.0, 25.0, 13.0, 1.5, 200, "1 roll (200 g)"],
  ["russian-chips", "Russian & chips", "street", 1110, 11.0, 24.0, 14.0, 2.0, 250, "1 portion (250 g)"],
  ["pap-wors", "Pap & wors", "street", 920, 9.0, 17.0, 13.0, 1.2, 300, "1 plate (300 g)"],
  ["magwinya", "Magwinya (fat cake)", "street", 1400, 6.0, 45.0, 15.0, 1.8, 70, "1 magwinya (70 g)"],
  ["slap-chips", "Slap chips", "street", 1150, 3.5, 33.0, 14.0, 3.0, 150, "1 portion (150 g)"],
  ["chakalaka", "Chakalaka", "street", 280, 2.2, 9.0, 2.5, 3.0, 100, "2 tbsp (100 g)"],
  ["atchar", "Atchar", "street", 600, 2.0, 9.0, 12.0, 3.0, 20, "1 tbsp (20 g)"],

  // ---------------- SA classics ----------------
  ["cream-spinach", "Cream spinach", "classics", 390, 3.5, 3.0, 7.5, 1.5, 100, "½ cup (100 g)"],
  ["pumpkin", "Pumpkin, cooked with cinnamon", "classics", 250, 1.0, 12.0, 0.8, 1.8, 120, "½ cup (120 g)"],
  ["butternut", "Butternut, roasted", "classics", 330, 1.2, 14.0, 1.5, 2.2, 150, "1 cup (150 g)"],
  ["coleslaw", "Coleslaw with mayo", "classics", 490, 1.2, 7.0, 9.5, 1.5, 100, "½ cup (100 g)"],
  ["three-bean", "Three-bean salad", "classics", 450, 5.0, 15.0, 3.0, 4.5, 120, "½ cup (120 g)"],
  ["curry-rice", "Chicken curry & rice (home)", "classics", 590, 7.0, 16.0, 5.5, 1.2, 350, "1 plate (350 g)"],
  ["bobotie", "Bobotie", "classics", 750, 12.0, 6.0, 12.0, 0.8, 200, "1 slice (200 g)"],
  ["biryani", "Mutton biryani", "classics", 720, 9.0, 18.0, 8.0, 1.2, 350, "1 plate (350 g)"],
  ["beef-stew", "Beef stew", "classics", 600, 11.0, 5.0, 9.0, 1.0, 250, "1 bowl (250 g)"],
  ["durban-curry", "Durban chicken curry", "classics", 660, 10.0, 5.0, 11.0, 1.0, 200, "1 cup (200 g)"],
  ["koeksister", "Koeksister", "classics", 1500, 3.0, 55.0, 12.0, 1.0, 50, "1 koeksister (50 g)"],
  ["melktert", "Melktert", "classics", 820, 4.5, 20.0, 11.0, 0.3, 100, "1 slice (100 g)"],
  ["malva", "Malva pudding", "classics", 1100, 4.0, 32.0, 12.0, 0.6, 100, "1 slice (100 g)"],
  ["peppermint-tart", "Peppermint crisp tart", "classics", 1500, 4.5, 34.0, 22.0, 0.8, 100, "1 slice (100 g)"],
  ["rusks", "Buttermilk rusks", "classics", 1750, 8.0, 62.0, 16.0, 2.0, 25, "1 rusk (25 g)"],
  ["amasi", "Amasi / maas", "classics", 250, 3.3, 4.5, 3.5, 0, 250, "1 cup (250 ml)"],
  ["mageu", "Mageu (maize drink)", "classics", 210, 1.0, 9.5, 0.4, 0.4, 300, "1 cup (300 ml)"],

  // ---------------- Branded (barcodes from Open Food Facts ZA) ----------------
  ["coca-cola", "Coca-Cola Original Taste", "branded", 180, 0, 10.6, 0, 0, 500, "1 bottle (500 ml)", "Coca-Cola", "5449000000453"],
  ["red-bull", "Red Bull Energy Drink", "branded", 187, 0, 11, 0, 0, 250, "1 can (250 ml)", "Red Bull", "9002490100070"],
  ["monster", "Monster Energy Original", "branded", 207, 0, 12, 0, 0, 500, "1 can (500 ml)", "Monster", "5060166698874"],
  ["powerade", "Powerade Mountain Blast", "branded", 136, 0, 8, 0, 0, 500, "1 bottle (500 ml)", "Powerade", "54490482"],
  ["albany-white", "Albany Superior White Bread", "branded", 985, 8.1, 45, 1.3, 2.5, 30, "1 slice (30 g)", "Albany", "6001253010178"],
  ["albany-brown", "Albany Superior Brown Bread", "branded", 930, 8.2, 42.5, 1.9, 4.5, 30, "1 slice (30 g)", "Albany", "6001253010185"],
  ["jungle-oats", "Jungle Oats", "branded", 1480, 13.1, 57, 7.9, 10, 40, "½ cup dry (40 g)", "Jungle", "6001275000003"],
  ["weet-bix", "Weet-Bix Wholegrain Wheat Biscuits", "branded", 1390, 12.5, 63, 2.8, 10, 30, "2 biscuits (30 g)", "Bokomo", "6001052001049"],
  ["corn-flakes", "Corn Flakes", "branded", 1375, 6.6, 71, 1.0, 3.0, 30, "1 bowl dry (30 g)", "Toasted Golden Cereal", "6001306000996"],
  ["ricoffy", "Ricoffy (dry powder)", "branded", 1523, 5.6, 81, 0.5, 0, 2.7, "1 teaspoon (2.7 g)", "Nescafé", "6001068323005"],
  ["hot-choc", "Hot Chocolate powder", "branded", 1809, 10, 74, 11.5, 3.0, 20, "2 tsp (20 g)", "Nestlé", "6001068379200"],
  ["butro", "Butro (butter spread)", "branded", 2893, 0.8, 2.0, 76.7, 0, 10, "1 tsp (10 g)", "Clover", "6001299810312"],
  ["black-cat-pb", "Peanut Butter", "branded", 2304, 23.2, 24, 38, 6.0, 15, "1 tbsp (15 g)", "Black Cat", "6009522300623"],
  ["nola-mayo", "Original Mayonnaise", "branded", 2080, 0.3, 8, 52.3, 0, 15, "1 tbsp (15 g)", "NOLA", "6001069020446"],
  ["perinaise-hot", "Peri-naise Hot", "branded", 932, 0, 20, 16, 0, 15, "1 tbsp (15 g)", "Nando's", "6003770009260"],
  ["all-gold-tomato", "Tomato Sauce", "branded", 469, 0.6, 25, 0.6, 0, 16, "1 tbsp (16 g)", "All Gold", "60019578"],
  ["mrs-balls", "Original Recipe Chutney", "branded", 790, 0.8, 45.2, 0.1, 0.5, 15, "1 tbsp (15 g)", "Mrs H.S. Ball's", "6001092500052"],
  ["aromat", "Aromat Original", "branded", 386, 3.4, 19, 0.3, 0, 1, "1 shake (1 g)", "Knorr", "6001038071554"],
  ["koo-beans", "Baked Beans in Tomato Sauce", "branded", 387, 4.7, 16, 1.0, 3.5, 100, "½ cup (100 g)", "KOO", "6009522300586"],
  ["lays-salted", "Potato Chips Salted", "branded", 2263, 7.5, 47.2, 35, 3.5, 36, "1 packet (36 g)", "Lay's", "6009510804782"],
  ["nik-naks", "Original Cheese Maize Snack", "branded", 1780, 2.8, 64, 15.6, 1.5, 25, "1 packet (25 g)", "Nik Naks", "6009510804683"],
  ["kitkat", "KitKat", "branded", 2172, 6.8, 60, 27.7, 1.5, 20, "1 finger (20 g)", "Nestlé", "6009188002213"],
  ["twix", "Twix", "branded", 2065, 4.6, 65, 24, 1.5, 50, "1 bar (50 g)", "Twix", "5000159559485"],
  ["pn-p-milk", "Full Cream Milk, long-life", "branded", 278, 3.7, 5.2, 3.6, 0, 250, "1 cup (250 ml)", "Pick n Pay", "6001007041052"],
  ["clover-milk", "Full Cream Milk", "branded", 274, 2.8, 5.2, 3.7, 0, 250, "1 cup (250 ml)", "Clover", "6001299015274"],

  // ---------------- Supermarket favourites (typical values) ----------------
  ["woolies-rotisserie", "Rotisserie chicken, quarter (with skin)", "branded", 910, 25.0, 0.0, 13.0, 0, 150, "¼ chicken (150 g)", "Woolworths Food"],
  ["checkers-rotisserie", "Rotisserie chicken, quarter (with skin)", "branded", 890, 25.0, 0.0, 12.5, 0, 150, "¼ chicken (150 g)", "Checkers"],
  ["woolies-greek-yoghurt", "Greek-style yoghurt, double cream", "branded", 480, 4.5, 4.0, 9.0, 0, 150, "1 tub (150 g)", "Woolworths Food"],
  ["woolies-wholewheat", "Wholewheat sliced bread", "branded", 1000, 9.6, 42.0, 2.4, 6.0, 30, "1 slice (30 g)", "Woolworths Food"],
  ["checkers-beans", "Baked beans in tomato sauce", "branded", 380, 4.7, 16.0, 0.8, 3.5, 100, "½ cup (100 g)", "Checkers Housebrand"],
  ["pn-p-peanut-butter", "100% peanut butter", "branded", 2450, 27.0, 15.0, 47.0, 6.0, 15, "1 tbsp (15 g)", "Pick n Pay"],
  ["checkers-mince", "Lean beef mince (family pack)", "branded", 820, 21.0, 0.0, 12.0, 0, 125, "1 patty (125 g)", "Checkers"],
  ["woolies-rooibos", "Rooibos tea, unsweetened", "branded", 0, 0, 0, 0, 0, 250, "1 mug (250 ml)", "Woolworths Food"],

  // ---------------- Snacks & sweets ----------------
  ["biltong-beef", "Biltong, beef", "snacks", 950, 43.0, 2.5, 5.5, 0.5, 30, "1 handful (30 g)"],
  ["biltong-game", "Biltong, game (springbok)", "snacks", 910, 45.0, 1.0, 3.5, 0.5, 30, "1 handful (30 g)"],
  ["droewors", "Droëwors", "snacks", 1500, 40.0, 3.0, 20.0, 0.5, 30, "2 sticks (30 g)"],
  ["popcorn", "Popcorn, plain", "snacks", 1420, 12.0, 63.0, 4.0, 12.0, 30, "1 small bowl (30 g)"],
  ["dried-mango", "Dried mango strips", "snacks", 1400, 1.5, 78.0, 1.0, 3.0, 40, "1 handful (40 g)"],
  ["margarine", "Margarine / spread", "snacks", 2800, 0.5, 0.5, 76.0, 0, 10, "1 tsp (10 g)"],
  ["cream-crackers", "Cream crackers", "snacks", 1800, 9.0, 68.0, 14.0, 2.5, 20, "4 crackers (20 g)"],
  ["provita", "Wholewheat crackers", "snacks", 1700, 11.0, 65.0, 12.0, 6.0, 30, "4 biscuits (30 g)"],

  // ---------------- Drinks ----------------
  ["water", "Water, still", "drinks", 0, 0, 0, 0, 0, 250, "1 glass (250 ml)"],
  ["rooibos", "Rooibos tea, unsweetened", "drinks", 0, 0, 0, 0, 0, 250, "1 mug (250 ml)"],
  ["coffee-black", "Coffee, black, no sugar", "drinks", 10, 0.2, 0.3, 0, 0, 250, "1 mug (250 ml)"],
  ["coffee-milk-sugar", "Coffee with milk & sugar", "drinks", 190, 1.2, 6.5, 1.2, 0, 250, "1 mug (250 ml)"],
  ["orange-juice", "Orange juice, 100%", "drinks", 190, 0.7, 10.5, 0.2, 0.2, 250, "1 glass (250 ml)"],
  ["beer-lager", "Beer, lager", "drinks", 140, 0.4, 3.2, 0, 0, 330, "1 bottle (330 ml)"],
  ["wine-white", "Wine, dry white", "drinks", 290, 0.1, 1.5, 0, 0, 150, "1 glass (150 ml)"],
  ["oranges-squash", "Orange squash, made up", "drinks", 160, 0, 9.5, 0, 0, 250, "1 glass (250 ml)"],
  ["milkshake", "Milkshake, chocolate", "drinks", 460, 3.5, 13.0, 5.0, 0.2, 300, "1 glass (300 ml)"],
  ["energy-drink-generic", "Energy drink, generic", "drinks", 190, 0, 11, 0, 0, 250, "1 can (250 ml)"],

  // ---------------- Fruit & veg ----------------
  ["apple", "Apple, with skin", "fresh", 220, 0.3, 12.0, 0.3, 2.4, 150, "1 medium (150 g)"],
  ["banana", "Banana", "fresh", 370, 1.1, 20.0, 0.3, 2.6, 120, "1 medium (120 g)"],
  ["orange", "Orange", "fresh", 200, 1.0, 10.5, 0.2, 2.4, 150, "1 medium (150 g)"],
  ["avocado", "Avocado", "fresh", 620, 2.0, 1.8, 15.0, 6.7, 100, "½ medium (100 g)"],
  ["tomato", "Tomato", "fresh", 80, 0.9, 3.5, 0.2, 1.2, 120, "1 medium (120 g)"],
  ["carrot", "Carrot", "fresh", 150, 0.9, 7.5, 0.3, 2.8, 80, "1 medium (80 g)"],
  ["spinach-cooked", "Spinach, cooked", "fresh", 120, 2.4, 2.5, 0.5, 2.0, 100, "½ cup (100 g)"],
  ["cabbage-cooked", "Cabbage, cooked", "fresh", 110, 1.3, 5.0, 0.2, 2.0, 100, "1 cup (100 g)"],
  ["grapes", "Grapes", "fresh", 290, 0.6, 16.5, 0.2, 0.9, 100, "1 handful (100 g)"],
  ["watermelon", "Watermelon", "fresh", 130, 0.6, 7.0, 0.2, 0.4, 200, "2 slices (200 g)"],
  ["salad-greens", "Salad greens, mixed", "fresh", 70, 1.4, 2.5, 0.2, 1.8, 80, "1 bowl (80 g)"],
  ["cauliflower", "Cauliflower, cooked", "fresh", 110, 1.9, 4.5, 0.3, 2.0, 100, "1 cup (100 g)"],
  ["green-beans", "Green beans, cooked", "fresh", 130, 1.8, 6.0, 0.2, 3.0, 100, "1 cup (100 g)"],

  // ---------------- Dairy & breakfast ----------------
  ["milk-full", "Milk, full cream", "dairy", 274, 2.8, 5.2, 3.7, 0, 250, "1 cup (250 ml)"],
  ["milk-lowfat", "Milk, low fat", "dairy", 195, 3.4, 4.8, 1.5, 0, 250, "1 cup (250 ml)"],
  ["yoghurt-double", "Yoghurt, plain double cream", "dairy", 400, 4.0, 4.5, 7.0, 0, 150, "1 tub (150 g)"],
  ["yoghurt-fruit", "Yoghurt, low-fat fruit", "dairy", 340, 3.8, 13.0, 1.5, 0.3, 150, "1 tub (150 g)"],
  ["cheddar", "Cheddar cheese", "dairy", 1650, 25.0, 0.5, 34.0, 0, 30, "1 slice (30 g)"],
  ["cottage-cheese", "Cottage cheese, low fat", "dairy", 330, 11.0, 4.0, 2.0, 0, 100, "½ cup (100 g)"],
  ["baked-beans-toast", "Beans on toast (2 slices)", "dairy", 960, 10.0, 38.0, 4.0, 6.0, 250, "2 slices + beans (250 g)"],

  // ---------------- Fast food ----------------
  ["cheeseburger", "Cheeseburger", "fastfood", 1050, 13.0, 24.0, 11.0, 1.5, 180, "1 burger (180 g)"],
  ["chicken-burger", "Chicken burger, fried", "fastfood", 950, 14.0, 23.0, 9.0, 1.5, 200, "1 burger (200 g)"],
  ["fried-chicken-piece", "Fried chicken piece", "fastfood", 1000, 20.0, 8.0, 15.0, 0.5, 120, "1 piece (120 g)"],
  ["pizza-slice", "Pizza slice, cheese & tomato", "fastfood", 1050, 11.0, 28.0, 10.0, 1.8, 110, "1 slice (110 g)"],
  ["fries", "French fries", "fastfood", 1250, 3.8, 38.0, 15.0, 3.0, 150, "1 medium (150 g)"],
  ["nuggets", "Chicken nuggets", "fastfood", 1030, 14.0, 16.0, 14.0, 1.0, 100, "5 nuggets (100 g)"],
  ["chicken-wrap", "Chicken wrap", "fastfood", 800, 10.0, 22.0, 7.0, 2.0, 220, "1 wrap (220 g)"],
  ["cheese-tomato-sandwich", "Cheese & tomato sandwich (home)", "fastfood", 1080, 12.0, 30.0, 10.0, 3.5, 160, "1 sandwich (160 g)"],
  ["hot-dog", "Hot dog with sauce", "fastfood", 1080, 9.0, 26.0, 13.0, 1.5, 160, "1 hot dog (160 g)"],
  ["pie-steak", "Steak & kidney pie", "fastfood", 1100, 9.0, 28.0, 13.0, 1.5, 150, "1 pie (150 g)"],
  ["samoosa", "Samoosa, potato (fried)", "fastfood", 1080, 5.0, 26.0, 15.0, 2.5, 60, "2 samoosas (60 g)"],
];

function build(): FoodItem[] {
  return ROWS.map((r) => {
    const [id, name, category, kj, protein, carbs, fat, fibre, servingG, servingLabel, brand, barcode] = r;
    return {
      id: `sa-${id}`,
      name,
      brand,
      category,
      kj,
      protein,
      carbs,
      fat,
      fibre,
      servingG,
      servingLabel,
      barcode,
      verified: true,
      custom: false,
      updatedAt: 0,
    };
  });
}

export const SEED_FOODS: FoodItem[] = build();

/** Plate Builder components: groups → seed food ids with S / M / L gram portions. */
export const PLATE_GROUPS: { key: string; title: string; emoji: string; hint: string; options: { foodId: string; label: string; s: number; m: number; l: number }[] }[] = [
  {
    key: "starch",
    title: "Starch",
    emoji: "🍚",
    hint: "Pick one (or be honest and pick two)",
    options: [
      { foodId: "sa-pap-soft", label: "Pap", s: 150, m: 250, l: 350 },
      { foodId: "sa-phutu", label: "Phutu", s: 120, m: 200, l: 280 },
      { foodId: "sa-rice-white", label: "Rice", s: 120, m: 200, l: 300 },
      { foodId: "sa-samp-beans", label: "Samp & beans", s: 150, m: 250, l: 350 },
      { foodId: "sa-potato-boiled", label: "Potatoes", s: 100, m: 150, l: 250 },
      { foodId: "sa-bread-white", label: "Bread (slices)", s: 30, m: 60, l: 90 },
      { foodId: "sa-roti", label: "Roti", s: 60, m: 120, l: 180 },
      { foodId: "sa-mielie", label: "Mielie", s: 100, m: 150, l: 300 },
    ],
  },
  {
    key: "protein",
    title: "Protein",
    emoji: "🍗",
    hint: "The main event",
    options: [
      { foodId: "sa-boerewors", label: "Boerewors", s: 80, m: 120, l: 200 },
      { foodId: "sa-beef-steak", label: "Steak", s: 100, m: 150, l: 250 },
      { foodId: "sa-chicken-thigh", label: "Chicken thigh", s: 80, m: 120, l: 200 },
      { foodId: "sa-chicken-breast", label: "Chicken breast", s: 80, m: 120, l: 200 },
      { foodId: "sa-lamb-chops", label: "Lamb chops", s: 80, m: 120, l: 200 },
      { foodId: "sa-hake-grilled", label: "Hake", s: 100, m: 150, l: 220 },
      { foodId: "sa-egg-fried", label: "Fried egg", s: 50, m: 100, l: 150 },
      { foodId: "sa-pilchards-tin", label: "Pilchards", s: 80, m: 120, l: 180 },
    ],
  },
  {
    key: "veg",
    title: "Veg & salad",
    emoji: "🥬",
    hint: "Colour on the plate",
    options: [
      { foodId: "sa-chakalaka", label: "Chakalaka", s: 60, m: 100, l: 150 },
      { foodId: "sa-cream-spinach", label: "Cream spinach", s: 60, m: 100, l: 150 },
      { foodId: "sa-pumpkin", label: "Pumpkin", s: 80, m: 120, l: 200 },
      { foodId: "sa-butternut", label: "Butternut", s: 100, m: 150, l: 250 },
      { foodId: "sa-coleslaw", label: "Coleslaw", s: 60, m: 100, l: 150 },
      { foodId: "sa-three-bean", label: "Three-bean salad", s: 80, m: 120, l: 180 },
      { foodId: "sa-salad-greens", label: "Salad greens", s: 50, m: 80, l: 120 },
      { foodId: "sa-green-beans", label: "Green beans", s: 80, m: 100, l: 150 },
    ],
  },
  {
    key: "sauce",
    title: "Sauce & extras",
    emoji: "🥄",
    hint: "The little spoons that count",
    options: [
      { foodId: "sa-mrs-balls", label: "Chutney", s: 10, m: 15, l: 30 },
      { foodId: "sa-all-gold-tomato", label: "Tomato sauce", s: 10, m: 16, l: 30 },
      { foodId: "sa-perinaise-hot", label: "Peri-naise", s: 10, m: 15, l: 30 },
      { foodId: "sa-atchar", label: "Atchar", s: 10, m: 20, l: 40 },
      { foodId: "sa-avocado", label: "Avocado", s: 50, m: 100, l: 150 },
      { foodId: "sa-biltong-beef", label: "Biltong", s: 20, m: 30, l: 50 },
    ],
  },
];

export const SEED_BY_ID: Map<string, FoodItem> = new Map(SEED_FOODS.map((f) => [f.id, f]));

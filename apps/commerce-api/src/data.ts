
import { readFileSync } from "node:fs";
import { z } from "zod";

// Restaurant data validation
const RestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number()
});

// Dish data validation
const DishSchema = z.object({
  id: z.string(),
  restaurant_id: z.string(),
  name: z.string(),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number(),
  allergens: z.array(z.string()),
  price: z.number(),
  prep_minutes: z.number(),
  rating: z.number()
});

// Load files relative to this source file
const restaurantsFile = new URL(
  "../../../data/twiggy_genie_v1/restaurants.json",
  import.meta.url
);

const dishesFile = new URL(
  "../../../data/twiggy_genie_v1/dishes.json",
  import.meta.url
);

const restaurantData = JSON.parse(
  readFileSync(restaurantsFile, "utf8")
);

const dishData = JSON.parse(
  readFileSync(dishesFile, "utf8")
);

// Validate the complete datasets before using them
export const restaurants = z.array(RestaurantSchema).parse(restaurantData);
export const dishes = z.array(DishSchema).parse(dishData);

console.log(`Loaded ${restaurants.length} restaurants.`);
console.log(`Loaded ${dishes.length} dishes.`);

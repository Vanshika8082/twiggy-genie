import type { FastifyInstance } from "fastify";
import { prisma } from "../db.js";
import { restaurants, dishes } from "../data.js";

function normalizeAllergen(value: string): string {
  const normalized = value.toLowerCase().trim();

  const aliases: Record<string, string> = {
    peanuts: "peanut",
    "tree nuts": "tree_nut",
    "tree nut": "tree_nut",
  };

  return aliases[normalized] ?? normalized;
}

export async function recommendationRoutes(app: FastifyInstance) {
  app.get("/api/recommendations", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      });

      if (!user || !user.profile) {
        return reply.code(404).send({
          error: "User profile not found",
        });
      }

      const profile = user.profile;

      const blockedAllergens = new Set(
        profile.allergens.map(normalizeAllergen)
      );

      const eligibleRestaurants = restaurants.filter(
        (restaurant) =>
          restaurant.city.toLowerCase() === profile.city.toLowerCase() &&
          restaurant.is_open
      );

      const eligibleRestaurantIds = new Set(
        eligibleRestaurants.map((restaurant) => restaurant.id)
      );

      const recommendations = dishes.filter((dish) => {
        if (!eligibleRestaurantIds.has(dish.restaurant_id)) {
          return false;
        }

        if (dish.price > profile.defaultBudget) {
          return false;
        }

        if (
          profile.diet === "VEG" &&
          dish.veg_type !== "veg"
        ) {
          return false;
        }

        if (
          profile.diet === "EGGETARIAN" &&
          !["veg", "egg"].includes(dish.veg_type)
        ) {
          return false;
        }

        if (
          profile.diet === "JAIN" &&
          (dish.veg_type !== "veg" || !dish.jain_friendly)
        ) {
          return false;
        }

        const dishAllergens = dish.allergens.map(normalizeAllergen);

        if (
          dishAllergens.some((allergen) =>
            blockedAllergens.has(allergen)
          )
        ) {
          return false;
        }

        return true;
      });

      return reply.send({
        success: true,
        profile: {
          city: profile.city,
          diet: profile.diet,
          budget: profile.defaultBudget,
          allergens: profile.allergens,
        },
        count: recommendations.length,
        recommendations: recommendations.map((dish) => ({
          ...dish,
          restaurant: eligibleRestaurants.find(
            (restaurant) => restaurant.id === dish.restaurant_id
          ),
        })),
      });
    } catch {
      return reply.code(401).send({
        error: "Unauthorized",
      });
    }
  });
}
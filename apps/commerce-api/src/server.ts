
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import "dotenv/config";

import { restaurants, dishes } from "./data.js";

const app = Fastify({
  logger: true
});

async function startServer() {
  await app.register(helmet);

  await app.register(cors, {
    origin: true
  });

  // Health check
  app.get("/health", async () => {
    return {
      success: true,
      service: "Twiggy Genie Commerce API",
      status: "running"
    };
  });

  // List all restaurants
  
  // Search restaurants with filters
  app.get<{
    Querystring: {
      city?: string;
      cuisine?: string;
      open?: string;
      minRating?: string;
    };
  }>("/api/restaurants", async (request) => {
    const { city, cuisine, open, minRating } = request.query;

    let results = [...restaurants];

    if (city) {
      results = results.filter(
        (r) => r.city.toLowerCase() === city.toLowerCase()
      );
    }

    if (cuisine) {
      results = results.filter(
        (r) => r.cuisine.toLowerCase().includes(cuisine.toLowerCase())
      );
    }

    if (open === "true") {
      results = results.filter((r) => r.is_open);
    }

    if (minRating) {
      const rating = Number(minRating);

      if (Number.isFinite(rating)) {
        results = results.filter((r) => r.rating >= rating);
      }
    }

    return {
      success: true,
      count: results.length,
      restaurants: results
    };
  });


  // Get a restaurant's menu
  
  // Get restaurant menu with dietary and allergen filters
  app.get<{
    Params: { restaurantId: string };
    Querystring: {
      diet?: string;
      allergens?: string;
      jain?: string;
    };
  }>(
    "/api/restaurants/:restaurantId/menu",
    async (request, reply) => {
      const restaurant = restaurants.find(
        (item) => item.id === request.params.restaurantId
      );

      if (!restaurant) {
        return reply.code(404).send({
          success: false,
          message: "Restaurant not found"
        });
      }

      const { diet, allergens, jain } = request.query;

      let menu = dishes.filter(
        (dish) => dish.restaurant_id === restaurant.id
      );

      // Vegetarian users cannot receive egg or non-vegetarian dishes.
      if (diet === "veg") {
        menu = menu.filter((dish) => dish.veg_type === "veg");
      }

      // Eggetarian users can receive vegetarian and egg dishes.
      if (diet === "eggetarian") {
        menu = menu.filter(
          (dish) => dish.veg_type === "veg" || dish.veg_type === "egg"
        );
      }

      // Jain preference requires an explicitly Jain-friendly dish.
      if (jain === "true") {
        menu = menu.filter((dish) => dish.jain_friendly === true);
      }

      // Exclude dishes containing any requested allergens.
      if (allergens) {
        const blockedAllergens = allergens
          .split(",")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean);

        menu = menu.filter((dish) => {
          const dishAllergens = dish.allergens.map(
            (item) => item.toLowerCase()
          );

          return !blockedAllergens.some(
            (allergen) => dishAllergens.includes(allergen)
          );
        });
      }

      return {
        success: true,
        restaurant,
        count: menu.length,
        menu
      };
    }
  );


  // Search dishes across all restaurants
  app.get<{
    Querystring: {
      q?: string;
      city?: string;
      maxPrice?: string;
      diet?: string;
    };
  }>("/api/dishes", async (request) => {
    const { q, city, maxPrice, diet } = request.query;

    let results = [...dishes];

    if (q) {
      results = results.filter((dish) =>
        dish.name.toLowerCase().includes(q.toLowerCase())
      );
    }

    if (city) {
      const cityRestaurantIds = new Set(
        restaurants
          .filter(
            (restaurant) =>
              restaurant.city.toLowerCase() === city.toLowerCase()
          )
          .map((restaurant) => restaurant.id)
      );

      results = results.filter((dish) =>
        cityRestaurantIds.has(dish.restaurant_id)
      );
    }

    if (maxPrice) {
      const price = Number(maxPrice);

      if (Number.isFinite(price) && price >= 0) {
        results = results.filter((dish) => dish.price <= price);
      }
    }

    if (diet === "veg") {
      results = results.filter((dish) => dish.veg_type === "veg");
    }

    if (diet === "eggetarian") {
      results = results.filter(
        (dish) => dish.veg_type === "veg" || dish.veg_type === "egg"
      );
    }

    return {
      success: true,
      count: results.length,
      dishes: results
    };
  });

  const port = Number(process.env.PORT) || 4000;

  try {
    await app.listen({
      port,
      host: "0.0.0.0"
    });

    console.log(`Commerce API running on port ${port}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

startServer();

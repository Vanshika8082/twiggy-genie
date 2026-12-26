
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { restaurants, dishes } from "../data.js";

const AddToCartSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

const normalizeAllergen = (value: string) =>
  value.toLowerCase().replace(/s$/, "").replace(/[\s-]+/g, "_");

export async function cartRoutes(app: FastifyInstance) {
  // Add an item to the authenticated user's cart
  app.post("/api/cart/items", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;
      const parsed = AddToCartSchema.safeParse(request.body);

      if (!parsed.success) {
        return reply.code(400).send({ error: "Invalid cart item" });
      }

      const { dishId, quantity } = parsed.data;
      const dish = dishes.find((item) => item.id === dishId);

      if (!dish) {
        return reply.code(404).send({ error: "Dish not found" });
      }

      const restaurant = restaurants.find(
        (item) => item.id === dish.restaurant_id
      );

      if (!restaurant || !restaurant.is_open) {
        return reply.code(400).send({
          error: "Restaurant is closed or unavailable",
        });
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      });

      if (!user?.profile) {
        return reply.code(404).send({
          error: "User profile not found",
        });
      }

      const profile = user.profile;

      if (profile.diet === "VEG" && dish.veg_type !== "veg") {
        return reply.code(403).send({
          error: "Your vegetarian profile cannot order this dish",
        });
      }

      if (
        profile.diet === "EGGETARIAN" &&
        !["veg", "egg"].includes(dish.veg_type)
      ) {
        return reply.code(403).send({
          error: "This dish does not match your dietary profile",
        });
      }

      if (
        profile.diet === "JAIN" &&
        (dish.veg_type !== "veg" || !dish.jain_friendly)
      ) {
        return reply.code(403).send({
          error: "This dish is not explicitly Jain-friendly",
        });
      }

      if (dish.price > profile.defaultBudget) {
        return reply.code(403).send({
          error: "Dish exceeds your default budget",
        });
      }

      const blockedAllergens = new Set(
        profile.allergens.map(normalizeAllergen)
      );

      const dishAllergens = dish.allergens.map(normalizeAllergen);

      if (dishAllergens.some((item) => blockedAllergens.has(item))) {
        return reply.code(403).send({
          error: "This dish contains a restricted allergen",
        });
      }

      const cart = await prisma.cart.upsert({
        where: { id: `cart-${userId}` },
        create: { id: `cart-${userId}`, userId },
        update: {},
      });

      const existingItems = await prisma.cartItem.findMany({
        where: { cartId: cart.id },
      });

      const containsDifferentRestaurant = existingItems.some((item) => {
        const existingDish = dishes.find(
          (candidate) => candidate.id === item.dishId
        );

        return (
          !existingDish ||
          existingDish.restaurant_id !== dish.restaurant_id
        );
      });

      if (containsDifferentRestaurant) {
        return reply.code(409).send({
          error:
            "Your cart already contains items from another restaurant. Clear your cart before ordering from this restaurant.",
        });
      }

      const item = await prisma.cartItem.upsert({
        where: {
          cartId_dishId: { cartId: cart.id, dishId },
        },
        create: {
          cartId: cart.id,
          dishId,
          quantity,
          unitPrice: dish.price,
        },
        update: {
          quantity: { increment: quantity },
          unitPrice: dish.price,
        },
      });

      await prisma.orderConfirmation.deleteMany({
        where: { userId, usedAt: null },
      });

      return reply.code(201).send({
        success: true,
        message: "Item added to cart",
        item,
      });
    } catch (error) {
      request.log.error(error);
      return reply.code(401).send({
        error: "Unable to add item to cart",
      });
    }
  });

  // View the authenticated user's cart
  app.get("/api/cart", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;

      const cart = await prisma.cart.findUnique({
        where: { id: `cart-${userId}` },
        include: { items: true },
      });

      return reply.send({ success: true, cart });
    } catch (error) {
      request.log.error(error);
      return reply.code(401).send({ error: "Unauthorized" });
    }
  });

  // Clear only the authenticated user's cart
  app.delete("/api/cart", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;
      const cartId = `cart-${userId}`;

      await prisma.$transaction([
        prisma.cartItem.deleteMany({
          where: { cartId },
        }),
        prisma.orderConfirmation.deleteMany({
          where: { userId, usedAt: null },
        }),
      ]);

      return reply.send({
        success: true,
        message: "Cart cleared successfully",
      });
    } catch (error) {
      request.log.error(error);
      return reply.code(401).send({ error: "Unable to clear cart" });
    }
  });
}

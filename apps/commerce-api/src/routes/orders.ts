
import type { FastifyInstance } from "fastify";
import { createHash, randomUUID } from "node:crypto";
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

function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateCartHash(
  items: Array<{
    dishId: string;
    quantity: number;
    unitPrice: number;
  }>
): string {
  const normalized = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId));

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

export async function orderRoutes(app: FastifyInstance) {
  app.post("/api/orders/preview", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          profile: true,
          addresses: {
            where: { isDefault: true },
          },
        },
      });

      if (!user || !user.profile) {
        return reply.code(404).send({
          error: "User profile not found",
        });
      }

      const cart = await prisma.cart.findFirst({
        where: { userId },
        include: { items: true },
      });

      if (!cart || cart.items.length === 0) {
        return reply.code(400).send({
          error: "Your cart is empty",
        });
      }

      const firstDish = dishes.find(
        (dish) => dish.id === cart.items[0].dishId
      );

      if (!firstDish) {
        return reply.code(400).send({
          error: "Dish no longer exists",
        });
      }

      const restaurant = restaurants.find(
        (item) => item.id === firstDish.restaurant_id
      );

      if (!restaurant || !restaurant.is_open) {
        return reply.code(400).send({
          error: "Restaurant is closed or unavailable",
        });
      }

      const blockedAllergens = new Set(
        user.profile.allergens.map(normalizeAllergen)
      );

      let totalAmount = 0;
      let preparationMinutes = 0;

      for (const item of cart.items) {
        const dish = dishes.find(
          (entry) => entry.id === item.dishId
        );

        if (!dish) {
          return reply.code(400).send({
            error: `Dish ${item.dishId} no longer exists`,
          });
        }

        if (dish.restaurant_id !== restaurant.id) {
          return reply.code(400).send({
            error: "Your cart contains dishes from multiple restaurants",
          });
        }

        if (
          user.profile.diet === "VEG" &&
          dish.veg_type !== "veg"
        ) {
          return reply.code(403).send({
            error: "Cart contains a non-vegetarian dish",
          });
        }

        if (
          user.profile.diet === "EGGETARIAN" &&
          !["veg", "egg"].includes(dish.veg_type)
        ) {
          return reply.code(403).send({
            error: "Cart contains a dish outside your dietary preference",
          });
        }

        if (
          user.profile.diet === "JAIN" &&
          (dish.veg_type !== "veg" || !dish.jain_friendly)
        ) {
          return reply.code(403).send({
            error: "Cart contains a dish that is not explicitly Jain-friendly",
          });
        }

        const dishAllergens = dish.allergens.map(normalizeAllergen);

        if (
          dishAllergens.some((allergen) =>
            blockedAllergens.has(allergen)
          )
        ) {
          return reply.code(403).send({
            error: `Dish ${dish.name} contains a restricted allergen`,
          });
        }

        if (item.unitPrice !== dish.price) {
          return reply.code(409).send({
            error: "Dish price changed. Please update your cart.",
          });
        }

        totalAmount += item.unitPrice * item.quantity;
        preparationMinutes = Math.max(
          preparationMinutes,
          dish.prep_minutes
        );
      }

      if (totalAmount > 2000) {
        return reply.code(400).send({
          error: "Orders above ₹2,000 require additional confirmation",
          totalAmount,
        });
      }

      const address = user.addresses[0];

      const travelMinutes =
        address?.latitude != null && address?.longitude != null
          ? Math.ceil(
              calculateDistanceKm(
                restaurant.lat,
                restaurant.lng,
                address.latitude,
                address.longitude
              ) / 25 * 60
            )
          : 30;

      const estimatedMinutes = preparationMinutes + travelMinutes;

      const cartHash = calculateCartHash(
        cart.items.map((item) => ({
          dishId: item.dishId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
      );

      const confirmationId = randomUUID();

      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await prisma.$transaction([
        prisma.orderConfirmation.deleteMany({
          where: {
            userId,
            usedAt: null,
          },
        }),
        prisma.orderConfirmation.create({
          data: {
            id: confirmationId,
            userId,
            cartHash,
            expiresAt,
          },
        }),
      ]);

      return reply.send({
        success: true,
        restaurant: restaurant.name,
        items: cart.items,
        totalAmount,
        estimatedMinutes,
        deliveryAddress: address?.line1 ?? user.profile.city,
        confirmationId,
        expiresAt,
        requiresConfirmation: true,
      });
    } catch (error) {
      request.log.error(error);

      return reply.code(401).send({
        error: "Unable to preview order",
      });
    }
  });

  
  // Place an order only with a valid, unused confirmation ID.
  app.post("/api/orders/place", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;

      const body = request.body as {
        confirmationId?: string;
      };

      if (!body?.confirmationId) {
        return reply.code(400).send({
          error: "A confirmationId is required",
        });
      }

      const result = await prisma.$transaction(
        async (tx) => {
          const confirmation =
            await tx.orderConfirmation.findFirst({
              where: {
                id: body.confirmationId,
                userId,
                usedAt: null,
                expiresAt: { gt: new Date() },
              },
            });

          if (!confirmation) {
            throw new Error("INVALID_CONFIRMATION");
          }

          const cart = await tx.cart.findFirst({
            where: { userId },
            include: { items: true },
          });

          if (!cart || cart.items.length === 0) {
            throw new Error("EMPTY_CART");
          }

          const cartHash = calculateCartHash(
            cart.items.map((item) => ({
              dishId: item.dishId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            }))
          );

          if (cartHash !== confirmation.cartHash) {
            throw new Error("CART_CHANGED");
          }

          const user = await tx.user.findUnique({
            where: { id: userId },
            include: {
              profile: true,
              addresses: {
                where: { isDefault: true },
              },
            },
          });

          if (!user?.profile) {
            throw new Error("PROFILE_NOT_FOUND");
          }

          const firstDish = dishes.find(
            (dish) => dish.id === cart.items[0].dishId
          );

          if (!firstDish) {
            throw new Error("DISH_NOT_FOUND");
          }

          const restaurant = restaurants.find(
            (item) => item.id === firstDish.restaurant_id
          );

          if (!restaurant || !restaurant.is_open) {
            throw new Error("RESTAURANT_UNAVAILABLE");
          }

          const blockedAllergens = new Set(
            user.profile.allergens.map(normalizeAllergen)
          );

          let totalAmount = 0;
          let preparationMinutes = 0;

          for (const item of cart.items) {
            const dish = dishes.find(
              (entry) => entry.id === item.dishId
            );

            if (!dish || dish.restaurant_id !== restaurant.id) {
              throw new Error("INVALID_CART_DISH");
            }

            if (
              user.profile.diet === "VEG" &&
              dish.veg_type !== "veg"
            ) {
              throw new Error("DIET_RESTRICTION");
            }

            if (
              user.profile.diet === "EGGETARIAN" &&
              !["veg", "egg"].includes(dish.veg_type)
            ) {
              throw new Error("DIET_RESTRICTION");
            }

            if (
              user.profile.diet === "JAIN" &&
              (dish.veg_type !== "veg" || !dish.jain_friendly)
            ) {
              throw new Error("DIET_RESTRICTION");
            }

            if (
              dish.allergens.some((allergen) =>
                blockedAllergens.has(normalizeAllergen(allergen))
              )
            ) {
              throw new Error("ALLERGEN_RESTRICTION");
            }

            if (item.unitPrice !== dish.price) {
              throw new Error("PRICE_CHANGED");
            }

            totalAmount += item.unitPrice * item.quantity;
            preparationMinutes = Math.max(
              preparationMinutes,
              dish.prep_minutes
            );
          }

          if (totalAmount > 2000) {
            throw new Error("HIGH_VALUE_ORDER");
          }

          const address = user.addresses[0];

          const travelMinutes =
            address?.latitude != null &&
            address?.longitude != null
              ? Math.ceil(
                  calculateDistanceKm(
                    restaurant.lat,
                    restaurant.lng,
                    address.latitude,
                    address.longitude
                  ) / 25 * 60
                )
              : 30;

          // Claim the confirmation exactly once.
          const claimed = await tx.orderConfirmation.updateMany({
            where: {
              id: confirmation.id,
              userId,
              usedAt: null,
              expiresAt: { gt: new Date() },
            },
            data: {
              usedAt: new Date(),
            },
          });

          if (claimed.count !== 1) {
            throw new Error("INVALID_CONFIRMATION");
          }

          const order = await tx.order.create({
            data: {
              userId,
              restaurantId: restaurant.id,
              totalAmount,
              deliveryAddress:
                address?.line1 ?? user.profile.city,
              estimatedMinutes:
                preparationMinutes + travelMinutes,
              items: {
                create: cart.items.map((item) => {
                  const dish = dishes.find(
                    (entry) => entry.id === item.dishId
                  )!;

                  return {
                    dishId: dish.id,
                    dishName: dish.name,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                  };
                }),
              },
            },
            include: { items: true },
          });

          await tx.cartItem.deleteMany({
            where: { cartId: cart.id },
          });

          return order;
        },
        {
          isolationLevel: "Serializable",
        }
      );

      return reply.code(201).send({
        success: true,
        message: "Order placed successfully",
        order: result,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "";

      const errors: Record<string, string> = {
        INVALID_CONFIRMATION:
          "Confirmation is invalid, expired, or already used",
        EMPTY_CART: "Your cart is empty",
        CART_CHANGED:
          "Your cart changed after preview. Please preview again.",
        PROFILE_NOT_FOUND: "User profile not found",
        DISH_NOT_FOUND: "Dish no longer exists",
        RESTAURANT_UNAVAILABLE:
          "Restaurant is closed or unavailable",
        INVALID_CART_DISH:
          "Cart contains an invalid or incompatible restaurant item",
        DIET_RESTRICTION:
          "Cart violates your dietary restrictions",
        ALLERGEN_RESTRICTION:
          "Cart contains a restricted allergen",
        PRICE_CHANGED:
          "Dish price changed. Please preview your cart again.",
        HIGH_VALUE_ORDER:
          "Orders above ₹2,000 require additional confirmation",
      };

      if (errors[message]) {
        return reply.code(400).send({
          error: errors[message],
        });
      }

      request.log.error(error);

      return reply.code(500).send({
        error: "Unable to place order",
      });
    }
  });

  // Track an order belonging to the authenticated user.
  app.get("/api/orders/:id", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;
      const { id } = request.params as { id: string };

      const order = await prisma.order.findFirst({
        where: {
          id,
          userId,
        },
        include: {
          items: true,
        },
      });

      if (!order) {
        return reply.code(404).send({
          error: "Order not found",
        });
      }

      return reply.send({
        success: true,
        order,
      });
    } catch (error) {
      request.log.error(error);

      return reply.code(401).send({
        error: "Unable to retrieve order",
      });
    }
  });

  // Cancel an order belonging to the authenticated user.
  app.post("/api/orders/:id/cancel", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;
      const { id } = request.params as { id: string };

      const order = await prisma.order.findFirst({
        where: {
          id,
          userId,
        },
      });

      if (!order) {
        return reply.code(404).send({
          error: "Order not found",
        });
      }

      if (!["PLACED", "ACCEPTED"].includes(order.status)) {
        return reply.code(400).send({
          error: "This order can no longer be cancelled",
          currentStatus: order.status,
        });
      }

      const updated = await prisma.order.updateMany({
        where: {
          id,
          userId,
          status: order.status,
        },
        data: {
          status: "CANCELLED",
        },
      });

      if (updated.count !== 1) {
        return reply.code(409).send({
          error: "Order status changed. Please try again.",
        });
      }

      return reply.send({
        success: true,
        message: "Order cancelled successfully",
        orderId: id,
        status: "CANCELLED",
      });
    } catch (error) {
      request.log.error(error);

      return reply.code(500).send({
        error: "Unable to cancel order",
      });
    }
  });

}

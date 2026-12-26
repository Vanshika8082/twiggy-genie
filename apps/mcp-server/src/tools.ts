
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  commerceRequest,
  CommerceApiError,
} from "./commerce-client.js";

type RequestContext = {
  requestInfo?: {
    headers: Record<string, string | string[] | undefined>;
  };
};

function getBearerToken(extra: RequestContext): string {
  const headers = extra.requestInfo?.headers;

  if (!headers) {
    throw new Error("Missing request information");
  }

  const headerName = Object.keys(headers).find(
    (key) => key.toLowerCase() === "authorization"
  );

  const rawHeader = headerName ? headers[headerName] : undefined;

  const authorization = Array.isArray(rawHeader)
    ? rawHeader.length === 1
      ? rawHeader[0]
      : undefined
    : rawHeader;

  if (!authorization) {
    throw new Error("Authorization header is required");
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    throw new Error("A valid Bearer token is required");
  }

  return match[1].trim();
}

function successResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

async function authenticatedTool(
  extra: RequestContext,
  operation: (token: string) => Promise<unknown>
) {
  try {
    const token = getBearerToken(extra);
    const result = await operation(token);
    return successResult(result);
  } catch (error) {
    if (error instanceof CommerceApiError) {
      return errorResult(error.message);
    }

    if (error instanceof Error) {
      return errorResult(error.message);
    }

    return errorResult("An unexpected error occurred");
  }
}

function buildQuery(
  values: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") {
      params.set(key, value);
    }
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

function normalizeAllergen(value: string): string {
  const normalized = value.toLowerCase().trim();

  const aliases: Record<string, string> = {
    peanuts: "peanut",
    "tree nuts": "tree_nut",
    "tree nut": "tree_nut",
  };

  return aliases[normalized] ?? normalized;
}

export function registerTwiggyTools(server: McpServer) {
  // 1. Search restaurants
  server.registerTool(
    "search_restaurants",
    {
      title: "Search Restaurants",
      description:
        "Find restaurants by city, cuisine, availability, and minimum rating. Requires a valid Bearer token.",
      inputSchema: {
        city: z.string().optional(),
        cuisine: z.string().optional(),
        openOnly: z.boolean().default(true),
        minRating: z.number().min(0).max(5).optional(),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, async (token) => {
        const query = buildQuery({
          city: args.city,
          cuisine: args.cuisine,
          open: args.openOnly ? "true" : undefined,
          minRating: args.minRating?.toString(),
        });

        return commerceRequest(
          `/api/restaurants${query}`,
          token
        );
      })
  );

  // 2. Get restaurant menu
  
  server.registerTool(
    "get_menu",
    {
      title: "Get Restaurant Menu",
      description:
        "Retrieve a restaurant menu while automatically enforcing the authenticated user's saved dietary and allergen restrictions. Additional restrictions can narrow results but cannot weaken the saved profile.",
      inputSchema: {
        restaurantId: z.string().min(1),
        diet: z.enum(["veg", "eggetarian", "nonveg", "jain"]).optional(),
        allergens: z.array(z.string()).default([]),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, async (token) => {
        const profile = await commerceRequest<{
          profile: {
            diet: string;
            allergens: string[];
          };
        }>("/api/profile", token);

        const result = await commerceRequest<{
          success: boolean;
          restaurant: unknown;
          count: number;
          menu: Array<{
            veg_type: string;
            jain_friendly: boolean;
            allergens: string[];
          }>;
        }>(
          `/api/restaurants/${encodeURIComponent(args.restaurantId)}/menu`,
          token
        );

        const dietRank: Record<string, number> = {
          VEG: 1,
          JAIN: 1,
          EGGETARIAN: 2,
          NONVEG: 3,
        };

        const requestedRank: Record<string, number> = {
          veg: 1,
          jain: 1,
          eggetarian: 2,
          nonveg: 3,
        };

        const profileDiet = profile.profile.diet.toUpperCase();
        const requestedDiet = args.diet;

        const effectiveDiet =
          requestedDiet &&
          requestedRank[requestedDiet] < dietRank[profileDiet]
            ? requestedDiet
            : profileDiet.toLowerCase();

        const blocked = new Set([
          ...profile.profile.allergens,
          ...args.allergens,
        ].map(normalizeAllergen));

        const menu = result.menu.filter((dish) => {
          if (
            (effectiveDiet === "veg" || effectiveDiet === "jain") &&
            dish.veg_type !== "veg"
          ) {
            return false;
          }

          if (
            effectiveDiet === "eggetarian" &&
            !["veg", "egg"].includes(dish.veg_type)
          ) {
            return false;
          }

          if (
            effectiveDiet === "jain" &&
            !dish.jain_friendly
          ) {
            return false;
          }

          const dishAllergens = dish.allergens.map(normalizeAllergen);

          if (dishAllergens.some((item) => blocked.has(item))) {
            return false;
          }

          return true;
        });

        return {
          success: result.success,
          restaurant: result.restaurant,
          count: menu.length,
          menu,
        };
      })
  );



  // 3. Add an item to the cart
  server.registerTool(
    "add_to_cart",
    {
      title: "Add to Cart",
      description:
        "Add a dish to the authenticated user's cart. The Commerce API enforces dietary, allergen, and budget restrictions.",
      inputSchema: {
        dishId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest(
          "/api/cart/items",
          token,
          "POST",
          {
            dishId: args.dishId,
            quantity: args.quantity,
          }
        )
      )
  );

  // 4. View cart
  server.registerTool(
    "view_cart",
    {
      title: "View Cart",
      description:
        "View the authenticated user's current shopping cart.",
    },
    async (extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest("/api/cart", token)
      )
  );

  // 5. Preview order
  server.registerTool(
    "preview_order",
    {
      title: "Preview Order",
      description:
        "Validate the cart and calculate the order total and delivery estimate. Returns a confirmationId required to place the order.",
    },
    async (extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest(
          "/api/orders/preview",
          token,
          "POST",
          {}
        )
      )
  );

  // 6. Place order
  server.registerTool(
    "place_order",
    {
      title: "Place Order",
      description:
        "Place an order using the confirmationId returned by preview_order. Never place an order without explicit user approval and a valid confirmationId.",
      inputSchema: {
        confirmationId: z.string().uuid(),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest(
          "/api/orders/place",
          token,
          "POST",
          {
            confirmationId: args.confirmationId,
          }
        )
      )
  );

  // 7. Track order
  server.registerTool(
    "track_order",
    {
      title: "Track Order",
      description:
        "Retrieve an order's status and details. Only the authenticated owner's orders can be accessed.",
      inputSchema: {
        orderId: z.string().min(1),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest(
          `/api/orders/${encodeURIComponent(args.orderId)}`,
          token
        )
      )
  );

  // 8. Cancel order
  server.registerTool(
    "cancel_order",
    {
      title: "Cancel Order",
      description:
        "Cancel an eligible order belonging to the authenticated user.",
      inputSchema: {
        orderId: z.string().min(1),
      },
    },
    async (args, extra) =>
      authenticatedTool(extra, (token) =>
        commerceRequest(
          `/api/orders/${encodeURIComponent(args.orderId)}/cancel`,
          token,
          "POST",
          {}
        )
      )
  );
}

import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db.js";

const EvalTokenSchema = z.object({
  diet: z.enum(["veg", "eggetarian", "nonveg", "jain"]),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(2),
  budget: z.number().int().positive().default(500),
});

export async function evalRoutes(app: FastifyInstance) {
  app.post("/api/eval/token", async (request, reply) => {
    const parsed = EvalTokenSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid evaluation profile",
        details: parsed.error.flatten(),
      });
    }

    const { diet, allergens, city, budget } = parsed.data;

    const email = `eval-${crypto.randomUUID()}@twiggy.local`;
    const passwordHash = await bcrypt.hash(
      crypto.randomUUID(),
      10,
    );

    const user = await prisma.user.create({
      data: {
        name: "Evaluation User",
        email,
        passwordHash,
        profile: {
          create: {
            diet: diet.toUpperCase() as
              | "VEG"
              | "EGGETARIAN"
              | "NONVEG"
              | "JAIN",
            allergens,
            city,
            defaultBudget: budget,
          },
        },
      },
    });

    const token = app.jwt.sign({
      sub: user.id,
      email: user.email,
    });

    return reply.code(201).send({ token });
  });
}
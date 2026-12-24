import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db.js";

const SignupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  city: z.string().min(2),
});

const LoginSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1),
});

export async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/signup", async (request, reply) => {
    const parsed = SignupSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid signup details",
        details: parsed.error.flatten(),
      });
    }

    const { name, email, password, city } = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return reply.code(409).send({
        error: "An account with this email already exists",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        profile: {
          create: {
            city,
            diet: "VEG",
            defaultBudget: 500,
            allergens: [],
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    const token = app.jwt.sign({
      sub: user.id,
      email: user.email,
    });

    return reply.code(201).send({ user, token });
  });

  app.post("/api/auth/login", async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid login details",
      });
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return reply.code(401).send({
        error: "Invalid email or password",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      return reply.code(401).send({
        error: "Invalid email or password",
      });
    }

    const token = app.jwt.sign({
      sub: user.id,
      email: user.email,
    });

    return reply.send({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      token,
    });
  });
}
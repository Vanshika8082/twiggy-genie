import type { FastifyInstance } from "fastify";
import { prisma } from "../db.js";

export async function profileRoutes(app: FastifyInstance) {
  app.get("/api/profile", async (request, reply) => {
    try {
      await request.jwtVerify();

      const userId = request.user.sub;

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          profile: true,
          addresses: true,
        },
      });

      if (!user) {
        return reply.code(404).send({ error: "User not found" });
      }

      return reply.send(user);
    } catch {
      return reply.code(401).send({ error: "Unauthorized" });
    }
  });
}

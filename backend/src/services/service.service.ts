import { prisma } from "../config/db";

export async function listServices() {
  return prisma.service.findMany({
    select: {
      id: true,
      code: true,
      name: true,
    },
    orderBy: { id: "asc" },
  });
}

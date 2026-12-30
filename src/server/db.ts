import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "@/generated/prisma/client";

const globalStore = globalThis as unknown as { __db?: PrismaClient };

export const db =
  globalStore.__db ??
  (globalStore.__db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) }));

export type Tx = Prisma.TransactionClient;
export { Prisma };

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_AGENTS = [
  {
    name: "Alex Rivera",
    email: "alex.rivera@support.local",
    isActive: true,
  },
  {
    name: "Samira Patel",
    email: "samira.patel@support.local",
    isActive: true,
  },
];

async function main() {
  for (const agent of DEFAULT_AGENTS) {
    await prisma.supportAgent.upsert({
      where: { email: agent.email },
      update: {
        name: agent.name,
        isActive: agent.isActive,
      },
      create: agent,
    });
  }
}

main()
  .catch((error) => {
    console.error("Failed to seed SupportAgent rows:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

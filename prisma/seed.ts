import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const faqs = [
  {
    question: "How do I reset my corporate SSO password?",
    answer:
      "Visit the identity portal login screen and click 'Forgot Password' to receive a reset link via your backup email or authenticator app.",
    category: "TECH",
  },
  {
    question: "Why can't I connect to the office VPN?",
    answer:
      "Confirm your VPN client is updated to the latest version and approve the MFA push prompt on your mobile device. If it still fails, switch to the secondary gateway.",
    category: "TECH",
  },
  {
    question: "How do I request software license access?",
    answer:
      "Get quick manager approval in writing, then submit an OPS ticket with the tool name and your team cost center so provisioning can grant access.",
    category: "OPS",
  },
  {
    question: "What is the turnaround time for laptop replacements?",
    answer:
      "Standard hardware swaps are fulfilled within 2 business days; urgent broken-device requests marked HIGH priority are handled same-day when stock is available.",
    category: "OPS",
  },
  {
    question: "What are the support desk operating hours?",
    answer:
      "Live coverage runs Monday through Friday, 9:00 AM to 6:00 PM local time. High-priority production incidents are monitored around the clock.",
    category: "GENERAL",
  },
  {
    question: "Where can I check the status of my submitted ticket?",
    answer:
      "Save the reference ID shown after submitting your ticket. You can share that ID in follow-ups so an agent can look up your request right away.",
    category: "GENERAL",
  },
];

async function main() {
  const existingCount = await prisma.faq.count();
  if (existingCount > 0) {
    console.log(`Skipping seed: ${existingCount} FAQs already exist.`);
    return;
  }

  await prisma.faq.createMany({ data: faqs });
  console.log(`Seeded ${faqs.length} FAQs.`);
}

main()
  .catch((error) => {
    console.error("Error seeding FAQs:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

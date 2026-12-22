import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../src/config/db";

function getCurrentQuotaMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

async function seed() {
  const quotaMonth = getCurrentQuotaMonth();

  // 1. Seed the 3 services
  const servicesData = [
    { code: "SERVICE_1", name: "Service 1" },
    { code: "SERVICE_2", name: "Service 2" },
    { code: "SERVICE_3", name: "Service 3" },
  ];

  const services = new Map<string, number>();

  for (const s of servicesData) {
    const record = await prisma.service.upsert({
      where: { code: s.code },
      update: { name: s.name },
      create: s,
    });
    services.set(s.code, record.id);

    // Ensure RotationState row exists for every service (used for row-level locking)
    await prisma.rotationState.upsert({
      where: { serviceId: record.id },
      update: {},
      create: { serviceId: record.id, lastProviderId: null },
    });
  }

  // 2. Seed the 8 providers with monthly quota = 10
  const providersData = [
    { code: "P1", name: "Provider 1", email: "provider1@prowider.local" },
    { code: "P2", name: "Provider 2", email: "provider2@prowider.local" },
    { code: "P3", name: "Provider 3", email: "provider3@prowider.local" },
    { code: "P4", name: "Provider 4", email: "provider4@prowider.local" },
    { code: "P5", name: "Provider 5", email: "provider5@prowider.local" },
    { code: "P6", name: "Provider 6", email: "provider6@prowider.local" },
    { code: "P7", name: "Provider 7", email: "provider7@prowider.local" },
    { code: "P8", name: "Provider 8", email: "provider8@prowider.local" },
  ];

  const providers = new Map<string, number>();

  for (const p of providersData) {
    const record = await prisma.provider.upsert({
      where: { code: p.code },
      update: { name: p.name, email: p.email },
      create: {
        ...p,
        monthlyQuota: 10,
        leadsReceivedThisMonth: 0,
        quotaMonth,
        isActive: true,
        subscriptionStatus: "ACTIVE",
      },
    });
    providers.set(p.code, record.id);
  }

  // 3. Seed Provider <-> Service mappings & mandatory allocation rules
  // Service 1: P1 mandatory, P2/P3/P4 rotation pool
  // Service 2: P5 mandatory, P6/P7/P8 rotation pool
  // Service 3: P1 & P4 mandatory, P2/P3/P5/P6/P7/P8 rotation pool
  const rules: Array<{
    providerCode: string;
    serviceCode: string;
    isMandatory: boolean;
  }> = [
    // Service 1
    { providerCode: "P1", serviceCode: "SERVICE_1", isMandatory: true },
    { providerCode: "P2", serviceCode: "SERVICE_1", isMandatory: false },
    { providerCode: "P3", serviceCode: "SERVICE_1", isMandatory: false },
    { providerCode: "P4", serviceCode: "SERVICE_1", isMandatory: false },
    // Service 2
    { providerCode: "P5", serviceCode: "SERVICE_2", isMandatory: true },
    { providerCode: "P6", serviceCode: "SERVICE_2", isMandatory: false },
    { providerCode: "P7", serviceCode: "SERVICE_2", isMandatory: false },
    { providerCode: "P8", serviceCode: "SERVICE_2", isMandatory: false },
    // Service 3
    { providerCode: "P1", serviceCode: "SERVICE_3", isMandatory: true },
    { providerCode: "P2", serviceCode: "SERVICE_3", isMandatory: false },
    { providerCode: "P3", serviceCode: "SERVICE_3", isMandatory: false },
    { providerCode: "P4", serviceCode: "SERVICE_3", isMandatory: true },
    { providerCode: "P5", serviceCode: "SERVICE_3", isMandatory: false },
    { providerCode: "P6", serviceCode: "SERVICE_3", isMandatory: false },
    { providerCode: "P7", serviceCode: "SERVICE_3", isMandatory: false },
    { providerCode: "P8", serviceCode: "SERVICE_3", isMandatory: false },
  ];

  for (const rule of rules) {
    const providerId = providers.get(rule.providerCode);
    const serviceId = services.get(rule.serviceCode);

    if (!providerId || !serviceId) {
      throw new Error(`Missing seed mapping for ${rule.providerCode} / ${rule.serviceCode}`);
    }

    await prisma.providerService.upsert({
      where: {
        providerId_serviceId: { providerId, serviceId },
      },
      update: { isMandatory: rule.isMandatory },
      create: {
        providerId,
        serviceId,
        isMandatory: rule.isMandatory,
      },
    });
  }

  // 4. Seed Admin user for protected /test-tools access
  const adminEmail = process.env.ADMIN_EMAIL || "admin@prowider.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@12345";
  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  await prisma.adminUser.upsert({
    where: { username: "admin" },
    update: {
      email: adminEmail.toLowerCase(),
      password: hashedPassword,
    },
    create: {
      fullname: "Prowider Admin",
      username: "admin",
      email: adminEmail.toLowerCase(),
      password: hashedPassword,
    },
  });

  console.log("Seed completed successfully:");
  console.log("- 3 services with RotationState rows");
  console.log("- 8 providers (monthlyQuota = 10 each)");
  console.log("- 16 ProviderService rules (including mandatory mappings)");
  console.log(`- Admin account ready for /test-tools (${adminEmail})`);
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

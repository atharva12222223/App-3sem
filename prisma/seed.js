// Seed demo data for local development. Run: npm run db:seed
const { PrismaClient } = require("@prisma/client");

// Same prefixed-env fallback as src/lib/prisma.ts (Vercel Neon integration).
const seedDbUrl = process.env.DATABASE_URL;
if (
  !seedDbUrl ||
  !/^postgres(ql)?:\/\//.test(seedDbUrl) ||
  /@(localhost|127\.0\.0\.1)[:/]/.test(seedDbUrl)
) {
  const fallback =
    process.env.STORAGE_DATABASE_URL ||
    process.env.STORAGE_POSTGRES_PRISMA_URL ||
    process.env.STORAGE_POSTGRES_URL;
  if (fallback) process.env.DATABASE_URL = fallback;
}
const prisma = new PrismaClient();

async function main() {
  const ward = await prisma.vendingZone.upsert({
    where: { id: "zone-shivajinagar-a" },
    update: {},
    create: {
      id: "zone-shivajinagar-a",
      name: "Shivajinagar Market Belt",
      type: "VENDING",
      region: "Ward 42, Shivajinagar",
      polygon: JSON.stringify([
        [12.983, 77.602],
        [12.987, 77.608],
        [12.981, 77.611],
        [12.977, 77.605],
      ]),
    },
  });

  const noVending = await prisma.vendingZone.upsert({
    where: { id: "zone-hospital-road" },
    update: {},
    create: {
      id: "zone-hospital-road",
      name: "Hospital Road (No Vending)",
      type: "NO_VENDING",
      region: "Ward 42, Shivajinagar",
      polygon: JSON.stringify([
        [12.99, 77.6],
        [12.993, 77.604],
        [12.989, 77.607],
        [12.986, 77.602],
      ]),
    },
  });

  // SGBIT = S.G. Balekundri Institute of Technology, Shivabasava Nagar,
  // Nehru Nagar, Belagavi 590010. Centre approx 15.8155, 74.4920.
  const sgbitZoneData = {
    name: "SGBIT College Road, Shivabasav Nagar",
    type: "VENDING",
    region: "Shivabasav Nagar, Belagavi 590010",
    polygon: JSON.stringify([
      [15.818, 74.4898],
      [15.818, 74.4942],
      [15.8128, 74.4942],
      [15.8128, 74.4898],
    ]),
  };
  const sgbitZone = await prisma.vendingZone.upsert({
    where: { id: "zone-sgbit-college-road" },
    update: sgbitZoneData,
    create: { id: "zone-sgbit-college-road", ...sgbitZoneData },
  });

  const vendors = [
    {
      phone: "919876543210",
      name: "Ramesh Chaat Bhandar",
      nameVernacular: "रमेश चाट भंडार",
      category: "CHAAT",
      verificationStatus: "APPROVED",
      upiId: "9876543210@ybl",
      lat: 12.9822,
      lng: 77.6055,
      rating: 4.5,
      ratingCount: 128,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: ward.id,
    },
    {
      phone: "919812345678",
      name: "Sunita Fresh Vegetables",
      nameVernacular: "ಸುನಿತಾ ತಾಜಾ ತರಕಾರಿ",
      category: "VEGETABLES",
      verificationStatus: "APPROVED",
      upiId: "sunita@okhdfcbank",
      lat: 12.9841,
      lng: 77.6033,
      rating: 4.2,
      ratingCount: 76,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: ward.id,
    },
    // ── SGBIT demo stalls (Belagavi) ──────────────────────────────
    // Phones 919800000011–18 are clearly-demo sequential numbers.
    // Keep in sync with SGBIT_DEMO_VENDOR_PHONES in
    // src/lib/demo-vendors.ts (used for the demo-mode stale-duty
    // exemption in the vendor APIs).
    {
      phone: "919800000011",
      name: "Belagavi Kunda & Chaat Corner",
      nameVernacular: "ಬೆಳಗಾವಿ ಕುಂದಾ ಮತ್ತು ಚಾಟ್ ಕಾರ್ನರ್",
      category: "CHAAT",
      verificationStatus: "APPROVED",
      upiId: "kunda.chaat@okaxis",
      lat: 15.8159,
      lng: 74.4924,
      rating: 4.7,
      ratingCount: 214,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000012",
      name: "Nehru Nagar Tea Stall",
      nameVernacular: "ನೆಹರು ನಗರ ಚಹಾ ಅಂಗಡಿ",
      category: "FOOD",
      verificationStatus: "APPROVED",
      upiId: "nehrunagar.tea@okhdfcbank",
      lat: 15.8151,
      lng: 74.4915,
      rating: 4.6,
      ratingCount: 189,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000013",
      name: "Fresh Sugarcane & Juice",
      nameVernacular: "ತಾಜಾ ಕಬ್ಬಿನ ರಸ ಮತ್ತು ಜ್ಯೂಸ್",
      category: "FOOD",
      verificationStatus: "APPROVED",
      upiId: "fresh.juice@okicici",
      lat: 15.8163,
      lng: 74.4931,
      rating: 4.5,
      ratingCount: 132,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000014",
      name: "Shivabasav Nagar Momos",
      nameVernacular: "ಶಿವಬಸವ ನಗರ ಮೊಮೊಸ್",
      category: "FOOD",
      verificationStatus: "APPROVED",
      upiId: "shivabasav.momos@ybl",
      lat: 15.8146,
      lng: 74.4928,
      rating: 4.4,
      ratingCount: 98,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000015",
      name: "SGBIT Gate Dosa & Idli",
      nameVernacular: "ಎಸ್‌ಜಿಬಿಐಟಿ ಗೇಟ್ ದೋಸೆ ಮತ್ತು ಇಡ್ಲಿ",
      category: "FOOD",
      verificationStatus: "APPROVED",
      upiId: "sgbitgate.dosa@okaxis",
      lat: 15.8157,
      lng: 74.4912,
      rating: 4.8,
      ratingCount: 256,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000016",
      name: "Nehru Nagar Bakery",
      nameVernacular: "ನೆಹರು ನಗರ ಬೇಕರಿ",
      category: "FOOD",
      verificationStatus: "APPROVED",
      upiId: "nehrunagar.bakery@okhdfcbank",
      lat: 15.8142,
      lng: 74.4908,
      rating: 4.3,
      ratingCount: 87,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000017",
      name: "Vidyarthi Stationery & Xerox",
      nameVernacular: "ವಿದ್ಯಾರ್ಥಿ ಸ್ಟೇಷನರಿ ಮತ್ತು ಜೆರಾಕ್ಸ್",
      category: "OTHER",
      verificationStatus: "APPROVED",
      upiId: "vidyarthi.xerox@okicici",
      lat: 15.817,
      lng: 74.4905,
      rating: 4.6,
      ratingCount: 143,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
    {
      phone: "919800000018",
      name: "Fresh Fruit Cart — Shivabasav Nagar",
      nameVernacular: "ತಾಜಾ ಹಣ್ಣಿನ ಗಾಡಿ",
      category: "FRUITS",
      verificationStatus: "APPROVED",
      upiId: "freshfruit.cart@ybl",
      lat: 15.8138,
      lng: 74.4935,
      rating: 4.4,
      ratingCount: 76,
      dutyActive: true,
      lastPingAt: new Date(),
      zoneId: sgbitZone.id,
    },
  ];

  // Clean up any old pending demo vendors
  await prisma.vendor.deleteMany({
    where: { phone: { in: ["919800011122", "919777788899"] } },
  });

  for (const v of vendors) {
    // Refresh demo stalls on every (re)deploy: ensure-db re-runs this
    // seed on each Vercel build, so duty ping/coords must not stay at
    // their first-seed values or the 5-minute stale-duty rule hides
    // them. rating/ratingCount are create-only so real reviews that
    // later move the average are not reset by a redeploy.
    const { rating, ratingCount, ...refresh } = v;
    await prisma.vendor.upsert({
      where: { phone: v.phone },
      update: { ...refresh, dutyActive: true, lastPingAt: new Date() },
      create: v,
    });
  }

  await prisma.document.upsert({
    where: { vendorPhone_type: { vendorPhone: "919876543210", type: "AADHAAR" } },
    update: {},
    create: {
      vendorPhone: "919876543210",
      type: "AADHAAR",
      fileUrl: "/uploads/demo/aadhaar-masked.pdf",
      status: "APPROVED",
    },
  });

  await prisma.admin.upsert({
    where: { id: "admin-1" },
    update: {},
    create: {
      id: "admin-1",
      name: "Kavya Deshpande",
      department: "Town Vending Committee",
      region: "Ward 42, Shivajinagar",
      phone: "919900011122",
    },
  });

  await prisma.customer.upsert({
    where: { phone: "919600012345" },
    update: {},
    create: { phone: "919600012345", name: "Demo Customer" },
  });

  await prisma.review.upsert({
    where: { vendorPhone_customerPhone: { vendorPhone: "919876543210", customerPhone: "919600012345" } },
    update: {},
    create: {
      vendorPhone: "919876543210",
      customerPhone: "919600012345",
      rating: 5,
      comment: "Best pani puri in the ward! Fresh water, quick service.",
    },
  });

  // A few reviews on SGBIT stalls (one per vendor for the demo
  // customer, per the vendor+customer unique constraint).
  const sgbitReviews = [
    {
      vendorPhone: "919800000011",
      rating: 5,
      comment: "Kunda with chaat near SGBIT gate — best combo after classes!",
    },
    {
      vendorPhone: "919800000015",
      rating: 5,
      comment: "Crispy dosa and soft idli, pocket-friendly for students.",
    },
    {
      vendorPhone: "919800000012",
      rating: 4,
      comment: "Strong chai, quick service during the break rush.",
    },
  ];
  for (const r of sgbitReviews) {
    await prisma.review.upsert({
      where: {
        vendorPhone_customerPhone: {
          vendorPhone: r.vendorPhone,
          customerPhone: "919600012345",
        },
      },
      update: {},
      create: { ...r, customerPhone: "919600012345" },
    });
  }

  console.log(`Seeded zones: ${ward.name}, ${noVending.name}, ${sgbitZone.name}; ${vendors.length} vendors; 1 admin; 1 customer + ${1 + sgbitReviews.length} reviews`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

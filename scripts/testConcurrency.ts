import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const API_URL = 'http://localhost:3000/api/reservations';

async function main() {
  console.log('Testing concurrency...');

  // Fetch a product and warehouse
  const products = await prisma.product.findMany();
  const warehouses = await prisma.warehouse.findMany();

  if (products.length === 0 || warehouses.length === 0) {
    console.error('Run seed script first!');
    process.exit(1);
  }

  const product = products[0];
  const warehouse = warehouses[0];

  // First, ensure there is exactly 1 unit of available stock for this test
  // by updating the database manually.
  await prisma.stock.updateMany({
    where: { productId: product.id, warehouseId: warehouse.id },
    data: { totalUnits: 1, reservedUnits: 0 },
  });

  console.log(`Setup complete. Product: ${product.name}, Warehouse: ${warehouse.name}. Available Stock: 1.`);

  const REQUESTS = 20;
  console.log(`Sending ${REQUESTS} simultaneous reservation requests for 1 unit...`);

  const requests = Array.from({ length: REQUESTS }).map(async (_, index) => {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: 1,
        }),
      });

      const data = await response.json();
      return { status: response.status, data, index };
    } catch (error: any) {
      return { status: 500, error: error.message, index };
    }
  });

  const results = await Promise.all(requests);

  const successes = results.filter((r) => r.status === 201);
  const conflicts = results.filter((r) => r.status === 409);
  const others = results.filter((r) => r.status !== 201 && r.status !== 409);

  console.log('\n--- Results ---');
  console.log(`Successes (201): ${successes.length} (Expected: 1)`);
  console.log(`Conflicts (409): ${conflicts.length} (Expected: 19)`);
  
  if (others.length > 0) {
    console.log(`Other errors: ${others.length}`);
    console.log(others);
  }

  if (successes.length === 1 && conflicts.length === 19) {
    console.log('\n✅ Concurrency test PASSED!');
  } else {
    console.log('\n❌ Concurrency test FAILED!');
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });

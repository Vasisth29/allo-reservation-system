import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create products
  const laptop = await prisma.product.create({ data: { name: 'Laptop' } });
  const phone = await prisma.product.create({ data: { name: 'Phone' } });
  const headphones = await prisma.product.create({ data: { name: 'Headphones' } });

  // Create warehouses
  const warehouseA = await prisma.warehouse.create({ data: { name: 'Warehouse A' } });
  const warehouseB = await prisma.warehouse.create({ data: { name: 'Warehouse B' } });

  // Create stock for Laptop
  await prisma.stock.create({
    data: {
      productId: laptop.id,
      warehouseId: warehouseA.id,
      totalUnits: 5,
      reservedUnits: 0,
    },
  });
  await prisma.stock.create({
    data: {
      productId: laptop.id,
      warehouseId: warehouseB.id,
      totalUnits: 3,
      reservedUnits: 0,
    },
  });

  // Create stock for Phone
  await prisma.stock.create({
    data: {
      productId: phone.id,
      warehouseId: warehouseA.id,
      totalUnits: 10,
      reservedUnits: 0,
    },
  });
  await prisma.stock.create({
    data: {
      productId: phone.id,
      warehouseId: warehouseB.id,
      totalUnits: 2,
      reservedUnits: 0,
    },
  });

  // Create stock for Headphones
  await prisma.stock.create({
    data: {
      productId: headphones.id,
      warehouseId: warehouseA.id,
      totalUnits: 7,
      reservedUnits: 0,
    },
  });
  await prisma.stock.create({
    data: {
      productId: headphones.id,
      warehouseId: warehouseB.id,
      totalUnits: 4,
      reservedUnits: 0,
    },
  });

  console.log('Seed completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

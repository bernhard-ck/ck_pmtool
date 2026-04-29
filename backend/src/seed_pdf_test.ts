import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Creating PDF test project...');
  
  const project = await prisma.project.create({
    data: {
      name: 'PDF Pagination Test Project',
      description: 'A project with 45 needs to test PDF pagination logic.',
      status: 'Active',
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  console.log(`Project created with ID: ${project.id}`);

  const categories = ['Main Equipment', 'Catering', 'Logistics'];
  const needs = [];
  for (const cat of categories) {
    for (let i = 1; i <= 15; i++) { // 3 categories * 15 needs = 45 needs
      needs.push({
        name: `${cat} - Item #${i}`,
        quantity: i,
        category: cat,
        subCategory: 'Sub-Category A',
        location: 'Main Hall',
        fromDate: new Date(),
        untilDate: new Date(),
        projectId: project.id,
      });
    }
  }

  await prisma.projectNeed.createMany({
    data: needs,
  });

  console.log(`Successfully created 45 needs for project ID: ${project.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

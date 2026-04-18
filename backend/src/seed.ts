import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding data...');

  // Create Crew Members
  const crew1 = await prisma.crewMember.create({
    data: {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@ckpro.com',
      phone: '123-456-7890',
      type: 'EMPLOYEE',
      skills: ['Director', 'Producer'],
    },
  });

  const crew2 = await prisma.crewMember.create({
    data: {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane@freelance.com',
      phone: '987-654-3210',
      type: 'FREELANCER',
      skills: ['Camera Operator', 'Editor'],
    },
  });

  const crew3 = await prisma.crewMember.create({
    data: {
      firstName: 'Mike',
      lastName: 'Ross',
      email: 'mike@partner.com',
      type: 'PARTNER_STAFF',
      skills: ['Sound Engineer'],
    },
  });

  // Create a Project
  const project = await prisma.project.create({
    data: {
      name: 'Summer Music Festival 2026',
      description: 'Main stage coverage for the 3-day summer festival.',
      status: 'In Progress',
      startDate: new Date('2026-07-15'),
      endDate: new Date('2026-07-18'),
    },
  });

  // Create Positions for the project
  const pos1 = await prisma.position.create({
    data: { role: 'Director', projectId: project.id }
  });

  const pos2 = await prisma.position.create({
    data: { role: 'Camera Operator', projectId: project.id }
  });

  // Create Bookings
  await prisma.booking.create({
    data: {
      positionId: pos1.id,
      crewMemberId: crew1.id,
      status: 'CONFIRMED',
      notes: 'Main director for all 3 days'
    }
  });

  await prisma.booking.create({
    data: {
      positionId: pos2.id,
      crewMemberId: crew2.id,
      status: 'PENCIL',
      notes: 'Awaiting confirmation on availability for Day 2'
    }
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

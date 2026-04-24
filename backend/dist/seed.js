"use strict";
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const pg = require('pg');
const dotenv = require('dotenv');
dotenv.config();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
async function main() {
    console.log('Seeding data...');
    // Clear existing data
    await prisma.booking.deleteMany({});
    await prisma.position.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.crewEmail.deleteMany({});
    await prisma.crewPhone.deleteMany({});
    await prisma.crewAddress.deleteMany({});
    await prisma.crewMember.deleteMany({});
    // Create some Skills first
    const skillNames = ['Director', 'Producer', 'Camera Operator', 'Editor', 'Sound Engineer'];
    const skills = await Promise.all(skillNames.map(name => prisma.skill.upsert({
        where: { name },
        update: {},
        create: { name }
    })));
    // Create Crew Members
    const crew1 = await prisma.crewMember.create({
        data: {
            firstName: 'John',
            lastName: 'Doe',
            displayName: 'John Doe',
            type: 'INTERNAL',
            emails: { create: [{ label: 'Work', email: 'john@ckpro.com' }] },
            phones: { create: [{ label: 'Mobile', number: '123-456-7890' }] },
            skills: { connect: [{ id: skills[0].id }, { id: skills[1].id }] }
        },
    });
    const crew2 = await prisma.crewMember.create({
        data: {
            firstName: 'Jane',
            lastName: 'Smith',
            displayName: 'Jane Smith',
            type: 'FREELANCER',
            emails: { create: [{ label: 'Personal', email: 'jane@freelance.com' }] },
            phones: { create: [{ label: 'Mobile', number: '987-654-3210' }] },
            skills: { connect: [{ id: skills[2].id }, { id: skills[3].id }] }
        },
    });
    const crew3 = await prisma.crewMember.create({
        data: {
            firstName: 'Mike',
            lastName: 'Ross',
            displayName: 'Mike Ross',
            type: 'PARTNER_STAFF',
            emails: { create: [{ label: 'Work', email: 'mike@partner.com' }] },
            skills: { connect: [{ id: skills[4].id }] }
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
            location: 'Antwerp, Belgium',
            tags: ['Festival', 'Music', 'Live']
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
            status: 'PENCILED',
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

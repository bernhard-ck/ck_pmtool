import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { NextcloudService } from './nextcloud';

dotenv.config();

const app = express();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
const port = process.env.PORT || 3001;

const nextcloud = new NextcloudService(prisma);
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

// --- Health Check ---
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'OK', message: 'CK Productions API is running' });
});

// --- Settings Management ---
app.get('/api/settings/categories', async (req, res) => {
  const cats = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  res.json(cats);
});

app.get('/api/settings/skills', async (req, res) => {
  const skills = await prisma.skill.findMany({ orderBy: { name: 'asc' } });
  res.json(skills);
});

app.get('/api/settings/needs/suggestions', async (req, res) => {
  try {
    const names = await prisma.projectNeed.findMany({ select: { name: true }, distinct: ['name'] });
    const categories = await prisma.projectNeed.findMany({ select: { category: true }, distinct: ['category'] });
    res.json({
      names: names.map(n => n.name),
      categories: categories.map(c => c.category)
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch suggestions' });
  }
});

app.get('/api/settings/nextcloud', async (req, res) => {
  const settings = await prisma.systemSetting.findMany({
    where: { key: { startsWith: 'NEXTCLOUD_' } }
  });
  const config: any = {};
  settings.forEach(s => config[s.key] = s.value);
  res.json(config);
});

app.put('/api/settings/nextcloud', async (req, res) => {
  const config = req.body;
  try {
    for (const key of Object.keys(config)) {
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value: config[key] },
        create: { key, value: config[key] }
      });
    }
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'Failed to update settings' });
  }
});

app.post('/api/settings/:type/merge', async (req: Request, res: Response) => {
  const { type } = req.params;
  const { sourceId, targetId } = req.body;
  try {
    if (type === 'categories') {
      const source = await prisma.category.findUnique({ where: { id: sourceId }, include: { crewMembers: true } });
      if (source) {
        for (const member of source.crewMembers) {
          await prisma.crewMember.update({
            where: { id: member.id },
            data: { categories: { connect: { id: targetId }, disconnect: { id: sourceId } } }
          });
        }
        await prisma.category.delete({ where: { id: sourceId } });
      }
    } else {
      const source = await prisma.skill.findUnique({ where: { id: sourceId }, include: { crewMembers: true } });
      if (source) {
        for (const member of source.crewMembers) {
          await prisma.crewMember.update({
            where: { id: member.id },
            data: { skills: { connect: { id: targetId }, disconnect: { id: sourceId } } }
          });
        }
        await prisma.skill.delete({ where: { id: sourceId } });
      }
    }
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'Merge failed' });
  }
});

// --- Crew Members Routes ---

app.get('/api/crew', async (req: Request, res: Response) => {
  const { search, type, category, archived } = req.query;
  try {
    const where: any = {};
    if (search) {
      where.OR = [
        { firstName: { contains: String(search), mode: 'insensitive' } },
        { lastName: { contains: String(search), mode: 'insensitive' } },
        { displayName: { contains: String(search), mode: 'insensitive' } },
        { note: { contains: String(search), mode: 'insensitive' } },
        { skills: { some: { name: { contains: String(search), mode: 'insensitive' } } } }
      ];
    }
    if (type && type !== 'All') where.type = String(type);
    if (category && category !== 'All') where.categories = { some: { name: String(category) } };
    where.archived = archived === 'true';

    const crew = await prisma.crewMember.findMany({
      where,
      include: {
        emails: true,
        phones: true,
        addresses: true,
        socials: true,
        websites: true,
        categories: true,
        skills: true,
        documents: true,
        bookings: true
      },
      orderBy: { lastName: 'asc' }
    });
    res.json(crew);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch crew' });
  }
});

app.post('/api/crew', async (req: Request, res: Response) => {
  try {
    const { firstName, middleName, lastName, displayName, pronouns, birthday, type, emails, phones, addresses, socials, websites, categories, skills, ...rest } = req.body;
    const newMember = await prisma.crewMember.create({
      data: {
        firstName, middleName, lastName, pronouns,
        displayName: displayName || `${firstName} ${lastName}`.trim(),
        birthday: birthday ? new Date(birthday) : null,
        type: type || 'FREELANCER',
        ...rest,
        emails: { create: emails?.map((e: any) => ({ label: e.label, email: e.email })) || [] },
        phones: { create: phones?.map((p: any) => ({ label: p.label, number: p.number })) || [] },
        addresses: { create: addresses?.map((a: any) => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) || [] },
        socials: { create: socials?.map((s: any) => ({ platform: s.platform, handle: s.handle, url: s.url })) || [] },
        websites: { create: websites?.map((w: any) => ({ label: w.label, url: w.url })) || [] },
        categories: {
          connectOrCreate: (categories || []).map((c: string) => ({
            where: { name: c },
            create: { name: c }
          }))
        },
        skills: {
          connectOrCreate: (skills || []).map((s: string) => ({
            where: { name: s },
            create: { name: s }
          }))
        }
      }
    });
    res.status(201).json(newMember);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: 'Failed to create' });
  }
});

app.put('/api/crew/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const crewId = parseInt(id);
  try {
    const { firstName, middleName, lastName, displayName, pronouns, birthday, type, emails, phones, addresses, socials, websites, categories, skills, archived, ...rest } = req.body;
    
    await prisma.crewEmail.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewPhone.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewAddress.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewSocial.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewWebsite.deleteMany({ where: { crewMemberId: crewId } });

    const updated = await prisma.crewMember.update({
      where: { id: crewId },
      data: {
        firstName, middleName, lastName, pronouns, archived,
        displayName: displayName || `${firstName} ${lastName}`.trim(),
        birthday: birthday ? new Date(birthday) : null,
        type: type || 'FREELANCER',
        ...rest,
        emails: { create: emails?.map((e: any) => ({ label: e.label, email: e.email })) || [] },
        phones: { create: phones?.map((p: any) => ({ label: p.label, number: p.number })) || [] },
        addresses: { create: addresses?.map((a: any) => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) || [] },
        socials: { create: socials?.map((s: any) => ({ platform: s.platform, handle: s.handle, url: s.url })) || [] },
        websites: { create: websites?.map((w: any) => ({ label: w.label, url: w.url })) || [] },
        categories: {
          set: [],
          connectOrCreate: (categories || []).map((c: string) => ({
            where: { name: c },
            create: { name: c }
          }))
        },
        skills: {
          set: [],
          connectOrCreate: (skills || []).map((s: string) => ({
            where: { name: s },
            create: { name: s }
          }))
        }
      }
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: 'Update failed' });
  }
});

app.delete('/api/crew/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const crewId = parseInt(id);
    await prisma.booking.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewDocument.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewEmail.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewPhone.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewAddress.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewSocial.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewWebsite.deleteMany({ where: { crewMemberId: crewId } });
    await prisma.crewMember.delete({ where: { id: crewId } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Delete failed' });
  }
});

// --- Projects & Bookings ---

app.get('/api/projects', async (req: Request, res: Response) => {
  const { search, status, tag, archived } = req.query;
  try {
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: String(search), mode: 'insensitive' } },
        { description: { contains: String(search), mode: 'insensitive' } },
        { location: { contains: String(search), mode: 'insensitive' } },
        { tags: { has: String(search) } }
      ];
    }
    if (status && status !== 'All') where.status = String(status);
    if (tag && tag !== 'All') where.tags = { has: String(tag) };
    where.archived = archived === 'true';

    const projects = await prisma.project.findMany({
      where,
      include: {
        positions: { include: { bookings: { include: { crewMember: { include: { emails: true, phones: true } } } } } },
        projectDates: true,
        documents: true,
        links: true,
        needs: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

app.get('/api/projects/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const project = await prisma.project.findUnique({
      where: { id: parseInt(id) },
      include: {
        positions: { include: { bookings: { include: { crewMember: { include: { emails: true, phones: true } } } } } },
        projectDates: { orderBy: { startDate: 'asc' } },
        documents: true,
        links: true,
        needs: true
      }
    });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/projects', async (req: Request, res: Response) => {
  try {
    const { name, description, status, location, startDate, endDate, projectDates, tags } = req.body;
    const newProject = await prisma.project.create({
      data: {
        name, description, status: status || 'Lead', location, tags: tags || [],
        startDate: startDate && startDate !== '' ? new Date(startDate) : null,
        endDate: endDate && endDate !== '' ? new Date(endDate) : null,
        projectDates: projectDates && Array.isArray(projectDates) && projectDates.length > 0 ? {
          create: projectDates.map((pd: any) => ({
            label: pd.label,
            startDate: new Date(pd.startDate),
            endDate: new Date(pd.endDate)
          }))
        } : undefined
      }
    });
    res.status(201).json(newProject);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.post('/api/projects/:id/documents', upload.single('file'), async (req: Request, res: Response) => {
  const { id } = req.params;
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    const project = await prisma.project.findUnique({ where: { id: parseInt(id) } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const nextcloudPath = await nextcloud.uploadFile(project.name, file.originalname, file.buffer);

    const doc = await prisma.document.create({
      data: {
        name: file.originalname,
        url: nextcloudPath,
        projectId: project.id
      }
    });

    res.status(201).json(doc);
  } catch (error: any) {
    console.error('UPLOAD ERROR:', error);
    res.status(500).json({ error: 'Failed to upload to Nextcloud', details: error.message });
  }
});

app.delete('/api/projects/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const projectId = parseInt(id);
    const positions = await prisma.position.findMany({ where: { projectId } });
    const positionIds = positions.map(p => p.id);
    await prisma.booking.deleteMany({ where: { positionId: { in: positionIds } } });
    await prisma.position.deleteMany({ where: { projectId } });
    await prisma.projectDate.deleteMany({ where: { projectId } });
    await prisma.document.deleteMany({ where: { projectId } });
    await prisma.link.deleteMany({ where: { projectId } });
    await prisma.projectNeed.deleteMany({ where: { projectId } });
    await prisma.project.delete({ where: { id: projectId } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

// --- Project Needs ---

app.post('/api/projects/:id/needs', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, quantity, category, location, fromDate, untilDate } = req.body;
  
  const parseDate = (d: any) => {
    if (!d || d === '') return null;
    const date = new Date(d);
    return isNaN(date.getTime()) ? null : date;
  };

  try {
    const need = await prisma.projectNeed.create({
      data: {
        name, 
        quantity: quantity ? parseInt(quantity) : 1,
        category: category || 'General', 
        location,
        fromDate: parseDate(fromDate),
        untilDate: parseDate(untilDate),
        projectId: parseInt(id)
      }
    });
    res.status(201).json(need);
  } catch (error) {
    console.error('CREATE NEED ERROR:', error);
    res.status(400).json({ error: 'Failed to create need' });
  }
});

app.put('/api/needs/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, quantity, category, location, fromDate, untilDate } = req.body;
  try {
    const updated = await prisma.projectNeed.update({
      where: { id: parseInt(id) },
      data: {
        name, 
        quantity: quantity !== undefined ? parseInt(quantity) : undefined,
        category, location,
        fromDate: fromDate ? new Date(fromDate) : null,
        untilDate: untilDate ? new Date(untilDate) : null,
      }
    });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: 'Update failed' });
  }
});

app.delete('/api/needs/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.projectNeed.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Delete failed' });
  }
});

// --- Booking & Position Management ---

app.post('/api/projects/:projectId/positions', async (req: Request, res: Response) => {
  const { projectId } = req.params;
  const { role } = req.body;
  try {
    const position = await prisma.position.create({
      data: { role, projectId: parseInt(projectId) }
    });
    res.status(201).json(position);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.post('/api/positions/:positionId/book', async (req: Request, res: Response) => {
  const { positionId } = req.params;
  const { crewMemberId, status, startDate, endDate, notes } = req.body;
  try {
    const booking = await prisma.booking.create({
      data: {
        positionId: parseInt(positionId),
        crewMemberId: crewMemberId ? parseInt(crewMemberId) : null,
        status: status || 'PENCIL',
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        notes
      }
    });
    res.status(201).json(booking);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.patch('/api/bookings/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, notes } = req.body;
  try {
    const updatedBooking = await prisma.booking.update({
      where: { id: parseInt(id) },
      data: { status, notes }
    });
    res.json(updatedBooking);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

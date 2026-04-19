import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import axios from 'axios';
import { NextcloudService } from './nextcloud';
import { requireAuth } from './auth';
import fs from 'fs';
import PDFDocument from 'pdfkit-table';
import Papa from 'papaparse';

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

// Protect all API routes
app.use('/api', requireAuth);

// --- Settings Management ---
app.get('/api/settings/categories', async (req, res) => {
  const cats = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  res.json(cats);
});

app.post('/api/settings/categories', async (req, res) => {
  try {
    const { name } = req.body;
    const cat = await prisma.category.create({ data: { name } });
    res.status(201).json(cat);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.put('/api/settings/categories/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const cat = await prisma.category.update({ where: { id: parseInt(req.params.id) }, data: { name } });
    res.json(cat);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.delete('/api/settings/categories/:id', async (req, res) => {
  try {
    await prisma.category.delete({ where: { id: parseInt(req.params.id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.get('/api/settings/skills', async (req, res) => {
  const skills = await prisma.skill.findMany({ orderBy: { name: 'asc' } });
  res.json(skills);
});

app.post('/api/settings/skills', async (req, res) => {
  try {
    const { name } = req.body;
    const skill = await prisma.skill.create({ data: { name } });
    res.status(201).json(skill);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.put('/api/settings/skills/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const skill = await prisma.skill.update({ where: { id: parseInt(req.params.id) }, data: { name } });
    res.json(skill);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.delete('/api/settings/skills/:id', async (req, res) => {
  try {
    await prisma.skill.delete({ where: { id: parseInt(req.params.id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.post('/api/settings/:type/rename', async (req: Request, res: Response) => {
  const { type } = req.params;
  const { oldName, newName } = req.body;
  try {
    if (type === 'needs_categories') {
      await prisma.projectNeed.updateMany({ where: { category: oldName }, data: { category: newName } });
    } else if (type === 'needs_subcategories') {
      await prisma.projectNeed.updateMany({ where: { subCategory: oldName }, data: { subCategory: newName } });
    } else if (type === 'project_phases') {
      await prisma.projectDate.updateMany({ where: { label: oldName }, data: { label: newName } });
    }
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'Rename failed' });
  }
});

app.get('/api/settings/needs/suggestions', async (req, res) => {
  try {
    const names = await prisma.projectNeed.findMany({ select: { name: true }, distinct: ['name'] });
    const categories = await prisma.projectNeed.findMany({ select: { category: true }, distinct: ['category'] });
    const subCategories = await prisma.projectNeed.findMany({ 
      where: { subCategory: { not: null } },
      select: { subCategory: true }, 
      distinct: ['subCategory'] 
    });
    res.json({
      names: names.map(n => n.name),
      categories: categories.map(c => c.category),
      subCategories: subCategories.map(s => s.subCategory as string)
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch suggestions' });
  }
});

app.get('/api/settings/phases', async (req, res) => {
  try {
    const defaultPhases = ['Development', 'Financing', 'Pre-production', 'Preparation', 'Rehearsal', 'Tech setup', 'Preview', 'Show', 'Production', 'Deadline', 'Post-production', 'Marketing', 'Distribution', 'Closing'];
    const dbPhases = await prisma.projectDate.findMany({ select: { label: true }, distinct: ['label'] });
    const allPhases = Array.from(new Set([...defaultPhases, ...dbPhases.map(p => p.label)]));
    res.json(allPhases.sort((a, b) => a.localeCompare(b)));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch phases' });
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
  const { sourceId, targetId, sourceName, targetName } = req.body;
  try {
    if (type === 'categories') {
      const source = await prisma.category.findUnique({ where: { id: parseInt(sourceId as string) }, include: { crewMembers: true } });
      if (source) {
        for (const member of source.crewMembers) {
          await prisma.crewMember.update({
            where: { id: member.id },
            data: { categories: { connect: { id: parseInt(targetId as string) }, disconnect: { id: parseInt(sourceId as string) } } }
          });
        }
        await prisma.category.delete({ where: { id: parseInt(sourceId as string) } });
      }
    } else if (type === 'skills') {
      const source = await prisma.skill.findUnique({ where: { id: parseInt(sourceId as string) }, include: { crewMembers: true } });
      if (source) {
        for (const member of source.crewMembers) {
          await prisma.crewMember.update({
            where: { id: member.id },
            data: { skills: { connect: { id: parseInt(targetId as string) }, disconnect: { id: parseInt(sourceId as string) } } }
          });
        }
        await prisma.skill.delete({ where: { id: parseInt(sourceId as string) } });
      }
    } else if (type === 'needs_categories') {
      await prisma.projectNeed.updateMany({
        where: { category: sourceName },
        data: { category: targetName }
      });
    } else if (type === 'needs_subcategories') {
      await prisma.projectNeed.updateMany({
        where: { subCategory: sourceName },
        data: { subCategory: targetName }
      });
    } else if (type === 'project_phases') {
      await prisma.projectDate.updateMany({
        where: { label: sourceName },
        data: { label: targetName }
      });
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: 'Merge failed' });
  }
});

// --- Crew Members Routes ---

app.get('/api/crew', async (req: Request, res: Response) => {
  const { search, type, category, skill, license, archived } = req.query;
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
    if (skill && skill !== 'All') where.skills = { some: { name: String(skill) } };
    if (license && license !== 'All') {
      where.driversLicense = { has: String(license) };
    }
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
        bookings: true,
        companies: true
      },
      orderBy: { lastName: 'asc' }
    });
    res.json(crew);
  } catch (error) {
    console.error('Error fetching crew:', error);
    res.status(500).json({ error: 'Failed to fetch crew' });
  }
});

app.post('/api/crew', async (req: Request, res: Response) => {
  try {
    const { 
      firstName, middleName, lastName, displayName, pronouns, birthday, type, 
      emails, phones, addresses, socials, websites, categories, skills, companies,
      passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note
    } = req.body;
    
    console.log('Creating crew member with type:', type);
    
    const newMember = await prisma.crewMember.create({
      data: {
        firstName, 
        middleName, 
        lastName, 
        pronouns,
        displayName: displayName || `${firstName} ${lastName}`.trim(),
        birthday: birthday ? new Date(birthday) : null,
        type: type || 'FREELANCER',
        passportNumber,
        idNumber,
        licensePlate,
        driversLicense: driversLicense || [],
        dietary,
        clothingSize,
        note,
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
        },
        companies: {
          connect: (companies || []).map((id: number) => ({ id }))
        }
      }
    });
    res.status(201).json(newMember);
  } catch (error) {
    console.error('Error creating crew member:', error);
    res.status(400).json({ error: 'Failed to create' });
  }
});

app.put('/api/crew/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const crewId = parseInt(id);
  try {
    const { 
      firstName, middleName, lastName, displayName, pronouns, birthday, type, 
      emails, phones, addresses, socials, websites, categories, skills, companies, 
      archived, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note
    } = req.body;
    
    // For simple field updates like 'archived', we don't want to wipe relations if they aren't provided
    if (emails || phones || addresses || socials || websites || categories || skills || companies) {
      if (emails) await prisma.crewEmail.deleteMany({ where: { crewMemberId: crewId } });
      if (phones) await prisma.crewPhone.deleteMany({ where: { crewMemberId: crewId } });
      if (addresses) await prisma.crewAddress.deleteMany({ where: { crewMemberId: crewId } });
      if (socials) await prisma.crewSocial.deleteMany({ where: { crewMemberId: crewId } });
      if (websites) await prisma.crewWebsite.deleteMany({ where: { crewMemberId: crewId } });

      const updateData: any = {
        firstName, middleName, lastName, pronouns, archived,
        displayName: displayName || (firstName && lastName ? `${firstName} ${lastName}`.trim() : undefined),
        birthday: birthday ? new Date(birthday) : undefined,
        type, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note,
        emails: emails ? { create: emails.map((e: any) => ({ label: e.label, email: e.email })) } : undefined,
        phones: phones ? { create: phones.map((p: any) => ({ label: p.label, number: p.number })) } : undefined,
        addresses: addresses ? { create: addresses.map((a: any) => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) } : undefined,
        socials: socials ? { create: socials.map((s: any) => ({ platform: s.platform, handle: s.handle, url: s.url })) } : undefined,
        websites: websites ? { create: websites.map((w: any) => ({ label: w.label, url: w.url })) } : undefined,
        categories: categories ? {
          set: [],
          connectOrCreate: categories.map((c: string) => ({ where: { name: c }, create: { name: c } }))
        } : undefined,
        skills: skills ? {
          set: [],
          connectOrCreate: skills.map((s: string) => ({ where: { name: s }, create: { name: s } }))
        } : undefined,
        companies: companies ? {
          set: [],
          connect: companies.map((id: number) => ({ id }))
        } : undefined
      };

      // Remove undefined values to avoid Prisma errors or unintentional overwrites
      Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

      const updated = await prisma.crewMember.update({
        where: { id: crewId },
        data: updateData
      });
      return res.json(updated);
    } else {
      // Simple atomic update for top-level fields
      const updated = await prisma.crewMember.update({
        where: { id: crewId },
        data: { firstName, middleName, lastName, pronouns, archived, type, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note }
      });
      return res.json(updated);
    }
  } catch (error) {
    console.error('Update failed:', error);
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

// --- Companies Routes ---

app.get('/api/companies', async (req: Request, res: Response) => {
  const { search, type, archived } = req.query;
  try {
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: String(search), mode: 'insensitive' } },
        { email: { contains: String(search), mode: 'insensitive' } },
        { taxId: { contains: String(search), mode: 'insensitive' } }
      ];
    }
    if (type && type !== 'All') where.type = type;
    where.archived = archived === 'true';

    const companies = await prisma.company.findMany({
      where,
      include: {
        contacts: true,
        crewMembers: {
          select: { id: true, firstName: true, lastName: true, displayName: true }
        }
      },
      orderBy: { name: 'asc' }
    });
    res.json(companies);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch companies' });
  }
});

app.get('/api/companies/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) },
      include: {
        contacts: true,
        crewMembers: true
      }
    });
    if (!company) return res.status(404).json({ error: 'Not found' });
    res.json(company);
  } catch (error) {
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/companies', async (req: Request, res: Response) => {
  try {
    const { contacts, crewMembers, notes, ...data } = req.body;
    const company = await prisma.company.create({
      data: {
        ...data,
        notes,
        contacts: { create: contacts || [] },
        crewMembers: {
          connect: (crewMembers || []).map((id: number) => ({ id }))
        }
      },
      include: { contacts: true, crewMembers: true }
    });
    res.status(201).json(company);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: 'Failed to create company' });
  }
});

app.put('/api/companies/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const companyId = parseInt(id);
  try {
    const { contacts, crewMembers, notes, ...data } = req.body;
    
    await prisma.companyContact.deleteMany({ where: { companyId } });

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...data,
        notes,
        contacts: { create: contacts || [] },
        crewMembers: {
          set: [],
          connect: (crewMembers || []).map((id: number | string) => ({ id: typeof id === 'string' ? parseInt(id) : id }))
        }
      },
      include: { contacts: true, crewMembers: true }
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: 'Update failed' });
  }
});

app.delete('/api/companies/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.companyContact.deleteMany({ where: { companyId: parseInt(id) } });
    await prisma.company.delete({ where: { id: parseInt(id) } });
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
        needs: true,
        debriefs: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(projects);
  } catch (error) {
    console.error('FETCH PROJECTS ERROR:', error);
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
        needs: true,
        exports: { orderBy: { createdAt: 'desc' } },
        debriefs: { orderBy: { createdAt: 'desc' } },
        links: { orderBy: { sticky: 'desc' } }
      }
    });
    res.json(project);
  } catch (error) {
    console.error('FETCH PROJECT ERROR:', error);
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/projects', async (req: Request, res: Response) => {
  try {
    const { name, description, status, location, startDate, endDate, projectDates, tags } = req.body;
    
    const parseDate = (d: any) => {
      if (!d || d === '') return null;
      const date = new Date(d);
      return isNaN(date.getTime()) ? null : date;
    };

    const newProject = await prisma.project.create({
      data: {
        name, description, status: status || 'Lead', location, tags: tags || [],
        startDate: parseDate(startDate),
        endDate: parseDate(endDate),
        projectDates: projectDates && Array.isArray(projectDates) ? {
          create: projectDates
            .filter((pd: any) => pd.label && pd.label.trim() !== '')
            .map((pd: any) => ({
              label: pd.label,
              startDate: parseDate(pd.startDate) || new Date(),
              endDate: parseDate(pd.endDate) || new Date()
            }))
        } : undefined
      }
    });
    res.status(201).json(newProject);
  } catch (error) {
    console.error('CREATE PROJECT ERROR:', error);
    res.status(400).json({ error: 'Failed to create project' });
  }
});

app.put('/api/projects/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const { name, description, status, location, startDate, endDate, projectDates, tags, archived } = req.body;
    const projectId = parseInt(id);

    const parseDate = (d: any) => {
      if (!d || d === '') return null;
      const date = new Date(d);
      return isNaN(date.getTime()) ? null : date;
    };

    // Update main project data and handle nested projectDates
    const updatedProject = await prisma.project.update({
      where: { id: projectId },
      data: {
        name, description, status, location, tags, archived,
        startDate: parseDate(startDate),
        endDate: parseDate(endDate),
        projectDates: projectDates ? {
          deleteMany: {},
          create: projectDates
            .filter((pd: any) => pd.label && pd.label.trim() !== '')
            .map((pd: any) => ({
              label: pd.label,
              startDate: parseDate(pd.startDate) || new Date(),
              endDate: parseDate(pd.endDate) || new Date()
            }))
        } : undefined
      }
    });
    res.json(updatedProject);
  } catch (error) {
    console.error('UPDATE PROJECT ERROR:', error);
    res.status(400).json({ error: 'Failed to update project' });
  }
});

app.get('/api/projects/:id/documents', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { subPath } = req.query;
  try {
    const project = await prisma.project.findUnique({ where: { id: parseInt(id) } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const files = await nextcloud.getDirectoryContents(project.name, subPath as string);
    res.json(files);
  } catch (error) {
    console.error('FETCH DOCUMENTS ERROR:', error);
    res.status(500).json({ error: 'Failed to fetch documents from Nextcloud' });
  }
});

app.get('/api/projects/:id/documents/download', async (req: Request, res: Response) => {
  const { filePath, download } = req.query;
  if (!filePath) return res.status(400).json({ error: 'No file path provided' });

  try {
    const buffer = await nextcloud.getFileContents(String(filePath));
    const fileName = path.basename(String(filePath));
    const ext = path.extname(fileName).toLowerCase();

    const mimeTypes: { [key: string]: string } = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
      '.zip': 'application/zip'
    };

    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const disposition = download === 'true' ? 'attachment' : 'inline';
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    console.error('DOWNLOAD ERROR:', error);
    res.status(500).json({ error: 'Failed to download file' });
  }
});

app.post('/api/projects/:id/documents', upload.single('file'), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { subPath } = req.body;
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    const project = await prisma.project.findUnique({ where: { id: parseInt(id) } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const nextcloudPath = await nextcloud.uploadFile(project.name, file.originalname, file.buffer, subPath as string);

    res.status(201).json({ name: file.originalname, url: nextcloudPath });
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
  const { name, quantity, category, subCategory, location, fromDate, untilDate } = req.body;
  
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
        subCategory,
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
  const { name, quantity, category, subCategory, location, fromDate, untilDate } = req.body;
  try {
    const updated = await prisma.projectNeed.update({
      where: { id: parseInt(id) },
      data: {
        name, 
        quantity: quantity !== undefined ? parseInt(quantity) : undefined,
        category, 
        subCategory,
        location,
        fromDate: fromDate !== undefined ? (fromDate ? new Date(fromDate) : null) : undefined,
        untilDate: untilDate !== undefined ? (untilDate ? new Date(untilDate) : null) : undefined,
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('UPDATE NEED ERROR:', error);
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

// --- Project Debriefs ---

app.post('/api/projects/:id/debriefs', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { content, category, sentiment, important } = req.body;
  try {
    const debrief = await prisma.projectDebrief.create({
      data: {
        content,
        category: category || 'general',
        sentiment: sentiment || 'neutral',
        important: important || false,
        projectId: parseInt(id)
      }
    });
    res.status(201).json(debrief);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.put('/api/debriefs/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { content, category, sentiment, important, resolved } = req.body;
  try {
    const updated = await prisma.projectDebrief.update({
      where: { id: parseInt(id) },
      data: { content, category, sentiment, important, resolved }
    });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.delete('/api/debriefs/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.projectDebrief.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

// --- Project Export Management ---
app.post('/api/projects/:id/exports', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { type } = req.body; // "PDF" or "CSV"
  
  if (!['PDF', 'CSV'].includes(type)) {
    return res.status(400).json({ error: 'Invalid export type' });
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: parseInt(id) },
      include: { needs: true, exports: true }
    });

    if (!project) return res.status(404).json({ error: 'Project not found' });

    const version = project.exports.filter(e => e.type === type).length + 1;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `Project_Needs_${project.name.replace(/[^a-z0-9]/gi, '_')}_v${version}_${timestamp}.${type.toLowerCase()}`;
    const filePath = path.join(__dirname, '../exports', filename);

    if (type === 'CSV') {
      const csvData = project.needs.map(need => ({
        Name: need.name,
        Quantity: need.quantity,
        Category: need.category,
        SubCategory: need.subCategory || '',
        Location: need.location || '',
        From: need.fromDate ? new Date(need.fromDate).toLocaleDateString() : '',
        Until: need.untilDate ? new Date(need.untilDate).toLocaleDateString() : ''
      }));
      const csv = Papa.unparse(csvData);
      fs.writeFileSync(filePath, csv);
    } else {
      const doc = new PDFDocument({ margin: 30, size: 'A4' });
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      doc.fontSize(20).text(`Project Needs: ${project.name}`, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).fillColor('gray').text(`Version: ${version} | Generated: ${new Date().toLocaleString()}`, { align: 'center' });
      doc.moveDown(2);

      const table = {
        title: "Requirements List",
        headers: [
          { label: "Need", property: 'name', width: 120 },
          { label: "Qty", property: 'quantity', width: 40 },
          { label: "Category", property: 'category', width: 90 },
          { label: "Sub-Category", property: 'subCategory', width: 90 },
          { label: "From", property: 'fromDate', width: 70 },
          { label: "Until", property: 'untilDate', width: 70 },
        ],
        datas: project.needs.map(n => ({
          name: n.name,
          quantity: n.quantity.toString(),
          category: n.category,
          subCategory: n.subCategory || '-',
          fromDate: n.fromDate ? new Date(n.fromDate).toLocaleDateString() : '-',
          untilDate: n.untilDate ? new Date(n.untilDate).toLocaleDateString() : '-'
        }))
      };

      await doc.table(table, {
        prepareHeader: () => doc.font("Helvetica-Bold").fontSize(10),
        prepareRow: () => doc.font("Helvetica").fontSize(10),
      });

      doc.end();
      await new Promise((resolve) => stream.on('finish', resolve));
    }

    const newExport = await prisma.projectExport.create({
      data: {
        filename,
        type,
        version,
        projectId: project.id
      }
    });

    res.status(201).json(newExport);
  } catch (error) {
    console.error('EXPORT ERROR:', error);
    res.status(500).json({ error: 'Failed to generate export' });
  }
});

app.get('/api/exports/:id/download', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const exportRecord = await prisma.projectExport.findUnique({ where: { id: parseInt(id) } });
    if (!exportRecord) return res.status(404).json({ error: 'Export not found' });

    const filePath = path.join(__dirname, '../exports', exportRecord.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found on server' });

    res.download(filePath, exportRecord.filename);
  } catch (error) {
    res.status(500).json({ error: 'Download failed' });
  }
});

// --- Project Link Management ---
async function fetchTitle(url: string): Promise<string | null> {
  try {
    const response = await axios.get(url, { 
      timeout: 3000, 
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CKProductions/1.0)' },
      maxContentLength: 1024 * 1024 // 1MB limit
    });
    const match = response.data.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? match[1].trim() : null;
  } catch (e) {
    console.error('Error fetching title:', e);
    return null;
  }
}

app.post('/api/projects/:id/links', async (req: Request, res: Response) => {
  const { id } = req.params;
  let { url, title, sticky } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });
  
  // Basic URL validation/fixing
  if (!url.startsWith('http')) {
    url = 'https://' + url;
  }

  if (!title || title.trim() === '') {
    title = await fetchTitle(url);
  }

  try {
    const link = await prisma.projectLink.create({
      data: {
        url,
        title: title || url,
        sticky: sticky || false,
        projectId: parseInt(id)
      }
    });
    res.status(201).json(link);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.put('/api/links/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { url, title, sticky } = req.body;
  try {
    const updated = await prisma.projectLink.update({
      where: { id: parseInt(id) },
      data: { url, title, sticky }
    });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.delete('/api/links/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.projectLink.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

// --- Booking & Position Management ---

app.post('/api/projects/:projectId/positions', async (req: Request, res: Response) => {
  const { projectId } = req.params;
  const { role, quantity, startDate, endDate } = req.body;
  try {
    // Auto-create skill if it doesn't exist
    if (role) {
      await prisma.skill.upsert({
        where: { name: role },
        update: {},
        create: { name: role }
      });
    }

    const position = await prisma.position.create({
      data: { 
        role, 
        quantity: parseInt(quantity) || 1,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        projectId: parseInt(projectId) 
      }
    });
    res.status(201).json(position);
  } catch (error) {
    console.error(error);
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
        status: status || 'PROPOSED',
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

app.delete('/api/bookings/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.booking.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: 'Failed' });
  }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const client_1 = require("@prisma/client");
const adapter_pg_1 = require("@prisma/adapter-pg");
const pg_1 = __importDefault(require("pg"));
const axios_1 = __importDefault(require("axios"));
const nextcloud_1 = require("./nextcloud");
const auth_1 = require("./auth");
const fs_1 = __importDefault(require("fs"));
const pdfkit_table_1 = __importDefault(require("pdfkit-table"));
const papaparse_1 = __importDefault(require("papaparse"));
const assets_1 = require("./routes/assets");
dotenv_1.default.config();
const app = (0, express_1.default)();
const pool = new pg_1.default.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new adapter_pg_1.PrismaPg(pool);
const prisma = new client_1.PrismaClient({ adapter });
const port = process.env.PORT || 3001;
const nextcloud = new nextcloud_1.NextcloudService(prisma);
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage() });
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// --- Health Check ---
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'CK Productions API is running' });
});
// Protect all API routes
app.use('/api', auth_1.requireAuth);
// Sync user from Keycloak to local DB
const syncUser = async (req, res, next) => {
    if (req.user) {
        try {
            await prisma.user.upsert({
                where: { keycloakId: req.user.sub },
                update: {
                    username: req.user.preferred_username,
                    email: req.user.email || null,
                    firstName: req.user.given_name || null,
                    lastName: req.user.family_name || null,
                    roles: req.user.roles
                },
                create: {
                    keycloakId: req.user.sub,
                    username: req.user.preferred_username,
                    email: req.user.email || null,
                    firstName: req.user.given_name || null,
                    lastName: req.user.family_name || null,
                    roles: req.user.roles
                }
            });
        }
        catch (error) {
            console.error('[SYNC] Failed to sync user:', error);
        }
    }
    next();
};
app.use('/api', syncUser);
// Register Asset Routes
(0, assets_1.registerAssetRoutes)(app, prisma);
// --- Settings Management ---
app.get('/api/settings/categories', async (req, res) => {
    const cats = await prisma.category.findMany({
        include: { _count: { select: { crewMembers: true } } },
        orderBy: { name: 'asc' }
    });
    res.json(cats.map(c => ({ id: c.id, name: c.name, count: c._count.crewMembers })));
});
app.post('/api/settings/categories', async (req, res) => {
    try {
        const { name } = req.body;
        const cat = await prisma.category.create({ data: { name } });
        res.status(201).json({ ...cat, count: 0 });
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.put('/api/settings/categories/:id', async (req, res) => {
    try {
        const { name } = req.body;
        const cat = await prisma.category.update({ where: { id: parseInt(req.params.id) }, data: { name } });
        res.json(cat);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/settings/categories/:id', async (req, res) => {
    try {
        await prisma.category.delete({ where: { id: parseInt(req.params.id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.get('/api/settings/skills', async (req, res) => {
    const skills = await prisma.skill.findMany({
        include: { _count: { select: { crewMembers: true } } },
        orderBy: { name: 'asc' }
    });
    res.json(skills.map(s => ({ id: s.id, name: s.name, count: s._count.crewMembers })));
});
app.post('/api/settings/skills', async (req, res) => {
    try {
        const { name } = req.body;
        const skill = await prisma.skill.create({ data: { name } });
        res.status(201).json({ ...skill, count: 0 });
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.put('/api/settings/skills/:id', async (req, res) => {
    try {
        const { name } = req.body;
        const skill = await prisma.skill.update({ where: { id: parseInt(req.params.id) }, data: { name } });
        res.json(skill);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/settings/skills/:id', async (req, res) => {
    try {
        await prisma.skill.delete({ where: { id: parseInt(req.params.id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.post('/api/settings/:type/rename', async (req, res) => {
    const { type } = req.params;
    const { oldName, newName } = req.body;
    try {
        if (type === 'needs_categories') {
            await prisma.projectNeed.updateMany({ where: { category: oldName }, data: { category: newName } });
        }
        else if (type === 'needs_subcategories') {
            await prisma.projectNeed.updateMany({ where: { subCategory: oldName }, data: { subCategory: newName } });
        }
        else if (type === 'project_phases') {
            await prisma.projectDate.updateMany({ where: { label: oldName }, data: { label: newName } });
        }
        res.json({ success: true });
    }
    catch (error) {
        res.status(400).json({ error: 'Rename failed' });
    }
});
app.get('/api/settings/needs/suggestions', async (req, res) => {
    try {
        const names = await prisma.projectNeed.findMany({ select: { name: true }, distinct: ['name'] });
        const categories = await prisma.projectNeed.groupBy({
            by: ['category'],
            _count: { category: true },
            orderBy: { category: 'asc' }
        });
        const subCategories = await prisma.projectNeed.groupBy({
            where: { subCategory: { not: null } },
            by: ['subCategory'],
            _count: { subCategory: true },
            orderBy: { subCategory: 'asc' }
        });
        res.json({
            names: names.map(n => n.name),
            categories: categories.map(c => ({ name: c.category, count: c._count.category })),
            subCategories: subCategories.map(s => ({ name: s.subCategory, count: s._count.subCategory }))
        });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch suggestions' });
    }
});
app.get('/api/settings/phases', async (req, res) => {
    try {
        const defaultPhases = ['Development', 'Financing', 'Pre-production', 'Preparation', 'Rehearsal', 'Tech setup', 'Preview', 'Show', 'Production', 'Deadline', 'Post-production', 'Marketing', 'Distribution', 'Closing'];
        const dbPhases = await prisma.projectDate.groupBy({
            by: ['label'],
            _count: { label: true }
        });
        const phaseCounts = new Map();
        defaultPhases.forEach(p => phaseCounts.set(p, 0));
        dbPhases.forEach(p => phaseCounts.set(p.label, p._count.label));
        const result = Array.from(phaseCounts.entries()).map(([name, count]) => ({ name, count }));
        res.json(result.sort((a, b) => a.name.localeCompare(b.name)));
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch phases' });
    }
});
// --- Task Categories ---
app.get('/api/settings/tasks/categories', async (req, res) => {
    try {
        const categories = await prisma.taskCategory.findMany({
            include: { _count: { select: { tasks: true } } },
            orderBy: { name: 'asc' }
        });
        res.json(categories.map(c => ({ id: c.id, name: c.name, count: c._count.tasks })));
    }
    catch (error) {
        res.status(500).json({ error: 'Failed' });
    }
});
app.post('/api/settings/tasks/categories', async (req, res) => {
    try {
        const { name } = req.body;
        const cat = await prisma.taskCategory.create({ data: { name } });
        res.status(201).json({ ...cat, count: 0 });
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.put('/api/settings/tasks/categories/:id', async (req, res) => {
    try {
        const { name } = req.body;
        const cat = await prisma.taskCategory.update({ where: { id: parseInt(req.params.id) }, data: { name } });
        res.json(cat);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/settings/tasks/categories/:id', async (req, res) => {
    try {
        await prisma.taskCategory.delete({ where: { id: parseInt(req.params.id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed (Category might be in use)' });
    }
});
app.delete('/api/settings/:type/:name', async (req, res) => {
    const { type, name } = req.params;
    try {
        if (type === 'needs_categories') {
            await prisma.projectNeed.updateMany({ where: { category: name }, data: { category: 'General' } });
        }
        else if (type === 'needs_subcategories') {
            await prisma.projectNeed.updateMany({ where: { subCategory: name }, data: { subCategory: null } });
        }
        else if (type === 'project_phases') {
            await prisma.projectDate.deleteMany({ where: { label: name } });
        }
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
app.get('/api/settings/nextcloud', async (req, res) => {
    const settings = await prisma.systemSetting.findMany({
        where: { key: { startsWith: 'NEXTCLOUD_' } }
    });
    const config = {};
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
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to update settings' });
    }
});
app.post('/api/settings/:type/merge', async (req, res) => {
    const { type } = req.params;
    const { sourceId, targetId, sourceName, targetName } = req.body;
    try {
        if (type === 'categories') {
            const source = await prisma.category.findUnique({ where: { id: parseInt(sourceId) }, include: { crewMembers: true } });
            if (source) {
                for (const member of source.crewMembers) {
                    await prisma.crewMember.update({
                        where: { id: member.id },
                        data: { categories: { connect: { id: parseInt(targetId) }, disconnect: { id: parseInt(sourceId) } } }
                    });
                }
                await prisma.category.delete({ where: { id: parseInt(sourceId) } });
            }
        }
        else if (type === 'skills') {
            const source = await prisma.skill.findUnique({ where: { id: parseInt(sourceId) }, include: { crewMembers: true } });
            if (source) {
                for (const member of source.crewMembers) {
                    await prisma.crewMember.update({
                        where: { id: member.id },
                        data: { skills: { connect: { id: parseInt(targetId) }, disconnect: { id: parseInt(sourceId) } } }
                    });
                }
                await prisma.skill.delete({ where: { id: parseInt(sourceId) } });
            }
        }
        else if (type === 'task_categories') {
            const source = await prisma.taskCategory.findUnique({ where: { id: parseInt(sourceId) }, include: { tasks: true } });
            if (source) {
                for (const task of source.tasks) {
                    await prisma.task.update({
                        where: { id: task.id },
                        data: { categoryId: parseInt(targetId) }
                    });
                }
                await prisma.taskCategory.delete({ where: { id: parseInt(sourceId) } });
            }
        }
        else if (type === 'needs_categories') {
            await prisma.projectNeed.updateMany({
                where: { category: sourceName },
                data: { category: targetName }
            });
        }
        else if (type === 'needs_subcategories') {
            await prisma.projectNeed.updateMany({
                where: { subCategory: sourceName },
                data: { subCategory: targetName }
            });
        }
        else if (type === 'project_phases') {
            await prisma.projectDate.updateMany({
                where: { label: sourceName },
                data: { label: targetName }
            });
        }
        res.json({ success: true });
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ error: 'Merge failed' });
    }
});
// --- RBAC Helpers ---
const SENSITIVE_ROLES = ['Admin', 'Accountant', 'Producer', 'External Producer'];
const hasSensitiveAccess = (req) => {
    const userRoles = req.user?.roles?.map(r => r.toLowerCase()) || [];
    return userRoles.some(role => SENSITIVE_ROLES.map(sr => sr.toLowerCase()).includes(role));
};
const maskCrewMember = (member, hasAccess) => {
    if (hasAccess)
        return {
            id: member.id,
            firstName: member.firstName,
            lastName: member.lastName,
            displayName: member.displayName,
            middleName: member.middleName,
            pronouns: member.pronouns,
            type: member.type,
            emails: member.emails,
            phones: member.phones,
            rateCards: member.rateCards,
            addresses: member.addresses,
            socials: member.socials,
            categories: member.categories,
            skills: member.skills,
            passportNumber: member.passportNumber,
            idNumber: member.idNumber,
            birthday: member.birthday,
            note: member.note,
            dietary: member.dietary,
            clothingSize: member.clothingSize,
            licensePlate: member.licensePlate,
            driversLicense: member.driversLicense,
            documents: member.documents,
            rating: member.rating,
            createdAt: member.createdAt
        };
    return {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        displayName: member.displayName,
        middleName: member.middleName,
        pronouns: member.pronouns,
        type: member.type,
        categories: member.categories,
        skills: member.skills,
        licensePlate: member.licensePlate,
        driversLicense: member.driversLicense,
        dietary: member.dietary,
        clothingSize: member.clothingSize,
        archived: member.archived,
        createdAt: member.createdAt
    };
};
const maskCompany = (company, hasAccess) => {
    if (hasAccess)
        return {
            id: company.id,
            name: company.name,
            type: company.type,
            addressStreet: company.addressStreet,
            addressCity: company.addressCity,
            addressZip: company.addressZip,
            addressCountry: company.addressCountry,
            phone: company.phone,
            email: company.email,
            website: company.website,
            instagram: company.instagram,
            linkedin: company.linkedin,
            taxId: company.taxId,
            taxIdRegion: company.taxIdRegion,
            notes: company.notes,
            archived: company.archived,
            rating: company.rating,
            contacts: company.contacts,
            crewMembers: company.crewMembers,
            createdAt: company.createdAt
        };
    return {
        id: company.id,
        name: company.name,
        type: company.type,
        addressStreet: company.addressStreet,
        addressCity: company.addressCity,
        addressZip: company.addressZip,
        addressCountry: company.addressCountry,
        website: company.website,
        instagram: company.instagram,
        linkedin: company.linkedin,
        archived: company.archived,
        createdAt: company.createdAt,
        contacts: [],
        crewMembers: []
    };
};
const maskBooking = (booking, hasAccess) => {
    if (hasAccess)
        return {
            id: booking.id,
            status: booking.status,
            startDate: booking.startDate,
            endDate: booking.endDate,
            notes: booking.notes,
            rateType: booking.rateType,
            rateCardId: booking.rateCardId,
            selectedRate: booking.selectedRate,
            customRate: booking.customRate,
            totalKm: booking.totalKm,
            mileageExpenses: booking.mileageExpenses,
            mealExpenses: booking.mealExpenses,
            otherExpenses: booking.otherExpenses,
            rateCard: booking.rateCard
        };
    const masked = { ...booking };
    delete masked.rateType;
    delete masked.rateCardId;
    delete masked.rateCard;
    delete masked.selectedRate;
    delete masked.customRate;
    delete masked.totalKm;
    delete masked.mileageExpenses;
    delete masked.mealExpenses;
    delete masked.otherExpenses;
    return masked;
};
const maskBudgetLine = (line, roles) => {
    const userRoles = roles.map(r => r.toLowerCase());
    const isAdminOrAccountant = userRoles.some(r => ['admin', 'accountant'].includes(r));
    const isProducer = userRoles.some(r => ['producer', 'external producer'].includes(r));
    if (isAdminOrAccountant)
        return {
            id: line.id,
            name: line.name,
            category: line.category,
            estimatedCost: line.estimatedCost,
            workCost: line.workCost,
            isHidden: line.isHidden
        };
    if (isProducer) {
        if (line.isHidden)
            return null;
        return {
            id: line.id,
            name: line.name,
            category: line.category,
            workCost: line.workCost
            // estimatedCost and isHidden omitted
        };
    }
    return null; // Assistant and Crew see nothing
};
const maskExpense = (expense, hasAccess) => {
    if (hasAccess)
        return {
            id: expense.id,
            vendor: expense.vendor,
            description: expense.description,
            amount: expense.amount,
            date: expense.date,
            budgetLineId: expense.budgetLineId
        };
    return null; // For now, only sensitive roles see expenses
};
const maskInvoice = (invoice, hasAccess) => {
    if (hasAccess)
        return {
            id: invoice.id,
            projectId: invoice.projectId,
            amount: invoice.amount,
            status: invoice.status,
            poNumber: invoice.poNumber,
            description: invoice.description,
            date: invoice.date
        };
    return null;
};
// --- Users Routes ---
app.get('/api/users', async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            orderBy: { username: 'asc' },
            select: {
                id: true,
                username: true,
                email: true,
                firstName: true,
                lastName: true,
                roles: true
            }
        });
        res.json(users);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});
// --- Tasks Routes ---
const logTaskHistory = async (taskId, userId, changeType, oldValue, newValue) => {
    await prisma.taskHistory.create({
        data: { taskId, userId, changeType, oldValue: oldValue?.toString(), newValue: newValue?.toString() }
    });
};
app.get('/api/tasks', async (req, res) => {
    if (!req.user)
        return res.status(401).json({ error: 'Unauthorized' });
    const userRoles = req.user.roles.map(r => r.toLowerCase());
    const isAdmin = userRoles.includes('admin');
    const isProducer = userRoles.some(r => ['producer', 'external producer'].includes(r));
    const isExternalProducer = userRoles.includes('external producer');
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        let where = {};
        if (!isAdmin) {
            if (isProducer && !isExternalProducer) {
                where.OR = [
                    { creatorId: user.id },
                    { assigneeId: user.id },
                    { projects: { some: {} } }
                ];
            }
            else {
                where.OR = [
                    { creatorId: user.id },
                    { assigneeId: user.id }
                ];
            }
        }
        const { status, importance, categoryId, projectId, assigneeId, archived, search } = req.query;
        if (status)
            where.status = { in: Array.isArray(status) ? status : [status] };
        if (importance)
            where.importance = { in: Array.isArray(importance) ? importance : [importance] };
        if (categoryId)
            where.categoryId = parseInt(categoryId);
        if (projectId)
            where.projects = { some: { id: parseInt(projectId) } };
        if (assigneeId)
            where.assigneeId = parseInt(assigneeId);
        where.archived = archived === 'true';
        if (search) {
            where.OR = [
                ...(where.OR || []),
                { title: { contains: String(search), mode: 'insensitive' } },
                { description: { contains: String(search), mode: 'insensitive' } }
            ];
        }
        const tasks = await prisma.task.findMany({
            where,
            include: {
                creator: true,
                assignee: true,
                category: true,
                projects: { select: { id: true, name: true } },
                checklist: true,
                _count: { select: { checklist: true } }
            },
            orderBy: { updatedAt: 'desc' }
        });
        res.json(tasks);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch tasks' });
    }
});
app.get('/api/tasks/export', async (req, res) => {
    if (!req.user)
        return res.status(401).json({ error: 'Unauthorized' });
    const format = req.query.format; // 'CSV' or 'PDF'
    if (!['CSV', 'PDF'].includes(format))
        return res.status(400).json({ error: 'Invalid format' });
    const userRoles = req.user.roles.map(r => r.toLowerCase());
    const isAdmin = userRoles.includes('admin');
    const isProducer = userRoles.some(r => ['producer', 'external producer'].includes(r));
    const isExternalProducer = userRoles.includes('external producer');
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        let where = {};
        if (!isAdmin) {
            if (isProducer && !isExternalProducer) {
                where.OR = [{ creatorId: user.id }, { assigneeId: user.id }, { projects: { some: {} } }];
            }
            else {
                where.OR = [{ creatorId: user.id }, { assigneeId: user.id }];
            }
        }
        const { status, importance, categoryId, projectId, assigneeId, archived, search } = req.query;
        if (status)
            where.status = { in: Array.isArray(status) ? status : [status] };
        if (importance)
            where.importance = { in: Array.isArray(importance) ? importance : [importance] };
        if (categoryId)
            where.categoryId = parseInt(categoryId);
        if (projectId)
            where.projects = { some: { id: parseInt(projectId) } };
        if (assigneeId)
            where.assigneeId = parseInt(assigneeId);
        where.archived = archived === 'true';
        if (search) {
            where.OR = [
                ...(where.OR || []),
                { title: { contains: String(search), mode: 'insensitive' } },
                { description: { contains: String(search), mode: 'insensitive' } }
            ];
        }
        const tasks = await prisma.task.findMany({
            where,
            include: { creator: true, assignee: true, category: true, projects: true },
            orderBy: { updatedAt: 'desc' }
        });
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `Tasks_Export_${timestamp}.${format.toLowerCase()}`;
        if (format === 'CSV') {
            const csvData = tasks.map(t => ({
                ID: t.id,
                Title: t.title,
                Status: t.status,
                Importance: t.importance,
                Deadline: t.deadline ? new Date(t.deadline).toLocaleDateString() : '',
                Category: t.category?.name || '',
                Assignee: t.assignee ? `${t.assignee.firstName} ${t.assignee.lastName}` : '',
                Projects: t.projects.map(p => p.name).join(' | '),
                Archived: t.archived ? 'Yes' : 'No'
            }));
            const csv = papaparse_1.default.unparse(csvData);
            res.header('Content-Type', 'text/csv');
            res.attachment(filename);
            return res.send(csv);
        }
        else {
            res.header('Content-Type', 'application/pdf');
            res.attachment(filename);
            const doc = new pdfkit_table_1.default({ margin: 30, size: 'A4' });
            doc.pipe(res);
            doc.fontSize(22).font('Helvetica-Bold').text('Tasks Export', { align: 'center' });
            doc.moveDown(0.5);
            doc.fontSize(10).font('Helvetica').fillColor('gray').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
            doc.moveDown(2);
            const table = {
                headers: [
                    { label: "Task", property: 'title', width: 140 },
                    { label: "Status", property: 'status', width: 60 },
                    { label: "Assignee", property: 'assignee', width: 80 },
                    { label: "Deadline", property: 'deadline', width: 60 },
                    { label: "Projects", property: 'projects', width: 100 },
                ],
                datas: tasks.map(t => ({
                    title: t.title,
                    status: t.status,
                    assignee: t.assignee ? `${t.assignee.firstName} ${t.assignee.lastName}` : '-',
                    deadline: t.deadline ? new Date(t.deadline).toLocaleDateString() : '-',
                    projects: t.projects.length > 0 ? t.projects.map(p => p.name).join(', ') : '-'
                }))
            };
            await doc.table(table, {
                width: 535,
                prepareHeader: () => doc.font("Helvetica-Bold").fontSize(9),
                prepareRow: () => doc.font("Helvetica").fontSize(9),
            });
            doc.end();
        }
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to generate export' });
    }
});
app.get('/api/tasks/:id', async (req, res) => {
    try {
        const task = await prisma.task.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                creator: true,
                assignee: true,
                category: true,
                projects: true,
                checklist: { orderBy: { id: 'asc' } },
                history: { include: { user: true }, orderBy: { createdAt: 'desc' } }
            }
        });
        if (!task)
            return res.status(404).json({ error: 'Task not found' });
        res.json(task);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed' });
    }
});
app.post('/api/tasks', async (req, res) => {
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        const { title, description, startDate, deadline, importance, status, categoryId, assigneeId, projectIds, checklist } = req.body;
        const task = await prisma.task.create({
            data: {
                title, description,
                startDate: startDate ? new Date(startDate) : null,
                deadline: deadline ? new Date(deadline) : null,
                importance, status,
                categoryId: categoryId ? parseInt(categoryId) : null,
                assigneeId: assigneeId ? parseInt(assigneeId) : null,
                creatorId: user.id,
                projects: { connect: (projectIds || []).map((id) => ({ id })) },
                checklist: { create: (checklist || []).map((c) => ({ content: c.content, isDone: c.isDone || false })) }
            },
            include: { creator: true, assignee: true, category: true, projects: true, checklist: true }
        });
        await logTaskHistory(task.id, user.id, 'TASK_CREATED', null, task.status);
        res.status(201).json(task);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to create task' });
    }
});
app.put('/api/tasks/:id', async (req, res) => {
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        const taskId = parseInt(req.params.id);
        const oldTask = await prisma.task.findUnique({ where: { id: taskId } });
        if (!oldTask)
            return res.status(404).json({ error: 'Task not found' });
        const { title, description, startDate, deadline, importance, status, categoryId, assigneeId, projectIds, checklist, archived } = req.body;
        if (checklist) {
            await prisma.taskChecklistItem.deleteMany({ where: { taskId } });
        }
        const task = await prisma.task.update({
            where: { id: taskId },
            data: {
                title, description, archived,
                startDate: startDate !== undefined ? (startDate ? new Date(startDate) : null) : undefined,
                deadline: deadline !== undefined ? (deadline ? new Date(deadline) : null) : undefined,
                importance, status,
                categoryId: categoryId !== undefined ? (categoryId ? parseInt(categoryId) : null) : undefined,
                assigneeId: assigneeId !== undefined ? (assigneeId ? parseInt(assigneeId) : null) : undefined,
                projects: projectIds ? { set: projectIds.map((id) => ({ id })) } : undefined,
                checklist: checklist ? { create: checklist.map((c) => ({ content: c.content, isDone: c.isDone || false })) } : undefined
            },
            include: { creator: true, assignee: true, category: true, projects: true, checklist: true }
        });
        if (status && status !== oldTask.status)
            await logTaskHistory(task.id, user.id, 'STATUS_CHANGE', oldTask.status, status);
        if (assigneeId !== undefined && assigneeId !== oldTask.assigneeId) {
            await logTaskHistory(task.id, user.id, 'ASSIGNMENT_CHANGE', oldTask.assigneeId?.toString() || 'None', assigneeId?.toString() || 'None');
            if (assigneeId && assigneeId !== user.id) {
                await prisma.notification.create({
                    data: {
                        userId: assigneeId,
                        title: 'Task Assigned',
                        message: `You have been assigned to the task: ${task.title}`,
                        type: 'TASK_ASSIGNED'
                    }
                });
            }
        }
        res.json(task);
    }
    catch (error) {
        res.status(400).json({ error: 'Update failed' });
    }
});
app.post('/api/tasks/:id/duplicate', async (req, res) => {
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        const original = await prisma.task.findUnique({
            where: { id: parseInt(req.params.id) },
            include: { projects: true, checklist: true }
        });
        if (!original || !user)
            return res.status(404).json({ error: 'Not found' });
        const task = await prisma.task.create({
            data: {
                title: `${original.title} (Copy)`,
                description: original.description,
                startDate: original.startDate,
                deadline: original.deadline,
                importance: original.importance,
                status: 'To Do',
                categoryId: original.categoryId,
                creatorId: user.id,
                projects: { connect: original.projects.map(p => ({ id: p.id })) },
                checklist: { create: original.checklist.map(c => ({ content: c.content, isDone: false })) }
            }
        });
        res.status(201).json(task);
    }
    catch (error) {
        res.status(400).json({ error: 'Duplicate failed' });
    }
});
app.delete('/api/tasks/:id', async (req, res) => {
    try {
        await prisma.task.delete({ where: { id: parseInt(req.params.id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Notifications Routes ---
app.get('/api/notifications', async (req, res) => {
    if (!req.user)
        return res.status(401).json({ error: 'Unauthorized' });
    try {
        const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        const notifications = await prisma.notification.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: 'desc' },
            take: 20
        });
        res.json(notifications);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
});
app.put('/api/notifications/:id/read', async (req, res) => {
    if (!req.user)
        return res.status(401).json({ error: 'Unauthorized' });
    try {
        const notification = await prisma.notification.update({
            where: { id: parseInt(req.params.id) },
            data: { isRead: true }
        });
        res.json(notification);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to update notification' });
    }
});
// --- Crew Members Routes ---
app.get('/api/crew', async (req, res) => {
    const { search, type, category, skill, license, archived } = req.query;
    try {
        const where = {};
        if (search) {
            where.OR = [
                { firstName: { contains: String(search), mode: 'insensitive' } },
                { lastName: { contains: String(search), mode: 'insensitive' } },
                { displayName: { contains: String(search), mode: 'insensitive' } },
                { note: { contains: String(search), mode: 'insensitive' } },
                { skills: { some: { name: { contains: String(search), mode: 'insensitive' } } } }
            ];
        }
        if (type && type !== 'All')
            where.type = String(type);
        if (category && category !== 'All')
            where.categories = { some: { name: String(category) } };
        if (skill && skill !== 'All')
            where.skills = { some: { name: String(skill) } };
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
                companies: true,
                rateCards: true
            },
            orderBy: { lastName: 'asc' }
        });
        const hasAccess = hasSensitiveAccess(req);
        res.json(crew.map(c => maskCrewMember(c, hasAccess)));
    }
    catch (error) {
        console.error('Error fetching crew:', error);
        res.status(500).json({ error: 'Failed to fetch crew' });
    }
});
app.get('/api/crew/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const member = await prisma.crewMember.findUnique({
            where: { id: parseInt(id) },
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
                companies: true,
                rateCards: true
            }
        });
        if (!member)
            return res.status(404).json({ error: 'Crew member not found' });
        const hasAccess = hasSensitiveAccess(req);
        res.json(maskCrewMember(member, hasAccess));
    }
    catch (error) {
        console.error('Error fetching crew member:', error);
        res.status(500).json({ error: 'Failed' });
    }
});
app.post('/api/crew', async (req, res) => {
    try {
        const { firstName, middleName, lastName, displayName, pronouns, birthday, type, emails, phones, addresses, socials, websites, categories, skills, companies, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note, rating, rateCards } = req.body;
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
                rating: (rating !== undefined && rating !== null && !isNaN(parseInt(String(rating)))) ? parseInt(String(rating)) : 0,
                passportNumber,
                idNumber,
                licensePlate,
                driversLicense: driversLicense || [],
                dietary,
                clothingSize,
                note,
                emails: { create: emails?.map((e) => ({ label: e.label, email: e.email })) || [] },
                phones: { create: phones?.map((p) => ({ label: p.label, number: p.number })) || [] },
                addresses: { create: addresses?.map((a) => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) || [] },
                socials: { create: socials?.map((s) => ({ platform: s.platform, handle: s.handle, url: s.url })) || [] },
                websites: { create: websites?.map((w) => ({ label: w.label, url: w.url })) || [] },
                categories: {
                    connectOrCreate: (categories || []).map((c) => ({
                        where: { name: c },
                        create: { name: c }
                    }))
                },
                skills: {
                    connectOrCreate: (skills || []).map((s) => ({
                        where: { name: s },
                        create: { name: s }
                    }))
                },
                companies: {
                    connect: (companies || []).map((id) => ({ id: typeof id === 'string' ? parseInt(id) : id }))
                },
                rateCards: {
                    create: (rateCards || []).map((rc) => ({
                        title: rc.title,
                        rate8hr: rc.rate8hr ? parseFloat(String(rc.rate8hr)) : null,
                        rate10hr: rc.rate10hr ? parseFloat(String(rc.rate10hr)) : null,
                        rate12hr: rc.rate12hr ? parseFloat(String(rc.rate12hr)) : null,
                        travelDayRate: rc.travelDayRate ? parseFloat(String(rc.travelDayRate)) : null,
                        buyoutRate: rc.buyoutRate ? parseFloat(String(rc.buyoutRate)) : null,
                        mileageRate: rc.mileageRate ? parseFloat(String(rc.mileageRate)) : null,
                        validFrom: rc.validFrom ? new Date(rc.validFrom) : null,
                        validUntil: rc.validUntil ? new Date(rc.validUntil) : null
                    }))
                }
            },
            include: {
                emails: true, phones: true, addresses: true, socials: true, websites: true,
                categories: true, skills: true, companies: true, rateCards: true, documents: true
            }
        });
        const hasAccess = hasSensitiveAccess(req);
        res.status(201).json(maskCrewMember(newMember, hasAccess));
    }
    catch (error) {
        console.error('Error creating crew member:', error);
        res.status(400).json({ error: 'Failed to create', details: error.message });
    }
});
app.put('/api/crew/:id', async (req, res) => {
    const { id } = req.params;
    const crewId = parseInt(id);
    try {
        const { firstName, middleName, lastName, displayName, pronouns, birthday, type, emails, phones, addresses, socials, websites, categories, skills, companies, archived, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note, rating, rateCards } = req.body;
        const hasAccess = hasSensitiveAccess(req);
        // For simple field updates like 'archived', we don't want to wipe relations if they aren't provided
        if (emails || phones || addresses || socials || websites || categories || skills || companies || rateCards) {
            if (emails)
                await prisma.crewEmail.deleteMany({ where: { crewMemberId: crewId } });
            if (phones)
                await prisma.crewPhone.deleteMany({ where: { crewMemberId: crewId } });
            if (addresses)
                await prisma.crewAddress.deleteMany({ where: { crewMemberId: crewId } });
            if (socials)
                await prisma.crewSocial.deleteMany({ where: { crewMemberId: crewId } });
            if (websites)
                await prisma.crewWebsite.deleteMany({ where: { crewMemberId: crewId } });
            if (rateCards)
                await prisma.rateCard.deleteMany({ where: { crewMemberId: crewId } });
            const updateData = {
                firstName, middleName, lastName, pronouns, archived,
                displayName: displayName || (firstName && lastName ? `${firstName} ${lastName}`.trim() : undefined),
                birthday: birthday ? new Date(birthday) : undefined,
                type, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note,
                rating: (rating !== undefined && rating !== null) ? parseInt(String(rating)) : undefined,
                emails: emails ? { create: emails.map((e) => ({ label: e.label, email: e.email })) } : undefined,
                phones: phones ? { create: phones.map((p) => ({ label: p.label, number: p.number })) } : undefined,
                addresses: addresses ? { create: addresses.map((a) => ({ label: a.label, street: a.street, city: a.city, postalCode: a.postalCode, country: a.country, isHomebase: a.isHomebase })) } : undefined,
                socials: socials ? { create: socials.map((s) => ({ platform: s.platform, handle: s.handle, url: s.url })) } : undefined,
                websites: websites ? { create: websites.map((w) => ({ label: w.label, url: w.url })) } : undefined,
                categories: categories ? {
                    set: [],
                    connectOrCreate: categories.map((c) => ({ where: { name: c }, create: { name: c } }))
                } : undefined,
                skills: skills ? {
                    set: [],
                    connectOrCreate: skills.map((s) => ({ where: { name: s }, create: { name: s } }))
                } : undefined,
                companies: companies ? {
                    set: [],
                    connect: companies.map((id) => ({ id }))
                } : undefined,
                rateCards: rateCards ? {
                    create: rateCards.map((rc) => ({
                        title: rc.title,
                        rate8hr: rc.rate8hr ? parseFloat(rc.rate8hr) : null,
                        rate10hr: rc.rate10hr ? parseFloat(rc.rate10hr) : null,
                        rate12hr: rc.rate12hr ? parseFloat(rc.rate12hr) : null,
                        travelDayRate: rc.travelDayRate ? parseFloat(rc.travelDayRate) : null,
                        buyoutRate: rc.buyoutRate ? parseFloat(rc.buyoutRate) : null,
                        mileageRate: rc.mileageRate ? parseFloat(rc.mileageRate) : null,
                        validFrom: rc.validFrom ? new Date(rc.validFrom) : null,
                        validUntil: rc.validUntil ? new Date(rc.validUntil) : null
                    }))
                } : undefined
            };
            // Remove undefined values to avoid Prisma errors or unintentional overwrites
            Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);
            const updated = await prisma.crewMember.update({
                where: { id: crewId },
                data: updateData,
                include: {
                    emails: true, phones: true, addresses: true, socials: true, websites: true,
                    categories: true, skills: true, companies: true, rateCards: true, documents: true
                }
            });
            return res.json(maskCrewMember(updated, hasAccess));
        }
        else {
            // Simple atomic update for top-level fields
            const updated = await prisma.crewMember.update({
                where: { id: crewId },
                data: {
                    firstName, middleName, lastName, pronouns, archived, type, passportNumber, idNumber, licensePlate, driversLicense, dietary, clothingSize, note,
                    rating: (rating !== undefined && rating !== null) ? parseInt(String(rating)) : undefined
                },
                include: {
                    emails: true, phones: true, addresses: true, socials: true, websites: true,
                    categories: true, skills: true, companies: true, rateCards: true, documents: true
                }
            });
            return res.json(maskCrewMember(updated, hasAccess));
        }
    }
    catch (error) {
        console.error('Update failed:', error);
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/crew/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const crewId = parseInt(id);
        await prisma.booking.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewDocument.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.rateCard.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewEmail.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewPhone.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewAddress.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewSocial.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewWebsite.deleteMany({ where: { crewMemberId: crewId } });
        await prisma.crewMember.delete({ where: { id: crewId } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Companies Routes ---
app.get('/api/companies', async (req, res) => {
    const { search, type, archived } = req.query;
    try {
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: String(search), mode: 'insensitive' } },
                { email: { contains: String(search), mode: 'insensitive' } },
                { taxId: { contains: String(search), mode: 'insensitive' } }
            ];
        }
        if (type && type !== 'All')
            where.type = type;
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
        const hasAccess = hasSensitiveAccess(req);
        res.json(companies.map(c => maskCompany(c, hasAccess)));
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch companies' });
    }
});
app.get('/api/companies/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const company = await prisma.company.findUnique({
            where: { id: parseInt(id) },
            include: {
                contacts: true,
                crewMembers: true
            }
        });
        if (!company)
            return res.status(404).json({ error: 'Not found' });
        const hasAccess = hasSensitiveAccess(req);
        res.json(maskCompany(company, hasAccess));
    }
    catch (error) {
        res.status(500).json({ error: 'Failed' });
    }
});
app.post('/api/companies', async (req, res) => {
    try {
        const { contacts, crewMembers, notes, rating, ...data } = req.body;
        const company = await prisma.company.create({
            data: {
                ...data,
                notes,
                rating: (rating !== undefined && rating !== null && !isNaN(parseInt(String(rating)))) ? parseInt(String(rating)) : 0,
                contacts: { create: contacts || [] },
                crewMembers: {
                    connect: (crewMembers || []).map((id) => ({ id: typeof id === 'string' ? parseInt(id) : id }))
                }
            },
            include: { contacts: true, crewMembers: true }
        });
        const hasAccess = hasSensitiveAccess(req);
        res.status(201).json(maskCompany(company, hasAccess));
    }
    catch (error) {
        console.error('Error creating company:', error);
        res.status(400).json({ error: 'Failed to create company', details: error.message });
    }
});
app.put('/api/companies/:id', async (req, res) => {
    const { id } = req.params;
    const companyId = parseInt(id);
    try {
        const { contacts, crewMembers, notes, rating, ...data } = req.body;
        await prisma.companyContact.deleteMany({ where: { companyId } });
        const updated = await prisma.company.update({
            where: { id: companyId },
            data: {
                ...data,
                notes,
                rating: (rating !== undefined && rating !== null) ? parseInt(String(rating)) : undefined,
                contacts: { create: contacts || [] },
                crewMembers: {
                    set: [],
                    connect: (crewMembers || []).map((id) => ({ id: typeof id === 'string' ? parseInt(id) : id }))
                }
            },
            include: { contacts: true, crewMembers: true }
        });
        const hasAccess = hasSensitiveAccess(req);
        res.json(maskCompany(updated, hasAccess));
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/companies/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.companyContact.deleteMany({ where: { companyId: parseInt(id) } });
        await prisma.company.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Projects & Bookings ---
app.get('/api/projects', async (req, res) => {
    const { search, status, tag, archived } = req.query;
    try {
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: String(search), mode: 'insensitive' } },
                { description: { contains: String(search), mode: 'insensitive' } },
                { location: { contains: String(search), mode: 'insensitive' } },
                { tags: { has: String(search) } }
            ];
        }
        if (status && status !== 'All')
            where.status = String(status);
        if (tag && tag !== 'All')
            where.tags = { has: String(tag) };
        where.archived = archived === 'true';
        const projects = await prisma.project.findMany({
            where,
            include: {
                positions: { include: { bookings: { include: { rateCard: true, crewMember: { include: { emails: true, phones: true, rateCards: true } } } } } },
                projectDates: true,
                needs: true,
                debriefs: true,
                budgetLines: { include: { expenses: true, positions: { include: { bookings: true } } } },
                expenses: true,
                client: true,
                invoices: true
            },
            orderBy: { createdAt: 'desc' }
        });
        const hasAccess = hasSensitiveAccess(req);
        const roles = req.user?.roles || [];
        const maskedProjects = projects.map(project => {
            return {
                id: project.id,
                name: project.name,
                description: project.description,
                status: project.status,
                location: project.location,
                startDate: project.startDate,
                endDate: project.endDate,
                archived: project.archived,
                tags: project.tags || [],
                projectDates: project.projectDates || [],
                clientId: project.clientId,
                client: project.client ? maskCompany(project.client, hasAccess) : null,
                salesBudget: project.salesBudget,
                invoices: (project.invoices || []).map(inv => maskInvoice(inv, hasAccess)).filter(Boolean),
                positions: (project.positions || []).map(pos => ({
                    id: pos.id,
                    role: pos.role,
                    quantity: pos.quantity,
                    startDate: pos.startDate,
                    endDate: pos.endDate,
                    bookings: (pos.bookings || []).map(booking => {
                        const masked = maskBooking(booking, hasAccess);
                        if (hasAccess) {
                            return {
                                ...masked,
                                crewMember: booking.crewMember ? maskCrewMember(booking.crewMember, hasAccess) : null
                            };
                        }
                        return masked;
                    })
                })),
                budgetLines: (project.budgetLines || [])
                    .map(line => {
                    const masked = maskBudgetLine(line, roles);
                    if (!masked)
                        return null;
                    return {
                        ...masked,
                        expenses: (line.expenses || []).map(exp => maskExpense(exp, hasAccess)).filter(Boolean)
                    };
                })
                    .filter(l => l !== null),
                expenses: (project.expenses || []).map(exp => maskExpense(exp, hasAccess)).filter(Boolean)
            };
        });
        res.json(maskedProjects);
    }
    catch (error) {
        console.error('FETCH PROJECTS ERROR:', error);
        res.status(500).json({ error: 'Failed' });
    }
});
app.get('/api/projects/:id', async (req, res) => {
    const { id } = req.params;
    const projectId = parseInt(id);
    if (isNaN(projectId))
        return res.status(400).json({ error: 'Invalid ID format' });
    console.log(`FETCHING PROJECT ID: ${projectId}`);
    try {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                positions: { include: { bookings: { include: { rateCard: true, crewMember: { include: { emails: true, phones: true, rateCards: true } } } } } },
                projectDates: { orderBy: { startDate: 'asc' } },
                needs: true,
                exports: { orderBy: { createdAt: 'desc' } },
                debriefs: { orderBy: { createdAt: 'desc' } },
                links: { orderBy: { sticky: 'desc' } },
                budgetLines: { include: { expenses: true, positions: { include: { bookings: true } } }, orderBy: { name: 'asc' } },
                expenses: { orderBy: { date: 'desc' } },
                client: true,
                invoices: { orderBy: { date: 'desc' } },
                assets: { include: { children: true, location: true }, orderBy: { name: 'asc' } }
            }
        });
        if (!project) {
            console.log(`PROJECT NOT FOUND: ${projectId}`);
            return res.status(404).json({ error: 'Project not found' });
        }
        const hasAccess = hasSensitiveAccess(req);
        const roles = req.user?.roles || [];
        console.log(`RBAC: hasAccess=${hasAccess}, roles=${roles}`);
        const maskedProject = {
            id: project.id,
            name: project.name,
            description: project.description,
            status: project.status,
            location: project.location,
            startDate: project.startDate,
            endDate: project.endDate,
            archived: project.archived,
            tags: project.tags || [],
            projectDates: project.projectDates || [],
            clientId: project.clientId,
            client: project.client ? maskCompany(project.client, hasAccess) : null,
            salesBudget: project.salesBudget,
            invoices: (project.invoices || []).map(inv => maskInvoice(inv, hasAccess)).filter(Boolean),
            links: project.links || [],
            needs: project.needs || [],
            debriefs: project.debriefs || [],
            exports: project.exports || [],
            positions: (project.positions || []).map(pos => ({
                id: pos.id,
                role: pos.role,
                quantity: pos.quantity,
                startDate: pos.startDate,
                endDate: pos.endDate,
                budgetLineId: pos.budgetLineId,
                bookings: (pos.bookings || []).map(booking => {
                    const masked = maskBooking(booking, hasAccess);
                    if (hasAccess) {
                        return {
                            id: booking.id,
                            status: booking.status,
                            startDate: booking.startDate,
                            endDate: booking.endDate,
                            notes: booking.notes,
                            rateType: booking.rateType,
                            rateCardId: booking.rateCardId,
                            selectedRate: booking.selectedRate,
                            customRate: booking.customRate,
                            totalKm: booking.totalKm,
                            mileageExpenses: booking.mileageExpenses,
                            mealExpenses: booking.mealExpenses,
                            otherExpenses: booking.otherExpenses,
                            rateCard: booking.rateCard,
                            crewMember: booking.crewMember ? maskCrewMember(booking.crewMember, hasAccess) : null
                        };
                    }
                    return masked; // Already masked and safe
                })
            })),
            budgetLines: (project.budgetLines || [])
                .map(line => {
                try {
                    const masked = maskBudgetLine(line, roles);
                    if (!masked)
                        return null;
                    return {
                        id: masked.id,
                        name: masked.name,
                        category: masked.category,
                        workCost: masked.workCost,
                        estimatedCost: masked.estimatedCost,
                        isHidden: masked.isHidden,
                        expenses: (line.expenses || []).map(exp => maskExpense(exp, hasAccess)).filter(Boolean),
                        positions: (line.positions || []).map(p => ({
                            id: p.id,
                            role: p.role,
                            quantity: p.quantity,
                            bookings: (p.bookings || []).map(b => {
                                const masked = maskBooking(b, hasAccess);
                                if (hasAccess) {
                                    return {
                                        id: b.id,
                                        status: b.status,
                                        startDate: b.startDate,
                                        endDate: b.endDate,
                                        notes: b.notes,
                                        rateType: b.rateType,
                                        rateCardId: b.rateCardId,
                                        selectedRate: b.selectedRate,
                                        customRate: b.customRate,
                                        totalKm: b.totalKm,
                                        mileageExpenses: b.mileageExpenses,
                                        mealExpenses: b.mealExpenses,
                                        otherExpenses: b.otherExpenses
                                    };
                                }
                                return masked;
                            })
                        }))
                    };
                }
                catch (e) {
                    console.error(`Error masking budget line ${line.id}:`, e);
                    return null;
                }
            })
                .filter(l => l !== null),
            expenses: (project.expenses || []).map(exp => maskExpense(exp, hasAccess)).filter(Boolean)
        };
        console.log(`FETCH SUCCESS: ${id}`);
        res.json(maskedProject);
    }
    catch (error) {
        console.error(`FETCH PROJECT ERROR (ID ${id}):`, error);
        res.status(500).json({ error: 'Failed', details: error.message });
    }
});
app.post('/api/projects', async (req, res) => {
    try {
        const { name, description, status, location, startDate, endDate, projectDates, tags, clientId, salesBudget } = req.body;
        const parseDate = (d) => {
            if (!d || d === '')
                return null;
            const date = new Date(d);
            return isNaN(date.getTime()) ? null : date;
        };
        const newProject = await prisma.project.create({
            data: {
                name, description, status: status || 'Lead', location, tags: tags || [],
                clientId: clientId ? parseInt(clientId) : null,
                startDate: parseDate(startDate),
                endDate: parseDate(endDate),
                projectDates: projectDates && Array.isArray(projectDates) ? {
                    create: projectDates
                        .filter((pd) => pd.label && pd.label.trim() !== '')
                        .map((pd) => ({
                        label: pd.label,
                        startDate: parseDate(pd.startDate) || new Date(),
                        endDate: parseDate(pd.endDate) || new Date()
                    }))
                } : undefined
            }
        });
        res.status(201).json(newProject);
    }
    catch (error) {
        console.error('CREATE PROJECT ERROR:', error);
        res.status(400).json({ error: 'Failed to create project' });
    }
});
app.put('/api/projects/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const { name, description, status, location, startDate, endDate, projectDates, tags, archived, clientId, salesBudget } = req.body;
        const projectId = parseInt(id);
        const parseDate = (d) => {
            if (!d || d === '')
                return null;
            const date = new Date(d);
            return isNaN(date.getTime()) ? null : date;
        };
        // Update main project data and handle nested projectDates
        const updatedProject = await prisma.project.update({
            where: { id: projectId },
            data: {
                name, description, status, location, tags, archived,
                clientId: clientId ? parseInt(clientId) : (clientId === null ? null : undefined),
                salesBudget: salesBudget !== undefined ? (salesBudget === "" ? null : parseFloat(salesBudget)) : undefined,
                startDate: parseDate(startDate),
                endDate: parseDate(endDate),
                projectDates: projectDates ? {
                    deleteMany: {},
                    create: projectDates
                        .filter((pd) => pd.label && pd.label.trim() !== '')
                        .map((pd) => ({
                        label: pd.label,
                        startDate: parseDate(pd.startDate) || new Date(),
                        endDate: parseDate(pd.endDate) || new Date()
                    }))
                } : undefined
            }
        });
        res.json(updatedProject);
    }
    catch (error) {
        console.error('UPDATE PROJECT ERROR:', error);
        res.status(400).json({ error: 'Failed to update project' });
    }
});
app.get('/api/projects/:id/documents', async (req, res) => {
    const { id } = req.params;
    const { subPath } = req.query;
    try {
        const project = await prisma.project.findUnique({ where: { id: parseInt(id) } });
        if (!project)
            return res.status(404).json({ error: 'Project not found' });
        const files = await nextcloud.getDirectoryContents(project.name, subPath);
        res.json(files);
    }
    catch (error) {
        console.error('FETCH DOCUMENTS ERROR:', error);
        res.status(500).json({ error: 'Failed to fetch documents from Nextcloud' });
    }
});
app.get('/api/projects/:id/documents/download', async (req, res) => {
    const { filePath, download } = req.query;
    if (!filePath)
        return res.status(400).json({ error: 'No file path provided' });
    try {
        const buffer = await nextcloud.getFileContents(String(filePath));
        const fileName = path_1.default.basename(String(filePath));
        const ext = path_1.default.extname(fileName).toLowerCase();
        const mimeTypes = {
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
    }
    catch (error) {
        console.error('DOWNLOAD ERROR:', error);
        res.status(500).json({ error: 'Failed to download file' });
    }
});
app.post('/api/projects/:id/documents', upload.single('file'), async (req, res) => {
    const { id } = req.params;
    const { subPath } = req.body;
    const file = req.file;
    if (!file)
        return res.status(400).json({ error: 'No file uploaded' });
    try {
        const project = await prisma.project.findUnique({ where: { id: parseInt(id) } });
        if (!project)
            return res.status(404).json({ error: 'Project not found' });
        const nextcloudPath = await nextcloud.uploadFile(project.name, file.originalname, file.buffer, subPath);
        res.status(201).json({ name: file.originalname, url: nextcloudPath });
    }
    catch (error) {
        console.error('UPLOAD ERROR:', error);
        res.status(500).json({ error: 'Failed to upload to Nextcloud', details: error.message });
    }
});
app.delete('/api/projects/:id', async (req, res) => {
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
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
// --- Project Needs ---
app.post('/api/projects/:id/needs', async (req, res) => {
    const { id } = req.params;
    const { name, quantity, category, subCategory, location, fromDate, untilDate } = req.body;
    const parseDate = (d) => {
        if (!d || d === '')
            return null;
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
    }
    catch (error) {
        console.error('CREATE NEED ERROR:', error);
        res.status(400).json({ error: 'Failed to create need' });
    }
});
app.put('/api/needs/:id', async (req, res) => {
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
    }
    catch (error) {
        console.error('UPDATE NEED ERROR:', error);
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/needs/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.projectNeed.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Project Debriefs ---
app.post('/api/projects/:id/debriefs', async (req, res) => {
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
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.put('/api/debriefs/:id', async (req, res) => {
    const { id } = req.params;
    const { content, category, sentiment, important, resolved } = req.body;
    try {
        const updated = await prisma.projectDebrief.update({
            where: { id: parseInt(id) },
            data: { content, category, sentiment, important, resolved }
        });
        res.json(updated);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/debriefs/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.projectDebrief.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
// --- Project Export Management ---
app.post('/api/projects/:id/exports', async (req, res) => {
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
        if (!project)
            return res.status(404).json({ error: 'Project not found' });
        // Sort needs by Category and then Sub-Category
        const sortedNeeds = [...project.needs].sort((a, b) => {
            const catA = (a.category || '').toLowerCase();
            const catB = (b.category || '').toLowerCase();
            if (catA !== catB)
                return catA.localeCompare(catB);
            const subA = (a.subCategory || '').toLowerCase();
            const subB = (b.subCategory || '').toLowerCase();
            return subA.localeCompare(subB);
        });
        const version = project.exports.filter(e => e.type === type).length + 1;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const exportsDir = path_1.default.resolve(process.cwd(), 'exports');
        if (!fs_1.default.existsSync(exportsDir)) {
            console.log(`[EXPORT] Creating directory: ${exportsDir}`);
            fs_1.default.mkdirSync(exportsDir, { recursive: true });
        }
        const filename = `Project_Needs_${project.name.replace(/[^a-z0-9]/gi, '_')}_v${version}_${timestamp}.${type.toLowerCase()}`;
        const filePath = path_1.default.join(exportsDir, filename);
        console.log(`[EXPORT] Target file path: ${filePath}`);
        if (type === 'CSV') {
            const csvData = sortedNeeds.map(need => ({
                Name: need.name,
                Quantity: need.quantity,
                Category: need.category,
                SubCategory: need.subCategory || '',
                Location: need.location || '',
                From: need.fromDate ? new Date(need.fromDate).toLocaleDateString() : '',
                Until: need.untilDate ? new Date(need.untilDate).toLocaleDateString() : ''
            }));
            const csv = papaparse_1.default.unparse(csvData);
            fs_1.default.writeFileSync(filePath, csv);
        }
        else {
            const doc = new pdfkit_table_1.default({ margin: 30, size: 'A4' });
            const stream = fs_1.default.createWriteStream(filePath);
            stream.on('error', (err) => {
                console.error('[EXPORT] Stream error event:', err);
            });
            doc.pipe(stream);
            // Header
            doc.fontSize(22).font('Helvetica-Bold').text(`Project Needs: ${project.name}`, { align: 'center' });
            doc.moveDown(0.5);
            doc.fontSize(10).font('Helvetica').fillColor('gray').text(`Version: ${version} | Generated: ${new Date().toLocaleString()}`, { align: 'center' });
            doc.moveDown(2);
            // Group by category for better PDF layout
            const categories = Array.from(new Set(sortedNeeds.map(n => n.category || 'General')));
            for (const category of categories) {
                const categoryNeeds = sortedNeeds.filter(n => (n.category || 'General') === category);
                // Safety check: if we are low on the page, start on a new page to prevent overlapping
                if (doc.y > doc.page.height - 150) {
                    doc.addPage();
                }
                doc.fontSize(14).font('Helvetica-Bold').fillColor('black').text(category, { underline: true });
                doc.moveDown(0.5);
                const table = {
                    headers: [
                        { label: "Need", property: 'name', width: 110 },
                        { label: "Qty", property: 'quantity', width: 30 },
                        { label: "Sub-Category", property: 'subCategory', width: 80 },
                        { label: "Delivery Point", property: 'location', width: 100 },
                        { label: "From", property: 'fromDate', width: 55 },
                        { label: "Until", property: 'untilDate', width: 55 },
                    ],
                    datas: categoryNeeds.map(n => ({
                        name: n.name,
                        quantity: n.quantity.toString(),
                        subCategory: n.subCategory || '-',
                        location: n.location || '-',
                        fromDate: n.fromDate ? new Date(n.fromDate).toLocaleDateString() : '-',
                        untilDate: n.untilDate ? new Date(n.untilDate).toLocaleDateString() : '-'
                    }))
                };
                await doc.table(table, {
                    width: 535, // A4 width (595) - margins (30*2)
                    prepareHeader: () => doc.font("Helvetica-Bold").fontSize(9),
                    prepareRow: () => doc.font("Helvetica").fontSize(9),
                });
                doc.moveDown(1.5);
            }
            doc.end();
            await new Promise((resolve, reject) => {
                if (stream.destroyed) {
                    reject(new Error('Stream destroyed before completion'));
                    return;
                }
                stream.on('finish', resolve);
                stream.on('error', reject);
            });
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
    }
    catch (error) {
        console.error('EXPORT ERROR:', error);
        res.status(500).json({ error: 'Failed to generate export' });
    }
});
app.get('/api/exports/:id/download', async (req, res) => {
    const { id } = req.params;
    try {
        const exportRecord = await prisma.projectExport.findUnique({ where: { id: parseInt(id) } });
        if (!exportRecord)
            return res.status(404).json({ error: 'Export not found' });
        const filePath = path_1.default.resolve(process.cwd(), 'exports', exportRecord.filename);
        if (!fs_1.default.existsSync(filePath))
            return res.status(404).json({ error: 'File not found on server' });
        res.download(filePath, exportRecord.filename);
    }
    catch (error) {
        res.status(500).json({ error: 'Download failed' });
    }
});
app.delete('/api/exports/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const exportRecord = await prisma.projectExport.findUnique({ where: { id: parseInt(id) } });
        if (!exportRecord)
            return res.status(404).json({ error: 'Export not found' });
        const filePath = path_1.default.resolve(process.cwd(), 'exports', exportRecord.filename);
        if (fs_1.default.existsSync(filePath)) {
            fs_1.default.unlinkSync(filePath);
        }
        await prisma.projectExport.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        console.error('DELETE EXPORT ERROR:', error);
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Project Link Management ---
async function fetchTitle(url) {
    try {
        const response = await axios_1.default.get(url, {
            timeout: 3000,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CKProductions/1.0)' },
            maxContentLength: 1024 * 1024 // 1MB limit
        });
        const match = response.data.match(/<title[^>]*>([^<]+)<\/title>/i);
        return match ? match[1].trim() : null;
    }
    catch (e) {
        console.error('Error fetching title:', e);
        return null;
    }
}
app.post('/api/projects/:id/links', async (req, res) => {
    const { id } = req.params;
    let { url, title, sticky } = req.body;
    if (!url)
        return res.status(400).json({ error: 'URL is required' });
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
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.put('/api/links/:id', async (req, res) => {
    const { id } = req.params;
    const { url, title, sticky } = req.body;
    try {
        const updated = await prisma.projectLink.update({
            where: { id: parseInt(id) },
            data: { url, title, sticky }
        });
        res.json(updated);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/links/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.projectLink.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
// --- Project Budget & Expense Management ---
app.post('/api/projects/:id/budget-lines', async (req, res) => {
    const { id } = req.params;
    const { category, name, estimatedCost, workCost, isHidden } = req.body;
    const roles = req.user?.roles || [];
    const isAdminOrAccountant = roles.some(r => ['Admin', 'Accountant'].includes(r));
    try {
        const data = {
            category: category || 'General',
            name,
            workCost: workCost ? parseFloat(workCost) : null,
            projectId: parseInt(id)
        };
        if (isAdminOrAccountant) {
            data.estimatedCost = estimatedCost ? parseFloat(estimatedCost) : null;
            data.isHidden = isHidden || false;
        }
        const line = await prisma.projectBudgetLine.create({ data });
        res.status(201).json(line);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to create budget line' });
    }
});
app.put('/api/budget-lines/:id', async (req, res) => {
    const { id } = req.params;
    const { category, name, estimatedCost, workCost, isHidden } = req.body;
    const roles = req.user?.roles || [];
    const isAdminOrAccountant = roles.some(r => ['Admin', 'Accountant'].includes(r));
    try {
        const data = {
            category,
            name,
            workCost: workCost !== undefined ? (workCost === "" ? null : parseFloat(workCost)) : undefined,
        };
        if (isAdminOrAccountant) {
            if (estimatedCost !== undefined)
                data.estimatedCost = estimatedCost === "" ? null : parseFloat(estimatedCost);
            if (isHidden !== undefined)
                data.isHidden = isHidden;
        }
        const updated = await prisma.projectBudgetLine.update({
            where: { id: parseInt(id) },
            data
        });
        res.json(updated);
    }
    catch (error) {
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/budget-lines/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.projectBudgetLine.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
app.post('/api/projects/:id/expenses', async (req, res) => {
    const { id } = req.params;
    const { vendor, description, amount, date, budgetLineId } = req.body;
    try {
        const expense = await prisma.projectExpense.create({
            data: {
                vendor,
                description,
                amount: parseFloat(amount),
                date: date ? new Date(date) : new Date(),
                budgetLineId: budgetLineId ? parseInt(budgetLineId) : null,
                projectId: parseInt(id)
            }
        });
        res.status(201).json(expense);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to create expense' });
    }
});
app.put('/api/expenses/:id', async (req, res) => {
    const { id } = req.params;
    const { vendor, description, amount, date, budgetLineId } = req.body;
    try {
        const updated = await prisma.projectExpense.update({
            where: { id: parseInt(id) },
            data: {
                vendor,
                description,
                amount: amount !== undefined ? parseFloat(amount) : undefined,
                date: date ? new Date(date) : undefined,
                budgetLineId: budgetLineId !== undefined ? (budgetLineId === "" ? null : parseInt(budgetLineId)) : undefined
            }
        });
        res.json(updated);
    }
    catch (error) {
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/expenses/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.projectExpense.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Project Invoice Management ---
app.post('/api/projects/:projectId/invoices', async (req, res) => {
    const { projectId } = req.params;
    const { amount, status, description, date, poNumber } = req.body;
    try {
        const invoice = await prisma.invoice.create({
            data: {
                amount: parseFloat(amount),
                status: status || 'IN_PROGRESS',
                poNumber,
                description,
                date: date ? new Date(date) : new Date(),
                projectId: parseInt(projectId)
            }
        });
        res.status(201).json(invoice);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed to create invoice' });
    }
});
app.put('/api/invoices/:id', async (req, res) => {
    const { id } = req.params;
    const { amount, status, description, date, poNumber } = req.body;
    try {
        const updated = await prisma.invoice.update({
            where: { id: parseInt(id) },
            data: {
                amount: amount !== undefined ? parseFloat(amount) : undefined,
                status,
                poNumber,
                description,
                date: date ? new Date(date) : undefined
            }
        });
        res.json(updated);
    }
    catch (error) {
        res.status(400).json({ error: 'Update failed' });
    }
});
app.delete('/api/invoices/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.invoice.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Delete failed' });
    }
});
// --- Booking & Position Management ---
app.post('/api/projects/:projectId/positions', async (req, res) => {
    const { projectId } = req.params;
    const { role, quantity, startDate, endDate, budgetLineId } = req.body;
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
                budgetLineId: budgetLineId ? parseInt(budgetLineId) : null,
                projectId: parseInt(projectId)
            }
        });
        res.status(201).json(position);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ error: 'Failed' });
    }
});
app.patch('/api/positions/:id', async (req, res) => {
    const { id } = req.params;
    const { role, quantity, startDate, endDate, budgetLineId } = req.body;
    try {
        const position = await prisma.position.update({
            where: { id: parseInt(id) },
            data: {
                role,
                quantity: quantity ? parseInt(quantity) : undefined,
                startDate: startDate === "" ? null : (startDate ? new Date(startDate) : undefined),
                endDate: endDate === "" ? null : (endDate ? new Date(endDate) : undefined),
                budgetLineId: budgetLineId !== undefined ? (budgetLineId === "" ? null : parseInt(budgetLineId)) : undefined
            }
        });
        res.json(position);
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/positions/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.position.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.post('/api/positions/:positionId/book', async (req, res) => {
    const { positionId } = req.params;
    const { crewMemberId, status, startDate, endDate, notes } = req.body;
    try {
        let rateType = null;
        let rateCardId = null;
        let selectedRate = null;
        if (crewMemberId) {
            const crewMember = await prisma.crewMember.findUnique({
                where: { id: parseInt(crewMemberId) },
                include: { rateCards: true }
            });
            if (crewMember && crewMember.rateCards.length > 0) {
                rateType = 'RATE_CARD';
                rateCardId = crewMember.rateCards[0].id;
                selectedRate = 'rate10hr';
            }
        }
        const booking = await prisma.booking.create({
            data: {
                positionId: parseInt(positionId),
                crewMemberId: crewMemberId ? parseInt(crewMemberId) : null,
                status: status || 'PROPOSED',
                startDate: startDate ? new Date(startDate) : null,
                endDate: endDate ? new Date(endDate) : null,
                notes,
                rateType,
                rateCardId,
                selectedRate
            },
            include: { rateCard: true, crewMember: true }
        });
        res.status(201).json(maskBooking(booking, hasSensitiveAccess(req)));
    }
    catch (error) {
        console.error('Error creating booking:', error);
        res.status(400).json({ error: 'Failed' });
    }
});
app.patch('/api/bookings/:id', async (req, res) => {
    const { id } = req.params;
    const { status, notes, startDate, endDate, crewMemberId, rateType, rateCardId, selectedRate, customRate, totalKm, mileageExpenses, mealExpenses, otherExpenses } = req.body;
    try {
        const updatedBooking = await prisma.booking.update({
            where: { id: parseInt(id) },
            data: {
                status,
                notes,
                startDate: startDate === "" ? null : (startDate ? new Date(startDate) : undefined),
                endDate: endDate === "" ? null : (endDate ? new Date(endDate) : undefined),
                crewMemberId: crewMemberId ? parseInt(crewMemberId) : undefined,
                rateType,
                rateCardId: rateCardId ? parseInt(rateCardId) : (rateCardId === null ? null : undefined),
                selectedRate,
                customRate: customRate !== undefined ? parseFloat(customRate) : undefined,
                totalKm: totalKm !== undefined ? parseFloat(totalKm) : undefined,
                mileageExpenses: mileageExpenses !== undefined ? (mileageExpenses === "" || mileageExpenses === null ? null : parseFloat(mileageExpenses)) : undefined,
                mealExpenses: mealExpenses !== undefined ? parseFloat(mealExpenses) : undefined,
                otherExpenses: otherExpenses !== undefined ? parseFloat(otherExpenses) : undefined
            },
            include: { rateCard: true, crewMember: { include: { rateCards: true } } }
        });
        res.json(maskBooking(updatedBooking, hasSensitiveAccess(req)));
    }
    catch (error) {
        console.error('Error updating booking:', error);
        res.status(400).json({ error: 'Failed' });
    }
});
app.delete('/api/bookings/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.booking.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    }
    catch (error) {
        res.status(400).json({ error: 'Failed' });
    }
});
app.listen(port, () => {
    console.log(`Server is running on port ${port} (Rating Support Enabled)`);
});

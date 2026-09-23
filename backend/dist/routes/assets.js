"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAssetRoutes = registerAssetRoutes;
function registerAssetRoutes(app, prisma) {
    const blockCrew = (req, res, next) => {
        const userRoles = req.user?.roles?.map((r) => r.toLowerCase()) || [];
        const allowed = ['admin', 'producer', 'external producer', 'production assistant', 'accountant'];
        if (!userRoles.some((r) => allowed.includes(r))) {
            return res.status(403).json({ error: 'Permission denied: Crew cannot manage assets.' });
        }
        next();
    };
    // --- Locations ---
    app.get('/api/locations', async (req, res) => {
        try {
            const locations = await prisma.assetLocation.findMany({ orderBy: { name: 'asc' } });
            res.json(locations);
        }
        catch (error) {
            res.status(500).json({ error: 'Failed to fetch locations' });
        }
    });
    app.post('/api/locations', blockCrew, async (req, res) => {
        try {
            const location = await prisma.assetLocation.create({ data: req.body });
            res.status(201).json(location);
        }
        catch (error) {
            res.status(400).json({ error: 'Failed to create location' });
        }
    });
    app.put('/api/locations/:id', blockCrew, async (req, res) => {
        try {
            const location = await prisma.assetLocation.update({
                where: { id: parseInt(req.params.id) },
                data: req.body
            });
            res.json(location);
        }
        catch (error) {
            res.status(400).json({ error: 'Failed to update location' });
        }
    });
    app.delete('/api/locations/:id', blockCrew, async (req, res) => {
        try {
            await prisma.assetLocation.delete({
                where: { id: parseInt(req.params.id) }
            });
            res.status(204).send();
        }
        catch (error) {
            res.status(400).json({ error: 'Failed to delete location' });
        }
    });
    // --- Assets ---
    app.get('/api/assets', async (req, res) => {
        try {
            // Fetch root assets (parentId is null) and include their children
            const assets = await prisma.asset.findMany({
                where: { parentId: null },
                include: {
                    children: true,
                    location: true,
                    project: { select: { id: true, name: true } }
                },
                orderBy: { name: 'asc' }
            });
            res.json(assets);
        }
        catch (error) {
            res.status(500).json({ error: 'Failed to fetch assets' });
        }
    });
    app.get('/api/assets/barcode/:barcode', async (req, res) => {
        try {
            const asset = await prisma.asset.findUnique({
                where: { barcode: req.params.barcode },
                include: {
                    children: true,
                    parent: true,
                    location: true,
                    project: { select: { id: true, name: true } }
                }
            });
            if (!asset)
                return res.status(404).json({ error: 'Asset not found' });
            res.json(asset);
        }
        catch (error) {
            res.status(500).json({ error: 'Failed to fetch asset' });
        }
    });
    app.get('/api/assets/:id', async (req, res) => {
        try {
            const asset = await prisma.asset.findUnique({
                where: { id: parseInt(req.params.id) },
                include: {
                    children: true,
                    parent: true,
                    location: true,
                    project: { select: { id: true, name: true } },
                    logs: {
                        include: { user: { select: { firstName: true, lastName: true } } },
                        orderBy: { createdAt: 'desc' }
                    }
                }
            });
            if (!asset)
                return res.status(404).json({ error: 'Asset not found' });
            res.json(asset);
        }
        catch (error) {
            res.status(500).json({ error: 'Failed to fetch asset' });
        }
    });
    app.post('/api/assets', blockCrew, async (req, res) => {
        try {
            const asset = await prisma.asset.create({ data: req.body });
            res.status(201).json(asset);
        }
        catch (error) {
            console.error('CREATE ASSET ERROR:', error.message || error);
            res.status(400).json({ error: 'Failed to create asset' });
        }
    });
    app.put('/api/assets/:id', blockCrew, async (req, res) => {
        try {
            const asset = await prisma.asset.update({
                where: { id: parseInt(req.params.id) },
                data: req.body
            });
            res.json(asset);
        }
        catch (error) {
            console.error('UPDATE ASSET ERROR:', error.message || error);
            res.status(400).json({ error: 'Failed to update asset' });
        }
    });
    app.delete('/api/assets/:id', blockCrew, async (req, res) => {
        try {
            await prisma.asset.delete({ where: { id: parseInt(req.params.id) } });
            res.status(204).send();
        }
        catch (error) {
            res.status(400).json({ error: 'Failed to delete asset' });
        }
    });
    // --- Checkout / Checkin ---
    app.post('/api/assets/:id/checkout', blockCrew, async (req, res) => {
        try {
            const { projectId, childIds, notes } = req.body;
            const assetId = parseInt(req.params.id);
            const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
            if (!user)
                return res.status(404).json({ error: 'User not found' });
            // Update parent
            await prisma.asset.update({
                where: { id: assetId },
                data: { projectId: parseInt(projectId), status: 'IN_USE' }
            });
            await prisma.assetLog.create({
                data: { assetId, projectId: parseInt(projectId), userId: user.id, action: 'CHECK_OUT', notes }
            });
            // Update children if provided
            if (childIds && Array.isArray(childIds)) {
                for (const cid of childIds) {
                    await prisma.asset.update({
                        where: { id: parseInt(cid) },
                        data: { projectId: parseInt(projectId), status: 'IN_USE' }
                    });
                    await prisma.assetLog.create({
                        data: { assetId: parseInt(cid), projectId: parseInt(projectId), userId: user.id, action: 'CHECK_OUT', notes: 'Checked out with case' }
                    });
                }
            }
            res.json({ success: true });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to checkout asset' });
        }
    });
    app.post('/api/assets/:id/checkin', blockCrew, async (req, res) => {
        try {
            const { childIds, notes } = req.body;
            const assetId = parseInt(req.params.id);
            const user = await prisma.user.findUnique({ where: { keycloakId: req.user.sub } });
            if (!user)
                return res.status(404).json({ error: 'User not found' });
            // Update parent
            await prisma.asset.update({
                where: { id: assetId },
                data: { projectId: null, status: 'AVAILABLE' }
            });
            await prisma.assetLog.create({
                data: { assetId, userId: user.id, action: 'CHECK_IN', notes }
            });
            // Update children if provided
            if (childIds && Array.isArray(childIds)) {
                for (const cid of childIds) {
                    await prisma.asset.update({
                        where: { id: parseInt(cid) },
                        data: { projectId: null, status: 'AVAILABLE' }
                    });
                    await prisma.assetLog.create({
                        data: { assetId: parseInt(cid), userId: user.id, action: 'CHECK_IN', notes: 'Checked in with case' }
                    });
                }
            }
            res.json({ success: true });
        }
        catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to checkin asset' });
        }
    });
}

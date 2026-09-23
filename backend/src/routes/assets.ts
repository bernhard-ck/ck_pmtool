import { Request, Response, Express } from 'express';
import { PrismaClient } from '@prisma/client';

export function registerAssetRoutes(app: Express, prisma: PrismaClient) {
  const blockCrew = (req: Request, res: Response, next: any) => {
    try {
      const roles = req.user?.roles;
      const userRoles = Array.isArray(roles) ? roles.map((r: any) => String(r).toLowerCase()) : [];
      const allowed = ['admin', 'producer', 'external producer', 'production assistant', 'accountant'];
      if (!userRoles.some((r: string) => allowed.includes(r))) {
         return res.status(403).json({ error: 'Permission denied: Crew cannot manage assets.' });
      }
      next();
    } catch (error) {
      console.error('blockCrew error:', error);
      res.status(500).json({ error: 'Internal Auth Error' });
    }
  };

  // --- Locations ---
  app.get('/api/locations', async (req: Request, res: Response) => {
    try {
      const locations = await prisma.assetLocation.findMany({ orderBy: { name: 'asc' } });
      res.json(locations);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch locations' });
    }
  });

  app.post('/api/locations', blockCrew, async (req: Request, res: Response) => {
    try {
      const location = await prisma.assetLocation.create({ data: req.body });
      res.status(201).json(location);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create location' });
    }
  });

  app.put('/api/locations/:id', blockCrew, async (req: Request, res: Response) => {
    try {
      const location = await prisma.assetLocation.update({
        where: { id: parseInt(req.params.id as string) },
        data: req.body
      });
      res.json(location);
    } catch (error) {
      res.status(400).json({ error: 'Failed to update location' });
    }
  });

  app.delete('/api/locations/:id', blockCrew, async (req: Request, res: Response) => {
    try {
      await prisma.assetLocation.delete({
        where: { id: parseInt(req.params.id as string) }
      });
      res.status(204).send();
    } catch (error) {
      res.status(400).json({ error: 'Failed to delete location' });
    }
  });

  // --- Assets ---
  app.get('/api/assets', async (req: Request, res: Response) => {
    try {
      // Fetch ALL assets and assemble the tree in memory for infinite nesting depth
      const allAssets = await prisma.asset.findMany({
        include: {
          location: true,
          project: { select: { id: true, name: true } },
          assignee: { select: { id: true, firstName: true, lastName: true } },
          logs: {
            where: { notes: { not: null, notIn: [''] } },
            orderBy: { createdAt: 'desc' },
            take: 10
          }
        },
        orderBy: { name: 'asc' }
      });

      const assetMap = new Map();
      allAssets.forEach(a => {
        (a as any).children = [];
        assetMap.set(a.id, a);
      });

      const roots: any[] = [];
      allAssets.forEach(a => {
        if (a.parentId) {
          const parent = assetMap.get(a.parentId);
          if (parent) {
            (parent as any).children.push(a);
          } else {
            roots.push(a);
          }
        } else {
          roots.push(a);
        }
      });

      res.json(roots);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch assets' });
    }
  });

  app.get('/api/assets/barcode/:barcode', async (req: Request, res: Response) => {
    try {
      const asset = await prisma.asset.findUnique({
        where: { barcode: req.params.barcode as string },
        include: {
          children: true,
          parent: true,
          location: true,
          project: { select: { id: true, name: true } }
        }
      });
      if (!asset) return res.status(404).json({ error: 'Asset not found' });
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch asset' });
    }
  });

  app.get('/api/assets/:id', async (req: Request, res: Response) => {
    try {
      const asset = await prisma.asset.findUnique({
        where: { id: parseInt(req.params.id as string) },
        include: {
          children: true,
          parent: true,
          location: true,
          project: { select: { id: true, name: true } },
          assignee: { select: { id: true, firstName: true, lastName: true } },
          logs: {
            include: { user: { select: { firstName: true, lastName: true } } },
            orderBy: { createdAt: 'desc' }
          }
        }
      });
      if (!asset) return res.status(404).json({ error: 'Asset not found' });
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch asset' });
    }
  });

  app.post('/api/assets', blockCrew, async (req: Request, res: Response) => {
    try {
      const asset = await prisma.asset.create({ data: req.body });
      res.status(201).json(asset);
    } catch (error: any) {
      console.error('CREATE ASSET ERROR:', error.message || error);
      res.status(400).json({ error: error.message || 'Failed to create asset' });
    }
  });

  app.put('/api/assets/:id', blockCrew, async (req: Request, res: Response) => {
    try {
      const asset = await prisma.asset.update({
        where: { id: parseInt(req.params.id as string) },
        data: req.body
      });
      res.json(asset);
    } catch (error: any) {
      console.error('UPDATE ASSET ERROR:', error.message || error);
      res.status(400).json({ error: 'Failed to update asset' });
    }
  });

  app.delete('/api/assets/:id', blockCrew, async (req: Request, res: Response) => {
    try {
      await prisma.asset.delete({ where: { id: parseInt(req.params.id as string) } });
      res.status(204).send();
    } catch (error) {
      res.status(400).json({ error: 'Failed to delete asset' });
    }
  });

  // --- Checkout / Checkin ---
  app.post('/api/assets/:id/checkout', blockCrew, async (req: Request, res: Response) => {
    try {
      const { projectId, assigneeId, childIds, notes, quantity } = req.body;
      const assetId = parseInt(req.params.id as string);
      const user = await prisma.user.findUnique({ where: { keycloakId: req.user!.sub } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (!asset) return res.status(404).json({ error: 'Asset not found' });

      const checkoutQty = quantity && quantity > 0 ? quantity : asset.quantity;

      let targetAssetId = assetId;

      if (checkoutQty < asset.quantity) {
        // Split the asset: Create a new record for the checked-out portion
        const newAsset = await prisma.asset.create({
          data: {
            name: asset.name,
            description: asset.description,
            serialNumber: asset.serialNumber,
            // DO NOT copy barcode because it's unique. Bulk items shouldn't have barcodes anyway.
            category: asset.category,
            status: 'IN_USE',
            isCase: asset.isCase,
            isConsumable: asset.isConsumable,
            quantity: checkoutQty,
            locationId: asset.locationId,
            parentId: asset.parentId,
            projectId: projectId ? parseInt(projectId) : null,
            assigneeId: assigneeId ? parseInt(assigneeId) : null
          }
        });
        targetAssetId = newAsset.id;
        
        // Reduce the quantity of the original available asset
        await prisma.asset.update({
          where: { id: assetId },
          data: { quantity: asset.quantity - checkoutQty }
        });
      } else {
        // Full checkout
        await prisma.asset.update({
          where: { id: assetId },
          data: { 
            projectId: projectId ? parseInt(projectId) : null,
            assigneeId: assigneeId ? parseInt(assigneeId) : null,
            status: 'IN_USE' 
          }
        });
      }

      await prisma.assetLog.create({
        data: { assetId: targetAssetId, projectId: projectId ? parseInt(projectId) : null,
            userId: user.id, action: 'CHECK_OUT', notes }
      });

      // Update children if provided
      if (childIds && Array.isArray(childIds)) {
        for (const cid of childIds) {
          await prisma.asset.update({
            where: { id: parseInt(cid) },
            data: { 
              projectId: projectId ? parseInt(projectId) : null,
              assigneeId: assigneeId ? parseInt(assigneeId) : null,
              status: 'IN_USE' 
            }
          });
          await prisma.assetLog.create({
            data: { assetId: parseInt(cid), projectId: projectId ? parseInt(projectId) : null,
            userId: user.id, action: 'CHECK_OUT', notes: null }
          });
        }
      }
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to checkout asset' });
    }
  });

  app.post('/api/assets/:id/checkin', blockCrew, async (req: Request, res: Response) => {
    try {
      const { childIds, notes, returnedQty, missingQty, brokenQty, consumedQty } = req.body;
      const assetId = parseInt(req.params.id as string);
      const user = await prisma.user.findUnique({ where: { keycloakId: req.user!.sub } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (!asset) return res.status(404).json({ error: 'Asset not found' });

      const retQ = returnedQty ? parseInt(returnedQty) : asset.quantity;
      const misQ = missingQty ? parseInt(missingQty) : 0;
      const broQ = brokenQty ? parseInt(brokenQty) : 0;
      const conQ = consumedQty ? parseInt(consumedQty) : 0;

      // The original asset becomes the "returned" portion (or gets deleted if 0 returned)
      if (retQ > 0) {
        await prisma.asset.update({
          where: { id: assetId },
          data: { projectId: null, assigneeId: null, status: 'AVAILABLE', quantity: retQ }
        });
        await prisma.assetLog.create({
          data: { assetId, userId: user.id, action: 'CHECK_IN', notes: notes || null }
        });
      } else {
        // If nothing was returned in good condition, we either delete it or repurpose it.
        // It's safer to just delete the record if it was a split record without a barcode.
        // If it HAS a barcode, we must keep it. So we repurpose it to the first non-zero bad status.
        // For simplicity, we just set quantity to 0 and AVAILABLE, and let the splits handle the rest.
        await prisma.asset.update({
          where: { id: assetId },
          data: { projectId: null, assigneeId: null, status: 'AVAILABLE', quantity: 0 }
        });
      }

      // Helper to split off bad items
      const splitBad = async (qty: number, status: any) => {
        if (qty > 0) {
          const badAsset = await prisma.asset.create({
            data: {
              name: asset.name,
              description: asset.description,
              serialNumber: asset.serialNumber,
              category: asset.category,
              status: status,
              isCase: asset.isCase,
              isConsumable: asset.isConsumable,
              quantity: qty,
              locationId: asset.locationId,
              parentId: asset.parentId,
              projectId: null,
assigneeId: null,
            }
          });
          await prisma.assetLog.create({
            data: { assetId: badAsset.id, userId: user.id, action: 'STATUS_CHANGE', notes: notes || null }
          });
        }
      };

      await splitBad(misQ, 'MISSING');
      await splitBad(broQ, 'BROKEN');

      if (conQ > 0) {
        await prisma.assetLog.create({
          data: { assetId, userId: user.id, action: 'CONSUME', notes: notes || null }
        });
      }

      // Update children if provided
      const updates = req.body.childrenUpdates || [];
      // Support legacy array of childIds for simple items
      if (childIds && Array.isArray(childIds)) {
        childIds.forEach((cid: any) => {
          if (!updates.find((u: any) => u.id === parseInt(cid))) {
            updates.push({ id: parseInt(cid), returnedQty: -1 }); // -1 means auto max
          }
        });
      }

      for (const update of updates) {
        const cAsset = await prisma.asset.findUnique({ where: { id: update.id } });
        if (!cAsset) continue;
        
        // If it's a bulk item child being updated
        if (cAsset.quantity > 1 && update.returnedQty !== -1) {
          const retQ = parseInt(update.returnedQty) || 0;
          const misQ = parseInt(update.missingQty) || 0;
          const broQ = parseInt(update.brokenQty) || 0;
          const conQ = parseInt(update.consumedQty) || 0;

          if (retQ > 0) {
            await prisma.asset.update({
              where: { id: cAsset.id },
              data: { projectId: null, assigneeId: null, status: 'AVAILABLE', quantity: retQ }
            });
          } else {
            await prisma.asset.update({
              where: { id: cAsset.id },
              data: { projectId: null, assigneeId: null, status: 'AVAILABLE', quantity: 0 }
            });
          }

          const splitBadChild = async (qty: number, status: any) => {
            if (qty > 0) {
              const badChild = await prisma.asset.create({
                data: {
                  name: cAsset.name,
                  description: cAsset.description,
                  serialNumber: cAsset.serialNumber,
                  category: cAsset.category,
                  status: status,
                  isCase: cAsset.isCase,
                  isConsumable: cAsset.isConsumable,
                  quantity: qty,
                  locationId: cAsset.locationId,
                  parentId: null, // Break it out of the case since it's missing/broken
                  projectId: null,
assigneeId: null,
                }
              });
              await prisma.assetLog.create({
                data: { assetId: badChild.id, userId: user.id, action: 'STATUS_CHANGE', notes: notes || null }
              });
            }
          };

          await splitBadChild(misQ, 'MISSING');
          await splitBadChild(broQ, 'BROKEN');
          
          if (conQ > 0) {
            await prisma.assetLog.create({
              data: { assetId: cAsset.id, userId: user.id, action: 'CONSUME', notes: notes || null }
            });
          }

        } else {
          // Simple item checkin
          await prisma.asset.update({
            where: { id: cAsset.id },
            data: { projectId: null, assigneeId: null, status: 'AVAILABLE' }
          });
          await prisma.assetLog.create({
            data: { assetId: cAsset.id, userId: user.id, action: 'CHECK_IN', notes: null }
          });
        }
      }
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to checkin asset' });
    }
  });

  app.post('/api/assets/:id/status', blockCrew, async (req: Request, res: Response) => {
    try {
      const { status, notes } = req.body;
      const assetId = parseInt(req.params.id as string);
      const user = await prisma.user.findUnique({ where: { keycloakId: req.user!.sub } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      await prisma.asset.update({ where: { id: assetId }, data: { status } });
      await prisma.assetLog.create({
        data: { assetId, userId: user.id, action: 'STATUS_CHANGE', notes: notes || null }
      });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to change status' });
    }
  });

  
  app.patch('/api/assets/logs/:id/note', blockCrew, async (req: Request, res: Response) => {
    try {
      await prisma.assetLog.update({
        where: { id: parseInt(req.params.id as string) },
        data: { notes: null }
      });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to clear note' });
    }
  });

  app.post('/api/assets/:id/consume', blockCrew, async (req: Request, res: Response) => {
    try {
      const { quantity, notes } = req.body;
      const assetId = parseInt(req.params.id as string);
      const user = await prisma.user.findUnique({ where: { keycloakId: req.user!.sub } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      if (!asset) return res.status(404).json({ error: 'Asset not found' });

      const newQty = Math.max(0, asset.quantity - quantity);
      
      await prisma.asset.update({ where: { id: assetId }, data: { quantity: newQty } });
      await prisma.assetLog.create({
        data: { assetId, userId: user.id, action: 'CONSUME', notes: notes || null }
      });
      res.json({ success: true, newQuantity: newQty });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Failed to consume asset' });
    }
  });
}

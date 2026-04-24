import { PrismaClient } from '@prisma/client';
export declare class NextcloudService {
    private prisma;
    constructor(prisma: PrismaClient);
    private getClient;
    ensureFolder(path: string): Promise<void>;
    uploadFile(projectName: string, fileName: string, fileBuffer: Buffer, subPath?: string): Promise<string>;
    getDirectoryContents(projectName: string, subPath?: string): Promise<any[]>;
    getFileContents(filePath: string): Promise<Buffer>;
}
//# sourceMappingURL=nextcloud.d.ts.map
import { createClient, WebDAVClient } from 'webdav';
import { PrismaClient } from '@prisma/client';

export class NextcloudService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  private async getClient(): Promise<{ client: WebDAVClient, rootFolder: string }> {
    const settings = await this.prisma.systemSetting.findMany();
    const config: any = {};
    settings.forEach(s => config[s.key] = s.value);

    const { NEXTCLOUD_URL, NEXTCLOUD_USERNAME, NEXTCLOUD_PASSWORD, NEXTCLOUD_ROOT_FOLDER } = config;

    if (!NEXTCLOUD_URL || !NEXTCLOUD_USERNAME || !NEXTCLOUD_PASSWORD) {
      throw new Error('Nextcloud configuration is missing in settings.');
    }

    // Ensure the URL ends correctly for WebDAV
    // Nextcloud WebDAV URL is usually: https://yourdomain.com/remote.php/dav/files/username/
    const baseUrl = NEXTCLOUD_URL.endsWith('/') ? NEXTCLOUD_URL : `${NEXTCLOUD_URL}/`;
    const davUrl = `${baseUrl}remote.php/dav/files/${NEXTCLOUD_USERNAME}/`;

    const client = createClient(davUrl, {
      username: NEXTCLOUD_USERNAME,
      password: NEXTCLOUD_PASSWORD,
    });

    return { client, rootFolder: NEXTCLOUD_ROOT_FOLDER || '' };
  }

  async ensureFolder(path: string) {
    const { client } = await this.getClient();
    const parts = path.split('/').filter(p => p !== '');
    let currentPath = '';

    for (const part of parts) {
      currentPath += `/${part}`;
      if (!(await client.exists(currentPath))) {
        await client.createDirectory(currentPath);
      }
    }
  }

  async uploadFile(projectName: string, fileName: string, fileBuffer: Buffer): Promise<string> {
    const { client, rootFolder } = await this.getClient();
    
    // Path structure: [root]/ck-projectmanagement/projects/[ProjectName]
    const cleanProjectName = projectName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const projectFolderPath = `${rootFolder}/ck-projectmanagement/projects/${cleanProjectName}`;
    
    await this.ensureFolder(projectFolderPath);
    
    const filePath = `${projectFolderPath}/${fileName}`;
    await client.putFileContents(filePath, fileBuffer);
    
    // We return the relative path for database storage
    return filePath;
  }

  // Nextcloud doesn't provide a direct permanent "URL" via WebDAV easily that's public
  // We'll store the path and potentially generate a share link later or just return the path
  // For now, let's just return the DAV path.
}

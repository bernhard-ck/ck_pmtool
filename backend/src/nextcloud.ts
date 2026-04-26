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
    // We strip common suffixes if the user accidentally included them in the settings
    const cleanUrl = NEXTCLOUD_URL.replace(/\/remote\.php\/dav\/files\/.*$/, '').replace(/\/$/, '');
    const davUrl = `${cleanUrl}/remote.php/dav/files/${NEXTCLOUD_USERNAME}/`;
    console.log(`[NEXTCLOUD] Connecting to WebDAV at: ${davUrl} (Root: ${NEXTCLOUD_ROOT_FOLDER || 'None'})`);

    const client = createClient(davUrl, {
      username: NEXTCLOUD_USERNAME,
      password: NEXTCLOUD_PASSWORD,
    });

    // Ensure rootFolder starts with / if not empty, and doesn't end with /
    let cleanedRoot = NEXTCLOUD_ROOT_FOLDER || '';
    if (cleanedRoot && !cleanedRoot.startsWith('/')) cleanedRoot = '/' + cleanedRoot;
    if (cleanedRoot.endsWith('/')) cleanedRoot = cleanedRoot.slice(0, -1);

    return { client, rootFolder: cleanedRoot };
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

  async uploadFile(projectName: string, fileName: string, fileBuffer: Buffer, subPath: string = ''): Promise<string> {
    const { client, rootFolder } = await this.getClient();
    
    // Path structure: [root]/ck-projectmanagement/projects/[ProjectName]
    const cleanProjectName = projectName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    let projectFolderPath = `${rootFolder}/ck-projectmanagement/projects/${cleanProjectName}`;
    if (!projectFolderPath.startsWith('/')) projectFolderPath = '/' + projectFolderPath;
    
    if (subPath) {
      const cleanSubPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
      projectFolderPath += cleanSubPath;
    }
    
    await this.ensureFolder(projectFolderPath);
    
    const filePath = `${projectFolderPath}/${fileName}`;
    await client.putFileContents(filePath, fileBuffer);
    
    return filePath;
  }

  async getDirectoryContents(projectName: string, subPath: string = ''): Promise<any[]> {
    const { client, rootFolder } = await this.getClient();
    const cleanProjectName = projectName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    let projectFolderPath = `${rootFolder}/ck-projectmanagement/projects/${cleanProjectName}`;
    if (!projectFolderPath.startsWith('/')) projectFolderPath = '/' + projectFolderPath;
    
    if (subPath) {
      // Ensure subPath is cleaned and appended correctly
      const cleanSubPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
      projectFolderPath += cleanSubPath;
    }
    
    try {
      if (!(await client.exists(projectFolderPath))) {
        console.log(`[NEXTCLOUD] Project folder does not exist: ${projectFolderPath}`);
        return [];
      }
      
      const contents = await client.getDirectoryContents(projectFolderPath);
      return contents as any[];
    } catch (error: any) {
      console.error(`[NEXTCLOUD] Failed to fetch directory contents for ${projectFolderPath}:`, error.message);
      throw error;
    }
  }

  async getFileContents(filePath: string): Promise<Buffer> {
    const { client } = await this.getClient();
    const buffer = await client.getFileContents(filePath, { format: 'binary' });
    return buffer as Buffer;
  }
}

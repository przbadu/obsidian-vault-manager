import { App, Notice, TFile } from 'obsidian';
import { FileTrackingService, ProcessedFiles } from '../models/interfaces';

export class VaultFileService implements FileTrackingService {
    private app: App;
    private processedFiles: ProcessedFiles = { files: [], lastUpdated: '' };

    constructor(app: App) {
        this.app = app;
    }

    async loadProcessedFiles(): Promise<void> {
        try {
            const processedFilesPath = `${this.app.vault.configDir}/vault-manager-processed-files.json`;
            const adapter = this.app.vault.adapter;

            if (await adapter.exists(processedFilesPath)) {
                const data = await adapter.read(processedFilesPath);
                this.processedFiles = JSON.parse(data);
                console.log(`Loaded ${this.processedFiles.files.length} processed files`);
            } else {
                this.processedFiles = { files: [], lastUpdated: new Date().toISOString() };
                await this.saveProcessedFiles();
            }
        } catch (error) {
            console.error("Error loading processed files list:", error);
            this.processedFiles = { files: [], lastUpdated: new Date().toISOString() };
        }
    }

    async saveProcessedFiles(): Promise<void> {
        try {
            const processedFilesPath = `${this.app.vault.configDir}/vault-manager-processed-files.json`;
            const adapter = this.app.vault.adapter;

            this.processedFiles.lastUpdated = new Date().toISOString();
            await adapter.write(processedFilesPath, JSON.stringify(this.processedFiles, null, 2));
            console.log(`Saved ${this.processedFiles.files.length} processed files`);
        } catch (error) {
            console.error("Error saving processed files list:", error);
        }
    }

    async resetProcessedFiles(): Promise<void> {
        this.processedFiles = { files: [], lastUpdated: new Date().toISOString() };
        await this.saveProcessedFiles();
        new Notice('Processed files list has been reset');
    }

    isFileProcessed(filePath: string): boolean {
        return this.processedFiles.files.includes(filePath);
    }

    markFileAsProcessed(filePath: string): void {
        if (!this.processedFiles.files.includes(filePath)) {
            this.processedFiles.files.push(filePath);
            // Save periodically to prevent data loss
            if (this.processedFiles.files.length % 10 === 0) {
                this.saveProcessedFiles();
            }
        }
    }

    getProcessedFilesStats(): { count: number, lastUpdated: string } {
        return {
            count: this.processedFiles.files.length,
            lastUpdated: this.processedFiles.lastUpdated
        };
    }

    // Utility methods for file operations
    async readFile(file: TFile): Promise<string> {
        return await this.app.vault.read(file);
    }

    async writeFile(file: TFile, content: string): Promise<void> {
        await this.app.vault.modify(file, content);
    }

    async createFile(path: string, content: string): Promise<TFile> {
        return await this.app.vault.create(path, content);
    }

    getAllMarkdownFiles(): TFile[] {
        return this.app.vault.getMarkdownFiles();
    }

    extractFrontmatter(content: string): { frontmatter: Record<string, any>, contentWithoutYaml: string } {
        let frontmatter: Record<string, any> = {};
        let contentWithoutYaml = content;

        const frontmatterMatch = content.match(/^---\n(.+?)\n---\n/ms);
        if (frontmatterMatch) {
            try {
                // @ts-ignore
                const yamlContent = frontmatterMatch[1];
                // @ts-ignore
                frontmatter = require('js-yaml').load(yamlContent) || {};
                contentWithoutYaml = content.replace(/^---\n.+?\n---\n/ms, '');
            } catch (e) {
                console.error(`YAML parsing error: ${e instanceof Error ? e.message : String(e)}`);
            }
        }

        return { frontmatter, contentWithoutYaml };
    }

    updateFrontmatter(frontmatter: Record<string, any>, title: string): Record<string, any> {
        // Keep existing created date if available
        const dateCreated = frontmatter.date_created || new Date().toISOString();

        const updatedFrontmatter: Record<string, any> = {
            title: frontmatter.title || title.replace(/[-_]/g, ' ').split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
            date_created: dateCreated,
            date_modified: new Date().toISOString(),
            tags: frontmatter.tags || [],
            status: frontmatter.status || 'active'
        };

        // Preserve any other custom fields
        Object.keys(frontmatter).forEach(key => {
            if (!['title', 'date_created', 'date_modified', 'tags', 'status'].includes(key)) {
                updatedFrontmatter[key] = frontmatter[key];
            }
        });

        return updatedFrontmatter;
    }

    hasMeaningfulContent(content: string, minLength: number): boolean {
        // Simple logic to determine if content is meaningful
        const strippedContent = content.trim();
        if (strippedContent.length === 0) return false;
        if (strippedContent.split(/\s+/).length < 20) return false; // Fewer than 20 words
        if (strippedContent.length < minLength) return false;
        return true;
    }

    needsImprovement(content: string): boolean {
        // Logic to determine if content needs improvement
        const strippedContent = content.trim();
        if (strippedContent.split(/\s+/).length < 100) return true; // Fewer than 100 words
        if (!content.includes('##')) return true; // No section headers
        return false;
    }
}
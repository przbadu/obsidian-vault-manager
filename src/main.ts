import { Editor, MarkdownView, Notice, Plugin, TFile } from 'obsidian';
// @ts-ignore
import * as yaml from 'js-yaml';

import { DEFAULT_SETTINGS } from './models/constants';
import { VaultManagerSettings, ProcessStats, VaultStats, AIService } from './models/interfaces';
import { AIServiceFactory } from './services/ai-service';
import { VaultFileService } from './services/file-service';
import { VaultManagerSettingTab } from './ui/settings-tab';
import { generateAnalysisReport, generateCleanupReport, getAllNoteTitles } from './services/utils';

export default class VaultManagerPlugin extends Plugin {
	settings: VaultManagerSettings;
	fileService: VaultFileService;
	aiService: AIService | null = null;

	async onload() {
		await this.loadSettings();

		// Initialize services
		this.fileService = new VaultFileService(this.app);
		await this.fileService.loadProcessedFiles();
		this.initializeAIService();

		// Add ribbon icon
		this.addRibbonIcon('settings-2', 'Vault Manager', (evt: MouseEvent) => {
			// Show a notification when clicking the icon
			new Notice('Vault Manager is running...');
			this.startVaultCleanup();
		});

		// Add settings tab
		this.addSettingTab(new VaultManagerSettingTab(this.app, this));

		// Add command to run cleanup
		this.addCommand({
			id: 'run-vault-cleanup',
			name: 'Run Vault Cleanup',
			callback: () => {
				this.startVaultCleanup();
			}
		});

		// Add command to analyze vault
		this.addCommand({
			id: 'analyze-vault',
			name: 'Analyze Vault',
			callback: () => {
				this.analyzeVault();
			}
		});

		// Add command to standardize current note
		this.addCommand({
			id: 'standardize-current-note',
			name: 'Standardize Current Note',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				// Fix null check for view.file
				if (view.file) {
					this.standardizeNote(view.file);
				} else {
					new Notice('No file is currently open');
				}
			}
		});

        // Add command to reset processed files list
        this.addCommand({
            id: 'reset-processed-files',
            name: 'Reset Processed Files List',
            callback: () => {
                this.fileService.resetProcessedFiles();
            }
        });
	}

	onunload() {
		// Save processed files list on plugin unload
		this.fileService.saveProcessedFiles();
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);

		// Reinitialize AI service if settings change
		this.initializeAIService();
	}

    initializeAIService() {
        // Get the appropriate AI service based on the selected provider
        const provider = this.settings.selectedProvider;
        this.aiService = AIServiceFactory.createService(provider, this.settings);
    }

	async startVaultCleanup() {
		const aiEnabled = this.settings.improveContent || this.settings.generateLinks;

        // Check if AI is needed but not available
        if (aiEnabled && (!this.aiService || !this.aiService.isAvailable())) {
            new Notice(`${this.settings.selectedProvider} API key is required for content improvement or link generation`);
            return;
        }

		new Notice('Starting vault cleanup...');

		const statusBar = this.addStatusBarItem();
		statusBar.setText('Vault cleanup in progress...');

		// Get all markdown files
		const markdownFiles = this.fileService.getAllMarkdownFiles();
		const total = markdownFiles.length;

		let stats: ProcessStats = {
			processed: 0,
			updatedFrontmatter: 0,
			improvedContent: 0,
			generatedLinks: 0,
			deleted: 0,
			errors: []
		};

		// Process files in batches to avoid API rate limits
        const batchSize = this.settings.batchSize;

        for (let i = 0; i < total; i += batchSize) {
            const batch = markdownFiles.slice(i, i + batchSize);
            statusBar.setText(`Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(total/batchSize)}...`);

            // Process each batch concurrently
            await Promise.all(batch.map(async (file) => {
                // Skip already processed files
                if (this.fileService.isFileProcessed(file.path)) {
                    console.log(`Skipping already processed file: ${file.path}`);
                    return;
                }

                try {
                    await this.processFile(file, stats);
                    // Mark as processed after successful processing
                    this.fileService.markFileAsProcessed(file.path);
                } catch (error) {
                    stats.errors.push({ file: file.path, error: error instanceof Error ? error.message : String(error) });
                    console.error(`Error processing ${file.path}:`, error);
                }
            }));

            // Save progress after each batch
            await this.fileService.saveProcessedFiles();
        }

		// Generate report
		await this.generateReport(stats);

		// Save final processed files list
		await this.fileService.saveProcessedFiles();

		statusBar.setText('Vault cleanup completed');
		setTimeout(() => {
			statusBar.remove();
		}, 5000);

		new Notice(`Vault cleanup completed. Processed ${stats.processed} files.`);
	}

	async analyzeVault() {
		new Notice('Analyzing vault...');

		const statusBar = this.addStatusBarItem();
		statusBar.setText('Vault analysis in progress...');

		// Get all markdown files
		const markdownFiles = this.fileService.getAllMarkdownFiles();
		const total = markdownFiles.length;

		let stats: VaultStats = {
			totalNotes: total,
			withYaml: 0,
			withoutYaml: 0,
			withCallouts: 0,
			emptyNotes: 0,
			smallNotes: 0,
			noteSizes: [],
			tags: {}
		};

		for (let i = 0; i < total; i++) {
			const file = markdownFiles[i];
			statusBar.setText(`Analyzing file ${i+1}/${total}...`);

			try {
				const content = await this.fileService.readFile(file);
				const size = content.trim().length;

				stats.noteSizes.push({
					file: file.path,
					size
				});

				// Check for YAML frontmatter
				const frontmatterMatch = content.match(/^---\n(.+?)\n---/ms);
				if (frontmatterMatch) {
					stats.withYaml++;

					// Extract tags from YAML
					try {
						const yamlContent = frontmatterMatch[1];
						const yamlData = yaml.load(yamlContent) as { tags?: string[] };

						if (yamlData && yamlData.tags) {
							yamlData.tags.forEach((tag: string) => {
								stats.tags[tag] = (stats.tags[tag] || 0) + 1;
							});
						}
					} catch (e) {
						console.error(`Error parsing YAML in ${file.path}:`, e);
					}
				} else {
					stats.withoutYaml++;
				}

				// Check for callouts
				if (content.includes("> [!")) {
					stats.withCallouts++;
				}

				// Check for empty or small notes
				if (size === 0) {
					stats.emptyNotes++;
				} else if (size < this.settings.minContentLength) {
					stats.smallNotes++;
				}
			} catch (error) {
				console.error(`Error analyzing ${file.path}:`, error);
			}
		}

		// Calculate average note size
		const totalSize = stats.noteSizes.reduce((sum, note) => sum + note.size, 0);
		stats.averageSize = totalSize / Math.max(stats.totalNotes, 1);

		// Sort notes by size
		stats.noteSizes.sort((a, b) => a.size - b.size);

		// Generate analysis report
		await this.generateAnalysisReport(stats);

		statusBar.setText('Vault analysis completed');
		setTimeout(() => {
			statusBar.remove();
		}, 5000);

		new Notice('Vault analysis completed. Report generated.');
	}

	async processFile(file: TFile, stats: ProcessStats) {
		const content = await this.fileService.readFile(file);

		// Skip if the file is empty and we're not deleting
		if (content.trim().length === 0) {
			if (this.settings.deleteEmptyNotes) {
				await this.app.vault.delete(file);
				stats.deleted++;
			}
			return;
		}

		// Extract existing frontmatter and content
		const { frontmatter, contentWithoutYaml } = this.fileService.extractFrontmatter(content);

		// Evaluate if note should be deleted or improved
		if (!this.fileService.hasMeaningfulContent(contentWithoutYaml, this.settings.minContentLength)) {
			if (this.settings.deleteEmptyNotes) {
				await this.app.vault.delete(file);
				stats.deleted++;
				return;
			}
		}

		// Update frontmatter
		let updatedFrontmatter = frontmatter;
		if (this.settings.updateFrontmatter) {
			updatedFrontmatter = this.fileService.updateFrontmatter(frontmatter, file.basename);
			stats.updatedFrontmatter++;
		}

		// Improve content if needed and AI service is available
		let improvedContent = contentWithoutYaml;
		if (this.settings.improveContent && this.aiService && this.fileService.needsImprovement(contentWithoutYaml)) {
			const newContent = await this.aiService.improveContent(contentWithoutYaml, file.basename);
			if (newContent !== contentWithoutYaml) {
				improvedContent = newContent;
				stats.improvedContent++;
			}
		}

		// Generate internal links if requested and AI service is available
		if (this.settings.generateLinks && this.aiService) {
			const allNotes = getAllNoteTitles(this.fileService.getAllMarkdownFiles());
			const linkedContent = await this.aiService.generateLinks(improvedContent, allNotes);

			if (linkedContent !== improvedContent) {
				improvedContent = linkedContent;
				stats.generatedLinks++;
			}
		}

		// Generate new content
		const newContent = `---\n${yaml.dump(updatedFrontmatter)}---\n\n${improvedContent.trim()}`;

		// Save changes
		await this.fileService.writeFile(file, newContent);

		stats.processed++;
	}

	async standardizeNote(file: TFile) {
		// Null check is already handled in the command
		try {
			const content = await this.fileService.readFile(file);

			// Extract existing frontmatter and content
			const { frontmatter, contentWithoutYaml } = this.fileService.extractFrontmatter(content);

			// Update frontmatter
			const updatedFrontmatter = this.fileService.updateFrontmatter(frontmatter, file.basename);

			// Generate new content
			const newContent = `---\n${yaml.dump(updatedFrontmatter)}---\n\n${contentWithoutYaml.trim()}`;

			// Save changes
			await this.fileService.writeFile(file, newContent);

			// Mark file as processed
			this.fileService.markFileAsProcessed(file.path);
			await this.fileService.saveProcessedFiles();

			new Notice('Note standardized');
		} catch (error) {
			new Notice(`Error standardizing note: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async generateReport(stats: ProcessStats) {
		const processedStats = this.fileService.getProcessedFilesStats();
		const reportContent = generateCleanupReport(stats, processedStats.count, this.settings.selectedProvider);
		await this.fileService.createFile('vault_cleanup_report.md', reportContent);
	}

	async generateAnalysisReport(stats: VaultStats) {
		const processedStats = this.fileService.getProcessedFilesStats();
		const reportContent = generateAnalysisReport(stats, processedStats.count, this.settings.minContentLength);
		await this.fileService.createFile('vault_analysis_report.md', reportContent);
	}
}
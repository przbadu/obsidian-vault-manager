import { App, Editor, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';
// @ts-ignore
import * as yaml from 'js-yaml';
import { OpenAI } from 'openai';

interface VaultManagerSettings {
	openaiApiKey: string;
	minContentLength: number;
	deleteEmptyNotes: boolean;
	updateFrontmatter: boolean;
	improveContent: boolean;
	generateLinks: boolean;
}

interface NoteSize {
	file: string;
	size: number;
}

interface ErrorInfo {
	file?: string;
	error: string;
}

interface TagCount {
	[key: string]: number;
}

interface VaultStats {
	totalNotes: number;
	withYaml: number;
	withoutYaml: number;
	withCallouts: number;
	emptyNotes: number;
	smallNotes: number;
	noteSizes: NoteSize[];
	averageSize?: number;
	tags: TagCount;
}

interface ProcessStats {
	processed: number;
	updatedFrontmatter: number;
	improvedContent: number;
	generatedLinks: number;
	deleted: number;
	errors: ErrorInfo[];
}

const DEFAULT_SETTINGS: VaultManagerSettings = {
	openaiApiKey: '',
	minContentLength: 200,
	deleteEmptyNotes: false,
	updateFrontmatter: true,
	improveContent: true,
	generateLinks: true
}

export default class VaultManagerPlugin extends Plugin {
	settings: VaultManagerSettings;
	openai: OpenAI | null = null;
	
	async onload() {
		await this.loadSettings();

		if (this.settings.openaiApiKey) {
			this.openai = new OpenAI({
				apiKey: this.settings.openaiApiKey
			});
		}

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
				this.standardizeNote(view.file);
			}
		});
	}

	onunload() {
		
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		
		// Reinitialize OpenAI client if API key changes
		if (this.settings.openaiApiKey) {
			this.openai = new OpenAI({
				apiKey: this.settings.openaiApiKey
			});
		} else {
			this.openai = null;
		}
	}

	async startVaultCleanup() {
		if (!this.settings.openaiApiKey && (this.settings.improveContent || this.settings.generateLinks)) {
			new Notice('OpenAI API key is required for content improvement or link generation');
			return;
		}
		
		new Notice('Starting vault cleanup...');
		
		const statusBar = this.addStatusBarItem();
		statusBar.setText('Vault cleanup in progress...');
		
		// Get all markdown files
		const markdownFiles = this.app.vault.getMarkdownFiles();
		const total = markdownFiles.length;
		
		let stats: ProcessStats = {
			processed: 0,
			updatedFrontmatter: 0,
			improvedContent: 0,
			generatedLinks: 0,
			deleted: 0,
			errors: []
		};
		
		for (let i = 0; i < total; i++) {
			const file = markdownFiles[i];
			statusBar.setText(`Processing file ${i+1}/${total}...`);
			
			try {
				await this.processFile(file, stats);
			} catch (error) {
				stats.errors.push({ file: file.path, error: error instanceof Error ? error.message : String(error) });
				console.error(`Error processing ${file.path}:`, error);
			}
		}
		
		// Generate report
		await this.generateReport(stats);
		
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
		const markdownFiles = this.app.vault.getMarkdownFiles();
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
				const content = await this.app.vault.read(file);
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
		const content = await this.app.vault.read(file);
		
		// Skip if the file is empty and we're not deleting
		if (content.trim().length === 0) {
			if (this.settings.deleteEmptyNotes) {
				await this.app.vault.delete(file);
				stats.deleted++;
			}
			return;
		}
		
		// Extract existing frontmatter if any
		let frontmatter: Record<string, any> = {};
		let contentWithoutYaml = content;
		
		const frontmatterMatch = content.match(/^---\n(.+?)\n---\n/ms);
		if (frontmatterMatch) {
			const yamlContent = frontmatterMatch[1];
			try {
				frontmatter = yaml.load(yamlContent) || {};
				contentWithoutYaml = content.replace(/^---\n.+?\n---\n/ms, '');
			} catch (e) {
				stats.errors.push({ file: file.path, error: `YAML parsing error: ${e instanceof Error ? e.message : String(e)}` });
			}
		}
		
		// Evaluate if note should be deleted or improved
		if (contentWithoutYaml.trim().length < this.settings.minContentLength && !this.hasMeaningfulContent(contentWithoutYaml)) {
			if (this.settings.deleteEmptyNotes) {
				await this.app.vault.delete(file);
				stats.deleted++;
				return;
			}
		}
		
		// Update frontmatter
		if (this.settings.updateFrontmatter) {
			frontmatter = this.updateFrontmatter(frontmatter, file.basename);
			stats.updatedFrontmatter++;
		}
		
		// Improve content if needed and API key is provided
		let improvedContent = contentWithoutYaml;
		if (this.settings.improveContent && this.openai && this.needsImprovement(contentWithoutYaml)) {
			improvedContent = await this.improveContent(contentWithoutYaml, file.basename);
			if (improvedContent !== contentWithoutYaml) {
				stats.improvedContent++;
			}
		}
		
		// Generate internal links
		if (this.settings.generateLinks && this.openai) {
			improvedContent = await this.generateLinks(improvedContent);
			stats.generatedLinks++;
		}
		
		// Generate new content
		const newContent = `---\n${yaml.dump(frontmatter)}---\n\n${improvedContent.trim()}`;
		
		// Save changes
		await this.app.vault.modify(file, newContent);
		
		stats.processed++;
	}
	
	async standardizeNote(file: TFile) {
		if (!file) {
			new Notice('No file is currently open');
			return;
		}
		
		try {
			const content = await this.app.vault.read(file);
			
			// Extract existing frontmatter if any
			let frontmatter: Record<string, any> = {};
			let contentWithoutYaml = content;
			
			const frontmatterMatch = content.match(/^---\n(.+?)\n---\n/ms);
			if (frontmatterMatch) {
				const yamlContent = frontmatterMatch[1];
				try {
					frontmatter = yaml.load(yamlContent) || {};
					contentWithoutYaml = content.replace(/^---\n.+?\n---\n/ms, '');
				} catch (e) {
					new Notice(`Error parsing YAML: ${e instanceof Error ? e.message : String(e)}`);
				}
			}
			
			// Update frontmatter
			frontmatter = this.updateFrontmatter(frontmatter, file.basename);
			
			// Generate new content
			const newContent = `---\n${yaml.dump(frontmatter)}---\n\n${contentWithoutYaml.trim()}`;
			
			// Save changes
			await this.app.vault.modify(file, newContent);
			
			new Notice('Note standardized');
		} catch (error) {
			new Notice(`Error standardizing note: ${error instanceof Error ? error.message : String(error)}`);
		}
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
	
	hasMeaningfulContent(content: string): boolean {
		// Simple logic to determine if content is meaningful
		const strippedContent = content.trim();
		if (strippedContent.length === 0) return false;
		if (strippedContent.split(/\s+/).length < 20) return false; // Fewer than 20 words
		return true;
	}
	
	needsImprovement(content: string): boolean {
		// Logic to determine if content needs improvement
		const strippedContent = content.trim();
		if (strippedContent.split(/\s+/).length < 100) return true; // Fewer than 100 words
		if (!content.includes('##')) return true; // No section headers
		return false;
	}
	
	async improveContent(content: string, title: string): Promise<string> {
		if (!this.openai) return content;
		
		const prompt = `
		Improve the following Obsidian note on "${title}". 
		Add more depth, organize it well, and ensure it's comprehensive while being concise.
		Keep any existing content but improve it. Don't include the YAML frontmatter.
		Add relevant sections if missing (like Summary, Content, etc.).
		
		ORIGINAL NOTE:
		${content}
		`;
		
		try {
			const response = await this.openai.chat.completions.create({
				model: "gpt-4",
				messages: [{ role: "user", content: prompt }],
				temperature: 0.7,
			});
			
			const improved = response.choices[0]?.message?.content;
			if (improved && improved.length > 0) {
				return improved;
			}
			return content;
		} catch (error) {
			console.error("API error:", error);
			return content;
		}
	}
	
	async generateLinks(content: string): Promise<string> {
		if (!this.openai) return content;
		
		// Get all note titles for potential linking
		const allNotes = this.app.vault.getMarkdownFiles().map(file => 
			file.basename.replace(/[-_]/g, ' ').split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
		);
		
		const prompt = `
		This is an Obsidian note. Find 3-5 key concepts in this note that could be linked to other notes.
		
		Available note titles:
		${allNotes.join(", ")}
		
		NOTE CONTENT:
		${content}
		
		For each concept you identify, if there's a matching note title (or very close match), wrap it in double brackets to create a link.
		Don't create links to non-existent notes. Return the modified note with appropriate [[links]] added.
		`;
		
		try {
			const response = await this.openai.chat.completions.create({
				model: "gpt-4",
				messages: [{ role: "user", content: prompt }],
				temperature: 0.7,
			});
			
			const linkedContent = response.choices[0]?.message?.content;
			if (linkedContent && linkedContent.length > 0) {
				return linkedContent;
			}
			return content;
		} catch (error) {
			console.error("API error:", error);
			return content;
		}
	}
	
	async generateReport(stats: ProcessStats) {
		// Create a new note with the report
		const reportContent = `# Vault Cleanup Report
		
		- Files processed: ${stats.processed}
		- Frontmatter updated: ${stats.updatedFrontmatter}
		- Content improved: ${stats.improvedContent}
		- Internal links generated: ${stats.generatedLinks}
		- Files deleted: ${stats.deleted}
		- Errors encountered: ${stats.errors.length}
		
		${stats.errors.length > 0 ? '## Errors\n\n' + stats.errors.map((e: ErrorInfo) => `- ${e.file || 'General'}: ${e.error}`).join('\n') : ''}
		
		Report generated: ${new Date().toISOString()}
		`;
		
		await this.app.vault.create('vault_cleanup_report.md', reportContent);
	}
	
	async generateAnalysisReport(stats: VaultStats) {
		// Calculate percentages
		const percentWithYaml = (stats.withYaml / Math.max(stats.totalNotes, 1) * 100).toFixed(1);
		const percentWithoutYaml = (stats.withoutYaml / Math.max(stats.totalNotes, 1) * 100).toFixed(1);
		const percentWithCallouts = (stats.withCallouts / Math.max(stats.totalNotes, 1) * 100).toFixed(1);
		const percentEmptyNotes = (stats.emptyNotes / Math.max(stats.totalNotes, 1) * 100).toFixed(1);
		const percentSmallNotes = (stats.smallNotes / Math.max(stats.totalNotes, 1) * 100).toFixed(1);
		
		// Get top tags
		const sortedTags = Object.entries(stats.tags)
			.sort((a, b) => (b[1] as number) - (a[1] as number))
			.slice(0, 10)
			.map(([tag, count]) => `- ${tag}: ${count}`)
			.join('\n');
		
		// Get smallest non-empty notes
		const smallestNotes = stats.noteSizes
			.filter((note: NoteSize) => note.size > 0)
			.slice(0, 10)
			.map((note: NoteSize) => `- ${note.file} - ${note.size} chars`)
			.join('\n');
		
		// Create report content
		const reportContent = `# Vault Analysis Report
		
		## Overview
		- Total notes: ${stats.totalNotes}
		- Notes with YAML frontmatter: ${stats.withYaml} (${percentWithYaml}%)
		- Notes without YAML frontmatter: ${stats.withoutYaml} (${percentWithoutYaml}%)
		- Notes with callouts: ${stats.withCallouts} (${percentWithCallouts}%)
		- Empty notes: ${stats.emptyNotes} (${percentEmptyNotes}%)
		- Small notes (<${this.settings.minContentLength} chars): ${stats.smallNotes} (${percentSmallNotes}%)
		- Average note size: ${Math.round(stats.averageSize || 0)} characters
		
		## Top 10 Tags
		${sortedTags}
		
		## 10 Smallest Non-Empty Notes
		${smallestNotes}
		
		Report generated: ${new Date().toISOString()}
		`;
		
		await this.app.vault.create('vault_analysis_report.md', reportContent);
	}
}

class VaultManagerSettingTab extends PluginSettingTab {
	plugin: VaultManagerPlugin;

	constructor(app: App, plugin: VaultManagerPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		containerEl.createEl('h2', {text: 'Vault Manager Settings'});

		new Setting(containerEl)
			.setName('OpenAI API Key')
			.setDesc('API key for OpenAI to improve content and generate links')
			.addText(text => text
				.setPlaceholder('Enter your API key')
				.setValue(this.plugin.settings.openaiApiKey)
				.onChange(async (value) => {
					this.plugin.settings.openaiApiKey = value;
					await this.plugin.saveSettings();
				}));
		
		new Setting(containerEl)
			.setName('Minimum Content Length')
			.setDesc('Minimum character length for notes to be considered non-empty')
			.addText(text => text
				.setPlaceholder('200')
				.setValue(String(this.plugin.settings.minContentLength))
				.onChange(async (value) => {
					const numValue = parseInt(value);
					if (!isNaN(numValue)) {
						this.plugin.settings.minContentLength = numValue;
						await this.plugin.saveSettings();
					}
				}));
		
		new Setting(containerEl)
			.setName('Delete Empty Notes')
			.setDesc('Delete notes that are empty or have minimal content')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.deleteEmptyNotes)
				.onChange(async (value) => {
					this.plugin.settings.deleteEmptyNotes = value;
					await this.plugin.saveSettings();
				}));
		
		new Setting(containerEl)
			.setName('Update Frontmatter')
			.setDesc('Standardize YAML frontmatter for all notes')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.updateFrontmatter)
				.onChange(async (value) => {
					this.plugin.settings.updateFrontmatter = value;
					await this.plugin.saveSettings();
				}));
		
		new Setting(containerEl)
			.setName('Improve Content')
			.setDesc('Use AI to improve and expand note content')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.improveContent)
				.onChange(async (value) => {
					this.plugin.settings.improveContent = value;
					await this.plugin.saveSettings();
				}));
		
		new Setting(containerEl)
			.setName('Generate Links')
			.setDesc('Use AI to suggest and add internal links between notes')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.generateLinks)
				.onChange(async (value) => {
					this.plugin.settings.generateLinks = value;
					await this.plugin.saveSettings();
				}));
	}
}

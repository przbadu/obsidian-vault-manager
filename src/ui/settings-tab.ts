import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import VaultManagerPlugin from "../main";
import { LLMProvider } from "../models/types";
import { MODEL_CONFIGS } from "../models/constants";

export class VaultManagerSettingTab extends PluginSettingTab {
	plugin: VaultManagerPlugin;

	constructor(app: App, plugin: VaultManagerPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		containerEl.createEl('h2', {text: 'Vault Manager Settings'});

        // AI Provider Selection
        containerEl.createEl('h3', {text: 'AI Provider'});

        new Setting(containerEl)
            .setName('AI Provider')
            .setDesc('Select which AI provider to use for content improvement and link generation')
            .addDropdown(dropdown => dropdown
                .addOption(LLMProvider.OPENAI, 'OpenAI')
                .addOption(LLMProvider.GEMINI, 'Google Gemini')
                .addOption(LLMProvider.CLAUDE, 'Anthropic Claude')
                .addOption(LLMProvider.DEEPSEEK, 'Deepseek AI')
                .setValue(this.plugin.settings.selectedProvider)
                .onChange(async (value: LLMProvider) => {
                    this.plugin.settings.selectedProvider = value;
                    await this.plugin.saveSettings();
                    // Force refresh to show relevant provider settings
                    this.display();
                }));

        // API Keys and Model Selection
        containerEl.createEl('h3', {text: 'API Configuration'});

        // OpenAI settings
        if (this.plugin.settings.selectedProvider === LLMProvider.OPENAI) {
            new Setting(containerEl)
                .setName('OpenAI API Key')
                .setDesc('API key for OpenAI')
                .addText(text => text
                    .setPlaceholder('Enter your API key')
                    .setValue(this.plugin.settings.openaiApiKey)
                    .onChange(async (value) => {
                        this.plugin.settings.openaiApiKey = value;
                        await this.plugin.saveSettings();
                    }));

            new Setting(containerEl)
                .setName('OpenAI Model')
                .setDesc('Select which OpenAI model to use')
                .addDropdown(dropdown => {
                    MODEL_CONFIGS[LLMProvider.OPENAI].forEach(model => {
                        dropdown.addOption(model.name, `${model.name} - ${model.description}`);
                    });
                    return dropdown
                        .setValue(this.plugin.settings.openaiModel)
                        .onChange(async (value) => {
                            this.plugin.settings.openaiModel = value;
                            await this.plugin.saveSettings();
                        });
                });
        }
        // Gemini settings
        else if (this.plugin.settings.selectedProvider === LLMProvider.GEMINI) {
            new Setting(containerEl)
                .setName('Gemini API Key')
                .setDesc('API key for Google Gemini')
                .addText(text => text
                    .setPlaceholder('Enter your API key')
                    .setValue(this.plugin.settings.geminiApiKey)
                    .onChange(async (value) => {
                        this.plugin.settings.geminiApiKey = value;
                        await this.plugin.saveSettings();
                    }));

            new Setting(containerEl)
                .setName('Gemini Model')
                .setDesc('Select which Gemini model to use')
                .addDropdown(dropdown => {
                    MODEL_CONFIGS[LLMProvider.GEMINI].forEach(model => {
                        dropdown.addOption(model.name, `${model.name} - ${model.description}`);
                    });
                    return dropdown
                        .setValue(this.plugin.settings.geminiModel)
                        .onChange(async (value) => {
                            this.plugin.settings.geminiModel = value;
                            await this.plugin.saveSettings();
                        });
                });
        }
        // Claude settings
        else if (this.plugin.settings.selectedProvider === LLMProvider.CLAUDE) {
            new Setting(containerEl)
                .setName('Claude API Key')
                .setDesc('API key for Anthropic Claude')
                .addText(text => text
                    .setPlaceholder('Enter your API key')
                    .setValue(this.plugin.settings.claudeApiKey)
                    .onChange(async (value) => {
                        this.plugin.settings.claudeApiKey = value;
                        await this.plugin.saveSettings();
                    }));

            new Setting(containerEl)
                .setName('Claude Model')
                .setDesc('Select which Claude model to use')
                .addDropdown(dropdown => {
                    MODEL_CONFIGS[LLMProvider.CLAUDE].forEach(model => {
                        dropdown.addOption(model.name, `${model.name} - ${model.description}`);
                    });
                    return dropdown
                        .setValue(this.plugin.settings.claudeModel)
                        .onChange(async (value) => {
                            this.plugin.settings.claudeModel = value;
                            await this.plugin.saveSettings();
                        });
                });
        }
        // Deepseek settings
        else if (this.plugin.settings.selectedProvider === LLMProvider.DEEPSEEK) {
            new Setting(containerEl)
                .setName('Deepseek API Key')
                .setDesc('API key for Deepseek AI')
                .addText(text => text
                    .setPlaceholder('Enter your API key')
                    .setValue(this.plugin.settings.deepseekApiKey)
                    .onChange(async (value) => {
                        this.plugin.settings.deepseekApiKey = value;
                        await this.plugin.saveSettings();
                    }));

            new Setting(containerEl)
                .setName('Deepseek Model')
                .setDesc('Select which Deepseek model to use')
                .addDropdown(dropdown => {
                    MODEL_CONFIGS[LLMProvider.DEEPSEEK].forEach(model => {
                        dropdown.addOption(model.name, `${model.name} - ${model.description}`);
                    });
                    return dropdown
                        .setValue(this.plugin.settings.deepseekModel)
                        .onChange(async (value) => {
                            this.plugin.settings.deepseekModel = value;
                            await this.plugin.saveSettings();
                        });
                });
        }

        // General API settings
        containerEl.createEl('h3', {text: 'API Settings'});

        new Setting(containerEl)
            .setName('Temperature')
            .setDesc('Controls randomness in AI responses (0.0-1.0, higher = more creative)')
            .addSlider(slider => slider
                .setLimits(0, 1, 0.1)
                .setValue(this.plugin.settings.temperature)
                .setDynamicTooltip()
                .onChange(async (value) => {
                    this.plugin.settings.temperature = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Max Tokens')
            .setDesc('Maximum output tokens for AI responses (higher allows longer responses)')
            .addText(text => text
                .setPlaceholder('8000')
                .setValue(String(this.plugin.settings.maxTokens))
                .onChange(async (value) => {
                    const numValue = parseInt(value);
                    if (!isNaN(numValue)) {
                        this.plugin.settings.maxTokens = numValue;
                        await this.plugin.saveSettings();
                    }
                }));

        new Setting(containerEl)
            .setName('Batch Size')
            .setDesc('Number of files to process concurrently (higher = faster but may hit rate limits)')
            .addText(text => text
                .setPlaceholder('10')
                .setValue(String(this.plugin.settings.batchSize))
                .onChange(async (value) => {
                    const numValue = parseInt(value);
                    if (!isNaN(numValue) && numValue > 0) {
                        this.plugin.settings.batchSize = numValue;
                        await this.plugin.saveSettings();
                    }
                }));

        // Cleanup Settings
        containerEl.createEl('h3', {text: 'Cleanup Settings'});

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

        // Processed Files
        containerEl.createEl('h3', {text: 'Processed Files'});

        const stats = this.plugin.fileService.getProcessedFilesStats();
        const processedCount = stats.count;
        const lastUpdated = stats.lastUpdated ?
            new Date(stats.lastUpdated).toLocaleString() : 'Never';

        containerEl.createEl('div', {
            text: `Currently tracking ${processedCount} processed files. Last updated: ${lastUpdated}`
        });

        new Setting(containerEl)
            .setName('Reset Processed Files')
            .setDesc('Clear the list of files that have been processed')
            .addButton(button => button
                .setButtonText('Reset')
                .onClick(async () => {
                    await this.plugin.fileService.resetProcessedFiles();
                    new Notice('Processed files list has been reset');
                    this.display();
                }));
	}
}
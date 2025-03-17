import { TFile } from 'obsidian';
import { LLMProvider } from './types';

export interface NoteSize {
    file: string;
    size: number;
}

export interface ErrorInfo {
    file?: string;
    error: string;
}

export interface TagCount {
    [key: string]: number;
}

export interface VaultStats {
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

export interface ProcessStats {
    processed: number;
    updatedFrontmatter: number;
    improvedContent: number;
    generatedLinks: number;
    deleted: number;
    errors: ErrorInfo[];
}

export interface ProcessedFiles {
    files: string[];
    lastUpdated: string;
}

export interface VaultManagerSettings {
    // API keys
    openaiApiKey: string;
    geminiApiKey: string;
    claudeApiKey: string;
    deepseekApiKey: string;

    // Selected provider and model
    selectedProvider: LLMProvider;
    openaiModel: string;
    geminiModel: string;
    claudeModel: string;
    deepseekModel: string;

    // API settings
    temperature: number;
    maxTokens: number;

    // Process settings
    minContentLength: number;
    deleteEmptyNotes: boolean;
    updateFrontmatter: boolean;
    improveContent: boolean;
    generateLinks: boolean;
    batchSize: number;
}

export interface ModelConfig {
    name: string;
    description: string;
    contextLength: number;
}

export interface ModelConfigs {
    [key: string]: ModelConfig[];
}

export interface AIService {
    improveContent(content: string, title: string): Promise<string>;
    generateLinks(content: string, noteList: string[]): Promise<string>;
    isAvailable(): boolean;
}

export interface FileTrackingService {
    loadProcessedFiles(): Promise<void>;
    saveProcessedFiles(): Promise<void>;
    resetProcessedFiles(): Promise<void>;
    isFileProcessed(filePath: string): boolean;
    markFileAsProcessed(filePath: string): void;
    getProcessedFilesStats(): { count: number, lastUpdated: string };
}
import { LLMProvider } from './types';
import { ModelConfigs, VaultManagerSettings } from './interfaces';

export const MODEL_CONFIGS: ModelConfigs = {
    [LLMProvider.OPENAI]: [
        { name: 'gpt-4-turbo', description: 'Most capable GPT-4 model', contextLength: 128000 },
        { name: 'gpt-4', description: 'High performance but more expensive', contextLength: 8192 },
        { name: 'gpt-3.5-turbo', description: 'Fast and cost-effective', contextLength: 16385 },
    ],
    [LLMProvider.GEMINI]: [
        { name: 'gemini-2.0-pro', description: 'Most powerful Gemini model', contextLength: 32768 },
        { name: 'gemini-2.0-flash', description: 'Fast and efficient model', contextLength: 32768 },
        { name: 'gemini-1.5-pro', description: 'Previous generation Gemini Pro', contextLength: 1000000 },
    ],
    [LLMProvider.CLAUDE]: [
        { name: 'claude-3-opus', description: 'Most powerful Claude model', contextLength: 200000 },
        { name: 'claude-3-sonnet', description: 'High quality balance of intelligence and speed', contextLength: 200000 },
        { name: 'claude-3-haiku', description: 'Fast and efficient model', contextLength: 200000 },
    ],
    [LLMProvider.DEEPSEEK]: [
        { name: 'deepseek-coder', description: 'Specialized for code-related tasks', contextLength: 32768 },
        { name: 'deepseek-r1', description: 'General purpose AI model', contextLength: 32768 },
    ],
};

export const DEFAULT_SETTINGS: VaultManagerSettings = {
    // API keys
    openaiApiKey: '',
    geminiApiKey: '',
    claudeApiKey: '',
    deepseekApiKey: '',

    // Selected provider and model
    selectedProvider: LLMProvider.OPENAI,
    openaiModel: 'gpt-3.5-turbo',
    geminiModel: 'gemini-2.0-flash',
    claudeModel: 'claude-3-haiku',
    deepseekModel: 'deepseek-r1',

    // API settings
    temperature: 0.7,
    maxTokens: 8000,

    // Process settings
    minContentLength: 200,
    deleteEmptyNotes: false,
    updateFrontmatter: true,
    improveContent: true,
    generateLinks: true,
    batchSize: 10
};

export const IMPROVE_CONTENT_PROMPT = `
Improve the following Obsidian note on "{title}".
Add more depth, organize it well, and ensure it's comprehensive while being concise.
Keep any existing content but improve it. Don't include the YAML frontmatter.
Add relevant sections if missing (like Summary, Content, etc.).

ORIGINAL NOTE:
{content}
`;

export const GENERATE_LINKS_PROMPT = `
This is an Obsidian note. Find 3-5 key concepts in this note that could be linked to other notes.

Available note titles:
{noteList}

NOTE CONTENT:
{content}

For each concept you identify, if there's a matching note title (or very close match), wrap it in double brackets to create a link.
Don't create links to non-existent notes. Return the modified note with appropriate [[links]] added.
`;
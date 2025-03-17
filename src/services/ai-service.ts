import { LLMProvider } from '../models/types';
import { AIService, VaultManagerSettings } from '../models/interfaces';
import { OpenAIService } from './providers/openai';
import { GeminiService } from './providers/gemini';
import { ClaudeService } from './providers/claude';

export class AIServiceFactory {
    static createService(provider: LLMProvider, settings: VaultManagerSettings): AIService {
        switch (provider) {
            case LLMProvider.OPENAI:
                return new OpenAIService(
                    settings.openaiApiKey,
                    settings.openaiModel,
                    settings.temperature,
                    settings.maxTokens
                );
            case LLMProvider.GEMINI:
                return new GeminiService(
                    settings.geminiApiKey,
                    settings.geminiModel,
                    settings.temperature,
                    settings.maxTokens
                );
            case LLMProvider.CLAUDE:
                return new ClaudeService(
                    settings.claudeApiKey,
                    settings.claudeModel,
                    settings.temperature,
                    settings.maxTokens
                );
            case LLMProvider.DEEPSEEK:
                return new OpenAIService(
                    settings.deepseekApiKey,
                    settings.deepseekModel,
                    settings.temperature,
                    settings.maxTokens
                );
            default:
                throw new Error(`Unsupported AI provider: ${provider}`);
        }
    }
}


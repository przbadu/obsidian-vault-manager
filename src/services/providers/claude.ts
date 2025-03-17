import Anthropic from '@anthropic-ai/sdk';
import { BaseAIService } from '../base-ai-service';

export class ClaudeService extends BaseAIService {
    private client: Anthropic | null = null;

    constructor(apiKey: string, model: string, temperature: number, maxTokens: number) {
        super(apiKey, model, temperature, maxTokens);

        if (apiKey) {
            this.client = new Anthropic({
                apiKey: apiKey
            });
        }
    }

    async improveContent(content: string, title: string): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatImproveContentPrompt(content, title);

        try {
            const response = await this.client.messages.create({
                model: this.model,
                max_tokens: this.maxTokens,
                messages: [{ role: "user", content: prompt }],
                temperature: this.temperature,
            });

            const improved = response.content[0].text;
            if (improved && improved.length > 0) {
                return improved;
            }
            return content;
        } catch (error) {
            console.error("Claude API error:", error);
            return content;
        }
    }

    async generateLinks(content: string, noteList: string[]): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatGenerateLinksPrompt(content, noteList);

        try {
            const response = await this.client.messages.create({
                model: this.model,
                max_tokens: this.maxTokens,
                messages: [{ role: "user", content: prompt }],
                temperature: this.temperature,
            });

            const linkedContent = response.content[0].text;
            if (linkedContent && linkedContent.length > 0) {
                return linkedContent;
            }
            return content;
        } catch (error) {
            console.error("Claude API error:", error);
            return content;
        }
    }
}
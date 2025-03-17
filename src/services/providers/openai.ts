import { OpenAI } from 'openai';
import { BaseAIService } from '../base-ai-service';

export class OpenAIService extends BaseAIService {
    private client: OpenAI | null = null;

    constructor(apiKey: string, model: string, temperature: number, maxTokens: number) {
        super(apiKey, model, temperature, maxTokens);

        if (apiKey) {
            this.client = new OpenAI({
                apiKey: apiKey
            });
        }
    }

    async improveContent(content: string, title: string): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatImproveContentPrompt(content, title);

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [{ role: "user", content: prompt }],
                temperature: this.temperature,
                max_tokens: this.maxTokens,
            });

            const improved = response.choices[0]?.message?.content;
            if (improved && improved.length > 0) {
                return improved;
            }
            return content;
        } catch (error) {
            console.error("OpenAI API error:", error);
            return content;
        }
    }

    async generateLinks(content: string, noteList: string[]): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatGenerateLinksPrompt(content, noteList);

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [{ role: "user", content: prompt }],
                temperature: this.temperature,
                max_tokens: this.maxTokens,
            });

            const linkedContent = response.choices[0]?.message?.content;
            if (linkedContent && linkedContent.length > 0) {
                return linkedContent;
            }
            return content;
        } catch (error) {
            console.error("OpenAI API error:", error);
            return content;
        }
    }
}
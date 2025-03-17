import { GoogleGenerativeAI } from "@google/generative-ai";
import { BaseAIService } from '../base-ai-service';

export class GeminiService extends BaseAIService {
    private client: GoogleGenerativeAI | null = null;

    constructor(apiKey: string, model: string, temperature: number, maxTokens: number) {
        super(apiKey, model, temperature, maxTokens);

        if (apiKey) {
            this.client = new GoogleGenerativeAI(apiKey);
        }
    }

    async improveContent(content: string, title: string): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatImproveContentPrompt(content, title);

        try {
            const model = this.client.getGenerativeModel({
                model: this.model,
            });

            const generationConfig = {
                temperature: this.temperature,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: this.maxTokens,
            };

            const chatSession = model.startChat({
                generationConfig,
                history: [],
            });

            const result = await chatSession.sendMessage(prompt);
            const improved = result.response.text();

            if (improved && improved.length > 0) {
                return improved;
            }
            return content;
        } catch (error) {
            console.error("Gemini API error:", error);
            return content;
        }
    }

    async generateLinks(content: string, noteList: string[]): Promise<string> {
        if (!this.client) return content;

        const prompt = this.formatGenerateLinksPrompt(content, noteList);

        try {
            const model = this.client.getGenerativeModel({
                model: this.model,
            });

            const generationConfig = {
                temperature: this.temperature,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: this.maxTokens,
            };

            const chatSession = model.startChat({
                generationConfig,
                history: [],
            });

            const result = await chatSession.sendMessage(prompt);
            const linkedContent = result.response.text();

            if (linkedContent && linkedContent.length > 0) {
                return linkedContent;
            }
            return content;
        } catch (error) {
            console.error("Gemini API error:", error);
            return content;
        }
    }
}
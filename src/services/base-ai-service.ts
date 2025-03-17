import { AIService } from "models/interfaces";
import { GENERATE_LINKS_PROMPT, IMPROVE_CONTENT_PROMPT } from '../models/constants';


export abstract class BaseAIService implements AIService {
  protected apiKey: string;
  protected model: string;
  protected temperature: number;
  protected maxTokens: number;

  constructor(apiKey: string, model: string, temperature: number, maxTokens: number) {
      this.apiKey = apiKey;
      this.model = model;
      this.temperature = temperature;
      this.maxTokens = maxTokens;
  }

  abstract improveContent(content: string, title: string): Promise<string>;
  abstract generateLinks(content: string, noteList: string[]): Promise<string>;

  isAvailable(): boolean {
      return !!this.apiKey;
  }

  protected formatImproveContentPrompt(content: string, title: string): string {
      return IMPROVE_CONTENT_PROMPT
          .replace('{title}', title)
          .replace('{content}', content);
  }

  protected formatGenerateLinksPrompt(content: string, noteList: string[]): string {
      return GENERATE_LINKS_PROMPT
          .replace('{noteList}', noteList.join(', '))
          .replace('{content}', content);
  }
}
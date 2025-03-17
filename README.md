# Building the Modular Obsidian Vault Manager Plugin

This guide explains how to build and install the modular version of the Obsidian Vault Manager plugin.

## Project Structure

The plugin has been restructured into a modular architecture:

```
src/
  ├── main.ts              # Main plugin entry point
  ├── models/
  │   ├── interfaces.ts    # Shared interfaces
  │   ├── constants.ts     # Constants and model configurations
  │   └── types.ts         # Type definitions
  ├── services/
  │   ├── ai-service.ts    # AI service factory and base class
  │   ├── file-service.ts  # File tracking and processing service
  │   ├── utils.ts         # Utility functions
  │   └── providers/
  │       ├── openai.ts    # OpenAI implementation
  │       ├── gemini.ts    # Google Gemini implementation
  │       ├── claude.ts    # Anthropic Claude implementation
  │       └── deepseek.ts  # Deepseek AI implementation
  └── ui/
      └── settings-tab.ts  # Settings tab UI component
```

## Setup and Build

1. **Create the project directory structure**:

   ```bash
   mkdir -p obsidian-vault-manager/src/{models,services/providers,ui}
   cd obsidian-vault-manager
   ```

2. **Create the configuration files** in the root directory:

   - `package.json` - Dependencies and build scripts
   - `tsconfig.json` - TypeScript configuration
   - `esbuild.config.mjs` - Build configuration
   - `manifest.json` - Obsidian plugin manifest
   - `versions.json` - Version compatibility information

3. **Create the source files** according to the structure above.

4. **Install dependencies**:

   ```bash
   npm install
   ```

5. **Build the plugin**:

   ```bash
   npm run build
   ```

## Installation

1. **Create a plugin directory in your Obsidian vault**:

   ```bash
   mkdir -p /path/to/your/vault/.obsidian/plugins/vault-manager
   ```

2. **Copy the built files**:

   ```bash
   cp main.js manifest.json styles.css /path/to/your/vault/.obsidian/plugins/vault-manager/
   ```

3. **Enable the plugin in Obsidian**:
   - Open Obsidian
   - Go to Settings → Community plugins
   - Enable "Vault Manager"

## Development Workflow

For ongoing development:

1. Make changes to your TypeScript files in the `src` directory
2. Run `npm run dev` to start a development server that watches for changes
3. Obsidian will automatically reload the plugin when changes are detected (if you used a symbolic link for development)

## Advantages of the Modular Structure

The modular architecture provides several benefits:

1. **Easier maintenance**: Each module has a single responsibility
2. **Better extensibility**: Add new AI providers or features without modifying existing code
3. **Improved testability**: Each module can be tested independently
4. **Code organization**: Clean separation of concerns between UI, services, and models
5. **Future-proofing**: Simplifies adding new features or changing implementations

## Adding New AI Providers

To add a new AI provider:

1. Create a new file in `src/services/providers/`
2. Implement the `AIService` interface
3. Add the provider to the `LLMProvider` enum in `types.ts`
4. Update the model configurations in `constants.ts`
5. Add the provider to the `AIServiceFactory` in `ai-service.ts`
6. Update the settings UI in `settings-tab.ts`

## Important Notes

- The plugin now uses environment-specific AI SDKs that provide typings and proper error handling
- File tracking automatically skips already processed files to prevent unnecessary API usage
- Batch processing allows for concurrent operation with configurable batch sizes
- The settings UI dynamically shows only the settings relevant to the selected AI provider

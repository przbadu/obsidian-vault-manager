// General utility functions for the plugin

import { ProcessStats, VaultStats } from "../models/interfaces";
import { TFile } from "obsidian";

/**
 * Formats a number as a percentage
 */
export function formatPercentage(part: number, total: number): string {
    return ((part / Math.max(total, 1)) * 100).toFixed(1);
}

/**
 * Extracts YAML frontmatter from content
 */
export function extractFrontmatter(content: string): { frontmatter: Record<string, any>, contentWithoutYaml: string } {
    let frontmatter: Record<string, any> = {};
    let contentWithoutYaml = content;

    const frontmatterMatch = content.match(/^---\n(.+?)\n---\n/ms);
    if (frontmatterMatch) {
        try {
            // @ts-ignore
            const yamlContent = frontmatterMatch[1];
            // @ts-ignore
            frontmatter = require('js-yaml').load(yamlContent) || {};
            contentWithoutYaml = content.replace(/^---\n.+?\n---\n/ms, '');
        } catch (e) {
            console.error(`YAML parsing error: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    return { frontmatter, contentWithoutYaml };
}

/**
 * Generates a cleanup report content
 */
export function generateCleanupReport(stats: ProcessStats, processedCount: number, provider: string): string {
    return `# Vault Cleanup Report

- Files processed: ${stats.processed}
- Frontmatter updated: ${stats.updatedFrontmatter}
- Content improved: ${stats.improvedContent}
- Internal links generated: ${stats.generatedLinks}
- Files deleted: ${stats.deleted}
- Errors encountered: ${stats.errors.length}
- Files skipped (already processed): ${processedCount - stats.processed}
- Total files in tracking list: ${processedCount}
- AI Provider used: ${provider}

${stats.errors.length > 0 ? '## Errors\n\n' + stats.errors.map((e) => `- ${e.file || 'General'}: ${e.error}`).join('\n') : ''}

Report generated: ${new Date().toISOString()}
`;
}

/**
 * Generates an analysis report content
 */
export function generateAnalysisReport(stats: VaultStats, processedCount: number, minContentLength: number): string {
    // Calculate percentages
    const percentWithYaml = formatPercentage(stats.withYaml, stats.totalNotes);
    const percentWithoutYaml = formatPercentage(stats.withoutYaml, stats.totalNotes);
    const percentWithCallouts = formatPercentage(stats.withCallouts, stats.totalNotes);
    const percentEmptyNotes = formatPercentage(stats.emptyNotes, stats.totalNotes);
    const percentSmallNotes = formatPercentage(stats.smallNotes, stats.totalNotes);
    const percentAlreadyProcessed = formatPercentage(processedCount, stats.totalNotes);

    // Get top tags
    const sortedTags = Object.entries(stats.tags)
        .sort((a, b) => (b[1] as number) - (a[1] as number))
        .slice(0, 10)
        .map(([tag, count]) => `- ${tag}: ${count}`)
        .join('\n');

    // Get smallest non-empty notes
    const smallestNotes = stats.noteSizes
        .filter((note) => note.size > 0)
        .slice(0, 10)
        .map((note) => `- ${note.file} - ${note.size} chars`)
        .join('\n');

    // Create report content
    return `# Vault Analysis Report

## Overview
- Total notes: ${stats.totalNotes}
- Notes with YAML frontmatter: ${stats.withYaml} (${percentWithYaml}%)
- Notes without YAML frontmatter: ${stats.withoutYaml} (${percentWithoutYaml}%)
- Notes with callouts: ${stats.withCallouts} (${percentWithCallouts}%)
- Empty notes: ${stats.emptyNotes} (${percentEmptyNotes}%)
- Small notes (<${minContentLength} chars): ${stats.smallNotes} (${percentSmallNotes}%)
- Average note size: ${Math.round(stats.averageSize || 0)} characters
- Already processed notes: ${processedCount} (${percentAlreadyProcessed}%)

## Top 10 Tags
${sortedTags}

## 10 Smallest Non-Empty Notes
${smallestNotes}

Report generated: ${new Date().toISOString()}
`;
}

/**
 * Get all note titles for potential linking
 */
export function getAllNoteTitles(files: TFile[]): string[] {
    return files.map(file =>
        file.basename.replace(/[-_]/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ')
    );
}

/**
 * Check if content has meaningful substance
 */
export function hasMeaningfulContent(content: string, minLength: number): boolean {
    // Simple logic to determine if content is meaningful
    const strippedContent = content.trim();
    if (strippedContent.length === 0) return false;
    if (strippedContent.split(/\s+/).length < 20) return false; // Fewer than 20 words
    if (strippedContent.length < minLength) return false;
    return true;
}

/**
 * Check if the content needs improvement
 */
export function needsImprovement(content: string): boolean {
    // Logic to determine if content needs improvement
    const strippedContent = content.trim();
    if (strippedContent.split(/\s+/).length < 100) return true; // Fewer than 100 words
    if (!content.includes('##')) return true; // No section headers
    return false;
}

/**
 * Update frontmatter with standardized fields
 */
export function updateFrontmatter(frontmatter: Record<string, any>, title: string): Record<string, any> {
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

/**
 * Split content into chunks for processing large files
 */
export function splitContentForProcessing(content: string, maxChunkSize: number = 4000): string[] {
    // If content is small enough, just return it as a single chunk
    if (content.length <= maxChunkSize) {
        return [content];
    }

    // Split content by paragraphs
    const paragraphs = content.split(/\n\s*\n/);
    const chunks: string[] = [];
    let currentChunk = '';

    // Group paragraphs into chunks
    for (const paragraph of paragraphs) {
        // If adding this paragraph would exceed max size, start a new chunk
        if (currentChunk.length + paragraph.length > maxChunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk);
            currentChunk = paragraph;
        } else {
            // Either this is the first paragraph or there's room in the current chunk
            if (currentChunk.length > 0) {
                currentChunk += '\n\n';
            }
            currentChunk += paragraph;
        }
    }

    // Add the last chunk if there's anything left
    if (currentChunk.length > 0) {
        chunks.push(currentChunk);
    }

    return chunks;
}

/**
 * Checks if a file should be processed based on its extension
 */
export function isMarkdownFile(filename: string): boolean {
    return filename.endsWith('.md');
}

/**
 * Formats a date as a string
 */
export function formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
}
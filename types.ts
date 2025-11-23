export interface SimulationNode {
  id: string;
  name: string;
  type: 'root' | 'category' | 'major' | 'career' | 'outcome';
  description: string;
  shortDescription?: string; // Concise summary for tooltips (max 15-20 words)
  retrospective?: string; // ~100 word summary for the final node
  resources?: string[]; // List of URLs (videos, articles)
  coverImages?: string[]; // Pre-generated cover images for resources
  children: SimulationNode[];
  parentId?: string;
  // Metadata for AI generated content
  aiAnalysis?: string;
  groundingUrls?: string[]; // URLs from search grounding if available
  isExpanded?: boolean;
}

export interface TreeData {
  name: string;
  children?: TreeData[];
  attributes?: Record<string, any>;
}

export interface GeminiResponse {
  options: {
    name: string;
    description: string;
    shortDescription?: string;
    retrospective?: string;
    resources?: string[];
    coverImages?: string[];
    type: 'category' | 'major' | 'career' | 'outcome';
  }[];
  analysis?: string;
  groundingChunks?: any[];
}
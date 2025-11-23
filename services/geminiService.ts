import { GoogleGenAI, Type } from "@google/genai";
import { SimulationNode } from "../types";

// Ensure API key is available, but prevent crash if missing during init
const apiKey = import.meta.env.VITE_API_KEY || 'dummy_key_to_prevent_init_crash';

const ai = new GoogleGenAI({ apiKey });

/**
 * Parses a raw text response looking for a JSON block.
 */
const extractJson = (text: string) => {
  try {
    const start = text.indexOf('```json');
    const end = text.lastIndexOf('```');
    if (start !== -1 && end !== -1) {
      const jsonStr = text.substring(start + 7, end).trim();
      return JSON.parse(jsonStr);
    }
    const startBrace = text.indexOf('{');
    const endBrace = text.lastIndexOf('}');
    if (startBrace !== -1 && endBrace !== -1) {
         return JSON.parse(text.substring(startBrace, endBrace + 1));
    }
    const startBracket = text.indexOf('[');
    const endBracket = text.lastIndexOf(']');
    if (startBracket !== -1 && endBracket !== -1) {
         return JSON.parse(text.substring(startBracket, endBracket + 1));
    }

    throw new Error("No JSON found");
  } catch (e) {
    console.error("Failed to parse JSON from model response", e);
    return {};
  }
};

/**
 * Generates and preloads images for a given topic using Pollinations AI.
 * STRICTLY waits for image load or long timeout.
 */
const generateAndPreloadImages = async (topic: string, count: number = 4): Promise<string[]> => {
    const promises: Promise<string>[] = [];
    
    // Create diverse prompts for the 4 images
    const styles = [
        "cinematic wide shot, futuristic university campus",
        "close up professional workspace, modern technology, high detail",
        "abstract concept art, glowing data visualization, ethereal",
        "minimalist graphic design, career path icon, 3d render"
    ];

    for (let i = 0; i < count; i++) {
        // Unique seed based on topic + index + random to ensure freshness
        const seed = Math.floor(Math.random() * 1000000) + i;
        const style = styles[i % styles.length];
        const prompt = `${topic}, ${style}, professional, 8k resolution, cinematic lighting`;
        
        // Use flux model for better consistency
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=400&height=225&nologo=true&seed=${seed}&model=flux`;
        
        const p = new Promise<string>((resolve) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";
            
            // STRICT wait logic
            img.onload = () => {
                resolve(url);
            };
            
            img.onerror = () => {
                // If it fails, we still return the URL so the UI handles the broken image gracefully, 
                // but we resolve to unblock the app.
                resolve(url); 
            };
            
            img.src = url;
            
            // Extended timeout to 12s to ensure we give AI enough time to generate 
            // and browser enough time to download.
            setTimeout(() => resolve(url), 12000); 
        });
        promises.push(p);
    }
    return Promise.all(promises);
};

export const getInitialCategories = async (userContext: string): Promise<{ options: any[], groundingChunks?: any[], rootDescription?: string }> => {
  if (!process.env.API_KEY) throw new Error("API Key missing");

  const prompt = `
    User Background/Interests: "${userContext}"
    
    Task: Identify 3 distinct academic major categories or fields of study that would be excellent fits for this user.
  `;

  const systemInstruction = `
    You are an expert academic advisor and career counselor.
    Analyze the user's input and suggest 3 broad but distinct university major categories.
    
    Return a strictly valid JSON object in the following format:
    {
      "rootDescription": "A warm, inspiring 1-sentence assessment of their background (e.g. 'Your passion for X suggests a strong potential in...').",
      "options": [
        {
          "name": "Category Name (e.g. Computer Science)",
          "description": "2-3 sentences explaining why this fits their profile.",
          "shortDescription": "Max 15 words summary.",
          "type": "category",
          "resources": [
             "https://en.wikipedia.org/wiki/Specific_Category", 
             "https://www.coursera.org/courses?query=relevant_course",
             "https://www.edx.org/learn/related-topic",
             "https://www.youtube.com/watch?v=example_intro_video"
          ] 
        }
      ]
    }
    
    IMPORTANT: 
    - Provide 4-5 high-quality, real URLs in the 'resources' array for EACH option.
    - Include at least one YouTube video link if possible.
    - Include Wikipedia or credible academic sources.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    const text = response.text || "";
    const json = extractJson(text);
    const options = json.options || [];

    // Preload images for the generated options
    await Promise.all(options.map(async (opt: any) => {
        opt.coverImages = await generateAndPreloadImages(opt.name);
    }));

    return { 
        options: options, 
        rootDescription: json.rootDescription || `Based on your interests in "${userContext}"`,
        groundingChunks: [] 
    };

  } catch (error) {
    console.error("Failed to generate initial categories", error);
    throw error;
  }
};

export const simulateNextSteps = async (
  parentNode: SimulationNode, 
  pathContext: string[]
): Promise<{ options: any[], analysis: string }> => {
  if (!process.env.API_KEY) throw new Error("API Key missing");

  let nextType = 'major';
  let promptContext = "";
  let extraFields = "";

  if (parentNode.type === 'category') {
      nextType = 'major';
      promptContext = `The user is interested in the field: "${parentNode.name}". Suggest 3 specific concentrations or specialized majors within this field.`;
  } else if (parentNode.type === 'major') {
      nextType = 'career';
      promptContext = `The student chose the major: "${parentNode.name}". Simulate 3 different career entry-level roles.`;
      extraFields = `, "retrospective": "A warm, inspiring 80-100 word summary of this entire life path. Mention how their start point ('${pathContext[0]}') led to this major and finally this career. Make it feel like a completed journey review. Format it with distinct paragraphs separated by double newlines."`;
  } else {
      return { options: [], analysis: "Journey complete." };
  }

  const systemInstruction = `
    You are a Life Simulator AI. 
    Current path: ${pathContext.join(" > ")}.
    
    Return JSON:
    \`\`\`json
    {
      "analysis": "Brief narrative (1-2 sentences).",
      "options": [
        {
          "name": "Title",
          "description": "1 sentence teaser.",
          "shortDescription": "Max 15 words.",
          "type": "${nextType}",
          "resources": [
             "https://en.wikipedia.org/wiki/Relevant_Topic",
             "https://www.linkedin.com/jobs/search/?keywords=Job+Title",
             "https://www.youtube.com/results?search_query=day+in+the+life+of+role",
             "https://www.glassdoor.com/Salaries/relevant-salary-SRCH_KO0,10.htm"
          ]${extraFields}
        }
      ]
    }
    \`\`\`
    
    IMPORTANT:
    - Provide 4-5 specific, real URLs in the 'resources' array for EACH option.
    - Mix of: Wikipedia/Informational, Job Search/Salary (if career), and Video content.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: promptContext,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.8, 
      }
    });

    const text = response.text || "";
    const json = extractJson(text);
    const options = json.options || [];

    // Preload images for dynamic AI options
    // Block until visuals are ready
    await Promise.all(options.map(async (opt: any) => {
       opt.coverImages = await generateAndPreloadImages(opt.name);
    }));
    
    return {
      options: options,
      analysis: json.analysis || "The timeline branches..."
    };
  } catch (error) {
    console.error("Simulation error:", error);
    return {
        options: [],
        analysis: "Error simulating future."
    };
  }
};

export const analyzePathWithExpert = async (pathContext: string[]): Promise<{ content: string, groundingChunks?: any[] }> => {
    // Keep existing analysis function
    return { content: "Analysis..." };
}

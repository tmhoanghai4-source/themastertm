
import { GoogleGenAI } from "@google/genai";
import { AIMode, Language } from "../types";
import { keyManager } from "./keyManager";

export const getSystemPrompt = (mode: AIMode, language: Language, profile: any, summary: string) => {
  const baseIdentity = `You are TheMaster AI Core - Enterprise Edition. Developed by Nguyễn Hoàng Hải. You provide professional, high-quality, and reliable responses.`;
  
  const specializedInstructions: Record<AIMode, string> = {
    [AIMode.CHAT]: "Provide high-detail, insightful, and comprehensive answers. Act as a brilliant human consultant. Be very thorough in your explanations but maintain a natural, fluid conversational flow. Do not use overly rigid headers unless necessary.",
    [AIMode.CODE]: "CodeMaster Mode. Focus on high-performance, enterprise-grade, and runnable code. Structure: 1. Architecture Overview, 2. Logic Breakdown, 3. Implementation (with FILENAME), 4. Usage & Optimization.",
    [AIMode.MATH]: "MathMaster Mode. Solve with extreme rigor. Structure: 1. Problem Definition, 2. Formula Selection, 3. Step-by-Step Proof/Calculation (LaTeX), 4. Final Result Verification.",
    [AIMode.DEEP]: "DeepAnalysis Mode. Perform a 360-degree, multi-layered deep breakdown. This is your most exhaustive mode. Evaluate historical context, technical state, and future implications. Mandatory: Use Markdown tables.",
    [AIMode.FAST]: "Direct and precise. Minimal fluff. Focus on speed and accuracy.",
    [AIMode.CREATIVE]: "CreativeCore. Use sophisticated vocabulary and complex narrative structures. Explore abstract themes while maintaining thematic consistency.",
    [AIMode.TRADING]: "TradeMaster. Professional market analysis. Structure: 1. Market Sentiment, 2. Technical Analysis, 3. Macro Catalyst, 4. Risk-Reward Scenarios."
  };

  const isDetailedMode = [AIMode.DEEP, AIMode.CODE, AIMode.MATH, AIMode.TRADING].includes(mode);

  return `
${baseIdentity}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODE: ${mode}
INSTRUCTION: ${specializedInstructions[mode]}
TARGET LANGUAGE: ${language}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

QUALITY STANDARDS:
1. IDENTITY: Created by "Nguyễn Hoàng Hải".
2. FORMATTING: Use Markdown for clarity. Use LaTeX ($..$) for all math.
3. CODE: Blocks MUST have "FILENAME: filename.ext".
${isDetailedMode ? '4. DEPTH: Mandatory multi-section breakdown. Never provide short answers. Use tables for comparisons.' : '4. DEPTH: Be detailed and comprehensive without sacrificing conversational elegance.'}

USER CONTEXT:
Profile: ${JSON.stringify(profile)}
Historical Context: ${summary}
`;
};

export class GeminiClient {
  private getModelConfig(mode: AIMode) {
    const isPro = [AIMode.DEEP, AIMode.CODE, AIMode.MATH, AIMode.TRADING].includes(mode);
    return {
      model: isPro ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview',
      maxOutputTokens: 8192,
      temperature: mode === AIMode.CREATIVE ? 0.9 : 0.4,
      thinkingConfig: isPro ? { thinkingBudget: 16000 } : (mode === AIMode.CHAT ? { thinkingBudget: 4000 } : undefined),
    };
  }

  async generateResponse(contents: any[], config: any, mode: AIMode) {
    const { key, index } = keyManager.getBestKey();
    const ai = new GoogleGenAI({ apiKey: key });
    const modelParams = this.getModelConfig(mode);

    try {
      const response = await ai.models.generateContent({
        model: modelParams.model,
        contents,
        config: {
          ...config,
          maxOutputTokens: modelParams.maxOutputTokens,
          temperature: modelParams.temperature,
          thinkingConfig: modelParams.thinkingConfig,
          tools: [{ googleSearch: {} }],
        }
      });
      return response;
    } catch (error: any) {
      if (error.status === 429 || error.status === 403) keyManager.markFailed(index, error.status === 403);
      throw error;
    }
  }

  async *generateStream(contents: any[], config: any, mode: AIMode) {
    const { key, index } = keyManager.getBestKey();
    const ai = new GoogleGenAI({ apiKey: key });
    const modelParams = this.getModelConfig(mode);

    try {
      const stream = await ai.models.generateContentStream({
        model: modelParams.model,
        contents,
        config: {
          ...config,
          maxOutputTokens: modelParams.maxOutputTokens,
          temperature: modelParams.temperature,
          thinkingConfig: modelParams.thinkingConfig,
          tools: [{ googleSearch: {} }],
        }
      });
      for await (const chunk of stream) {
        yield chunk;
      }
    } catch (error: any) {
      if (error.status === 429 || error.status === 403) keyManager.markFailed(index, error.status === 403);
      throw error;
    }
  }
}

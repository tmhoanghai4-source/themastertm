
import { ShadowBrain } from "./lib/shadowBrain";
import { GeminiClient, getSystemPrompt } from "./lib/geminiClient";
import { AIMode, Language, Message, Attachment, GroundingSource } from "./types";
import { GenerateContentResponse } from "@google/genai";

const brain = new ShadowBrain();
const client = new GeminiClient();

export async function* sendMessageStream(
  message: string,
  history: Message[],
  mode: AIMode,
  language: Language,
  attachments: Attachment[] = []
) {
  brain.addMessage("user", message);
  const context = brain.getContext();

  const systemInstruction = getSystemPrompt(mode, language, context.profile, context.summary);

  const userParts: any[] = [{ text: message }];
  attachments.forEach(att => {
    if (att.type === 'image') {
      userParts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
    } else {
      userParts[0].text += `\n\n[File Attachment: ${att.name}]`;
    }
  });

  const contents = context.recent.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }]
  }));

  contents.push({
    role: 'user',
    parts: userParts
  });

  let fullAssistantResponse = "";
  try {
    // Truyền thêm 'mode' để client cấu hình Thinking Budget
    const stream = client.generateStream(contents, { systemInstruction }, mode);

    for await (const chunk of stream) {
      const c = chunk as GenerateContentResponse;
      const textChunk = c.text || "";
      fullAssistantResponse += textChunk;

      let sources: GroundingSource[] = [];
      const chunks = c.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        sources = chunks.filter(ch => ch.web).map(ch => ({ 
          title: ch.web?.title || 'Source', 
          uri: ch.web?.uri || '' 
        }));
      }

      yield { text: textChunk, sources };
    }

    brain.addMessage("assistant", fullAssistantResponse);

  } catch (error: any) {
    console.error("TheMaster Core Error:", error);
    yield { text: "System overload. Switching Core Node...", sources: [] };
  }
}

export async function translateMessage(content: string, targetLanguage: Language): Promise<string> {
  const systemInstruction = "TheMaster Translation Core. Precise. Professional.";
  const contents = [{
    role: 'user',
    parts: [{ text: `Translate following content to ${targetLanguage}. Maintain technical formatting:\n\n${content}` }]
  }];

  try {
    const response = await client.generateResponse(contents, { systemInstruction }, AIMode.FAST);
    return response.text || content;
  } catch {
    return content;
  }
}

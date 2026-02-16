
type Role = "user" | "assistant";

interface MemoryItem {
  role: Role;
  content: string;
  timestamp: number;
  tokens: number;
}

interface TopicScore {
  [topic: string]: number;
}

interface UserProfile {
  preferredLanguage?: string;
  tone?: "short" | "technical" | "detailed";
  frequentTopics: TopicScore;
  lastActive: number;
}

interface BrainState {
  shortTerm: MemoryItem[];
  longTermSummary: string;
  profile: UserProfile;
}

const MAX_SHORT_TERM = 8;
const MAX_TOKEN_WINDOW = 1200;

/**
 * SHADOW BRAIN ADVANCED v2
 * Provides local memory management, auto-summarization, and user preference learning.
 */
export class ShadowBrain {
  private state: BrainState;

  constructor() {
    this.state = {
      shortTerm: [],
      longTermSummary: "",
      profile: {
        frequentTopics: {},
        lastActive: Date.now(),
      },
    };
  }

  /* ================================
     PUBLIC API
  ================================= */

  addMessage(role: Role, content: string) {
    const tokens = this.estimateTokens(content);

    const item: MemoryItem = {
      role,
      content,
      timestamp: Date.now(),
      tokens,
    };

    this.state.shortTerm.push(item);
    this.learnFromContent(content);
    this.trimMemory();
  }

  getContext() {
    return {
      summary: this.state.longTermSummary,
      recent: this.state.shortTerm.map(m => ({
        role: m.role,
        content: this.compress(m.content),
      })),
      profile: this.state.profile,
    };
  }

  /* ================================
     MEMORY CONTROL
  ================================= */

  private trimMemory() {
    let totalTokens = this.state.shortTerm.reduce(
      (acc, m) => acc + m.tokens,
      0
    );

    if (totalTokens > MAX_TOKEN_WINDOW || this.state.shortTerm.length > MAX_SHORT_TERM) {
      this.summarizeOldestHalf();
    }
  }

  private summarizeOldestHalf() {
    const half = Math.floor(this.state.shortTerm.length / 2);
    const toSummarize = this.state.shortTerm.slice(0, half);

    const combined = toSummarize
      .map(m => `${m.role}: ${m.content}`)
      .join(" ");

    const compressed = this.fastLocalSummary(combined);

    this.state.longTermSummary += (this.state.longTermSummary ? "\n" : "") + compressed;
    this.state.shortTerm = this.state.shortTerm.slice(half);
  }

  /* ================================
     LEARNING ENGINE
  ================================= */

  private learnFromContent(content: string) {
    const lower = content.toLowerCase();

    // Language detection (Simplified)
    if (/[àáạảãâầấậẩẫăằắặẳẵ]/i.test(content)) {
      this.state.profile.preferredLanguage = "vi";
    }

    // Tone detection
    if (content.length < 50) {
      this.state.profile.tone = "short";
    } else if (content.length > 300) {
      this.state.profile.tone = "detailed";
    }

    // Topic detection
    const topicKeywords: Record<string, string[]> = {
      trading: ["trade", "forex", "crypto", "stock", "giao dịch", "nến"],
      coding: ["code", "api", "backend", "typescript", "lập trình", "web"],
      ai: ["ai", "model", "prompt", "token", "trí tuệ nhân tạo"],
    };

    for (const topic in topicKeywords) {
      for (const word of topicKeywords[topic]) {
        if (lower.includes(word)) {
          this.incrementTopic(topic);
          break;
        }
      }
    }

    this.state.profile.lastActive = Date.now();
  }

  private incrementTopic(topic: string) {
    if (!this.state.profile.frequentTopics[topic]) {
      this.state.profile.frequentTopics[topic] = 0;
    }
    this.state.profile.frequentTopics[topic] += 1;
  }

  /* ================================
     LIGHTWEIGHT SUMMARY (LOCAL)
  ================================= */

  private fastLocalSummary(text: string): string {
    const sentences = text.split(/[.?!]/);
    const important = sentences
      .filter(s => s.trim().length > 20)
      .slice(0, 3)
      .join(". ");
    return important.slice(0, 500);
  }

  private compress(text: string): string {
    if (text.length > 500) {
      return text.slice(0, 500) + "...";
    }
    return text;
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}

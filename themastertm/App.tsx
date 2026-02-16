
import React, { useState, useRef, useEffect } from 'react';
import { AIMode, Language, Message, Attachment, GroundingSource } from './types';
import { UI_TRANSLATIONS } from './constants';
import { sendMessageStream, translateMessage } from './geminiService';
import MarkdownRenderer from './components/MarkdownRenderer';
import { keyManager } from './lib/keyManager';
import ProEasterEgg from './components/ProEasterEgg';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<AIMode>(AIMode.CHAT);
  const [language, setLanguage] = useState<Language>(Language.VIETNAMESE); 
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [healthStatus, setHealthStatus] = useState(keyManager.getHealth());
  
  const [isIntroActive, setIsIntroActive] = useState(true);
  const [introText, setIntroText] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const t = UI_TRANSLATIONS[language];

  useEffect(() => {
    const fullText = "TheMaster";
    let i = 0;
    const interval = setInterval(() => {
      setIntroText(fullText.slice(0, i + 1));
      i++;
      if (i >= fullText.length) {
        clearInterval(interval);
        setTimeout(() => setIsIntroActive(false), 800);
      }
    }, 80);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setHealthStatus(keyManager.getHealth());
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const handleLanguageChange = async (newLang: Language) => {
    setLanguage(newLang);
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant' && !isThinking) {
      setIsThinking(true);
      try {
        const translatedContent = await translateMessage(lastMessage.content, newLang);
        setMessages(prev => prev.map(m => 
          m.id === lastMessage.id ? { ...m, content: translatedContent } : m
        ));
      } catch (err) {
        console.error("Trans error");
      } finally {
        setIsThinking(false);
      }
    }
  };

  const handleSend = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isThinking) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setAttachments([]);
    setIsThinking(true);

    let assistantContent = '';
    let currentSources: GroundingSource[] = [];
    const assistantId = (Date.now() + 1).toString();

    try {
      const stream = sendMessageStream(trimmedInput, messages, mode, language, attachments);
      
      setMessages(prev => [...prev, {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now()
      }]);

      for await (const chunk of stream) {
        assistantContent += chunk.text;
        if (chunk.sources && chunk.sources.length > 0) {
          currentSources = [...currentSources, ...chunk.sources];
          currentSources = Array.from(new Map(currentSources.map(item => [item.uri, item])).values());
        }

        setMessages(prev => prev.map(m => 
          m.id === assistantId ? { ...m, content: assistantContent, groundingSources: currentSources } : m
        ));
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => prev.map(m => 
        m.id === assistantId ? { ...m, content: "⚠️ Core connection failed. All nodes exhausted." } : m
      ));
    } finally {
      setIsThinking(false);
      setHealthStatus(keyManager.getHealth());
    }
  };

  const handleTrollTrigger = () => {
    const trollMessage: Message = {
      id: `troll-${Date.now()}`,
      role: 'assistant',
      content: "lol you so greedy 😭",
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, trollMessage]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      const newAttachment: Attachment = {
        name: file.name,
        type: file.type.startsWith('image/') ? 'image' : 'file',
        mimeType: file.type,
        data: base64
      };
      setAttachments(prev => [...prev, newAttachment]);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (isIntroActive) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0a] flex flex-col items-center justify-center">
        <div className="relative w-28 h-28 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-[2.5rem] flex items-center justify-center text-4xl font-black text-white shadow-[0_0_60px_rgba(37,99,235,0.4)] animate-pulse">
          TM
        </div>
        <div className="mt-8 text-3xl font-black tracking-tighter text-white font-mono uppercase">
          {introText}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-neutral-200 overflow-hidden font-sans">
      <aside className={`
        fixed lg:static z-40 h-full bg-[#0d0d0d] border-r border-neutral-800/50 transition-all duration-500
        ${isSidebarOpen ? 'w-72 opacity-100' : 'w-0 opacity-0 -translate-x-full lg:translate-x-0 lg:w-0 overflow-hidden'}
      `}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-black text-white shadow-lg">TM</div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">TheMaster</h1>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-neutral-800 rounded-lg transition-colors">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>

          <button 
            onClick={() => { if(!isThinking) { setMessages([]); setAttachments([]); } }}
            disabled={isThinking}
            className="flex items-center gap-3 w-full p-4 mb-8 bg-neutral-800/30 hover:bg-neutral-800/60 border border-neutral-700/20 rounded-2xl text-sm font-semibold transition-all group shadow-sm disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            {t.newChat}
          </button>

          <div className="flex-1 overflow-y-auto no-scrollbar space-y-6">
            <div>
              <p className="px-2 mb-3 text-[10px] uppercase tracking-[0.2em] text-neutral-600 font-black">History</p>
              {messages.length > 0 ? (
                <div className="px-4 py-3 text-sm text-neutral-300 border-l-4 border-blue-600 bg-blue-600/5 rounded-r-2xl font-medium truncate">
                  {messages[messages.length - 1].content.slice(0, 40)}...
                </div>
              ) : (
                <div className="px-4 py-3 text-xs text-neutral-700 italic font-medium uppercase tracking-widest opacity-40">Ready</div>
              )}
            </div>
            
            <div className="mt-8 px-2">
              <p className="mb-4 text-[10px] uppercase tracking-[0.2em] text-neutral-600 font-black">Core Health</p>
              <div className="p-4 bg-neutral-900/60 rounded-2xl border border-neutral-800/60">
                 <div className="flex items-center justify-between mb-2">
                   <span className="text-[10px] font-bold text-neutral-500 uppercase">Nodes</span>
                   <span className="text-[10px] font-mono text-white">{healthStatus.active}/{healthStatus.total}</span>
                 </div>
                 <div className="flex items-center gap-2">
                   <div className={`w-2 h-2 rounded-full ${healthStatus.status === 'healthy' ? 'bg-emerald-500' : healthStatus.status === 'degraded' ? 'bg-yellow-500' : 'bg-red-500'} shadow-[0_0_8px_rgba(16,185,129,0.4)] animate-pulse`} />
                   <span className={`text-[10px] font-black uppercase tracking-widest ${healthStatus.status === 'healthy' ? 'text-emerald-500' : healthStatus.status === 'degraded' ? 'text-yellow-500' : 'text-red-500'}`}>
                     {healthStatus.status.toUpperCase()}
                   </span>
                 </div>
              </div>
            </div>
          </div>

          <div className="mt-auto pt-6 border-t border-neutral-800/40">
            <div className="flex items-center gap-4 p-3 rounded-2xl hover:bg-neutral-800/30 transition-all cursor-default group">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-xs font-black text-white shadow-xl group-hover:scale-110 transition-transform">TM</div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-bold truncate text-neutral-100">Detailed Core</p>
                <p className="text-[11px] text-neutral-500 truncate font-medium uppercase tracking-widest">MASTER-2.0-V2.D</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative min-w-0 bg-[#0a0a0a]">
        {!isSidebarOpen && (
          <button 
            onClick={() => setIsSidebarOpen(true)} 
            className="absolute top-6 left-6 z-30 p-2.5 hover:bg-neutral-800/60 rounded-xl transition-all"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          </button>
        )}

        <header className="flex items-center justify-center p-4 lg:p-6 border-b border-neutral-800/40 bg-[#0a0a0a]/80 backdrop-blur-2xl">
          <div className="flex bg-neutral-900/60 rounded-full p-1 border border-neutral-800/60 shadow-inner overflow-x-auto no-scrollbar max-w-full">
            {(Object.values(AIMode)).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-4 py-1.5 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
                  mode === m 
                    ? 'bg-neutral-700 text-white shadow-xl' 
                    : 'text-neutral-500 hover:text-neutral-300'
                }`}
              >
                {t.modes[m]}
              </button>
            ))}
          </div>
          <select 
            value={language} 
            onChange={(e) => handleLanguageChange(e.target.value as Language)}
            className="hidden sm:block ml-6 bg-transparent text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-none focus:ring-0 focus:outline-none cursor-pointer"
          >
            {Object.values(Language).map(l => (
              <option key={l} value={l} className="bg-neutral-900">{l}</option>
            ))}
          </select>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 lg:p-10 space-y-12 scroll-smooth no-scrollbar">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-1000 opacity-60">
              <div className="relative group">
                <div className="absolute -inset-2 bg-gradient-to-r from-blue-600 to-emerald-600 rounded-[2.5rem] blur-2xl opacity-20 group-hover:opacity-40 transition duration-1000"></div>
                <div className="relative w-24 h-24 rounded-[2.5rem] bg-[#0d0d0d] border border-neutral-800 flex items-center justify-center shadow-2xl">
                  <div className="w-10 h-10 rounded-full bg-blue-500 animate-pulse font-black text-white flex items-center justify-center text-[10px]">TM</div>
                </div>
              </div>
              <div className="space-y-4">
                <h2 className="text-4xl font-black tracking-tight text-white uppercase">THEMASTER</h2>
                <p className="text-neutral-500 text-lg font-medium leading-relaxed tracking-wide uppercase text-[10px] tracking-[0.4em]">
                  DETAILED CORE ENGINE ENABLED
                </p>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-4 lg:gap-8 ${m.role === 'user' ? 'justify-end' : ''} animate-in fade-in slide-in-from-bottom-4 duration-500`}>
              {m.role === 'assistant' && (
                <div className="w-11 h-11 rounded-2xl bg-[#0d0d0d] border border-neutral-800 flex-shrink-0 flex items-center justify-center text-xs font-black overflow-hidden shadow-2xl self-start mt-1">
                   <div className="w-full h-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px]">TM</div>
                </div>
              )}
              <div className={`max-w-[90%] lg:max-w-[80%] space-y-4`}>
                <div className={`p-6 rounded-[2rem] shadow-2xl leading-relaxed text-[15px] ${
                  m.role === 'user' 
                    ? 'bg-neutral-800/80 text-white border border-neutral-700/40 rounded-tr-none ml-auto' 
                    : 'bg-neutral-900/40 text-neutral-300 border border-neutral-800/40 rounded-tl-none'
                }`}>
                  <MarkdownRenderer content={m.content} />
                  
                  {m.role === 'assistant' && m.groundingSources && m.groundingSources.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-neutral-800/60 flex flex-wrap gap-2">
                      {m.groundingSources.map((source, sIdx) => (
                        <a 
                          key={sIdx}
                          href={source.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-neutral-800/50 border border-neutral-700/30 text-[10px] text-blue-400 hover:text-blue-300 transition-all flex items-center gap-2 group"
                        >
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                          <span className="truncate max-w-[120px] font-bold">{source.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-4 lg:gap-8 items-center animate-in fade-in duration-300">
              <div className="w-11 h-11 rounded-2xl bg-[#0d0d0d] border border-neutral-800 flex items-center justify-center shadow-2xl">
                <div className="w-5 h-5 rounded-full border-2 border-t-blue-500 border-neutral-700 animate-spin"></div>
              </div>
              <p className="text-xs text-neutral-600 font-black uppercase tracking-[0.2em] animate-pulse">
                {mode === AIMode.DEEP ? "Analyzing Deeply..." : "Processing Detail..."}
              </p>
            </div>
          )}
        </div>

        <div className="p-6 lg:p-12">
          <div className="max-w-4xl mx-auto relative">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-3 mb-4 px-4">
                {attachments.map((att, idx) => (
                  <div key={idx} className="flex items-center gap-4 px-4 py-2 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-xl text-[12px] text-neutral-300">
                    <span className="truncate max-w-[150px] font-bold">{att.name}</span>
                    <button onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))} className="text-neutral-600 hover:text-red-500 transition-colors">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className={`
              flex items-end gap-2 px-4 py-2 bg-transparent border-none transition-all duration-300
              ${isThinking ? 'opacity-50 pointer-events-none' : ''}
            `}>
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isThinking}
                className="p-3 hover:bg-neutral-800/50 rounded-full text-neutral-500 hover:text-blue-400 transition-all focus:outline-none focus:ring-0"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
              </button>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />

              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={t.placeholder}
                disabled={isThinking}
                className="flex-1 bg-transparent border-none outline-none focus:outline-none focus:ring-0 focus:border-none text-[16px] resize-none py-3 max-h-60 min-h-[44px] text-neutral-100 placeholder-neutral-700/40 font-medium appearance-none shadow-none ring-0 focus:ring-offset-0"
                rows={1}
              />

              <button
                onClick={handleSend}
                disabled={!input.trim() || isThinking}
                className={`
                  p-3 rounded-full transition-all focus:outline-none focus:ring-0
                  ${!input.trim() || isThinking 
                    ? 'text-neutral-800 bg-transparent opacity-10' 
                    : 'text-white bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-600/20'
                  }
                `}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </button>
            </div>
          </div>
        </div>
      </main>
      
      <ProEasterEgg onTrollComplete={handleTrollTrigger} />
    </div>
  );
};

export default App;

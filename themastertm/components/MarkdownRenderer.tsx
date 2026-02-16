
import React, { useState, useEffect } from 'react';

declare global {
  interface Window {
    katex: any;
    loadPyodide: any;
  }
}

interface MarkdownRendererProps {
  content: string;
}

const EXT_MAP: Record<string, string> = {
  python: "py", py: "py", typescript: "ts", ts: "ts",
  javascript: "js", js: "js", html: "html", css: "css",
  rust: "rs", go: "go", java: "java", cpp: "cpp", c: "c",
  sh: "sh", bash: "sh", sql: "sql"
};

const autoGenerateFileName = (language: string, code: string): string => {
  const lang = language.toLowerCase();
  const ext = EXT_MAP[lang] || "txt";
  
  // Advanced detection: find class or function name
  const structuralMatch = code.match(/(?:def|function|class|func|int|void)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
  if (structuralMatch && structuralMatch[1] && !['main', 'int', 'void'].includes(structuralMatch[1])) {
    return `${structuralMatch[1].replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}.${ext}`;
  }
  
  if (code.toLowerCase().includes("hello world")) return `hello_world.${ext}`;
  if (lang === 'python' || lang === 'py') return `main.py`;
  if (lang === 'cpp' || lang === 'c') return `main.cpp`;
  return `main.${ext}`;
};

const MathRenderer: React.FC<{ math: string; block?: boolean }> = ({ math, block }) => {
  const [html, setHtml] = useState<string>('');
  useEffect(() => {
    if (window.katex) {
      try {
        const rendered = window.katex.renderToString(math, { displayMode: !!block, throwOnError: false });
        setHtml(rendered);
      } catch (e) { setHtml(math); }
    }
  }, [math, block]);
  return <span dangerouslySetInnerHTML={{ __html: html }} className={block ? "block w-full text-center" : "inline-block"} />;
};

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const renderContent = () => {
    // Identifies code blocks and math blocks
    const parts = content.split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$.*?\$)/g);
    
    return parts.map((part, index) => {
      if (part.startsWith('```')) {
        const blockMatch = part.match(/```(\w+)?\s*(.*)?\n([\s\S]*?)```/);
        if (blockMatch) {
          const lang = blockMatch[1] || 'text';
          const headerName = blockMatch[2]?.trim() || '';
          const codeBody = blockMatch[3].trim();
          
          // Filename priority logic
          let metaFilename = '';
          const precedingText = index > 0 ? parts[index - 1] : '';
          const prefixMatch = precedingText.match(/FILENAME:\s*([^\s\n]+)/);
          if (prefixMatch) metaFilename = prefixMatch[1];
          
          const resolvedName = metaFilename || headerName || autoGenerateFileName(lang, codeBody);
          return <CodeBlock key={index} code={codeBody} language={lang} filename={resolvedName} />;
        }
      }
      
      if (part.startsWith('$$') && part.endsWith('$$')) {
        return <div key={index} className="my-6 p-6 bg-neutral-900/20 rounded-3xl border border-neutral-800/40 overflow-x-auto shadow-inner"><MathRenderer math={part.slice(2, -2).trim()} block /></div>;
      }
      
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return <MathRenderer key={index} math={part.slice(1, -1).trim()} />;
      }
      
      // Clean display text (remove metadata like FILENAME: which is handled in UI)
      let displayMsg = part.replace(/FILENAME:\s*[^\s\n]+/g, '').trim();
      if (!displayMsg && part.includes('FILENAME:')) return null;
      
      const formattedHtml = displayMsg
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-white">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em class="italic text-neutral-400">$1</em>')
        .replace(/^\s*[-*]\s+(.*)/gm, '<li class="ml-5 list-disc text-neutral-300 my-1">$1</li>')
        .split('\n').join('<br />');
        
      return <div key={index} dangerouslySetInnerHTML={{ __html: formattedHtml }} className="leading-relaxed block empty:hidden text-neutral-400" />;
    });
  };
  return <div className="space-y-4">{renderContent()}</div>;
};

// Singleton to avoid re-loading Pyodide multiple times
let pyodideInstance: any = null;

const CodeBlock: React.FC<{ code: string; language: string; filename: string }> = ({ code, language, filename }) => {
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const runCode = async () => {
    setIsRunning(true);
    setOutput('');
    setError('');
    const lang = language.toLowerCase();

    try {
      if (lang === 'python' || lang === 'py') {
        if (!pyodideInstance) {
          setOutput('Initializing Master Python VM...');
          pyodideInstance = await window.loadPyodide();
        }
        setOutput('Executing code...');
        pyodideInstance.runPython(`
import sys
import io
sys.stdout = io.StringIO()
        `);
        await pyodideInstance.runPythonAsync(code);
        const result = pyodideInstance.runPython("sys.stdout.getvalue()");
        setOutput(result || '(Code executed successfully with no stdout)');
      } else if (lang === 'javascript' || lang === 'js') {
        const logs: string[] = [];
        const originalLog = console.log;
        console.log = (...args) => logs.push(args.map(a => String(a)).join(' '));
        try {
          // Use safe eval context or Function constructor
          new Function(code)();
          setOutput(logs.join('\n') || '(Code executed successfully)');
        } finally {
          console.log = originalLog;
        }
      } else if (lang === 'cpp' || lang === 'c') {
        setError('C++ requires a secure sandbox environment. [Master Cloud Sandbox Connection pending]');
      } else {
        setError(`TheMaster currently only supports local execution for Python and JavaScript. Output for ${language} is restricted.`);
      }
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred during execution.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="my-8 rounded-2xl overflow-hidden border border-neutral-800/60 bg-[#0d0d0d] shadow-2xl group transition-all hover:border-neutral-700/60">
      {/* IDE Style Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-neutral-900/80 border-b border-neutral-800/60">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
             <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
             <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
             <div className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
          </div>
          <div className="h-4 w-[1px] bg-neutral-800 mx-1" />
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
            <span className="text-[11px] font-bold tracking-tight text-neutral-400 font-mono">{filename}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {(['python', 'py', 'javascript', 'js'].includes(language.toLowerCase())) && (
            <button 
              onClick={runCode}
              disabled={isRunning}
              className="group/btn flex items-center gap-2 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-500 hover:text-emerald-400 transition-all bg-emerald-500/5 hover:bg-emerald-500/10 rounded-lg border border-emerald-500/20"
            >
              {isRunning ? (
                <div className="w-2 h-2 rounded-full border border-emerald-500 border-t-transparent animate-spin" />
              ) : (
                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              )}
              {isRunning ? 'Running' : 'Run'}
            </button>
          )}
          
          <button 
            onClick={copyCode}
            className="text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-white transition-colors"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      
      {/* Code Area */}
      <div className="p-6 overflow-x-auto no-scrollbar bg-[#0a0a0a]">
        <pre className="text-[13.5px] font-mono text-neutral-300 leading-relaxed selection:bg-blue-500/30">
          <code>{code}</code>
        </pre>
      </div>

      {/* Terminal Output Console */}
      {(output || error) && (
        <div className="p-5 bg-black border-t border-neutral-800/80 font-mono text-xs">
          <div className="flex items-center justify-between mb-3 text-neutral-600 font-black uppercase tracking-widest text-[9px]">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${error ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
              Terminal Console
            </div>
            <button onClick={() => { setOutput(''); setError(''); }} className="hover:text-neutral-400">Clear</button>
          </div>
          <div className="relative group/term">
            {error ? (
              <div className="text-red-400/90 whitespace-pre-wrap leading-relaxed animate-in fade-in slide-in-from-left-2">
                <span className="text-red-500/50 mr-2">➜</span>{error}
              </div>
            ) : (
              <div className="text-emerald-400/90 whitespace-pre-wrap leading-relaxed animate-in fade-in slide-in-from-left-2">
                <span className="text-emerald-500/50 mr-2">➜</span>{output}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MarkdownRenderer;

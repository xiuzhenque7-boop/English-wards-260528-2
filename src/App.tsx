import React, { useState, useEffect } from 'react';
import { Word, DictationMode, DictationSession, DictationHistory } from './types';
import WordList from './components/WordList';
import DictationSessionView from './components/DictationSessionView';
import { BookOpen, Award, Flame, AlertOctagon, HelpCircle, GraduationCap, ChevronRight, Play, RotateCcw, ShieldCheck } from 'lucide-react';

const DEFAULT_WORDS: Word[] = [
  {
    id: 'w1',
    word: 'evanescent',
    phonetic: '/ˌevəˈnes(ə)nt/',
    translation: 'adj. 迅速消失的；短暂的；像雾一般消逝的',
    sentenceEn: 'The beauty of the sunset was evanescent, fading into the dark blue of the evening in mere minutes.',
    sentenceZh: '日落的美丽是转瞬即逝的，在几分钟之内便隐入了傍晚的深蓝之中。',
    status: 'learning',
    createdAt: new Date().toISOString(),
    wrongCount: 3,
    correctCount: 2,
    lastTestedAt: new Date().toISOString(),
  },
  {
    id: 'w2',
    word: 'loquacious',
    phonetic: '/loʊˈkweɪ.ʃəs/',
    translation: 'adj. 话多的；健谈的，饶舌的',
    sentenceEn: 'The loquacious host kept the party attendees thoroughly entertained with countless funny anecdotes.',
    sentenceZh: '这位健谈的主持人讲了无数有趣的轶事，让来宾们感到十分开心。',
    status: 'learning',
    createdAt: new Date().toISOString(),
    wrongCount: 1,
    correctCount: 1,
  },
  {
    id: 'w3',
    word: 'pervasive',
    phonetic: '/pərˈveɪ.sɪv/',
    translation: 'adj. 无处不在的；深入人心的；充斥各处的',
    sentenceEn: 'The pervasive aroma of fresh morning coffee filled every single room in the old cozy guest house.',
    sentenceZh: '清晨新鲜咖啡的那种芬芳弥漫在温馨老旅馆的每一个房间。',
    status: 'learning',
    createdAt: new Date().toISOString(),
    wrongCount: 4,
    correctCount: 0,
    lastTestedAt: new Date().toISOString(),
  },
  {
    id: 'w4',
    word: 'fastidious',
    phonetic: '/fæsˈtɪd.i.əs/',
    translation: 'adj. 挑剔的；极注重细节的；考究的',
    sentenceEn: 'The fastidious master tailor spent three whole weeks carefully stitching the exquisite velvet coat.',
    sentenceZh: '极其注重细节的裁缝大师花了整整三周时间精心缝制那件精美的丝绒外套。',
    status: 'mastered',
    createdAt: new Date().toISOString(),
    wrongCount: 0,
    correctCount: 4,
  }
];

export default function App() {
  const [words, setWords] = useState<Word[]>([]);
  const [activeSession, setActiveSession] = useState<DictationSession | null>(null);
  const [currentTab, setCurrentTab] = useState<'library' | 'review_mode' | 'mistake_log'>('library');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('');
  
  // Custom dictation selection configuration
  const [selectedReviewMode, setSelectedReviewMode] = useState<DictationMode>('all');
  const [dictationLimit, setDictationLimit] = useState<number>(10);
  
  // Checking secrets credentials status
  const [isApiConfigured, setIsApiConfigured] = useState<boolean | null>(null);

  // Initialize words from localStorage or use defaults
  useEffect(() => {
    const saved = localStorage.getItem('lexicon_words');
    if (saved) {
      try {
        setWords(JSON.parse(saved));
      } catch (e) {
        setWords(DEFAULT_WORDS);
      }
    } else {
      setWords(DEFAULT_WORDS);
      localStorage.setItem('lexicon_words', JSON.stringify(DEFAULT_WORDS));
    }

    // Call config check on backend API
    fetch('/api/config-check')
      .then(res => res.json())
      .then(data => setIsApiConfigured(!!data.ok))
      .catch(() => setIsApiConfigured(false));
  }, []);

  // Sync state helper
  const saveWordsState = (updatedWords: Word[]) => {
    setWords(updatedWords);
    localStorage.setItem('lexicon_words', JSON.stringify(updatedWords));
  };

  // Add manually or OCR extracted vocabulary words in batch
  const handleAddWordsAndEnrich = async (wordStrings: string[]) => {
    const uniqueIncoming = Array.from(new Set(
      wordStrings
        .map(w => w.trim().toLowerCase())
        .filter(w => w.length > 1 && !words.some(existing => existing.word.toLowerCase() === w))
    ));

    if (uniqueIncoming.length === 0) {
      return; // No new words elements found
    }

    setIsProcessing(true);
    setProcessingMessage(`Gemini 正在为 [ ${uniqueIncoming.join(', ')} ] 智能补全音标、释义和双语例句...`);

    try {
      const response = await fetch('/api/gemini/enrich-words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words: uniqueIncoming }),
      });
      const data = await response.json();
      
      if (data.success && data.enriched && data.enriched.length > 0) {
        const enrichedList: Word[] = data.enriched.map((item: any) => ({
          id: 'word_' + Math.random().toString(36).substr(2, 9),
          word: item.word,
          phonetic: item.phonetic || '/.../',
          translation: item.translation || '（暂无中文释义）',
          sentenceEn: item.sentenceEn || '',
          sentenceZh: item.sentenceZh || '',
          status: 'learning',
          createdAt: new Date().toISOString(),
          wrongCount: 0,
          correctCount: 0,
        }));

        saveWordsState([...enrichedList, ...words]);
      } else {
        // Fallback structure in case of limits or parsing issues
        const manualFallbacks: Word[] = uniqueIncoming.map(w => ({
          id: 'word_' + Math.random().toString(36).substr(2, 9),
          word: w,
          phonetic: '/.../',
          translation: '（自动录入，例句补充中）',
          sentenceEn: `Please spell and memorize the vocabulary word: ${w}`,
          sentenceZh: `请拼写并记住该词: ${w}`,
          status: 'learning',
          createdAt: new Date().toISOString(),
          wrongCount: 0,
          correctCount: 0,
        }));
        saveWordsState([...manualFallbacks, ...words]);
      }
    } catch (err: any) {
      console.error('Enrichment failed:', err);
    } finally {
      setIsProcessing(false);
      setProcessingMessage('');
    }
  };

  // Turn status flag "learning" <-> "mastered"
  const handleToggleStatus = (id: string) => {
    const updated = words.map(w => {
      if (w.id === id) {
        return {
          ...w,
          status: w.status === 'mastered' ? 'learning' as const : 'mastered' as const
        };
      }
      return w;
    });
    saveWordsState(updated);
  };

  // Delete word helper
  const handleDeleteWord = (id: string) => {
    const updated = words.filter(w => w.id !== id);
    saveWordsState(updated);
  };

  // Reset metrics
  const handleResetALLMetrics = () => {
    if (window.confirm('您确定要清空所有单词的听写对错次数、重新归零计分吗？此操作不可逆。')) {
      const updated = words.map(w => ({
        ...w,
        wrongCount: 0,
        correctCount: 0,
        status: 'learning' as const
      }));
      saveWordsState(updated);
    }
  };

  // Trigger spelling dictation wizard
  const startDictationSession = (sessionMode: DictationMode) => {
    let listPool: Word[] = [];
    
    // Choose appropriate candidate list of words
    if (sessionMode === 'all') {
      listPool = [...words];
    } else if (sessionMode === 'wrong_book') {
      listPool = words.filter(w => w.wrongCount > 0);
    } else if (sessionMode === 'recent') {
      // Last 7 days or last 15 words
      listPool = [...words].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sessionMode === 'random') {
      listPool = [...words].sort(() => Math.random() - 0.5);
    }

    // Limit words to max limit config
    listPool = listPool.slice(0, dictationLimit);

    if (listPool.length === 0) {
      alert(sessionMode === 'wrong_book' ? '您的错词本目前是空的！太优秀了，不需要针对性听写。' : '当前没有符合条件的单词，请先增加您的英语词汇库。');
      return;
    }

    const session: DictationSession = {
      id: 'session_' + Date.now(),
      mode: sessionMode,
      wordIds: listPool.map(w => w.id),
      currentIndex: 0,
      answers: {},
      results: {},
      isComplete: false,
      startedAt: new Date().toISOString(),
    };

    setActiveSession(session);
  };

  // Handle session completions from sub views
  const handleSessionFinished = (sessionWords: Word[], sessionResults: Record<string, 'correct' | 'incorrect'>) => {
    const updatedWords = words.map(originalWord => {
      const result = sessionResults[originalWord.id];
      if (result) {
        const isCorrect = result === 'correct';
        const newWrong = isCorrect ? originalWord.wrongCount : originalWord.wrongCount + 1;
        const newCorrect = isCorrect ? originalWord.correctCount + 1 : originalWord.correctCount;
        
        // If they spelled it correct of a "mistake word", and they have now mastered it
        // Or keep current learning status
        const isMastered = isCorrect && originalWord.wrongCount <= 1;

        return {
          ...originalWord,
          wrongCount: newWrong,
          correctCount: newCorrect,
          status: isMastered ? 'mastered' as const : 'learning' as const,
          lastTestedAt: new Date().toISOString(),
        };
      }
      return originalWord;
    });

    saveWordsState(updatedWords);
    setActiveSession(null);
    setCurrentTab('library'); // fall back to library
    alert('本次拼写结果已成功入档，您的词库汇总与错词本已更新！');
  };

  // Filter lists for reviews layout
  const mistakeWords = words.filter(w => w.wrongCount > 0);

  // High-accuracy calculate
  const totalCorrectTestCount = words.reduce((acc, w) => acc + w.correctCount, 0);
  const totalTestCount = totalCorrectTestCount + words.reduce((acc, w) => acc + w.wrongCount, 0);
  const overallAccuracy = totalTestCount > 0 ? Math.round((totalCorrectTestCount / totalTestCount) * 100) : 100;

  return (
    <div className="w-full min-h-screen bg-[#FDFCFB] text-[#1A1A1A] font-sans flex flex-col justify-between selection:bg-emerald-100 selection:text-emerald-900">
      
      {/* Header Bar matching layout */}
      <header className="h-20 border-b-2 border-[#1A1A1A] flex items-center justify-between px-6 sm:px-10 bg-white">
        <div className="flex items-baseline space-x-2">
          <GraduationCap className="text-stone-900" size={24} />
          <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tighter uppercase">Lexicon</h1>
          <span className="text-[10px] font-bold tracking-widest text-emerald-700 uppercase">
            / Dictation Engine
          </span>
        </div>
        
        {/* Dynamic header summary statistics metrics */}
        <div className="flex space-x-6 sm:space-x-12">
          <div className="flex flex-col items-end">
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-40">词库容量</span>
            <span className="font-serif italic text-sm sm:text-base">{words.length} / 单词</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-40">平均正确率</span>
            <span className="font-serif italic text-sm sm:text-base text-emerald-700 font-bold">
              {overallAccuracy}%
            </span>
          </div>
        </div>
      </header>

      {/* Main Sandbox Grid Frame Row */}
      <main className="flex-1 flex flex-col md:flex-row min-h-[calc(100vh-128px)]">
        
        {/* Sidebar Nav Actions Column */}
        <aside className="w-full md:w-64 border-b-2 md:border-b-0 md:border-r-2 border-[#1A1A1A] flex flex-col justify-between p-6 sm:p-8 bg-white space-y-8">
          <nav className="space-y-8">
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-4">
                NAVIGATION
              </p>
              
              {/* Sidebar Tabs */}
              <button
                id="tab-library"
                onClick={() => { setActiveSession(null); setCurrentTab('library'); }}
                className={`flex items-center space-x-3 w-full group py-1.5 transition-all cursor-pointer ${currentTab === 'library' && !activeSession ? 'text-[#1A1A1A]' : 'opacity-60 text-stone-600'}`}
              >
                <div className={`w-2 h-2 rounded-full ${currentTab === 'library' && !activeSession ? 'bg-[#1A1A1A]' : 'bg-transparent border border-[#1A1A1A]'}`}></div>
                <span className={`font-serif text-lg group-hover:italic ${currentTab === 'library' && !activeSession ? 'underline decoration-2 underline-offset-4 font-bold text-stone-900' : ''}`}>
                  单词总览 Library
                </span>
              </button>

              <button
                id="tab-review"
                onClick={() => { setActiveSession(null); setCurrentTab('review_mode'); }}
                className={`flex items-center space-x-3 w-full group py-1.5 transition-all cursor-pointer ${currentTab === 'review_mode' && !activeSession ? 'text-[#1A1A1A]' : 'opacity-60 text-stone-600'}`}
              >
                <div className={`w-2 h-2 rounded-full ${currentTab === 'review_mode' && !activeSession ? 'bg-[#1A1A1A]' : 'bg-transparent border border-[#1A1A1A]'}`}></div>
                <span className={`font-serif text-lg group-hover:italic ${currentTab === 'review_mode' && !activeSession ? 'underline decoration-2 underline-offset-4 font-bold text-stone-900' : ''}`}>
                  听写测验 Review
                </span>
              </button>

              <button
                id="tab-mistakes"
                onClick={() => { setActiveSession(null); setCurrentTab('mistake_log'); }}
                className={`flex items-center space-x-3 w-full group py-1.5 transition-all cursor-pointer ${currentTab === 'mistake_log' && !activeSession ? 'text-rose-600 font-bold' : 'opacity-60 text-stone-600'}`}
              >
                <div className={`w-2 h-2 rounded-full ${currentTab === 'mistake_log' && !activeSession ? 'bg-rose-600' : 'bg-transparent border border-[#1A1A1A]'}`}></div>
                <span className={`font-serif text-lg group-hover:italic ${currentTab === 'mistake_log' && !activeSession ? 'underline decoration-2 underline-offset-4' : ''}`}>
                  错词本 Mistake Log
                </span>
              </button>
            </div>

            <div className="space-y-3 pt-6 border-t border-stone-100">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40">
                INFO & KEYS
              </p>
              
              {/* Dynamic secret check indicator */}
              {isApiConfigured === true ? (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                  <ShieldCheck size={14} />
                  <span>Gemini 服务已启用</span>
                </div>
              ) : isApiConfigured === false ? (
                <div className="flex flex-col gap-1 text-[11px] text-rose-700 bg-rose-50 p-2 rounded leading-relaxed border border-rose-100">
                  <span className="font-semibold">⚠️ 缺少 Gemini 密钥</span>
                  <span>例句生成暂不支持，请在 Settings &gt; Secrets 中配置 GEMINI_API_KEY。</span>
                </div>
              ) : (
                <div className="text-[11px] text-stone-400">正在检查密钥状态...</div>
              )}
            </div>
          </nav>

          <div className="space-y-4 pt-10 border-t border-stone-200">
            <p className="text-[10px] leading-relaxed text-stone-500 font-serif lowercase italic">
              "Focus on spelling forms, the correct phonetics will follow naturally. Smart photo review builds memories."
            </p>
          </div>
        </aside>

        {/* Content Body Pane Section */}
        <section className="flex-1 bg-[#FAF9F6]/40 p-6 sm:p-10 relative overflow-x-hidden min-h-[400px]">
          
          {/* Faded Index Background aesthetic overlay */}
          <div className="absolute top-12 right-12 text-[100px] sm:text-[140px] font-serif font-black opacity-[0.03] select-none pointer-events-none uppercase">
            {currentTab === 'library' ? 'Vocab' : currentTab === 'review_mode' ? 'Dict' : 'Error'}
          </div>

          {/* Active Dictation spelling session panel */}
          {activeSession ? (
            <div className="animate-fade-in py-4">
              <DictationSessionView
                words={words.filter(w => activeSession.wordIds.includes(w.id))}
                mode={activeSession.mode}
                onComplete={handleSessionFinished}
                onCancel={() => {
                  if (window.confirm('您确定要现在退出当前的听写默写测试吗？答题进度将不会被记录。')) {
                    setActiveSession(null);
                  }
                }}
              />
            </div>
          ) : (
            <>
              {/* Tab 1: Library View */}
              {currentTab === 'library' && (
                <div className="animate-fade-in space-y-2">
                  <div className="mb-4">
                    <h2 className="text-3xl font-serif font-bold tracking-tight text-stone-900">
                      英语词库资源库 <span className="text-stone-400 font-normal">({words.length})</span>
                    </h2>
                    <p className="text-gray-500 text-xs mt-1">
                      支持照片提取或输入单词，Gemini 自动生成精准的国际音标、中文短评、英语例句与双语对照释义。
                    </p>
                  </div>

                  <WordList
                    words={words}
                    onAddWords={handleAddWordsAndEnrich}
                    onDeleteWord={handleDeleteWord}
                    onToggleStatus={handleToggleStatus}
                    isProcessing={isProcessing}
                    processingMessage={processingMessage}
                  />
                </div>
              )}

              {/* Tab 2: Review Training configuration launcher view */}
              {currentTab === 'review_mode' && (
                <div className="max-w-2xl mx-auto bg-white border-2 border-[#1A1A1A] p-6 sm:p-8 animate-fade-in space-y-6">
                  <div className="border-b-2 border-[#1A1A1A] pb-4">
                    <h2 className="text-2xl font-serif font-black uppercase tracking-tight flex items-center gap-1.5 text-stone-900">
                      <BookOpen className="text-indigo-600" size={22} />
                      听写闯关训练 Dictation Setup
                    </h2>
                    <p className="text-stone-500 text-xs font-serif mt-1">
                      选择您想复习拼写的词库范围，开启纯正英音/美音的单词默写闯关。
                    </p>
                  </div>

                  {/* Mode selectors */}
                  <div className="space-y-4">
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                      第一步：选择听写范围
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      <div
                        id="mode-opt-all"
                        onClick={() => setSelectedReviewMode('all')}
                        className={`p-4 border-2 cursor-pointer transition-all ${selectedReviewMode === 'all' ? 'border-[#1A1A1A] bg-stone-50' : 'border-stone-200 hover:bg-stone-50/50'}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-serif font-bold text-lg">全库单词听写</span>
                          <input
                            type="radio"
                            checked={selectedReviewMode === 'all'}
                            onChange={() => {}}
                            className="accent-[#1A1A1A]"
                          />
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed font-serif">
                          从您的词汇资源库中顺序取出所有单词进行测拼 ({words.length} 词可用)。
                        </p>
                      </div>

                      <div
                        id="mode-opt-wrong"
                        onClick={() => setSelectedReviewMode('wrong_book')}
                        className={`p-4 border-2 cursor-pointer transition-all ${selectedReviewMode === 'wrong_book' ? 'border-[#1A1A1A] bg-stone-50' : 'border-stone-200 hover:bg-stone-50/50'}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-serif font-bold text-lg text-rose-600">错词本巩固</span>
                          <input
                            type="radio"
                            checked={selectedReviewMode === 'wrong_book'}
                            onChange={() => {}}
                            className="accent-rose-600"
                          />
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed font-serif">
                          只从您的拼写错题记录中选择未掌握词汇 ({mistakeWords.length} 词可用)。
                        </p>
                      </div>

                      <div
                        id="mode-opt-recent"
                        onClick={() => setSelectedReviewMode('recent')}
                        className={`p-4 border-2 cursor-pointer transition-all ${selectedReviewMode === 'recent' ? 'border-[#1A1A1A] bg-stone-50' : 'border-stone-200 hover:bg-stone-50/50'}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-serif font-bold text-lg">最近导入复习</span>
                          <input
                            type="radio"
                            checked={selectedReviewMode === 'recent'}
                            onChange={() => {}}
                            className="accent-[#1A1A1A]"
                          />
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed font-serif">
                          按导入的时间新旧，快速听写近期添加的高频练习词。
                        </p>
                      </div>

                      <div
                        id="mode-opt-random"
                        onClick={() => setSelectedReviewMode('random')}
                        className={`p-4 border-2 cursor-pointer transition-all ${selectedReviewMode === 'random' ? 'border-[#1A1A1A] bg-stone-50' : 'border-stone-200 hover:bg-stone-50/50'}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-serif font-bold text-lg">随机抽取10词</span>
                          <input
                            type="radio"
                            checked={selectedReviewMode === 'random'}
                            onChange={() => {}}
                            className="accent-[#1A1A1A]"
                          />
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed font-serif">
                          从库存中完全任意挑选词汇，打破排列顺序、考验您的真正瞬时拼读反应。
                        </p>
                      </div>

                    </div>
                  </div>

                  {/* Words quantity configurations */}
                  <div className="space-y-2 pt-2">
                    <label htmlFor="limit-select" className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                      第二步：每次听写单词上限
                    </label>
                    <select
                      id="limit-select"
                      value={dictationLimit}
                      onChange={(e) => setDictationLimit(Number(e.target.value))}
                      className="bg-stone-100 border border-[#1A1A1A] rounded p-2.5 text-sm font-semibold text-stone-800 w-full md:w-48 font-serif"
                    >
                      <option value="5">限制 5 词</option>
                      <option value="10">限制 10 词</option>
                      <option value="15">限制 15 词</option>
                      <option value="25">限制 25 词</option>
                      <option value="50">全部单词 (不限)</option>
                    </select>
                  </div>

                  <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
                    <div className="text-xs text-stone-500 font-serif">
                      * 拼对会将错词本状态自动修改或熟练降频。
                    </div>
                    <button
                      id="start-session-master-btn"
                      onClick={() => startDictationSession(selectedReviewMode)}
                      className="px-6 py-3.5 bg-[#1A1A1A] text-white hover:bg-emerald-800 font-bold uppercase tracking-widest text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <Play size={14} /> 开始听写训练
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: Mistake Log / Analysis View */}
              {currentTab === 'mistake_log' && (
                <div className="animate-fade-in space-y-6">
                  
                  {/* Summary Box */}
                  <div className="bg-rose-50 border-2 border-rose-900/30 p-6 text-stone-900 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-serif font-black text-rose-950 flex items-center gap-2">
                        <AlertOctagon size={22} className="text-rose-600" />
                        错词汇总账本
                      </h3>
                      <p className="text-rose-900/70 text-xs mt-1 font-serif">
                        这里记录了您在听写测试中曾经拼错的所有词汇。智能记录拼错次数，拼对可消除错误。
                      </p>
                    </div>
                    {mistakeWords.length > 0 && (
                      <div className="flex items-center gap-3">
                        <button
                          id="reset-metrics-btn"
                          onClick={handleResetALLMetrics}
                          className="px-3.5 py-2 hover:bg-stone-100 border border-stone-200 rounded text-xs font-bold uppercase tracking-wider text-stone-600 transition-colors cursor-pointer flex items-center gap-1"
                          title="重置全部对错数据统计"
                        >
                          <RotateCcw size={13} /> 重置所有错词统计
                        </button>
                        <button
                          id="direct-wrong-review-btn"
                          onClick={() => {
                            setSelectedReviewMode('wrong_book');
                            startDictationSession('wrong_book');
                          }}
                          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold uppercase tracking-wider text-xs rounded shadow transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Play size={13} /> 立即开启错词专项听写
                        </button>
                      </div>
                    )}
                  </div>

                  {mistakeWords.length === 0 ? (
                    <div className="text-center py-24 bg-white border-2 border-[#1A1A1A] p-6 text-stone-400 font-serif">
                      <GraduationCap size={44} className="mx-auto mb-2 text-stone-300" />
                      <p className="text-xl font-bold text-stone-800">您目前还没有任何错词记录！</p>
                      <p className="text-xs opacity-75 mt-1">
                        在“听写测验”中回答错误的词汇将自动汇总在这里供您复习。
                      </p>
                    </div>
                  ) : (
                    <div className="bg-white border-2 border-[#1A1A1A] p-6">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-45 mb-4">
                        ERRORS HIGHWAY HIGHLIGHTS 拼错多发词
                      </p>

                      <div className="divide-y divide-stone-200">
                        {mistakeWords.map((item, idx) => {
                          const wrongRatio = Math.round((item.wrongCount / (item.wrongCount + item.correctCount)) * 100);
                          return (
                            <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                              <div>
                                <div className="flex items-center gap-3">
                                  <span className="font-mono text-stone-400">{(idx+1).toString().padStart(2, '0')}</span>
                                  <span className="font-serif font-black text-xl text-stone-900 group-hover:italic">
                                    {item.word}
                                  </span>
                                  <span className="font-mono text-stone-400">{item.phonetic}</span>
                                  <span className="text-[11px] font-mono text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100 font-bold">
                                    连错 {item.wrongCount} 次
                                  </span>
                                </div>
                                <p className="text-stone-700 text-xs italic font-serif mt-1 font-bold">
                                  {item.translation}
                                </p>
                                {item.sentenceEn && (
                                  <p className="text-xs font-mono text-stone-500 mt-1 leading-relaxed pl-3 border-l font-serif">
                                    "{item.sentenceEn}"
                                  </p>
                                )}
                              </div>
                              
                              <button
                                onClick={() => handleToggleStatus(item.id)}
                                className="self-end sm:self-auto px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded text-xs font-mono transition-all font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                我现在已掌握
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </>
          )}

        </section>
      </main>

      {/* Styled clean Editorial Footer */}
      <footer className="h-12 border-t-2 border-[#1A1A1A] flex flex-col sm:flex-row items-center justify-between px-6 sm:px-10 text-[9px] font-black uppercase tracking-widest bg-white py-2 sm:py-0 text-center sm:text-left gap-1 sm:gap-0">
        <div>DESIGNATION: VOCABULARY MASTERY DICTATION SYSTEM v2.4</div>
        <div className="flex space-x-6 text-[8px] sm:text-[9px]">
          <span>© 2026 Lexicon Ed.</span>
          <span>Terms of Memory</span>
          <span>Privacy of Mind</span>
        </div>
      </footer>

    </div>
  );
}

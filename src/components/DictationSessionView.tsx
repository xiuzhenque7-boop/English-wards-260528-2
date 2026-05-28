import React, { useState, useEffect, useRef } from 'react';
import { Word, DictationMode } from '../types';
import { Volume2, CheckCircle2, XCircle, ArrowRight, Home, RefreshCw, AudioLines } from 'lucide-react';

interface DictationSessionViewProps {
  words: Word[];
  mode: DictationMode;
  onComplete: (sessionWords: Word[], results: Record<string, 'correct' | 'incorrect'>) => void;
  onCancel: () => void;
}

export default function DictationSessionView({ words, mode, onComplete, onCancel }: DictationSessionViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, 'correct' | 'incorrect'>>({});
  const [hasPlayedIntro, setHasPlayedIntro] = useState<string>('');
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const currentWord = words[currentIndex];
  const inputRef = useRef<HTMLInputElement>(null);

  // Play audio when word loads
  useEffect(() => {
    if (currentWord && hasPlayedIntro !== currentWord.id) {
      speakWord(currentWord.word);
      setHasPlayedIntro(currentWord.id);
    }
    inputRef.current?.focus();
  }, [currentIndex, currentWord, hasPlayedIntro]);

  const speakWord = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.8; // slightly slower for orthographic focus
      window.speechSynthesis.speak(utterance);
    }
  };

  const speakSentence = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const getMaskedSentence = (sentence: string, target: string) => {
    if (!sentence || !target) return '';
    // Replace the exact target word (case-insensitive) with a blank line
    const regex = new RegExp(`\\b${target}\\b`, 'gi');
    const replacement = '_____';
    const masked = sentence.replace(regex, replacement);
    // Fallback if boundary match fails (e.g. inflected or punctuation glued)
    if (masked === sentence) {
      return sentence.toLowerCase().includes(target.toLowerCase())
        ? sentence.replace(new RegExp(target, 'gi'), replacement)
        : `${sentence} (${target})`;
    }
    return masked;
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (showResult) return;

    const trimmedInput = userInput.trim().toLowerCase();
    const correctTarget = currentWord.word.trim().toLowerCase();
    const match = trimmedInput === correctTarget;

    setIsCorrect(match);
    setAnswers(prev => ({ ...prev, [currentWord.id]: userInput }));
    setResults(prev => ({ ...prev, [currentWord.id]: match ? 'correct' : 'incorrect' }));
    setShowResult(true);

    // Speak word on submission for feedback reinforcement
    speakWord(currentWord.word);
  };

  const handleNext = () => {
    setShowResult(false);
    setUserInput('');
    
    if (currentIndex < words.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setSessionCompleted(true);
    }
  };

  const handleCompleteSession = () => {
    onComplete(words, results);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (showResult) {
        handleNext();
      } else {
        handleSubmit();
      }
    }
  };

  if (words.length === 0) {
    return (
      <div id="no-words-dictation" className="flex flex-col items-center justify-center p-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
        <p className="text-gray-500 mb-4">没有需要默写的单词！</p>
        <button id="back-btn-empty" onClick={onCancel} className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors">
          返回主页
        </button>
      </div>
    );
  }

  // Session stats / report card view
  if (sessionCompleted) {
    const totalCount = words.length;
    const correctCount = Object.values(results).filter(r => r === 'correct').length;
    const scorePercentage = Math.round((correctCount / totalCount) * 100);

    return (
      <div id="session-completed-card" className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-fade-in p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-indigo-50 rounded-full text-indigo-600 mb-4">
            <CheckCircle2 size={44} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">默写完成！</h2>
          <p className="text-gray-500 text-sm">完成了本次默写闯关，快来看看成绩吧</p>
        </div>

        {/* Score Ring / Badge */}
        <div className="flex flex-col items-center justify-center mb-8 bg-slate-50 p-6 rounded-xl">
          <div className="text-lg font-medium text-gray-500 mb-1">本次正确率</div>
          <div className={`text-5xl font-black ${scorePercentage >= 80 ? 'text-emerald-600' : scorePercentage >= 60 ? 'text-amber-500' : 'text-rose-500'}`}>
            {scorePercentage}%
          </div>
          <div className="text-sm text-gray-500 mt-2">
            正确: {correctCount} / 总数: {totalCount}
          </div>
        </div>

        {/* Incorrect words preview in results */}
        <div className="mb-8">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-1.5">
            <span>细节复盘</span>
            <span className="text-xs px-2 py-0.5 bg-gray-100 rounded-full text-gray-500 font-normal">
              {words.length} 词
            </span>
          </h3>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {words.map((item, idx) => {
              const res = results[item.id] || 'incorrect';
              const userAns = answers[item.id];
              return (
                <div key={item.id} className={`flex items-center justify-between p-3 rounded-lg border text-sm ${res === 'correct' ? 'bg-emerald-50/50 border-emerald-100' : 'bg-rose-50/50 border-rose-100'}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 font-mono text-xs">{(idx + 1).toString().padStart(2, '0')}</span>
                    <div>
                      <div className="font-semibold flex items-center gap-2">
                        <span className="text-gray-900 font-mono">{item.word}</span>
                        <span className="text-xs font-mono text-gray-400">{item.phonetic}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">{item.translation}</div>
                      {res === 'incorrect' && (
                        <div className="text-xs text-rose-600 font-mono mt-1">
                          你的拼写: <span className="line-through">{userAns || '(空白)'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => speakWord(item.word)}
                      className="p-1 px-2 hover:bg-black/5 rounded text-gray-500 text-xs flex items-center gap-1 font-mono transition-colors"
                    >
                      <Volume2 size={13} />发音
                    </button>
                    {res === 'correct' ? (
                      <span className="text-emerald-600 font-medium text-xs flex items-center gap-1">
                        <CheckCircle2 size={14} /> 正确
                      </span>
                    ) : (
                      <span className="text-rose-600 font-medium text-xs flex items-center gap-1">
                        <XCircle size={14} /> 拼错
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex gap-3 justify-end border-t border-gray-100 pt-6">
          <button
            id="finish-cancel-btn"
            onClick={onCancel}
            className="flex-1 sm:flex-none px-5 py-2.5 bg-gray-100 text-gray-700 hover:bg-gray-200 font-medium rounded-xl text-center text-sm transition-colors cursor-pointer"
          >
            直接返回
          </button>
          <button
            id="finish-submit-btn"
            onClick={handleCompleteSession}
            className="flex-1 sm:flex-none px-6 py-2.5 bg-indigo-600 text-white hover:bg-indigo-700 font-medium rounded-xl text-center text-sm transition-colors shadow-sm shadow-indigo-100 flex items-center justify-center gap-2 cursor-pointer"
          >
            提交并记录到错词本 <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Progress header */}
      <div className="flex items-center justify-between mb-4">
        <button id="exit-btn" onClick={onCancel} className="text-sm font-medium text-gray-500 hover:text-gray-800 flex items-center gap-1 transition-colors">
          <Home size={16} /> 退出
        </button>
        <span className="text-sm font-mono text-gray-500 font-medium">
          拼写进度: <span className="text-indigo-600 font-bold">{currentIndex + 1}</span> / {words.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-100 h-2 rounded-full mb-8 overflow-hidden">
        <div
          className="bg-indigo-600 h-full transition-all duration-300 rounded-full"
          style={{ width: `${((currentIndex + 1) / words.length) * 100}%` }}
        />
      </div>

      {/* Card Body */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 relative overflow-hidden">
        {/* Phonetic Pronunciation Trigger */}
        <div className="text-center mb-6">
          <div className="inline-flex gap-2 justify-center items-center">
            <span className="text-xl font-mono text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl font-semibold">
              {currentWord.phonetic}
            </span>
            <button
              onClick={() => speakWord(currentWord.word)}
              className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 hover:scale-105 shadow-sm active:scale-95 transition-all text-sm flex items-center gap-1"
              title="播放发音"
            >
              <Volume2 size={18} />
              <span className="text-xs font-semibold pr-0.5">读音 (A)</span>
            </button>
          </div>
        </div>

        {/* Translation Guidance Prompt */}
        <div className="mb-6 bg-slate-50 p-4 rounded-xl text-center">
          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">中文释义</div>
          <div className="text-lg font-bold text-slate-800">{currentWord.translation}</div>
        </div>

        {/* Cloze Example Sentence Mask */}
        {currentWord.sentenceEn && (
          <div className="mb-8 border-l-4 border-indigo-200 bg-indigo-50/20 p-4 rounded-r-xl">
            <div className="text-xs text-indigo-600 font-semibold mb-1 flex items-center justify-between">
              <span>例句填空</span>
              <button 
                onClick={() => speakSentence(currentWord.sentenceEn)}
                className="flex items-center gap-1 text-[10px] bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded text-indigo-700 transition-colors font-semibold"
              >
                <AudioLines size={10} /> 读句
              </button>
            </div>
            <p className="text-sm font-medium text-slate-700 leading-relaxed font-mono">
              {getMaskedSentence(currentWord.sentenceEn, currentWord.word)}
            </p>
            {currentWord.sentenceZh && (
              <p className="text-xs text-gray-500 mt-1.5">{currentWord.sentenceZh}</p>
            )}
          </div>
        )}

        {/* Typing Input Box Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="dictation-input" className="block text-xs font-semibold text-gray-500 mb-1.5">
              请在此拼写英文单词 (回车提交)
            </label>
            <input
              id="dictation-input"
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              disabled={showResult}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck="false"
              placeholder="请输入您听写或拼写的单词..."
              onKeyDown={handleKeyPress}
              className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono text-lg text-slate-800 transition-colors disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
            />
          </div>

          {/* Quick results display and learn section */}
          {showResult ? (
            <div className={`p-4 rounded-xl ${isCorrect ? 'bg-emerald-50 border border-emerald-100' : 'bg-rose-50 border border-rose-100'}`}>
              <div className="flex gap-2.5 items-start">
                <div className="mt-0.5">
                  {isCorrect ? (
                    <CheckCircle2 size={20} className="text-emerald-700" />
                  ) : (
                    <XCircle size={20} className="text-rose-700" />
                  )}
                </div>
                <div className="flex-1">
                  <div className={`font-bold text-sm ${isCorrect ? 'text-emerald-800' : 'text-rose-800'}`}>
                    {isCorrect ? '太棒了，回答正确！' : '糟了，拼写有误'}
                  </div>
                  
                  <div className="mt-2 space-y-1 font-mono text-sm">
                    <div>
                      正确拼写: <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded shadow-sm border border-slate-100">{currentWord.word}</span>
                    </div>
                    {!isCorrect && (
                      <div className="text-gray-500">
                        你的拼写: <span className="line-through text-rose-600 font-bold">{userInput || '(空白)'}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  id="next-state-btn"
                  type="button"
                  ref={el => el?.focus()} // auto focus the next button for seamless flow
                  onClick={handleNext}
                  className="px-5 py-2 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition-colors text-xs flex items-center gap-1 cursor-pointer"
                >
                  {currentIndex < words.length - 1 ? '下一个' : '查看报告'} <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-3 pt-2">
              <button
                id="hint-sentence-reveal"
                type="button"
                onClick={() => speakWord(currentWord.word)}
                className="flex-1 py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Volume2 size={16} /> 提示发音
              </button>
              <button
                id="submit-answer-btn"
                type="submit"
                disabled={!userInput.trim()}
                className="flex-1 py-3 bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-100 hover:scale-[1.01] active:scale-95 transition-all text-sm text-center cursor-pointer"
              >
                确认拼写
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Keyboard hotkeys help */}
      <div className="text-center text-xs text-gray-400 mt-4 leading-relaxed font-mono">
        提示: 输入单词后按 <span className="bg-white border rounded px-1 text-[10px]">Enter</span> 提交， 再次按 <span className="bg-white border rounded px-1 text-[10px]">Enter</span> 切换到下一题。
      </div>
    </div>
  );
}

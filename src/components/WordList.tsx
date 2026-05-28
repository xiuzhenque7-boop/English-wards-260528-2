import React, { useState, useRef } from 'react';
import { Word } from '../types';
import { Image, Type, Search, Trash2, Volume2, Sparkles, Camera, Upload, Check, AlertCircle, RefreshCw } from 'lucide-react';

interface WordListProps {
  words: Word[];
  onAddWords: (wordStrings: string[]) => Promise<void>;
  onDeleteWord: (id: string) => void;
  onToggleStatus: (id: string) => void;
  isProcessing: boolean;
  processingMessage: string;
}

export default function WordList({
  words,
  onAddWords,
  onDeleteWord,
  onToggleStatus,
  isProcessing,
  processingMessage,
}: WordListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'learning' | 'mastered'>('all');
  
  // Manual word single input
  const [manualWord, setManualWord] = useState('');
  
  // File upload or Camera
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Filter calculations
  const filteredWords = words.filter((item) => {
    const matchesSearch = item.word.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.translation.toLowerCase().includes(searchTerm.toLowerCase());
    if (filterStatus === 'all') return matchesSearch;
    return matchesSearch && item.status === filterStatus;
  });

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualWord.trim()) return;
    
    // Pass to parent to fetch enrichment details from Gemini
    onAddWords([manualWord.trim()]);
    setManualWord('');
  };

  // Convert files info to Base64
  const processImageFile = async (file: File) => {
    setIsOcrRunning(true);
    setCameraError('');
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        try {
          const res = await fetch('/api/gemini/parse-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: base64String,
              mimeType: file.type || 'image/jpeg',
            }),
          });
          const data = await res.json();
          if (data.success && data.words && data.words.length > 0) {
            await onAddWords(data.words);
            setShowPhotoModal(false);
            stopCamera();
          } else {
            setCameraError(data.error || '图片中未识别出清晰的英文单词，请更换图片。');
          }
        } catch (e: any) {
          setCameraError('AI 服务解析失败: ' + e.message);
        } finally {
          setIsOcrRunning(false);
        }
      };
      reader.onerror = () => {
        setCameraError('底端读取文件失败');
        setIsOcrRunning(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setCameraError('处理图像失败：' + err.message);
      setIsOcrRunning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processImageFile(files[0]);
    }
  };

  // Camera integration
  const startCamera = async () => {
    setCameraError('');
    setIsCameraActive(true);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError('无法调用摄像头：' + (err.message || '请确保已授予权限'));
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const captureSnapshot = async () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

        setIsOcrRunning(true);
        try {
          const res = await fetch('/api/gemini/parse-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: dataUrl,
              mimeType: 'image/jpeg',
            }),
          });
          const data = await res.json();
          if (data.success && data.words && data.words.length > 0) {
            await onAddWords(data.words);
            setShowPhotoModal(false);
            stopCamera();
          } else {
            setCameraError('AI 识别未发现单词，请微调拍照角度或光线重试。');
          }
        } catch (e: any) {
          setCameraError('照片解析失败: ' + e.message);
        } finally {
          setIsOcrRunning(false);
        }
      }
    }
  };

  const playSpeech = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Left Column: Input Forms & Settings */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Manual Import Box */}
        <div className="bg-white border-2 border-[#1A1A1A] p-6 text-stone-900">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-3 flex items-center gap-1">
            <Type size={12} /> Direct Input 手动录入
          </p>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div>
              <label htmlFor="manual-word-input" className="block text-xs font-bold uppercase tracking-wider mb-2 text-[#1A1A1A]">
                输入英文单词或短语
              </label>
              <input
                id="manual-word-input"
                type="text"
                value={manualWord}
                onChange={(e) => setManualWord(e.target.value)}
                placeholder="例如: evanescent"
                autoComplete="off"
                className="w-full bg-stone-50 border border-[#1A1A1A] p-3 font-serif text-lg focus:outline-none focus:bg-emerald-50/40 focus:ring-1 focus:ring-emerald-700 transition-colors"
                disabled={isProcessing}
              />
              <p className="text-[10px] text-stone-500 mt-1 italic">
                录入后 Gemini 将自动充实国际音标、释义及中英释义例句。
              </p>
            </div>
            <button
              id="manual-submit-btn"
              type="submit"
              disabled={!manualWord.trim() || isProcessing}
              className="w-full bg-[#1A1A1A] text-white py-3 px-4 font-bold uppercase tracking-widest text-xs hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> 处理中...
                </>
              ) : (
                <>
                  <Sparkles size={14} /> 导入并生成例句
                </>
              )}
            </button>
          </form>
        </div>

        {/* OCR Visual Import Card */}
        <div className="bg-white border-2 border-[#1A1A1A] p-6 text-stone-900">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-3 flex items-center gap-1">
            <Image size={12} /> Image Capture 拍照导词
          </p>
          <p className="text-xs text-stone-600 leading-relaxed mb-4 font-serif">
            上传课表、试卷、英文报刊照片，或直接调用摄像头对准单词拍照，Gemini 会智能提取书页上的词汇，帮您一键拼写建档。
          </p>
          
          <button
            id="open-snapshot-btn"
            onClick={() => {
              setShowPhotoModal(true);
              setCameraError('');
            }}
            className="w-full py-4 border-2 border-[#1A1A1A] border-dashed text-center bg-stone-50 hover:bg-stone-100 transition-all cursor-pointer flex flex-col items-center justify-center gap-1"
          >
            <Camera size={26} className="text-[#1A1A1A]" />
            <span className="text-xs font-bold uppercase tracking-wider mt-1">
              拍照或上传英文图片
            </span>
            <span className="text-[9px] opacity-60">智能 OCR 全自动解析</span>
          </button>
        </div>

        {/* Stat Box Editorial Aesthetic */}
        <div className="bg-[#F8F7F4] border-2 border-[#1A1A1A] p-6 text-stone-900">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 mb-4">
            VOCABULARY METRICS 词库概要
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="border-b border-stone-200 pb-2">
              <span className="text-2xl font-serif font-black">{words.length}</span>
              <p className="text-[10px] uppercase font-bold text-stone-500">词汇总量</p>
            </div>
            <div className="border-b border-stone-200 pb-2">
              <span className="text-2xl font-serif font-black text-rose-600">
                {words.filter(w => w.wrongCount > 0).length}
              </span>
              <p className="text-[10px] uppercase font-bold text-stone-500">曾错词数</p>
            </div>
            <div className="border-b border-stone-200 pb-2">
              <span className="text-2xl font-serif font-black text-emerald-700">
                {words.filter(w => w.status === 'mastered').length}
              </span>
              <p className="text-[10px] uppercase font-bold text-stone-500">已掌握</p>
            </div>
            <div className="border-b border-stone-200 pb-2">
              <span className="text-2xl font-serif font-black text-amber-600">
                {words.filter(w => w.status === 'learning').length}
              </span>
              <p className="text-[10px] uppercase font-bold text-stone-500">拼写中</p>
            </div>
          </div>
          <div className="mt-4 text-[10px] leading-relaxed italic text-stone-500 font-serif">
            * 凡拼写中答错的单词，都会自动在本次错词记录上累计。在“错词复习模式”中熟练拼对后可降级。
          </div>
        </div>
      </div>

      {/* Right Column: Word library list */}
      <div className="lg:col-span-8 bg-white border-2 border-[#1A1A1A] p-6">
        
        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center pb-6 border-b-2 border-[#1A1A1A] mb-6">
          <div className="relative w-full sm:w-auto flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} />
            <input
              id="search-vocab"
              type="text"
              placeholder="搜索词汇、中文释义或例句..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-stone-100 border border-stone-200 py-2.5 pl-9 pr-4 text-sm focus:outline-none focus:bg-white focus:border-[#1A1A1A] transition-all font-serif"
            />
          </div>
          
          <div className="flex bg-stone-100 border border-[#1A1A1A] rounded p-1 text-xs font-bold gap-1 w-full sm:w-auto">
            <button
              id="filter-all"
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 transition-all cursor-pointer ${filterStatus === 'all' ? 'bg-[#1A1A1A] text-white' : 'hover:bg-stone-200 text-stone-700'}`}
            >
              全部 ({words.length})
            </button>
            <button
              id="filter-learning"
              onClick={() => setFilterStatus('learning')}
              className={`px-3 py-1.5 transition-all cursor-pointer ${filterStatus === 'learning' ? 'bg-[#1A1A1A] text-white font-black' : 'hover:bg-stone-200 text-stone-700'}`}
            >
              拼写训练 ({words.filter(w=>w.status==='learning').length})
            </button>
            <button
              id="filter-mastered"
              onClick={() => setFilterStatus('mastered')}
              className={`px-3 py-1.5 transition-all cursor-pointer ${filterStatus === 'mastered' ? 'bg-[#1A1A1A] text-white' : 'hover:bg-stone-200 text-stone-700'}`}
            >
              已掌握 ({words.filter(w=>w.status==='mastered').length})
            </button>
          </div>
        </div>

        {/* Processing Spinner Overlay */}
        {isProcessing && (
          <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 p-4 mb-6 rounded text-emerald-800 text-sm font-semibold animate-pulse">
            <RefreshCw size={18} className="animate-spin text-emerald-700 mr-1" />
            <span>{processingMessage || 'Gemini 正在充实您上传的单词，请稍等片刻...'}</span>
          </div>
        )}

        {/* Word Table List */}
        {filteredWords.length === 0 ? (
          <div className="text-center py-20 text-stone-400 font-serif">
            <p className="text-lg">未找到匹配的英文单词</p>
            <p className="text-xs opacity-75 mt-1">可在左侧通过拍照或输入栏快速度导入词库</p>
          </div>
        ) : (
          <div className="space-y-4 max-h-[640px] overflow-y-auto pr-1">
            {filteredWords.map((item, idx) => {
              const wrongRatio = item.wrongCount + item.correctCount > 0 
                ? Math.round((item.wrongCount / (item.wrongCount + item.correctCount)) * 100) 
                : 0;
              return (
                <div
                  key={item.id}
                  className="group flex flex-col md:flex-row md:items-center justify-between p-4 border-b border-stone-200 hover:bg-[#FDFCFB]/80 transition-colors gap-3 relative"
                >
                  {/* Left Side: Term, phonetic, translation, examples */}
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono text-stone-400 text-xs">{(idx + 1).toString().padStart(3, '0')}</span>
                      <span className="text-2xl font-serif font-bold text-stone-900 tracking-tight group-hover:italic">
                        {item.word}
                      </span>
                      <span className="text-sm font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                        {item.phonetic || '/.../'}
                      </span>
                      
                      {/* Audio Click trigger */}
                      <button
                        onClick={() => playSpeech(item.word)}
                        className="p-1 px-1.5 hover:bg-stone-200 rounded text-stone-600 transition-colors flex items-center gap-0.5 text-xs font-mono"
                        title="朗读单词"
                      >
                        <Volume2 size={13} />

                      </button>

                      {/* Incorrect level mark */}
                      {item.wrongCount > 0 && (
                        <span className="text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-100 px-2 py-0.5 rounded uppercase">
                          拼错 {item.wrongCount} 次 (错误率 {wrongRatio}%)
                        </span>
                      )}

                      {/* Master status badge */}
                      <button
                        onClick={() => onToggleStatus(item.id)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-all border ${item.status === 'mastered' ? 'bg-emerald-50 text-emerald-800 border-emerald-100' : 'bg-amber-50 text-amber-800 border-amber-100'}`}
                      >
                        {item.status === 'mastered' ? '已掌握' : '拼写中'}
                      </button>
                    </div>

                    <p className="text-sm font-semibold text-stone-700 italic font-serif">
                      {item.translation}
                    </p>

                    {item.sentenceEn && (
                      <div className="pl-4 border-l-2 border-stone-300 mt-1 space-y-0.5">
                        <p className="text-xs font-mono text-stone-600 leading-relaxed italic">
                          "{item.sentenceEn}"
                        </p>
                        {item.sentenceZh && (
                          <p className="text-[11px] text-stone-400 font-serif">
                            {item.sentenceZh}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Operational actions: delete */}
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      onClick={() => onDeleteWord(item.id)}
                      className="p-2 h-9 w-9 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all flex items-center justify-center cursor-pointer"
                      title="删除单词"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Snapshot/Upload Modal Dialog */}
      {showPhotoModal && (
        <div id="photo-modal" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white border-4 border-[#1A1A1A] max-w-2xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b-2 border-[#1A1A1A] pb-3">
              <h3 className="font-serif text-xl font-bold uppercase tracking-tight flex items-center gap-1.5">
                <Camera size={20} className="text-emerald-700" />
                词汇拍照识别导入
              </h3>
              <button
                id="close-modal"
                onClick={() => {
                  stopCamera();
                  setShowPhotoModal(false);
                }}
                className="text-stone-500 hover:text-[#1A1A1A] font-bold cursor-pointer"
              >
                ✕ 关闭
              </button>
            </div>

            {/* Error indicators */}
            {cameraError && (
              <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded text-xs font-semibold">
                <AlertCircle size={15} />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Media Canvas Body */}
            <div className="space-y-4">
              
              {/* Camera Live Feed */}
              {isCameraActive ? (
                <div className="relative border-2 border-[#1A1A1A] overflow-hidden aspect-video bg-black rounded">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {isOcrRunning && (
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex flex-col items-center justify-center text-white">
                      <RefreshCw size={32} className="animate-spin text-emerald-400 mb-2" />
                      <span className="font-semibold text-sm">Gemini 提炼解析图片中...</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border-2 border-dashed border-stone-300 bg-stone-50 rounded p-10 text-center flex flex-col items-center justify-center min-h-[220px]">
                  <Upload size={32} className="text-stone-400 mb-2" />
                  <p className="text-sm font-serif font-bold mb-4">选择您的导词方式</p>
                  
                  <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
                    <button
                      id="use-camera-btn"
                      onClick={startCamera}
                      className="flex-1 py-2.5 bg-[#1A1A1A] hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider rounded transition-colors cursor-pointer"
                    >
                      使用摄像头拍一张
                    </button>
                    <button
                      id="upload-file-btn"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 py-2.5 border border-[#1A1A1A] hover:bg-stone-100 font-bold text-xs uppercase tracking-wider rounded transition-colors cursor-pointer"
                    >
                      上传本地照片
                    </button>
                  </div>
                </div>
              )}

              {/* Hidden file selector */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Tips */}
              <div className="text-xs text-stone-500 font-serif italic leading-relaxed">
                提示：请确保照片字迹清晰、光线均匀、对焦清晰。支持常见的各种教科书单词列表、手写单词、背词纸条。
              </div>

              {/* Action layout */}
              <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  id="modal-cancel"
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setShowPhotoModal(false);
                  }}
                  className="px-4 py-2 hover:bg-stone-100 font-bold uppercase tracking-wider text-xs border border-stone-300 rounded cursor-pointer"
                >
                  取消
                </button>
                {isCameraActive && (
                  <button
                    id="capture-btn"
                    onClick={captureSnapshot}
                    disabled={isOcrRunning}
                    className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold uppercase tracking-wider text-xs rounded transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    {isOcrRunning ? (
                      <>
                        <RefreshCw size={12} className="animate-spin" /> 解析中..
                      </>
                    ) : (
                      <>
                        <Camera size={14} /> 拍照并识别
                      </>
                    )}
                  </button>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

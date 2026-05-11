import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Download, Loader2, Music as MusicIcon, BookmarkPlus, History, Trash2, Tag, Wand2, Mic2, Sparkles, ChevronDown, ChevronUp, Check, X, Undo2, Bookmark, RotateCcw } from "lucide-react";
import { ModelSelect } from "@/components/ModelSelect";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import { api } from "@/lib/api";
import { MUSIC_MODELS } from "@/lib/pricingModels";
import { webOrigin } from "@/lib/curlSnippet";
import {
  parseMusicPlayback,
  summarizeMusicResultForDisplay,
} from "@/lib/musicPlayback";
import {
  addModuleHistory,
  getModuleHistory,
  removeModuleHistory,
  clearModuleHistory,
  subscribeModuleHistory,
  formatHistoryTime,
  type ModuleHistoryItem,
} from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import {
  loadSavedMusic,
  saveMusicEntry,
  removeSavedMusic,
  removeMusicVersion,
  updateMusicTags,
  SAVED_MUSIC_UPDATED_EVENT,
  type SavedMusic,
  type MusicVersion,
} from "@/lib/musicSaved";

/** 音频质量选项 */
const AUDIO_QUALITIES = [
  { value: "standard", label: "标准 (32000Hz, 128kbps)", sample_rate: 32000, bitrate: 128000 },
  { value: "high", label: "高品质 (44100Hz, 256kbps)", sample_rate: 44100, bitrate: 256000 },
];

/** 歌词段落类型 */
const LYRICS_SECTIONS = ["Intro", "Verse", "Pre-Chorus", "Chorus", "Bridge", "Outro"];

export default function Music() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });

  // 生成模式：generate = 文生音乐, cover = 翻唱
  const [genMode, setGenMode] = useState<"generate" | "cover">("generate");

  // 通用参数
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("music-2.6");
  const [audioQuality, setAudioQuality] = useState("high");
  const [outputFormat, setOutputFormat] = useState<"url" | "hex">("url");

  // 音乐生成参数
  const [lyrics, setLyrics] = useState("");
  const [isInstrumental, setIsInstrumental] = useState(false);

  // 歌词生成相关
  const [showLyricsGenerator, setShowLyricsGenerator] = useState(false);
  const [lyricsPrompt, setLyricsPrompt] = useState("");
  const [generatedLyricsResult, setGeneratedLyricsResult] = useState<{
    formatted_lyrics?: string;
    song_title?: string;
    style_tags?: string;
    raw?: unknown;
  } | null>(null);

  // 翻唱参数
  const [coverAudioUrl, setCoverAudioUrl] = useState("");
  const [coverFeatureId, setCoverFeatureId] = useState("");
  const [coverStep, setCoverStep] = useState<1 | 2>(1);
  const [preprocessResult, setPreprocessResult] = useState<Record<string, unknown> | null>(null);

  // 结果和播放
  const [result, setResult] = useState<unknown>(null);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  // 保存的音乐列表
  const [savedMusic, setSavedMusic] = useState<SavedMusic[]>(() => loadSavedMusic());
  const [showSavedPanel, setShowSavedPanel] = useState(false);
  const [currentVersionId, setCurrentVersionId] = useState<string | null>(null);

  // 标签编辑
  const [editingTags, setEditingTags] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");

  // 展开/折叠设置
  const [showAdvanced, setShowAdvanced] = useState(false);

  const revokeBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  // 重置所有状态
  const handleReset = useCallback(() => {
    if (!window.confirm("确定重置所有内容？这将清空当前输入和生成结果。")) return;
    setGenMode("generate");
    setPrompt("");
    setModel("music-2.6");
    setAudioQuality("high");
    setOutputFormat("url");
    setLyrics("");
    setIsInstrumental(false);
    setShowLyricsGenerator(false);
    setLyricsPrompt("");
    setGeneratedLyricsResult(null);
    setCoverAudioUrl("");
    setCoverFeatureId("");
    setCoverStep(1);
    setPreprocessResult(null);
    setResult(null);
    setPlaybackError(null);
    setShowSavedPanel(false);
    setCurrentVersionId(null);
    setEditingTags(null);
    setTagInput("");
    setShowAdvanced(false);
    revokeBlobUrl();
    setAudioSrc(null);
  }, [revokeBlobUrl]);

  const applyRestore = useCallback(
    (payload: unknown) => {
      if (!payload || typeof payload !== "object") return;
      const p = payload as Record<string, unknown>;
      if (p.kind !== "music") return;
      if (typeof p.prompt === "string") setPrompt(p.prompt);
      if (typeof p.lyrics === "string") setLyrics(p.lyrics);
      if (typeof p.model === "string") setModel(p.model);
      if (p.genMode === "generate" || p.genMode === "cover") setGenMode(p.genMode);
      if (typeof p.isInstrumental === "boolean") setIsInstrumental(p.isInstrumental);
      if (typeof p.savedMusicId === "string" && typeof p.savedVersionId === "string") {
        // 如果历史记录关联了已收藏音乐，自动加载该版本
        const saved = savedMusic.find((m) => m.id === p.savedMusicId);
        if (saved) {
          const version = saved.versions.find((v) => v.id === p.savedVersionId);
          if (version?.blobUrl) {
            revokeBlobUrl();
            blobUrlRef.current = version.blobUrl;
            setAudioSrc(version.blobUrl);
            setCurrentVersionId(version.id);
          }
        }
      }
      revokeBlobUrl();
      if (!p.savedVersionId) {
        setAudioSrc(null);
      }
      setResult(null);
      setPlaybackError(null);
    },
    [revokeBlobUrl, savedMusic]
  );

  useHistoryRestore("/music", applyRestore);
  useEffect(() => () => revokeBlobUrl(), [revokeBlobUrl]);

  // 监听保存列表变化
  useEffect(() => {
    const handler = () => setSavedMusic(loadSavedMusic());
    window.addEventListener(SAVED_MUSIC_UPDATED_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(SAVED_MUSIC_UPDATED_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  // 获取当前音频质量设置
  const currentQuality = AUDIO_QUALITIES.find((q) => q.value === audioQuality) || AUDIO_QUALITIES[1];

  // 歌词生成 Mutation
  const lyricsMutation = useMutation({
    mutationFn: (body: { prompt: string; mode?: "write_full_song" | "edit" | "continuation" }) => api.musicLyrics(body),
    onSuccess: (data) => {
      const result = data as Record<string, unknown>;
      console.log("歌词生成响应:", data);
      
      // 适配不同可能的字段名
      const resultData = result.data as Record<string, unknown> | undefined;
      const formattedLyrics = (result.formatted_lyrics ?? result.lyrics ?? resultData?.formatted_lyrics ?? resultData?.lyrics) as string | undefined;
      const songTitle = (result.song_title ?? result.title ?? resultData?.song_title ?? resultData?.title) as string | undefined;
      const styleTags = (result.style_tags ?? result.tags ?? resultData?.style_tags ?? resultData?.tags) as string | undefined;
      
      setGeneratedLyricsResult({
        formatted_lyrics: formattedLyrics,
        song_title: songTitle,
        style_tags: styleTags,
        raw: data,
      });
    },
  });

  // 翻唱前处理 Mutation
  const preprocessMutation = useMutation({
    mutationFn: (body: { audio_url: string }) => api.musicCoverPreprocess(body),
    onSuccess: (data) => {
      setPreprocessResult(data as Record<string, unknown>);
      const featureId = (data as Record<string, unknown>)?.cover_feature_id as string;
      const formattedLyrics = (data as Record<string, unknown>)?.formatted_lyrics as string;
      if (featureId) {
        setCoverFeatureId(featureId);
        if (formattedLyrics) {
          setLyrics(formattedLyrics);
        }
        setCoverStep(2);
      }
    },
  });

  // 音乐生成 Mutation
  const musicMutation = useMutation({
    mutationFn: (body: {
      prompt: string;
      lyrics?: string;
      model: string;
      sample_rate: number;
      bitrate: number;
      format: string;
      output_format: "url" | "hex";
      is_instrumental?: boolean;
      audio_url?: string;
      cover_feature_id?: string;
    }) => api.music(body),
    onMutate: () => {
      revokeBlobUrl();
      setAudioSrc(null);
      setPlaybackError(null);
      setResult(null);
    },
    onSuccess: (data) => {
      setResult(data);
      const parsed = parseMusicPlayback(data);
      if (parsed.error) {
        setPlaybackError(parsed.error);
        setAudioSrc(null);
        setCurrentVersionId(null);
        addModuleHistory("/music", `解析 · ${prompt.slice(0, 20)}`, {
          kind: "music",
          prompt,
          lyrics,
          model,
        });
        return;
      }
      if (parsed.audioSrc?.startsWith("blob:")) {
        blobUrlRef.current = parsed.audioSrc;
      } else {
        blobUrlRef.current = null;
      }
      setAudioSrc(parsed.audioSrc);
      setCurrentVersionId(null);
      addModuleHistory("/music", prompt.slice(0, 28) || "音乐", {
        kind: "music",
        prompt,
        lyrics,
        model,
      });
    },
    onError: (err: Error) => {
      setResult({ error: err.message });
      setAudioSrc(null);
      setPlaybackError(err.message);
      addModuleHistory("/music", `失败 · ${prompt.slice(0, 20)}`, {
        kind: "music",
        prompt,
        lyrics,
        model,
      });
    },
  });

  const handleGenerate = () => {
    if (!prompt.trim()) return;

    const body: Parameters<typeof musicMutation.mutate>[0] = {
      prompt: prompt.trim(),
      model,
      sample_rate: currentQuality.sample_rate,
      bitrate: currentQuality.bitrate,
      format: "mp3",
      output_format: outputFormat as "url" | "hex",
    };

    if (genMode === "cover") {
      if (coverStep === 1 && coverAudioUrl) {
        body.audio_url = coverAudioUrl;
        body.lyrics = lyrics;
      } else if (coverStep === 2 && coverFeatureId) {
        body.cover_feature_id = coverFeatureId;
        body.lyrics = lyrics;
      } else {
        setPlaybackError("请提供参考音频 URL 或先完成预处理");
        return;
      }
    } else {
      if (isInstrumental) {
        body.is_instrumental = true;
      } else if (lyrics.trim()) {
        body.lyrics = lyrics.trim();
      }
    }

    setResult(null);
    setPlaybackError(null);
    musicMutation.mutate(body);
  };

  const handleGenerateLyrics = () => {
    if (!lyricsPrompt.trim()) return;
    lyricsMutation.mutate({ prompt: lyricsPrompt.trim(), mode: "write_full_song" });
  };

  const handleApplyGeneratedLyrics = () => {
    if (generatedLyricsResult?.formatted_lyrics) {
      setLyrics(generatedLyricsResult.formatted_lyrics);
      setShowLyricsGenerator(false);
      setGeneratedLyricsResult(null);
    }
  };

  const handlePreprocess = () => {
    if (!coverAudioUrl.trim()) return;
    preprocessMutation.mutate({ audio_url: coverAudioUrl.trim() });
  };

  const handleSaveCurrent = useCallback(() => {
    if (!audioSrc || !result) return;
    const parsed = parseMusicPlayback(result);
    if (!parsed.audioSrc) return;

    const extraInfo = (result as Record<string, unknown>)?.extra_info as Record<string, unknown> | undefined;
    const traceId = (result as Record<string, unknown>)?.trace_id as string | undefined;

    const next = saveMusicEntry({
      prompt,
      lyrics,
      model,
      blobUrl: parsed.audioSrc,
      traceId,
      extraInfo,
    });
    setSavedMusic(next);

    const saved = next.find((m) => m.prompt === prompt && m.lyrics === lyrics);
    if (saved && saved.versions.length > 0) {
      setCurrentVersionId(saved.versions[0].id);
    }
  }, [audioSrc, result, prompt, lyrics, model]);

  const handleLoadVersion = useCallback((version: MusicVersion) => {
    if (version.blobUrl) {
      revokeBlobUrl();
      blobUrlRef.current = version.blobUrl;
      setAudioSrc(version.blobUrl);
      setCurrentVersionId(version.id);
    }
  }, [revokeBlobUrl]);

  const handleDeleteMusic = useCallback((musicId: string) => {
    if (!window.confirm("确定删除这首音乐及其所有版本？")) return;
    setSavedMusic(removeSavedMusic(musicId));
  }, []);

  const handleDeleteVersion = useCallback((musicId: string, versionId: string) => {
    if (!window.confirm("确定删除这个版本？")) return;
    setSavedMusic(removeMusicVersion(musicId, versionId));
    if (currentVersionId === versionId) {
      setAudioSrc(null);
      setCurrentVersionId(null);
    }
  }, [currentVersionId]);

  const handleAddTag = useCallback((musicId: string) => {
    if (!tagInput.trim()) return;
    const music = savedMusic.find((m) => m.id === musicId);
    if (!music) return;
    const newTags = [...(music.tags || []), tagInput.trim()];
    setSavedMusic(updateMusicTags(musicId, newTags));
    setTagInput("");
    setEditingTags(null);
  }, [savedMusic, tagInput]);

  const handleRemoveTag = useCallback((musicId: string, tag: string) => {
    const music = savedMusic.find((m) => m.id === musicId);
    if (!music) return;
    const newTags = (music.tags || []).filter((t) => t !== tag);
    setSavedMusic(updateMusicTags(musicId, newTags));
  }, [savedMusic]);

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const body: Record<string, unknown> = {
      model,
      prompt: prompt.trim() || "流行, 轻快",
      audio_setting: {
        sample_rate: currentQuality.sample_rate,
        bitrate: currentQuality.bitrate,
        format: "mp3",
      },
      output_format: outputFormat,
    };

    if (genMode === "cover") {
      if (coverStep === 1 && coverAudioUrl) {
        body.audio_url = coverAudioUrl;
        body.lyrics = lyrics || "[Verse]\n示例歌词";
      } else if (coverStep === 2 && coverFeatureId) {
        body.cover_feature_id = coverFeatureId;
        body.lyrics = lyrics || "[Verse]\n示例歌词";
      }
    } else {
      if (isInstrumental) {
        body.is_instrumental = true;
      } else {
        body.lyrics = lyrics.trim() || "[verse]\n示例歌词";
      }
    }

    return `${JSON.stringify(body, null, 2)}

curl --request POST \\
  --url '${origin}/api/music/generate' \\
  --header 'Content-Type: application/json' \\
  --data @music.json`;
  }, [prompt, lyrics, model, currentQuality, outputFormat, genMode, coverAudioUrl, coverFeatureId, coverStep, isInstrumental]);

  const canGenerate = prompt.trim() && !musicMutation.isPending && (
    genMode === "generate" ? (isInstrumental || lyrics.trim()) : ((coverStep === 1 && coverAudioUrl) || (coverStep === 2 && coverFeatureId))
  );

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">音乐生成</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          文生音乐、纯音乐、翻唱生成；支持 AI 自动生成歌词与版本管理。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角配置 <strong>API Key</strong>。
          </p>
        )}
      </div>

      {/* 生成模式切换 */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        <button
          type="button"
          onClick={() => setGenMode("generate")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${
            genMode === "generate"
              ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
              : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
          }`}
        >
          <MusicIcon size={16} />
          文生音乐
        </button>
        <button
          type="button"
          onClick={() => setGenMode("cover")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${
            genMode === "cover"
              ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
              : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
          }`}
        >
          <Mic2 size={16} />
          翻唱
        </button>
      </div>

      <CurlCopyBlock title="请求体与 curl 示例" code={curlExample} />

      <div className="min-w-0 space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        {/* 文生音乐模式 */}
        {genMode === "generate" && (
          <>
            <ModelSelect
              label="模型"
              value={model}
              onChange={setModel}
              options={MUSIC_MODELS}
            />

            <div>
              <label className="mb-2 block text-sm font-medium">音乐描述</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="描述音乐风格、氛围等，如：Mandopop, Festive, Upbeat, Celebration..."
                rows={2}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
              />
            </div>

            {/* 纯音乐选项 */}
            <div className="flex flex-wrap gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isInstrumental}
                  onChange={(e) => setIsInstrumental(e.target.checked)}
                  className="rounded border-[var(--color-border)]"
                />
                <span>纯音乐（无歌词人声）</span>
              </label>
            </div>

            {/* 歌词区域 */}
            {!isInstrumental && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium">歌词</label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLyricsGenerator(!showLyricsGenerator);
                      if (!showLyricsGenerator) {
                        setLyricsPrompt(prompt);
                        setGeneratedLyricsResult(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-violet-600/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-violet-500"
                  >
                    <Wand2 size={12} />
                    {showLyricsGenerator ? "收起" : "AI 生成歌词"}
                  </button>
                </div>

                {/* 歌词生成器 */}
                {showLyricsGenerator && (
                  <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-4 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs text-violet-200/80">歌曲主题描述</label>
                      <textarea
                        value={lyricsPrompt}
                        onChange={(e) => setLyricsPrompt(e.target.value)}
                        placeholder="例如：一首欢乐的新年歌曲，表达对家人的思念..."
                        rows={2}
                        className="w-full rounded-md border border-violet-500/30 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-white/40"
                      />
                    </div>

                    <button
                      onClick={handleGenerateLyrics}
                      disabled={!lyricsPrompt.trim() || lyricsMutation.isPending}
                      className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
                    >
                      {lyricsMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                      <Sparkles size={16} />
                      生成歌词
                    </button>

                    {/* 歌词生成结果展示 */}
                    {generatedLyricsResult && (
                      <div className="rounded-md border border-violet-500/20 bg-black/20 p-3">
                        {generatedLyricsResult.song_title && (
                          <div className="mb-2 text-sm font-medium text-violet-200">
                            🎵 {generatedLyricsResult.song_title}
                          </div>
                        )}
                        {generatedLyricsResult.style_tags && (
                          <div className="mb-2 flex flex-wrap gap-1">
                            {generatedLyricsResult.style_tags.split(", ").map((tag) => (
                              <span key={tag} className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] text-violet-200">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        
                        {/* 歌词内容或调试信息 */}
                        <div className="mb-3 max-h-48 overflow-y-auto rounded border border-violet-500/20 bg-black/30 p-2">
                          {generatedLyricsResult.formatted_lyrics ? (
                            <pre className="whitespace-pre-wrap font-mono text-xs text-violet-100/90">
                              {generatedLyricsResult.formatted_lyrics}
                            </pre>
                          ) : (
                            <div className="space-y-2">
                              <p className="text-xs text-amber-300/80">
                                ⚠️ 未能从 API 响应中提取到歌词，显示原始响应：
                              </p>
                              <pre className="whitespace-pre-wrap font-mono text-[10px] text-violet-100/60">
                                {JSON.stringify(generatedLyricsResult.raw, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-2">
                          {generatedLyricsResult.formatted_lyrics && (
                            <button
                              type="button"
                              onClick={handleApplyGeneratedLyrics}
                              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              <Check size={14} />
                              使用此歌词
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setGeneratedLyricsResult(null)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/30 px-3 py-1.5 text-xs text-violet-200 hover:bg-violet-500/20"
                          >
                            <X size={14} />
                            {generatedLyricsResult.formatted_lyrics ? "放弃" : "关闭"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 歌词输入框 */}
                <textarea
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  placeholder="[Verse]\n第一段歌词...\n\n[Chorus]\n副歌歌词...\n\n可直接粘贴 AI 生成的歌词，或手动编写"
                  rows={10}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm font-mono"
                />

                {/* 段落标签快速插入 */}
                <div className="flex flex-wrap gap-1">
                  <span className="text-xs text-[var(--color-fg-muted)]">插入段落标签：</span>
                  {LYRICS_SECTIONS.map((section) => (
                    <button
                      key={section}
                      type="button"
                      onClick={() => {
                        const tag = `[${section}]\n`;
                        setLyrics((prev) => (prev ? prev + "\n" + tag : tag));
                      }}
                      className="rounded border border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)] hover:border-violet-500/50 hover:text-[var(--color-fg)]"
                    >
                      {section}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* 翻唱模式 */}
        {genMode === "cover" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200/90">
              <p className="font-medium mb-1">翻唱功能（Music Cover）</p>
              <p className="text-xs">
                • 一步翻唱：直接传入参考音频，系统自动提取歌词<br />
                • 两步翻唱：先预处理提取特征和歌词，可编辑歌词后再生成
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCoverStep(1)}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  coverStep === 1 ? "bg-emerald-600/20 text-emerald-300" : "text-[var(--color-fg-muted)]"
                }`}
              >
                一步翻唱
              </button>
              <button
                type="button"
                onClick={() => setCoverStep(2)}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  coverStep === 2 ? "bg-emerald-600/20 text-emerald-300" : "text-[var(--color-fg-muted)]"
                }`}
              >
                两步翻唱（可改歌词）
              </button>
            </div>

            <ModelSelect
              label="翻唱模型"
              value={model}
              onChange={setModel}
              options={[
                { value: "music-cover", label: "music-cover（翻唱 · 推荐）" },
                { value: "music-cover-free", label: "music-cover-free（翻唱免费档）" },
              ]}
            />

            {coverStep === 1 ? (
              <div>
                <label className="mb-2 block text-sm font-medium">参考音频 URL</label>
                <input
                  type="text"
                  value={coverAudioUrl}
                  onChange={(e) => setCoverAudioUrl(e.target.value)}
                  placeholder="https://example.com/song.mp3"
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                />
                <p className="mt-1 text-xs text-[var(--color-fg-muted)]">系统将自动提取歌词并生成翻唱</p>
              </div>
            ) : (
              <div className="space-y-3">
                {!coverFeatureId ? (
                  <>
                    <div>
                      <label className="mb-2 block text-sm font-medium">步骤 1：参考音频 URL（预处理）</label>
                      <input
                        type="text"
                        value={coverAudioUrl}
                        onChange={(e) => setCoverAudioUrl(e.target.value)}
                        placeholder="https://example.com/song.mp3"
                        className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      onClick={handlePreprocess}
                      disabled={!coverAudioUrl.trim() || preprocessMutation.isPending}
                      className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                    >
                      {preprocessMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                      预处理（免费）
                    </button>
                    {preprocessMutation.error && (
                      <p className="text-sm text-red-400">{(preprocessMutation.error as Error).message}</p>
                    )}
                  </>
                ) : (
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                    <p className="text-emerald-200/90">✓ 预处理完成，特征 ID 已获取。可编辑下方歌词后生成翻唱。</p>
                  </div>
                )}
              </div>
            )}

            {(coverStep === 1 || coverFeatureId) && (
              <div>
                <label className="mb-2 block text-sm font-medium">歌词（可编辑）</label>
                <textarea
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  placeholder="[Verse]\n歌词内容..."
                  rows={6}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm font-mono"
                />
              </div>
            )}

            {preprocessResult && (
              <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs text-[var(--color-fg-muted)]">预处理结果</span>
                  <button
                    type="button"
                    onClick={() => setPreprocessResult(null)}
                    className="text-xs text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                  >
                    清除
                  </button>
                </div>
                <pre className="max-h-32 overflow-auto text-xs">
                  {JSON.stringify(preprocessResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 高级设置 */}
        <div className="border-t border-[var(--color-border)] pt-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="mb-3 flex items-center gap-1 text-sm text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
          >
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            高级设置
          </button>

          {showAdvanced && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">音频质量</label>
                  <select
                    value={audioQuality}
                    onChange={(e) => setAudioQuality(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    {AUDIO_QUALITIES.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">输出格式</label>
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as "url" | "hex")}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    <option value="url">URL（推荐，24小时有效）</option>
                    <option value="hex">Hex（直接返回音频数据）</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 生成按钮 */}
        <button
          onClick={handleGenerate}
          disabled={!canGenerate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
        >
          {musicMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          <MusicIcon size={16} />
          生成音乐
        </button>

        {playbackError && (
          <div className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {playbackError}
          </div>
        )}

        {audioSrc && (
          <div className="mt-4 min-w-0 space-y-3 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">试听</div>
              <button
                type="button"
                onClick={handleSaveCurrent}
                disabled={!audioSrc || musicMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-violet-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
              >
                <BookmarkPlus size={14} />
                {currentVersionId ? "已保存" : "保存收藏"}
              </button>
            </div>
            <audio key={audioSrc} controls src={audioSrc} className="h-10 w-full max-w-full" />
            <div className="flex flex-wrap gap-2">
              <a
                href={audioSrc}
                download={`minimax-music-${Date.now()}.mp3`}
                className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-emerald-700"
              >
                <Download size={16} />
                下载音频
              </a>
              <button
                type="button"
                onClick={() => setShowSavedPanel((s) => !s)}
                className="inline-flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] px-4 py-2 text-sm hover:border-violet-500/50"
              >
                <History size={16} />
                我的音乐 ({savedMusic.length})
              </button>
            </div>
          </div>
        )}

        {result !== null && (
          <div className="mt-4 min-w-0 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4">
            <div className="mb-2 text-xs text-[var(--color-fg-muted)]">
              接口原始数据（音频 hex 已省略，避免页面卡顿）
            </div>
            <pre className="max-h-64 overflow-auto break-all text-xs">
              {String(JSON.stringify(summarizeMusicResultForDisplay(result), null, 2))}
            </pre>
          </div>
        )}

        {/* 已保存音乐面板 */}
        {showSavedPanel && savedMusic.length > 0 && (
          <div className="mt-4 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">我的音乐收藏</h3>
              <button
                type="button"
                onClick={() => setShowSavedPanel(false)}
                className="text-xs text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
              >
                收起
              </button>
            </div>
            <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {savedMusic.map((music) => (
                <div
                  key={music.id}
                  className="min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] p-3"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[var(--color-fg)]">
                        {music.prompt.slice(0, 60) || "无描述"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--color-fg-muted)]">
                        {music.model} · {music.versions.length} 版本 ·
                        {new Date(music.updatedAt).toLocaleDateString("zh-CN")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMusic(music.id)}
                      className="rounded p-1 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* 标签 */}
                  <div className="mb-2 flex flex-wrap items-center gap-1">
                    {music.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--color-panel)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(music.id, tag)}
                          className="text-[var(--color-fg-muted)] hover:text-red-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {editingTags === music.id ? (
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onBlur={() => handleAddTag(music.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddTag(music.id);
                          if (e.key === "Escape") {
                            setEditingTags(null);
                            setTagInput("");
                          }
                        }}
                        placeholder="输入标签"
                        className="w-20 rounded border border-[var(--color-border)] bg-[var(--color-panel)] px-2 py-0.5 text-[10px]"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingTags(music.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)] hover:border-violet-500/50"
                      >
                        <Tag size={10} />
                        添加标签
                      </button>
                    )}
                  </div>

                  {/* 版本列表 */}
                  <div className="space-y-1">
                    <p className="text-[10px] text-[var(--color-fg-muted)]">版本历史：</p>
                    {music.versions.map((version, idx) => (
                      <div
                        key={version.id}
                        className={`flex items-center justify-between rounded border px-2 py-1 text-xs ${
                          currentVersionId === version.id
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-[var(--color-border)] bg-[var(--color-panel)]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-[var(--color-fg-muted)]">v{music.versions.length - idx}</span>
                          <span className="text-[10px]">
                            {new Date(version.createdAt).toLocaleString("zh-CN", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {version.traceId && (
                            <span className="max-w-[80px] truncate font-mono text-[9px] text-[var(--color-fg-muted)]">
                              {version.traceId.slice(-8)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {version.blobUrl && (
                            <button
                              type="button"
                              onClick={() => handleLoadVersion(version)}
                              className="rounded px-2 py-0.5 text-[10px] hover:bg-[var(--color-panel-2)]"
                            >
                              加载
                            </button>
                          )}
                          <a
                            href={version.blobUrl || "#"}
                            download={version.fileName}
                            className="rounded p-1 hover:bg-[var(--color-panel-2)]"
                            onClick={(e) => !version.blobUrl && e.preventDefault()}
                          >
                            <Download size={12} />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteVersion(music.id, version.id)}
                            className="rounded p-1 text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 集成的历史记录与收藏面板 */}
      <MusicHistoryPanel
        pathname="/music"
        savedMusic={savedMusic}
        onLoadSavedVersion={handleLoadVersion}
        onDeleteSaved={handleDeleteMusic}
        currentVersionId={currentVersionId}
      />
    </div>
  );
}

/** 音乐页面专用的集成历史记录面板 */
function MusicHistoryPanel({
  pathname,
  savedMusic,
  onLoadSavedVersion,
  onDeleteSaved,
  currentVersionId,
}: {
  pathname: string;
  savedMusic: SavedMusic[];
  onLoadSavedVersion: (version: MusicVersion) => void;
  onDeleteSaved: (id: string) => void;
  currentVersionId: string | null;
}) {
  const navigate = useNavigate();
  const [tick, setTick] = useState(0);

  useEffect(() => subscribeModuleHistory(() => setTick((t) => t + 1)), []);

  const historyItems = useMemo(() => getModuleHistory(pathname).slice(0, 30), [pathname, tick]);

  // 查找某条历史记录是否对应已收藏的音乐
  const findSavedMusicByHistory = (item: ModuleHistoryItem): SavedMusic | null => {
    const payload = item.payload as Record<string, unknown> | null;
    if (!payload) return null;
    const prompt = payload.prompt as string;
    const lyrics = payload.lyrics as string;
    if (!prompt) return null;
    return savedMusic.find((m) => m.prompt === prompt && m.lyrics === lyrics) || null;
  };

  const historyCount = historyItems.length;
  const savedCount = savedMusic.length;

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <History size={16} className="text-[var(--color-accent)]" />
          生成历史
          <span className="rounded-full bg-[var(--color-panel-2)] px-2 py-0.5 text-xs font-normal text-[var(--color-fg-muted)]">
            {historyCount}
          </span>
          {savedCount > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-xs font-normal text-violet-200">
              <Bookmark size={12} />
              {savedCount} 已收藏
            </span>
          )}
        </div>
        {historyCount > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("确定清空本页全部历史？")) clearModuleHistory(pathname);
            }}
            className="text-[10px] text-[var(--color-fg-muted)] underline-offset-2 hover:text-amber-300 hover:underline"
          >
            清空
          </button>
        )}
      </div>

      {historyCount === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--color-fg-muted)]">
          暂无历史记录。生成成功后会自动保存到此处，可点击回溯恢复表单参数。
        </p>
      ) : (
        <ul className="max-h-[min(420px,50vh)] space-y-2 overflow-y-auto pr-1 scrollbar-thin">
          {historyItems.map((item) => {
            const saved = findSavedMusicByHistory(item);
            const payload = item.payload as Record<string, unknown> | null;
            const hasLyrics = !!(payload?.lyrics as string)?.trim();
            const isInstrumental = payload?.is_instrumental === true;
            const genMode = payload?.genMode as string;

            return (
              <li
                key={item.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 p-2 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="line-clamp-2 font-medium text-[var(--color-fg)]">{item.title}</span>
                      {saved && (
                        <span
                          className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-violet-500/20 px-1.5 py-0 text-[9px] text-violet-200"
                          title="已收藏到「我的音乐」"
                        >
                          <Bookmark size={9} />
                          已收藏
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--color-fg-muted)]">
                      <span>{formatHistoryTime(item.at)}</span>
                      {genMode === "cover" && <span className="rounded bg-amber-500/10 px-1 text-amber-200">翻唱</span>}
                      {isInstrumental && <span className="rounded bg-blue-500/10 px-1 text-blue-200">纯音乐</span>}
                      {hasLyrics && <span className="rounded bg-emerald-500/10 px-1 text-emerald-200">有歌词</span>}
                    </div>
                  </div>
                </div>

                {/* 如果已收藏，显示快速访问链接 */}
                {saved && (
                  <div className="mt-2 rounded-md border border-violet-500/20 bg-violet-500/5 p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-violet-200/80">
                        已收藏 · {saved.versions.length} 版本
                      </span>
                      <div className="flex gap-1">
                        {saved.versions.slice(0, 3).map((v, i) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => onLoadSavedVersion(v)}
                            className={`rounded px-2 py-0.5 text-[10px] hover:bg-violet-500/20 ${
                              currentVersionId === v.id ? "bg-violet-500/30 text-violet-200" : "text-violet-200/70"
                            }`}
                            title={new Date(v.createdAt).toLocaleString("zh-CN")}
                          >
                            v{saved.versions.length - i}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate({ pathname, search: `?rh=${encodeURIComponent(item.id)}` }, { replace: false })}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-2 py-1 text-[10px] font-medium text-white hover:bg-emerald-500"
                  >
                    <Undo2 size={10} />
                    回溯
                  </button>
                  {saved && (
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(saved.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[10px] text-violet-200 hover:bg-violet-500/20"
                    >
                      <Trash2 size={10} />
                      取消收藏
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeModuleHistory(pathname, item.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400"
                  >
                    <Trash2 size={10} />
                    删除
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import type { AudioFileItem } from '../types/prepex';
import { apiRequest, formatBytes, formatDuration } from '../lib/api';

interface AudioPlayerProps {
  audio: AudioFileItem;
  isAuthenticated: boolean;
}

export function AudioPlayer({ audio, isAuthenticated }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSavedRef = useRef<number>(0);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(audio.durationSec || 0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [resumedNotice, setResumedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(audio.durationSec || 0);
    setError(null);
    setResumedNotice(false);
    lastSavedRef.current = 0;
  }, [audio.id, audio.durationSec]);

  function savePosition(posSec: number, durSec: number, force = false) {
    if (!isAuthenticated) return;
    if (!force && Math.abs(posSec - lastSavedRef.current) < 5) return;
    lastSavedRef.current = posSec;
    apiRequest(`/api/audio/${audio.id}/position`, {
      method: 'PUT',
      body: JSON.stringify({ positionSec: posSec, durationSec: durSec }),
    }).catch(() => {});
  }

  function handleLoadedMetadata() {
    const el = audioRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
    if (audio.savedPositionSec > 2 && audio.savedPositionSec < (el.duration || Infinity) - 2) {
      el.currentTime = audio.savedPositionSec;
      setCurrentTime(audio.savedPositionSec);
      setResumedNotice(true);
    }
  }

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    setError(null);
    if (el.paused) {
      el.play().catch(() => {
        setError('აუდიოს დაკვრა ვერ მოხერხდა. სცადე გვერდის განახლება.');
      });
    } else {
      el.pause();
    }
  }

  function seekTo(val: number) {
    const el = audioRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(duration || el.duration || 0, val));
    el.currentTime = clamped;
    setCurrentTime(clamped);
    savePosition(clamped, el.duration || duration, true);
  }

  function handleVolumeChange(val: number) {
    const el = audioRef.current;
    setVolume(val);
    setMuted(val === 0);
    if (el) {
      el.volume = val;
      el.muted = val === 0;
    }
  }

  function toggleMute() {
    const el = audioRef.current;
    const next = !muted;
    setMuted(next);
    if (el) el.muted = next;
  }

  function cycleSpeed() {
    const options = [1, 1.25, 1.5, 0.75];
    const next = options[(options.indexOf(speed) + 1) % options.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  return (
    <div className="rounded-2xl bg-[#F7F5EC] border border-[#D3DFD2] p-3.5 sm:p-5 mb-6">
      <audio
        ref={audioRef}
        src={audio.streamUrl}
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={() => {
          const el = audioRef.current;
          if (!el) return;
          setCurrentTime(el.currentTime);
          savePosition(el.currentTime, el.duration || duration);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          const el = audioRef.current;
          if (el) savePosition(el.currentTime, el.duration || duration, true);
        }}
        onEnded={() => {
          setPlaying(false);
          const el = audioRef.current;
          if (el) savePosition(0, el.duration || duration, true);
        }}
        onError={() => setError('აუდიოფაილის ჩატვირთვა ვერ მოხერხდა.')}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#347653] text-white flex items-center justify-center shrink-0">
            <Headphones size={17} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#214C38] truncate">{audio.originalName}</div>
            <div className="text-xs text-[#6E7A70] tabular-nums">
              MP3 · {formatBytes(audio.sizeBytes)}
              {duration > 0 ? ` · ${formatDuration(duration)}` : ''}
            </div>
          </div>
        </div>
        {resumedNotice && (
          <span className="text-xs text-[#347653] font-medium tabular-nums">
            გაგრძელებულია {formatDuration(audio.savedPositionSec)}-დან
          </span>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-lg bg-[#FCEFEE] border border-[#F2CECC] px-3 py-2 text-xs text-[#992F2B]">
          {error}
        </div>
      )}

      {/* Scrubber */}
      <div className="space-y-1.5 mb-4">
        <input
          type="range"
          min={0}
          max={duration > 0 ? duration : 100}
          step={0.5}
          value={Math.min(currentTime, duration > 0 ? duration : 100)}
          onChange={(e) => seekTo(Number(e.target.value))}
          className="prepex-range w-full"
          aria-label="აუდიოს გადახვევა"
        />
        <div className="flex items-center justify-between text-xs text-[#6E7A70] tabular-nums">
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => seekTo(currentTime - 10)}
            className="w-9 h-9 rounded-lg bg-white border border-[#E1E2D7] text-[#3F4A41] hover:bg-[#EDF2ED] flex items-center justify-center transition-colors"
            title="10 წამით უკან"
            aria-label="10 წამით უკან"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="h-10 px-5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            {playing ? 'პაუზა' : 'მოსმენა'}
          </button>
          <button
            type="button"
            onClick={() => seekTo(currentTime + 10)}
            className="w-9 h-9 rounded-lg bg-white border border-[#E1E2D7] text-[#3F4A41] hover:bg-[#EDF2ED] flex items-center justify-center transition-colors"
            title="10 წამით წინ"
            aria-label="10 წამით წინ"
          >
            <RotateCw size={15} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={cycleSpeed}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#E1E2D7] text-xs font-medium text-[#2F3B31] hover:bg-[#EDF2ED] tabular-nums"
            title="დაკვრის სიჩქარე"
          >
            {speed}×
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#4A574D] hover:bg-white transition-colors"
              aria-label={muted ? 'ხმის ჩართვა' : 'ხმის გამორთვა'}
            >
              {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="prepex-range w-16 sm:w-20"
              aria-label="ხმის რეგულირება"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

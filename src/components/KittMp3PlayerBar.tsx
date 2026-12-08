import React from 'react';
import {
  FolderOpen,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Usb,
  X,
} from 'lucide-react';

interface KittMp3PlayerBarProps {
  isVisible: boolean;
  tracks: File[];
  currentIndex: number;
  currentTrack: File | null;
  isPlaying: boolean;
  mp3Error: string | null;
  currentTimeSec: number;
  durationSec: number;
  onTogglePlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSelectFiles: () => void;
  onSelectFolder: () => void;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const KittMp3PlayerBar: React.FC<KittMp3PlayerBarProps> = ({
  isVisible,
  tracks,
  currentIndex,
  currentTrack,
  isPlaying,
  mp3Error,
  currentTimeSec,
  durationSec,
  onTogglePlayPause,
  onPrevTrack,
  onNextTrack,
  onSelectFiles,
  onSelectFolder,
  onClose,
}) => {
  if (!isVisible) return null;

  return (
    <section
      aria-label="Reprodutor MP3 Pen Drive"
      className="w-full rounded-[16px] bg-[#0C1017] border border-[#E6FF2B]/55 p-3 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <Usb size={16} className="text-[#E6FF2B] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-orbitron font-bold text-[11px] text-[#F2F6FF]">
                PEN DRIVE MP3
              </span>
              {tracks.length > 0 && (
                <span className="font-mono-tech text-[10px] text-[#E6FF2B]">
                  {String(currentIndex + 1).padStart(2, '0')}/
                  {String(tracks.length).padStart(2, '0')}
                </span>
              )}
            </div>
            <p className="font-mono-tech text-[11px] text-[#00E5FF] truncate">
              {currentTrack
                ? currentTrack.name
                : 'Selecione os arquivos MP3 ou a pasta do Pen Drive'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar reprodutor MP3"
          className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#A7B3C7] hover:text-[#F2F6FF] cursor-pointer shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {mp3Error && (
        <p className="font-mono-tech text-[11px] text-[#E6FF2B] leading-snug">
          {mp3Error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevTrack}
            disabled={tracks.length === 0}
            aria-label="Música anterior"
            className="w-10 h-10 rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-45 border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipBack size={16} />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pausar MP3' : 'Tocar MP3'}
            className="min-h-[40px] rounded-[10px] px-3.5 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10.5px] cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: isPlaying ? '#E6FF2B' : '#131923',
              border: '1px solid #E6FF2B',
              color: isPlaying ? '#06080C' : '#E6FF2B',
            }}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{isPlaying ? 'PAUSAR' : 'TOCAR'}</span>
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            disabled={tracks.length === 0}
            aria-label="Próxima música"
            className="w-10 h-10 rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-45 border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipForward size={16} />
          </button>

          {tracks.length > 0 && (
            <span className="font-mono-tech text-[10.5px] text-[#A7B3C7] ml-1.5">
              {formatDuration(currentTimeSec)} / {formatDuration(durationSec)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectFiles}
            className="min-h-[40px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#00E5FF]/60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer whitespace-nowrap"
          >
            <Music size={14} />
            <span>MP3 PEN DRIVE</span>
          </button>

          <button
            type="button"
            onClick={onSelectFolder}
            className="min-h-[40px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#283244] hover:border-[#E6FF2B]/60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#A7B3C7] cursor-pointer whitespace-nowrap"
          >
            <FolderOpen size={14} />
            <span>PASTA USB</span>
          </button>
        </div>
      </div>
    </section>
  );
};

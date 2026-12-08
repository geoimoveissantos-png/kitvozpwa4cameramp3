import { useCallback, useEffect, useRef, useState } from 'react';

function isMp3OrAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.mp3') ||
    file.type === 'audio/mpeg' ||
    file.type === 'audio/mp3' ||
    file.type.startsWith('audio/')
  );
}

export function useUsbMp3Player(
  onStatusAnnouncement?: (text: string, tag: string) => void
) {
  const [tracks, setTracks] = useState<File[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(false);
  const [mp3Error, setMp3Error] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const revokeActiveUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const ensureAudioElement = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'metadata';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const playTrackAt = useCallback(
    async (index: number, listOverride?: File[]) => {
      const list = listOverride ?? tracksRef.current;
      if (list.length === 0) return;
      const safeIndex = ((index % list.length) + list.length) % list.length;
      const file = list[safeIndex];

      const audio = ensureAudioElement();
      audio.pause();
      revokeActiveUrl();

      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      audio.src = url;
      audio.currentTime = 0;

      setCurrentIndex(safeIndex);
      setCurrentTimeSec(0);
      setDurationSec(0);
      setMp3Error(null);
      setIsPlayerVisible(true);

      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setMp3Error(
          'Toque no botão Play para iniciar a reprodução da faixa MP3.'
        );
      }
    },
    [ensureAudioElement, revokeActiveUrl]
  );

  // Wire audio element events
  useEffect(() => {
    const audio = ensureAudioElement();

    const handleEnded = () => {
      const list = tracksRef.current;
      if (list.length === 0) {
        setIsPlaying(false);
        return;
      }
      const nextIdx = (currentIndexRef.current + 1) % list.length;
      playTrackAt(nextIdx);
    };

    const handleTimeUpdate = () => {
      setCurrentTimeSec(Math.floor(audio.currentTime || 0));
    };

    const handleLoadedMetadata = () => {
      setDurationSec(
        Number.isFinite(audio.duration) ? Math.floor(audio.duration) : 0
      );
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleError = () => {
      setIsPlaying(false);
      setMp3Error('Não foi possível reproduzir este arquivo MP3.');
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
    };
  }, [ensureAudioElement, playTrackAt]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      revokeActiveUrl();
    };
  }, [revokeActiveUrl]);

  const openFilePicker = useCallback(() => {
    setIsPlayerVisible(true);
    setMp3Error(null);
    fileInputRef.current?.click();
  }, []);

  const openFolderPicker = useCallback(() => {
    setIsPlayerVisible(true);
    setMp3Error(null);
    folderInputRef.current?.click();
  }, []);

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;

      const allAudio = Array.from(fileList).filter(isMp3OrAudioFile);
      const mp3Only = allAudio.filter(
        (f) =>
          f.name.toLowerCase().endsWith('.mp3') ||
          f.type === 'audio/mpeg' ||
          f.type === 'audio/mp3'
      );
      const chosen = (mp3Only.length > 0 ? mp3Only : allAudio).sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR', { numeric: true })
      );

      if (chosen.length === 0) {
        setMp3Error('Nenhum arquivo MP3 encontrado no Pen Drive selecionado.');
        setIsPlayerVisible(true);
        return;
      }

      setTracks(chosen);
      setMp3Error(null);
      playTrackAt(0, chosen);
      onStatusAnnouncement?.(
        `${chosen.length} ${chosen.length === 1 ? 'música MP3 carregada' : 'músicas MP3 carregadas'} do Pen Drive. Tocando agora: ${chosen[0].name}.`,
        'PEN DRIVE MP3'
      );
    },
    [onStatusAnnouncement, playTrackAt]
  );

  const togglePlayPause = useCallback(async () => {
    const list = tracksRef.current;
    if (list.length === 0) {
      openFilePicker();
      return;
    }

    const audio = ensureAudioElement();
    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
    } else if (audio.src) {
      try {
        await audio.play();
        setIsPlaying(true);
        setMp3Error(null);
      } catch {
        setMp3Error('Toque em Play para retomar a faixa MP3.');
      }
    } else {
      playTrackAt(currentIndexRef.current);
    }
  }, [ensureAudioElement, openFilePicker, playTrackAt]);

  const handleTocarMp3Press = useCallback(() => {
    setIsPlayerVisible(true);
    if (tracksRef.current.length === 0) {
      openFilePicker();
    } else {
      togglePlayPause();
    }
  }, [openFilePicker, togglePlayPause]);

  const nextTrack = useCallback(() => {
    if (tracksRef.current.length === 0) return;
    playTrackAt(currentIndexRef.current + 1);
  }, [playTrackAt]);

  const prevTrack = useCallback(() => {
    if (tracksRef.current.length === 0) return;
    playTrackAt(currentIndexRef.current - 1);
  }, [playTrackAt]);

  const pausePlayback = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const closePlayer = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsPlayerVisible(false);
  }, []);

  const currentTrack =
    tracks.length > 0 ? tracks[currentIndex] ?? tracks[0] : null;

  return {
    tracks,
    currentIndex,
    currentTrack,
    isPlaying,
    isPlayerVisible,
    mp3Error,
    currentTimeSec,
    durationSec,
    fileInputRef,
    folderInputRef,
    openFilePicker,
    openFolderPicker,
    handleFilesSelected,
    handleTocarMp3Press,
    togglePlayPause,
    nextTrack,
    prevTrack,
    playTrackAt,
    pausePlayback,
    closePlayer,
    setIsPlayerVisible,
  };
}

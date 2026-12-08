import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Download,
  FolderArchive,
  Maximize2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { CapturedMediaItem } from '../services/mediaArchiveDb';

interface MediaArchiveModalProps {
  isOpen: boolean;
  items: CapturedMediaItem[];
  onClose: () => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

type FilterMode = 'all' | 'photo' | 'video';

export const MediaArchiveModal: React.FC<MediaArchiveModalProps> = ({
  isOpen,
  items,
  onClose,
  onDeleteItem,
  onClearAll,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  const objectUrls = useMemo(() => {
    const map = new Map<string, string>();
    if (!isOpen) return map;
    for (const item of items) {
      map.set(item.id, URL.createObjectURL(item.blob));
    }
    return map;
  }, [isOpen, items]);

  useEffect(() => {
    return () => {
      for (const url of objectUrls.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [objectUrls]);

  if (!isOpen) return null;

  const filteredItems = items.filter((item) => {
    if (filter === 'all') return true;
    return item.type === filter;
  });

  const previewItem =
    previewItemId ? items.find((item) => item.id === previewItemId) ?? null : null;

  const handleDownload = (item: CapturedMediaItem) => {
    const url = objectUrls.get(item.id);
    if (!url) return;
    const ext =
      item.type === 'photo'
        ? 'jpg'
        : item.mimeType.includes('mp4')
          ? 'mp4'
          : 'webm';
    const safeStamp = item.formattedDateTime
      .replace(/[/]/g, '-')
      .replace(/[: ]/g, '_');
    const a = document.createElement('a');
    a.href = url;
    a.download = `KITT_${item.type}_${safeStamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Arquivo de Mídia K.I.T.T."
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-[20px] bg-[#0C1017] border border-[#283244] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#283244] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderArchive size={18} className="text-[#22E65A] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-orbitron font-bold text-sm text-[#F2F6FF] truncate">
                ARQUIVO DE MÍDIA K.I.T.T.
              </h2>
              <p className="font-mono-tech text-[11px] text-[#A7B3C7] truncate">
                {items.length}{' '}
                {items.length === 1 ? 'registro salvo' : 'registros salvos'} com
                data e hora no rodapé
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="min-h-[40px] rounded-lg bg-[#3E0E13]/70 hover:bg-[#FF1E27] border border-[#FF1E27]/60 px-2.5 py-1.5 font-orbitron font-bold text-[10px] text-[#F2F6FF] cursor-pointer transition-colors whitespace-nowrap"
              >
                LIMPAR TUDO
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar arquivo"
              className="w-10 h-10 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#F2F6FF] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-2.5 border-b border-[#283244]/70 flex items-center gap-2 shrink-0">
          {(
            [
              { id: 'all', label: `TODOS (${items.length})` },
              {
                id: 'photo',
                label: `FOTOS (${items.filter((i) => i.type === 'photo').length})`,
              },
              {
                id: 'video',
                label: `VÍDEOS (${items.filter((i) => i.type === 'video').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className="min-h-[36px] rounded-lg px-3 py-1 font-orbitron font-bold text-[10px] border transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: filter === tab.id ? '#00E5FF' : '#131923',
                borderColor: filter === tab.id ? '#00E5FF' : '#283244',
                color: filter === tab.id ? '#06080C' : '#A7B3C7',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredItems.length === 0 ? (
            <div className="min-h-[240px] flex flex-col items-center justify-center text-center gap-2 px-4">
              <FolderArchive size={32} className="text-[#69768E]" />
              <p className="font-orbitron font-bold text-xs text-[#A7B3C7]">
                NENHUMA MÍDIA NO ARQUIVO
              </p>
              <p className="text-xs text-[#69768E] max-w-sm">
                Abra a câmera do dispositivo e use as funções FOTO ou GRAVAR
                para armazenar registros com data e hora aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredItems.map((item) => {
                const mediaUrl = objectUrls.get(item.id) || '';
                return (
                  <article
                    key={item.id}
                    className="rounded-xl bg-[#131923] border border-[#283244] overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#040508] flex items-center justify-center overflow-hidden">
                      {item.type === 'photo' ? (
                        <img
                          src={mediaUrl}
                          alt={`Foto KITT ${item.formattedDateTime}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <video
                          src={mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => setPreviewItemId(item.id)}
                        title="Ampliar mídia"
                        aria-label="Ampliar mídia"
                        className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-[#06080C]/80 border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#F2F6FF] cursor-pointer"
                      >
                        <Maximize2 size={14} />
                      </button>
                    </div>

                    {/* Footer ("rodapé da mídia") with Date, Time, Type & Actions */}
                    <footer className="px-3 py-2 bg-[#090C12] border-t border-[#283244] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono-tech text-[#F2F6FF]">
                          {item.type === 'photo' ? (
                            <Camera size={12} className="text-[#00E5FF] shrink-0" />
                          ) : (
                            <Video size={12} className="text-[#FF4D55] shrink-0" />
                          )}
                          <span className="truncate">
                            {item.formattedDateTime}
                          </span>
                        </div>
                        <p className="font-mono-tech text-[10px] text-[#69768E] truncate">
                          {item.type === 'photo'
                            ? 'FOTO'
                            : `VÍDEO ${item.durationSec ?? 0}s`}{' '}
                          · {item.cameraLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownload(item)}
                          title="Baixar mídia"
                          aria-label="Baixar mídia"
                          className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#00E5FF] cursor-pointer"
                        >
                          <Download size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          title="Excluir mídia"
                          aria-label="Excluir mídia"
                          className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#FF4D55] cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox Preview */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização de Mídia"
          className="fixed inset-0 z-60 bg-black/92 flex flex-col items-center justify-center p-4 gap-3"
        >
          <div className="w-full max-w-4xl flex items-center justify-between">
            <span className="font-mono-tech text-xs text-[#00E5FF]">
              {previewItem.type === 'photo' ? 'FOTO' : 'VÍDEO'} ·{' '}
              {previewItem.cameraLabel}
            </span>
            <button
              type="button"
              onClick={() => setPreviewItemId(null)}
              className="min-h-[40px] rounded-lg bg-[#131923] border border-[#283244] px-3 py-1.5 flex items-center gap-1.5 text-xs font-orbitron font-bold text-[#F2F6FF] cursor-pointer"
            >
              <X size={15} />
              FECHAR
            </button>
          </div>

          <div className="max-w-4xl w-full max-h-[75vh] bg-[#040508] border border-[#283244] rounded-xl overflow-hidden flex items-center justify-center">
            {previewItem.type === 'photo' ? (
              <img
                src={objectUrls.get(previewItem.id) || ''}
                alt={`Preview ${previewItem.formattedDateTime}`}
                className="max-h-[75vh] w-auto object-contain"
              />
            ) : (
              <video
                src={objectUrls.get(previewItem.id) || ''}
                controls
                autoPlay
                playsInline
                className="max-h-[75vh] w-auto object-contain"
              />
            )}
          </div>

          <div className="font-mono-tech text-xs text-[#F2F6FF]">
            {previewItem.formattedDateTime}
          </div>
        </div>
      )}
    </div>
  );
};

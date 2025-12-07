'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Music,
  MessageCircle,
  Image as ImageIcon,
} from 'lucide-react';

interface Panel {
  id: string;
  order: number;
  imageUrl: string;
  duration: number;
  startTime: number;
  dialogues: {
    id: string;
    text: string;
    audioUrl?: string;
    audioDuration?: number;
    startTime: number;
    character?: {
      name: string;
      color: string;
    };
  }[];
}

interface BgmTrack {
  id: string;
  name: string;
  audioUrl: string;
  startTime: number;
  endTime?: number;
  volume: number;
}

interface TimelineProps {
  panels: Panel[];
  bgmTracks?: BgmTrack[];
  totalDuration: number;
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (time: number) => void;
  onPlayPause: () => void;
  onPanelSelect: (panelId: string) => void;
  selectedPanelId?: string;
}

export function Timeline({
  panels,
  bgmTracks = [],
  totalDuration,
  currentTime,
  isPlaying,
  onTimeChange,
  onPlayPause,
  onPanelSelect,
  selectedPanelId,
}: TimelineProps) {
  const [zoom, setZoom] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const timelineRef = useRef<HTMLDivElement>(null);

  const pixelsPerSecond = 50 * zoom;
  const timelineWidth = Math.max(totalDuration * pixelsPerSecond, 800);

  // Generate time markers
  const markerInterval = zoom >= 2 ? 1 : zoom >= 1 ? 5 : 10;
  const markers = [];
  for (let t = 0; t <= totalDuration; t += markerInterval) {
    markers.push(t);
  }

  const handleTimelineClick = (e: React.MouseEvent) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const scrollLeft = timelineRef.current.scrollLeft;
    const x = e.clientX - rect.left + scrollLeft;
    const time = x / pixelsPerSecond;
    onTimeChange(Math.max(0, Math.min(totalDuration, time)));
  };

  const handleMouseDown = () => {
    setIsDragging(true);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const scrollLeft = timelineRef.current.scrollLeft;
    const x = e.clientX - rect.left + scrollLeft;
    const time = x / pixelsPerSecond;
    onTimeChange(Math.max(0, Math.min(totalDuration, time)));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-card border-t border-border">
      {/* Controls */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onTimeChange(0)}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
            title="처음으로"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={onPlayPause}
            className="p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => onTimeChange(totalDuration)}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
            title="끝으로"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <div className="w-px h-6 bg-border mx-2" />
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-sm font-mono">
            {formatTime(currentTime)} / {formatTime(totalDuration)}
          </span>
          <div className="flex items-center gap-1 border border-border rounded-lg">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              className="p-1.5 hover:bg-muted transition-colors"
              disabled={zoom <= 0.5}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(Math.min(4, zoom + 0.25))}
              className="p-1.5 hover:bg-muted transition-colors"
              disabled={zoom >= 4}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Timeline Area */}
      <div
        ref={timelineRef}
        className="relative overflow-x-auto overflow-y-hidden"
        style={{ height: '200px' }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div style={{ width: timelineWidth, minWidth: '100%' }}>
          {/* Time Ruler */}
          <div className="h-6 border-b border-border relative bg-muted/30">
            {markers.map((time) => (
              <div
                key={time}
                className="absolute top-0 h-full flex flex-col items-center"
                style={{ left: time * pixelsPerSecond }}
              >
                <span className="text-[10px] text-muted-foreground">
                  {formatTime(time)}
                </span>
                <div className="flex-1 w-px bg-border" />
              </div>
            ))}
          </div>

          {/* Panel Track */}
          <div className="relative h-16 border-b border-border">
            <div className="absolute left-0 top-0 h-full w-16 bg-muted/50 flex items-center justify-center text-xs text-muted-foreground z-10 border-r border-border">
              <ImageIcon className="w-4 h-4 mr-1" />
              패널
            </div>
            <div className="ml-16 h-full relative">
              {panels.map((panel) => (
                <button
                  key={panel.id}
                  onClick={() => onPanelSelect(panel.id)}
                  className={`absolute top-1 bottom-1 rounded overflow-hidden border-2 transition-colors ${
                    selectedPanelId === panel.id
                      ? 'border-primary'
                      : 'border-transparent hover:border-primary/50'
                  }`}
                  style={{
                    left: (panel.startTime ?? panel.order * 5) * pixelsPerSecond,
                    width: panel.duration * pixelsPerSecond - 2,
                  }}
                >
                  <img
                    src={panel.imageUrl}
                    alt={`Panel ${panel.order + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 right-0 px-1 py-0.5 bg-black/70 text-[10px] text-white">
                    {panel.order + 1}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Dialogue Track */}
          <div className="relative h-10 border-b border-border">
            <div className="absolute left-0 top-0 h-full w-16 bg-muted/50 flex items-center justify-center text-xs text-muted-foreground z-10 border-r border-border">
              <MessageCircle className="w-4 h-4 mr-1" />
              대사
            </div>
            <div className="ml-16 h-full relative">
              {panels.flatMap((panel) =>
                panel.dialogues.map((dialogue) => {
                  const panelStart = panel.startTime ?? panel.order * 5;
                  const dialogueStart = panelStart + (dialogue.startTime ?? 0);
                  const duration = dialogue.audioDuration || 2;
                  return (
                    <div
                      key={dialogue.id}
                      className="absolute top-1 bottom-1 rounded px-1 flex items-center text-[10px] text-white overflow-hidden"
                      style={{
                        left: dialogueStart * pixelsPerSecond,
                        width: duration * pixelsPerSecond - 2,
                        backgroundColor: dialogue.character?.color || '#6366f1',
                      }}
                      title={dialogue.text}
                    >
                      {dialogue.text.substring(0, 20)}
                      {dialogue.text.length > 20 && '...'}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* BGM Track */}
          <div className="relative h-10 border-b border-border">
            <div className="absolute left-0 top-0 h-full w-16 bg-muted/50 flex items-center justify-center text-xs text-muted-foreground z-10 border-r border-border">
              <Music className="w-4 h-4 mr-1" />
              BGM
            </div>
            <div className="ml-16 h-full relative">
              {bgmTracks.map((track) => (
                <div
                  key={track.id}
                  className="absolute top-1 bottom-1 rounded px-2 flex items-center text-[10px] text-white bg-green-600"
                  style={{
                    left: track.startTime * pixelsPerSecond,
                    width:
                      ((track.endTime || totalDuration) - track.startTime) *
                        pixelsPerSecond -
                      2,
                  }}
                  title={track.name}
                >
                  <Music className="w-3 h-3 mr-1 flex-shrink-0" />
                  {track.name}
                </div>
              ))}
            </div>
          </div>

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 pointer-events-none"
            style={{ left: 64 + currentTime * pixelsPerSecond }}
          >
            <div className="w-3 h-3 bg-red-500 rounded-full -translate-x-1/2 -translate-y-1/2" />
          </div>

          {/* Click Area */}
          <div
            className="absolute top-6 left-16 right-0 bottom-0 cursor-pointer"
            onClick={handleTimelineClick}
            onMouseDown={handleMouseDown}
          />
        </div>
      </div>
    </div>
  );
}

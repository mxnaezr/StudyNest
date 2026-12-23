import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

type MoodKind = 'lofi' | 'rain' | 'piano' | 'nature';
type RepeatMode = 'off' | 'all' | 'one';

interface TrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  kind: MoodKind;
  imported?: boolean;
  fileMeta?: string;
}

interface PlaylistItem {
  id: string;
  name: string;
  durationLabel: string;
  trackIds: string[];
}

interface PendingImport {
  id: string;
  fileName: string;
  meta: string;
  kind: MoodKind;
  checked: boolean;
}

const TRACKS: TrackItem[] = [
  {
    id: 'window-seat',
    title: 'Window seat',
    artist: 'StudyNest',
    album: 'Lo-fi with a little rain',
    durationSec: 228,
    kind: 'rain',
  },
  {
    id: 'evening-rain',
    title: 'Evening rain',
    artist: 'Imported',
    album: 'MP3 · 4:20',
    durationSec: 260,
    kind: 'rain',
    imported: true,
    fileMeta: 'MP3 · 4:20',
  },
  {
    id: 'soft-piano',
    title: 'Soft piano',
    artist: 'Imported',
    album: 'WAV · 3:42',
    durationSec: 222,
    kind: 'piano',
    imported: true,
    fileMeta: 'WAV · 3:42',
  },
  {
    id: 'quiet-desk',
    title: 'Quiet desk',
    artist: 'StudyNest',
    album: 'Warm drone & keys',
    durationSec: 300,
    kind: 'lofi',
  },
  {
    id: 'canopy-breeze',
    title: 'Canopy breeze',
    artist: 'StudyNest',
    album: 'Leaves & distant birds',
    durationSec: 245,
    kind: 'nature',
  },
];

const MOOD_CARDS: {
  kind: MoodKind;
  title: string;
  meta: string;
  bg: string;
  icon: keyof typeof Feather.glyphMap;
  trackId: string;
}[] = [
  { kind: 'lofi', title: 'Lo-fi', meta: '24 tracks · 1h 25m', bg: '#EFE6D5', icon: 'headphones', trackId: 'quiet-desk' },
  { kind: 'rain', title: 'Rain', meta: '18 tracks · 1h 14m', bg: '#E3ECEA', icon: 'cloud-rain', trackId: 'window-seat' },
  { kind: 'piano', title: 'Piano', meta: '20 tracks · 1h 02m', bg: '#E5ECE2', icon: 'music', trackId: 'soft-piano' },
  { kind: 'nature', title: 'Nature sounds', meta: '16 tracks · 58m', bg: '#EFE6D5', icon: 'feather', trackId: 'canopy-breeze' },
];

const INITIAL_PLAYLISTS: PlaylistItem[] = [
  { id: 'pl-deep', name: 'Deep work', durationLabel: '12 tracks · 42m', trackIds: ['window-seat', 'evening-rain', 'soft-piano'] },
  { id: 'pl-slow', name: 'Slow mornings', durationLabel: '8 tracks · 26m', trackIds: ['soft-piano', 'canopy-breeze'] },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function WindowArtwork({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.artFrame, compact && styles.artFrameCompact]}>
      <View style={[styles.windowArch, compact && styles.windowArchCompact]}>
        <View style={styles.windowMullion} />
        <View style={styles.hillBack} />
        <View style={styles.hillFront} />
      </View>
      <View style={[styles.deskTop, compact && styles.deskTopCompact]}>
        <View style={styles.lampBase} />
        <View style={styles.openBook} />
        <View style={styles.potPlant} />
      </View>
      {!compact && (
        <View style={styles.deskLegsRow}>
          <View style={styles.leg} />
          <View style={styles.leg} />
        </View>
      )}
    </View>
  );
}

export default function MusicScreen() {
  const router = useRouter();

  const [tab, setTab] = useState<'discover' | 'library'>('discover');
  const [tracks, setTracks] = useState<TrackItem[]>(TRACKS);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>(INITIAL_PLAYLISTS);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({ 'window-seat': true });

  const [currentTrackId, setCurrentTrackId] = useState<string>('window-seat');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(81);
  const [volume, setVolume] = useState<number>(0.68);
  const [volBarWidth, setVolBarWidth] = useState<number>(220);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(30);

  const [nowPlayingOpen, setNowPlayingOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState<boolean>(false);

  const [pendingImports, setPendingImports] = useState<PendingImport[]>([
    { id: 'imp-1', fileName: 'Evening-rain.mp3', meta: 'MP3 · 4:20', kind: 'rain', checked: true },
    { id: 'imp-2', fileName: 'Soft-piano.wav', meta: 'WAV · 3:42', kind: 'piano', checked: true },
  ]);
  const [importTargetPlaylistId, setImportTargetPlaylistId] = useState<string>('pl-deep');

  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [playlistNameDraft, setPlaylistNameDraft] = useState<string>('Deep work');
  const [playlistTrackIds, setPlaylistTrackIds] = useState<string[]>(['window-seat', 'evening-rain', 'soft-piano']);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const stopNodesRef = useRef<(() => void) | null>(null);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0],
    [tracks, currentTrackId]
  );

  const importedTracks = useMemo(() => tracks.filter((t) => t.imported), [tracks]);

  const handleBack = () => {
  if (router.canGoBack()) {
    try {
      router.back();
      return;
    } catch {
      // Fall through to home route if the stack has no previous entry
    }
  }
  router.replace('/plan');
};

  const stopSynth = () => {
    stopNodesRef.current?.();
    stopNodesRef.current = null;
  };

  const startSynth = (track: TrackItem, vol: number) => {
    stopSynth();
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = audioCtxRef.current ?? new AudioCtx();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') void ctx.resume();

    const gain = ctx.createGain();
    gain.gain.value = vol <= 0 ? 0 : Math.min(0.5, vol * 0.25);
    gain.connect(ctx.destination);
    gainRef.current = gain;

    if (track.kind === 'piano') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.value = 261.63;
      o2.frequency.value = 392.0;
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      o2.connect(g2);
      g2.connect(gain);
      o1.connect(gain);
      o1.start();
      o2.start();
      stopNodesRef.current = () => {
        try {
          o1.stop();
          o2.stop();
          o1.disconnect();
          o2.disconnect();
          gain.disconnect();
        } catch {}
      };
    } else {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = track.kind === 'rain' ? (last + 0.08 * w) / 1.08 : (last + 0.025 * w) / 1.025;
        ch[i] = last * (track.kind === 'nature' ? 1.8 : 2.3);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = track.kind === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = track.kind === 'rain' ? 980 : track.kind === 'nature' ? 1400 : 420;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      stopNodesRef.current = () => {
        try {
          src.stop();
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {}
      };
    }
  };

  useEffect(() => {
    if (isPlaying) startSynth(currentTrack, volume);
    else stopSynth();
    return () => stopSynth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrackId]);

  useEffect(() => {
    if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setTargetAtTime(
        volume <= 0 ? 0 : Math.min(0.5, volume * 0.25),
        audioCtxRef.current.currentTime,
        0.05
      );
    }
  }, [volume]);

  const playTrack = (id: string, openFull = true) => {
    setCurrentTrackId(id);
    setElapsedSec(0);
    setIsPlaying(true);
    if (openFull) setNowPlayingOpen(true);
  };

  const stepTrack = (dir: -1 | 1, openFull = true) => {
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = shuffle
      ? Math.floor(Math.random() * tracks.length)
      : (idx + dir + tracks.length) % tracks.length;
    playTrack(tracks[nextIdx].id, openFull);
  };

  const cycleRepeatMode = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          if (repeatMode === 'one') {
            startSynth(currentTrack, volume);
            return 0;
          }
          if (repeatMode === 'all') {
            stepTrack(1, nowPlayingOpen);
            return 0;
          }
          setIsPlaying(false);
          return currentTrack.durationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrack.durationSec, currentTrackId, repeatMode, shuffle, volume, nowPlayingOpen]);

  useEffect(() => {
    if (!isPlaying || sleepMinutes === null) return;
    const t = setTimeout(() => setIsPlaying(false), sleepMinutes * 60 * 1000);
    return () => clearTimeout(t);
  }, [isPlaying, sleepMinutes]);

  const handleReplay = () => {
    setElapsedSec(0);
    setIsPlaying(true);
    startSynth(currentTrack, volume);
  };

  const handleBrowseFiles = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.multiple = true;
    input.onchange = () => {
      const files = Array.from(input.files || []);
      if (!files.length) return;
      const mapped: PendingImport[] = files.map((f, i) => ({
        id: `browse-${Date.now()}-${i}`,
        fileName: f.name,
        meta: `${(f.name.split('.').pop() || 'AUDIO').toUpperCase()} · Local`,
        kind: f.name.toLowerCase().includes('piano') ? 'piano' : 'rain',
        checked: true,
      }));
      setPendingImports((prev) => [...mapped, ...prev]);
    };
    input.click();
  };

  const handleConfirmImport = () => {
    const selected = pendingImports.filter((p) => p.checked);
    if (!selected.length) return;

    const createdTracks: TrackItem[] = selected.map((p, i) => ({
      id: `imp-track-${Date.now()}-${i}`,
      title: p.fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      artist: 'Imported',
      album: p.meta,
      durationSec: 210,
      kind: p.kind,
      imported: true,
      fileMeta: p.meta,
    }));

    setTracks((prev) => [...createdTracks, ...prev]);
    const newIds = createdTracks.map((t) => t.id);
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === importTargetPlaylistId
          ? { ...pl, trackIds: [...newIds, ...pl.trackIds] }
          : pl
      )
    );
    setImportModalOpen(false);
    setTab('library');
  };

  const openPlaylistEditor = (pl?: PlaylistItem) => {
    if (pl) {
      setEditingPlaylistId(pl.id);
      setPlaylistNameDraft(pl.name);
      setPlaylistTrackIds(pl.trackIds);
    } else {
      setEditingPlaylistId(null);
      setPlaylistNameDraft('Focus mix');
      setPlaylistTrackIds([currentTrack.id]);
    }
    setPlaylistModalOpen(true);
  };

  const handleSavePlaylist = () => {
    const name = playlistNameDraft.trim() || 'Untitled playlist';
    const totalMins = Math.max(
      1,
      Math.round(
        tracks
          .filter((t) => playlistTrackIds.includes(t.id))
          .reduce((sum, t) => sum + t.durationSec, 0) / 60
      )
    );
    if (editingPlaylistId) {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === editingPlaylistId
            ? { ...pl, name, trackIds: playlistTrackIds, durationLabel: `${playlistTrackIds.length} tracks · ${totalMins}m` }
            : pl
        )
      );
    } else {
      const item: PlaylistItem = {
        id: `pl-${Date.now()}`,
        name,
        durationLabel: `${playlistTrackIds.length} tracks · ${totalMins}m`,
        trackIds: playlistTrackIds,
      };
      setPlaylists((prev) => [item, ...prev]);
    }
    setPlaylistModalOpen(false);
    setTab('library');
  };

  const progressRatio = Math.min(1, elapsedSec / Math.max(1, currentTrack.durationSec));
  const selectedImportCount = pendingImports.filter((p) => p.checked).length;
  const draftMinutes = Math.max(
    1,
    Math.round(
      tracks
        .filter((t) => playlistTrackIds.includes(t.id))
        .reduce((sum, t) => sum + t.durationSec, 0) / 60
    )
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={handleBack} accessibilityLabel="Go back">
            <Feather name="chevron-left" size={20} color="#3B5241" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>
              {tab === 'discover' ? 'A softer soundtrack' : 'Your sound space'}
            </Text>
            <Text style={styles.pageSub}>
              {tab === 'discover'
                ? 'Find your focus, one sound at a time.'
                : 'Calm sounds, your way.'}
            </Text>
          </View>
        </View>

        <View style={styles.segRow}>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'discover' && styles.segActive]}
            onPress={() => setTab('discover')}
          >
            <Text style={[styles.segText, tab === 'discover' && styles.segTextActive]}>Discover</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'library' && styles.segActive]}
            onPress={() => setTab('library')}
          >
            <Text style={[styles.segText, tab === 'library' && styles.segTextActive]}>My library</Text>
          </TouchableOpacity>
        </View>

        {tab === 'discover' ? (
          <>
            <View style={styles.heroCard}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.heroEyebrow}>MADE FOR YOUR STUDYNEST</Text>
                <Text style={styles.heroTitle}>Rainy library</Text>
                <Text style={styles.heroDesc}>A quiet corner for your mind.</Text>
                <TouchableOpacity
                  style={styles.heroCta}
                  onPress={() => playTrack('window-seat', true)}
                >
                  <Feather name="play" size={14} color="#FFFFFF" />
                  <Text style={styles.heroCtaText}>Start listening</Text>
                </TouchableOpacity>
              </View>
              <WindowArtwork compact />
            </View>

            <Text style={styles.sectionTitle}>Set the mood</Text>
            <View style={styles.moodGrid}>
              {MOOD_CARDS.map((card) => (
                <TouchableOpacity
                  key={card.kind}
                  style={[styles.moodTile, { backgroundColor: card.bg }]}
                  onPress={() => playTrack(card.trackId, true)}
                >
                  <View style={styles.moodTop}>
                    <Feather name={card.icon} size={20} color="#4B6251" />
                    <Feather name="play" size={15} color="#4B6251" />
                  </View>
                  <Text style={styles.moodTitle}>{card.title}</Text>
                  <Text style={styles.moodMeta}>{card.meta}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.primaryPill} onPress={() => openPlaylistEditor()}>
                <Feather name="plus" size={15} color="#FFFFFF" />
                <Text style={styles.primaryPillText}>New playlist</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryPill} onPress={() => setImportModalOpen(true)}>
                <Feather name="upload" size={14} color="#3B5241" />
                <Text style={styles.secondaryPillText}>Import audio</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your playlists</Text>
              <TouchableOpacity onPress={() => openPlaylistEditor(playlists[0])}>
                <Text style={styles.seeAll}>Edit</Text>
              </TouchableOpacity>
            </View>
            {playlists.map((pl) => (
              <TouchableOpacity
                key={pl.id}
                style={styles.listCard}
                onPress={() => playTrack(pl.trackIds[0] || 'window-seat', true)}
              >
                <View style={styles.listIcon}>
                  <Feather name="headphones" size={17} color="#4B6251" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{pl.name}</Text>
                  <Text style={styles.listSub}>{pl.durationLabel}</Text>
                </View>
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    openPlaylistEditor(pl);
                  }}
                >
                  <Feather name="edit-2" size={16} color="#9BA398" />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}

            <Text style={styles.sectionTitle}>Imported audio</Text>
            {importedTracks.map((tr) => (
              <TouchableOpacity
                key={tr.id}
                style={styles.listCard}
                onPress={() => playTrack(tr.id, true)}
              >
                <View style={styles.listIcon}>
                  <Feather name={tr.kind === 'piano' ? 'music' : 'cloud-rain'} size={17} color="#4B6251" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{tr.title}</Text>
                  <Text style={styles.listSub}>{tr.fileMeta || tr.album}</Text>
                </View>
                <Text style={styles.durationLabel}>{formatTime(tr.durationSec)}</Text>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      <TouchableOpacity style={styles.miniBar} onPress={() => setNowPlayingOpen(true)}>
        <WindowArtwork compact />
        <View style={{ flex: 1 }}>
          <Text style={styles.miniTitle}>{currentTrack.title}</Text>
          <Text style={styles.miniSub}>Rainy library · StudyNest</Text>
        </View>
        <TouchableOpacity
          style={styles.miniPlayBtn}
          onPress={(e) => {
            e.stopPropagation();
            setIsPlaying((p) => !p);
          }}
        >
          <Feather name={isPlaying ? 'pause' : 'play'} size={18} color="#3B5241" />
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Compact Centered Now Playing Popup */}
      <Modal
        visible={nowPlayingOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setNowPlayingOpen(false)}
      >
        <View style={styles.npBackdrop}>
          <View style={styles.npCard}>
            <View style={styles.npTop}>
              <TouchableOpacity onPress={() => setNowPlayingOpen(false)}>
                <Feather name="chevron-left" size={22} color="#3B5241" />
              </TouchableOpacity>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.npHeading}>Now playing</Text>
                <Text style={styles.npEyebrow}>FROM RAINY LIBRARY</Text>
              </View>
              <View style={{ width: 22 }} />
            </View>

            <View style={styles.npHeroWrap}>
              <WindowArtwork />
            </View>

            <View style={styles.npTitleRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.npTitle}>{currentTrack.title}</Text>
                <Text style={styles.npSub}>
                  {currentTrack.artist} · {currentTrack.album}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  setFavorites((f) => ({ ...f, [currentTrack.id]: !f[currentTrack.id] }))
                }
              >
                <Feather
                  name="heart"
                  size={20}
                  color={favorites[currentTrack.id] ? '#4F6B56' : '#7E867B'}
                />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 5 }}>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${progressRatio * 100}%` }]} />
              </View>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatTime(elapsedSec)}</Text>
                <Text style={styles.timeText}>{formatTime(currentTrack.durationSec)}</Text>
              </View>
            </View>

            <View style={styles.transportRow}>
              <TouchableOpacity onPress={() => setShuffle((s) => !s)} accessibilityLabel="Shuffle">
                <Feather name="shuffle" size={18} color={shuffle ? '#4F6B56' : '#8A9287'} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => stepTrack(-1, true)} accessibilityLabel="Previous track">
                <Feather name="skip-back" size={21} color="#3B5241" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.npPlayCircle} onPress={() => setIsPlaying((p) => !p)}>
                <Feather name={isPlaying ? 'pause' : 'play'} size={24} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => stepTrack(1, true)} accessibilityLabel="Next track">
                <Feather name="skip-forward" size={21} color="#3B5241" />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleReplay} accessibilityLabel="Replay track">
                <Feather name="rotate-ccw" size={18} color="#3B5241" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={cycleRepeatMode}
                accessibilityLabel={`Repeat mode: ${repeatMode}`}
                style={[styles.repeatBtn, repeatMode !== 'off' && styles.repeatBtnActive]}
              >
                <Feather
                  name="repeat"
                  size={18}
                  color={repeatMode === 'off' ? '#8A9287' : '#FFFFFF'}
                />
                {repeatMode === 'one' && <Text style={styles.repeatOneBadge}>1</Text>}
              </TouchableOpacity>
            </View>

            <View style={styles.volRow}>
              <TouchableOpacity onPress={() => setVolume((v) => (v > 0 ? 0 : 0.68))}>
                <Feather
                  name={volume === 0 ? 'volume-x' : 'volume-2'}
                  size={16}
                  color="#7E867B"
                />
              </TouchableOpacity>
              {Platform.OS === 'web' ? (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  aria-label="Volume"
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  style={{
                    flex: 1,
                    accentColor: '#4F6B56',
                    cursor: 'pointer',
                    height: 18,
                  }}
                />
              ) : (
                <TouchableOpacity
                  style={[styles.barTrack, { flex: 1 }]}
                  onLayout={(e) => setVolBarWidth(e.nativeEvent.layout.width)}
                  onPress={(e) => {
                    const ratio = Math.max(
                      0,
                      Math.min(1, e.nativeEvent.locationX / Math.max(1, volBarWidth))
                    );
                    setVolume(Number(ratio.toFixed(2)));
                  }}
                >
                  <View style={[styles.barFill, { width: `${volume * 100}%` }]} />
                </TouchableOpacity>
              )}
              <Text style={styles.volPct}>{Math.round(volume * 100)}%</Text>
            </View>

            <View style={styles.npPillsRow}>
              <TouchableOpacity
                style={styles.npPill}
                onPress={() => setSleepMinutes((m) => (m === 30 ? 60 : m === 60 ? null : 30))}
              >
                <Feather name="moon" size={14} color="#4F6B56" />
                <Text style={styles.npPillText}>
                  {sleepMinutes ? `Sleep · ${sleepMinutes} min` : 'Sleep · Off'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.npPill}
                onPress={() => {
                  setNowPlayingOpen(false);
                  setTab('library');
                }}
              >
                <Feather name="list" size={14} color="#4F6B56" />
                <Text style={styles.npPillText}>Queue · {tracks.length}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.npFooter}>A small pause for a busy mind.</Text>
          </View>
        </View>
      </Modal>

      {/* Compact Centered Import Audio Popup */}
      <Modal visible={importModalOpen} transparent animationType="slide" onRequestClose={() => setImportModalOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetTop}>
              <TouchableOpacity onPress={() => setImportModalOpen(false)}>
                <Feather name="chevron-left" size={22} color="#3B5241" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Bring your own calm</Text>
                <Text style={styles.pageSub}>Import audio · 100% offline</Text>
              </View>
            </View>

            <View style={styles.dropBox}>
              <Feather name="upload" size={22} color="#4F6B56" />
              <Text style={styles.dropTitle}>Add sounds you love</Text>
              <Text style={styles.dropSub}>Choose from Files on your device. MP3, M4A or WAV · up to 50 MB each.</Text>
              <TouchableOpacity style={styles.browseBtn} onPress={handleBrowseFiles}>
                <Text style={styles.browseBtnText}>Browse files</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Ready to import</Text>
            <ScrollView style={styles.sheetListScroll} contentContainerStyle={{ gap: 8 }}>
              {pendingImports.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.listCard}
                  onPress={() =>
                    setPendingImports((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, checked: !p.checked } : p))
                    )
                  }
                >
                  <Feather name="music" size={17} color="#4B6251" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listTitle}>{item.fileName}</Text>
                    <Text style={styles.listSub}>{item.meta}</Text>
                  </View>
                  <View style={[styles.checkBox, item.checked && styles.checkBoxOn]}>
                    {item.checked && <Feather name="check" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.fieldLabel}>ADD TO PLAYLIST</Text>
            <View style={styles.playlistChips}>
              {playlists.map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  style={[styles.chip, importTargetPlaylistId === pl.id && styles.chipActive]}
                  onPress={() => setImportTargetPlaylistId(pl.id)}
                >
                  <Text style={[styles.chipText, importTargetPlaylistId === pl.id && styles.chipTextActive]}>
                    {pl.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.primaryCtaSheet} onPress={handleConfirmImport}>
              <Text style={styles.primaryCtaText}>Import {selectedImportCount} audio</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Compact Centered Make a Playlist Popup */}
      <Modal visible={playlistModalOpen} transparent animationType="slide" onRequestClose={() => setPlaylistModalOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetTop}>
              <TouchableOpacity onPress={() => setPlaylistModalOpen(false)}>
                <Feather name="chevron-left" size={22} color="#3B5241" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Make a playlist</Text>
                <Text style={styles.pageSub}>Your tracks, your pace</Text>
              </View>
            </View>

            <View style={styles.heroCard}>
              <WindowArtwork compact />
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle}>{playlistNameDraft || 'Deep work'}</Text>
                <Text style={styles.heroDesc}>
                  {playlistTrackIds.length} tracks · {draftMinutes}m
                </Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>NAME OF MIX</Text>
            <TextInput
              style={styles.input}
              value={playlistNameDraft}
              onChangeText={setPlaylistNameDraft}
              placeholder="Deep work"
              placeholderTextColor="#8B9388"
            />

            <Text style={styles.sectionTitle}>Your tracks</Text>
            <ScrollView style={styles.sheetListScroll} contentContainerStyle={{ gap: 8 }}>
              {tracks.map((tr) => {
                const included = playlistTrackIds.includes(tr.id);
                return (
                  <TouchableOpacity
                    key={tr.id}
                    style={styles.listCard}
                    onPress={() =>
                      setPlaylistTrackIds((prev) =>
                        prev.includes(tr.id) ? prev.filter((x) => x !== tr.id) : [...prev, tr.id]
                      )
                    }
                  >
                    <Feather name="menu" size={16} color="#9BA398" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listTitle}>{tr.title}</Text>
                      <Text style={styles.listSub}>
                        {tr.artist} · {formatTime(tr.durationSec)}
                      </Text>
                    </View>
                    <Feather
                      name={included ? 'check-circle' : 'plus-circle'}
                      size={18}
                      color={included ? '#4F6B56' : '#9BA398'}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={styles.primaryCtaSheet} onPress={handleSavePlaylist}>
              <Text style={styles.primaryCtaText}>Save playlist</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F2E8' },
  scroll: { padding: 20, paddingBottom: 100, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { padding: 4 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: '#3B5241' },
  pageSub: { fontSize: 12.5, color: '#7D857A', marginTop: 2 },
  segRow: { flexDirection: 'row', gap: 10 },
  segBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  segActive: { backgroundColor: '#4F6B56' },
  segText: { fontSize: 13.5, fontWeight: '600', color: '#5A635B' },
  segTextActive: { color: '#FFFFFF' },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#E3ECE3',
    borderRadius: 20,
    padding: 16,
  },
  heroEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 0.7, color: '#5C7261' },
  heroTitle: { fontSize: 20, fontWeight: '700', color: '#34493A' },
  heroDesc: { fontSize: 12.5, color: '#6E7A70' },
  heroCta: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#4F6B56',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroCtaText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16.5, fontWeight: '700', color: '#3B5241' },
  seeAll: { fontSize: 12.5, fontWeight: '600', color: '#5C7261' },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  moodTile: { width: '48%', borderRadius: 18, padding: 14, gap: 6 },
  moodTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  moodTitle: { fontSize: 15, fontWeight: '700', color: '#34493A', marginTop: 4 },
  moodMeta: { fontSize: 11.5, color: '#707A71' },
  actionRow: { flexDirection: 'row', gap: 10 },
  primaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#4F6B56',
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryPillText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13.5 },
  secondaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryPillText: { color: '#3B5241', fontWeight: '600', fontSize: 13.5 },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
  },
  listIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E9EFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: { fontSize: 14.5, fontWeight: '700', color: '#34493A' },
  listSub: { fontSize: 12, color: '#7D857A', marginTop: 2 },
  durationLabel: { fontSize: 12, color: '#7D857A', fontWeight: '600' },
  miniBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E3ECE3',
    borderRadius: 18,
    padding: 10,
  },
  miniTitle: { fontSize: 14, fontWeight: '700', color: '#34493A' },
  miniSub: { fontSize: 11.5, color: '#6E7A70' },
  miniPlayBtn: { padding: 8 },
  artFrame: {
    backgroundColor: '#FAF8F2',
    borderRadius: 24,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artFrameCompact: { width: 84, height: 84, borderRadius: 16, padding: 8, overflow: 'hidden' },
  windowArch: {
    width: 136,
    height: 96,
    borderTopLeftRadius: 68,
    borderTopRightRadius: 68,
    borderWidth: 5,
    borderColor: '#B8C9B8',
    backgroundColor: '#E4ECE8',
    overflow: 'hidden',
    position: 'relative',
  },
  windowArchCompact: { width: 52, height: 42, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 2 },
  windowMullion: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 3,
    backgroundColor: '#B8C9B8',
  },
  hillBack: {
    position: 'absolute',
    bottom: 0,
    left: -10,
    right: -10,
    height: 40,
    borderTopLeftRadius: 80,
    borderTopRightRadius: 80,
    backgroundColor: '#A8BCA8',
  },
  hillFront: {
    position: 'absolute',
    bottom: -8,
    left: -15,
    right: -15,
    height: 28,
    borderTopLeftRadius: 90,
    borderTopRightRadius: 90,
    backgroundColor: '#7F9B82',
  },
  deskTop: {
    width: 170,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#D29B63',
    marginTop: -2,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 14,
  },
  deskTopCompact: { width: 64, height: 6, borderRadius: 3 },
  lampBase: { width: 14, height: 22, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#3E5B49' },
  openBook: { width: 42, height: 10, borderRadius: 3, backgroundColor: '#FFFFFF' },
  potPlant: { width: 16, height: 18, borderRadius: 4, backgroundColor: '#C57D56' },
  deskLegsRow: { width: 142, flexDirection: 'row', justifyContent: 'space-between' },
  leg: { width: 8, height: 18, backgroundColor: '#B6814C', borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  npBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(39, 56, 41, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  npCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    backgroundColor: '#F5F2E8',
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  npTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  npHeading: { fontSize: 16, fontWeight: '700', color: '#3B5241' },
  npEyebrow: { fontSize: 9.5, letterSpacing: 0.8, color: '#7D857A' },
  npHeroWrap: { alignItems: 'center', paddingVertical: 2 },
  npTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  npTitle: { fontSize: 21, fontWeight: '700', color: '#34493A' },
  npSub: { fontSize: 12, color: '#7D857A', marginTop: 2 },
  barTrack: { height: 5, borderRadius: 999, backgroundColor: '#DCE3D8', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#4F6B56', borderRadius: 999 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { fontSize: 11, color: '#8A9287' },
  transportRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 2 },
  npPlayCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4F6B56',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  repeatBtnActive: {
    backgroundColor: '#4F6B56',
  },
  repeatOneBadge: {
    position: 'absolute',
    top: 2,
    right: 3,
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 10,
  },
  volRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  volPct: { width: 36, textAlign: 'right', fontSize: 11, fontWeight: '600', color: '#6E7A70' },
  npPillsRow: { flexDirection: 'row', gap: 10 },
  npPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 999,
  },
  npPillText: { fontSize: 12, fontWeight: '600', color: '#3B5241' },
  npFooter: { textAlign: 'center', fontSize: 11, color: '#8A9287' },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(39, 56, 41, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheetCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    backgroundColor: '#F5F2E8',
    borderRadius: 28,
    padding: 20,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  sheetTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: '#3B5241' },
  sheetListScroll: { maxHeight: 240 },
  dropBox: {
    backgroundColor: '#E3ECE3',
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  dropTitle: { fontSize: 16, fontWeight: '700', color: '#34493A' },
  dropSub: { fontSize: 12, color: '#6E7A70', textAlign: 'center' },
  browseBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 22, paddingVertical: 10, borderRadius: 12, marginTop: 4 },
  browseBtnText: { fontWeight: '600', color: '#3B5241' },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#9BA398',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: '#4F6B56', borderColor: '#4F6B56' },
  fieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: '#7D857A' },
  playlistChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  chipActive: { backgroundColor: '#4F6B56' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#3B5241' },
  chipTextActive: { color: '#FFFFFF' },
  input: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 13, fontSize: 14, color: '#34493A' },
  primaryCtaSheet: {
    backgroundColor: '#4F6B56',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryCtaText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
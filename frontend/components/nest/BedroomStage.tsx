import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { PixelPetLayer, PetSpecies, EquippedGear, RoomSlots } from './PixelLayers';

interface BedroomStageProps {
  slots: RoomSlots;
  species: PetSpecies;
  equipped: EquippedGear;
  petName: string;
  selectedSlot?: keyof RoomSlots;
  onSelectSlot?: (slot: keyof RoomSlots) => void;
  compact?: boolean;
}

const SLOT_META: { key: keyof RoomSlots; label: string }[] = [
  { key: 'wallpaper', label: 'Wall' },
  { key: 'plant', label: 'Plant' },
  { key: 'desk', label: 'Desk' },
  { key: 'decor', label: 'Decor' },
];

export function BedroomStage({
  slots,
  species,
  equipped,
  petName,
  selectedSlot,
  onSelectSlot,
  compact = false,
}: BedroomStageProps) {
  const wallBg = slots.wallpaper === 'wp_lofi' ? '#D6DFDF' : '#EAEFE6';
  const floorBg = slots.desk === 'desk_sage' ? '#C7D3C5' : '#D9C5A3';
  const plantGlyph = slots.plant === 'plant_fern' ? '🌿' : slots.plant ? '🌱' : '·';
  const deskGlyph = slots.desk === 'desk_sage' ? '🛋️' : slots.desk ? '🪵' : '·';
  const decorGlyph = slots.decor === 'decor_lamp' ? '🛋️' : slots.decor ? '📚' : '·';

  return (
    <View style={[styles.stage, compact && styles.stageCompact]}>
      <View style={[styles.wall, { backgroundColor: wallBg }]}>
        <View style={styles.windowFrame}>
          <Text style={styles.windowGlyph}>
            {slots.wallpaper === 'wp_lofi' ? '🌙' : '☀️'}
          </Text>
        </View>

        <View style={styles.slotBar}>
          {SLOT_META.map((s) => {
            const active = selectedSlot === s.key;
            const hasItem = Boolean(slots[s.key]);
            return (
              <Pressable
                key={s.key}
                onPress={() => onSelectSlot?.(s.key)}
                style={[styles.slotChip, active && styles.slotChipActive]}
              >
                <Text style={[styles.slotChipText, active && styles.slotChipTextActive]}>
                  {s.label} · {hasItem ? 'On' : 'Empty'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.floor, { backgroundColor: floorBg }]}>
        <Pressable style={styles.propLeft} onPress={() => onSelectSlot?.('plant')}>
          <Text style={styles.propGlyph}>{plantGlyph}</Text>
          <Text style={styles.propCaption}>Plant</Text>
        </Pressable>

        <View style={styles.rug}>
          <PixelPetLayer species={species} equipped={equipped} size={compact ? 'sm' : 'md'} />
          <View style={styles.nameTag}>
            <Text style={styles.nameTagText}>{petName}</Text>
          </View>
        </View>

        <View style={styles.rightStack}>
          <Pressable style={styles.propSmall} onPress={() => onSelectSlot?.('decor')}>
            <Text style={styles.propGlyphSm}>{decorGlyph}</Text>
            <Text style={styles.propCaption}>Decor</Text>
          </Pressable>
          <Pressable style={styles.propSmall} onPress={() => onSelectSlot?.('desk')}>
            <Text style={styles.propGlyphSm}>{deskGlyph}</Text>
            <Text style={styles.propCaption}>Desk</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CED7C8',
    backgroundColor: '#FCFBF8',
  },
  stageCompact: { borderRadius: 18 },
  wall: {
    padding: 14,
    paddingBottom: 20,
    gap: 10,
    minHeight: 132,
    justifyContent: 'space-between',
  },
  windowFrame: {
    alignSelf: 'flex-start',
    backgroundColor: '#FCFBF8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: '#C5D0C1',
  },
  windowGlyph: { fontSize: 20 },
  slotBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slotChip: {
    backgroundColor: 'rgba(252, 251, 248, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D3DBD0',
  },
  slotChipActive: { backgroundColor: '#587863', borderColor: '#587863' },
  slotChipText: { fontSize: 11, fontWeight: '700', color: '#344736' },
  slotChipTextActive: { color: '#FCFBF8' },
  floor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderTopWidth: 4,
    borderTopColor: '#9AA897',
    minHeight: 168,
  },
  propLeft: {
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(252,251,248,0.8)',
    padding: 8,
    borderRadius: 12,
  },
  propGlyph: { fontSize: 28 },
  propGlyphSm: { fontSize: 22 },
  propCaption: { fontSize: 10, fontWeight: '700', color: '#4A5B4C' },
  rug: {
    alignItems: 'center',
    backgroundColor: 'rgba(252,251,248,0.88)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5DDD0',
    gap: 4,
  },
  nameTag: {
    backgroundColor: '#344736',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  nameTagText: { color: '#FCFBF8', fontSize: 10, fontWeight: '800' },
  rightStack: { gap: 8, alignItems: 'center' },
  propSmall: {
    alignItems: 'center',
    backgroundColor: 'rgba(252,251,248,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
  },
});


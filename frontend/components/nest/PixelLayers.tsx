import React from 'react';
import { View, Text } from 'react-native';

export type PetSpecies = 'cat' | 'bunny' | 'frog';
export type DressCategory = 'hats' | 'glasses' | 'outfits' | 'colours';
export type DecorCategory = 'wallpapers' | 'desk' | 'plants' | 'decor';

export type EquippedGear = {
  hat: string | null;
  glasses: string | null;
  outfit: string | null;
  colour: string;
};

export type RoomSlots = {
  wallpaper: string | null;
  desk: string | null;
  plant: string | null;
  decor: string | null;
};

export function PixelPetLayer({
  species,
  equipped,
  size = 'md',
}: {
  species: PetSpecies;
  equipped: EquippedGear;
  size?: 'sm' | 'md' | 'lg';
}) {
  const emoji = species === 'bunny' ? '🐰' : species === 'frog' ? '🐸' : '🐱';
  const fontSize = size === 'lg' ? 84 : size === 'sm' ? 42 : 58;
  const accessory = equipped.hat
    ? ' 🎩'
    : equipped.glasses
    ? ' 👓'
    : equipped.outfit
    ? ' 👕'
    : '';

  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize, textAlign: 'center', opacity: equipped.colour ? 1 : 0.8 }}>
        {emoji}
        {accessory}
      </Text>
    </View>
  );
}

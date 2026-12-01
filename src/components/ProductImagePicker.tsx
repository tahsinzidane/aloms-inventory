import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { colors, radius } from '@/theme';

/**
 * Picks a product photo from the gallery. There is no upload: on native the file
 * is copied into the app's document directory, on web it is stored as a data URI.
 */
export function ProductImagePicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (uri: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function pick() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: Platform.OS === 'web',
      });
      if (result.canceled) return;
      const asset = result.assets[0];

      if (Platform.OS === 'web') {
        // A blob: URL dies on reload, so keep the image inline instead.
        const mime = asset.mimeType ?? 'image/jpeg';
        onChange(asset.base64 ? `data:${mime};base64,${asset.base64}` : asset.uri);
        return;
      }

      const ext = asset.mimeType?.split('/')[1]?.split(';')[0] || asset.fileName?.split('.').pop() || 'jpg';
      const directory = FileSystem.documentDirectory;
      if (!directory) throw new Error('The app storage directory is unavailable.');
      const destination = `${directory}product-${Date.now()}.${ext}`;
      await FileSystem.copyAsync({ from: asset.uri, to: destination });
      onChange(destination);
    } catch (e) {
      Alert.alert('Could not add image', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Product Image</Text>
      <Pressable
        onPress={pick}
        style={styles.preview}
        accessibilityRole="button"
        accessibilityLabel={value ? 'Change product image' : 'Add product image'}
      >
        {value ? (
          <Image source={{ uri: value }} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.plus}>+</Text>
            <Text style={styles.hint}>Add image</Text>
          </View>
        )}
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator />
          </View>
        ) : null}
      </Pressable>
      {value ? (
        <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.remove}>Remove image</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  preview: {
    width: 132,
    height: 132,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 28, fontWeight: '600', color: colors.secondary },
  hint: { fontSize: 12, color: colors.secondary, marginTop: 2 },
  busy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  remove: { fontSize: 13, fontWeight: '600', color: colors.danger, marginTop: 8 },
});

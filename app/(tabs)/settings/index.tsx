import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTextInput } from '@/src/components/AppTextInput';
import { resetAllData } from '@/src/db/queries/reset';
import { useCapitalStore } from '@/src/store/capitalStore';
import { useCartStore } from '@/src/store/cartStore';
import { useStoreSettingsStore } from '@/src/store/storeSettingsStore';
import { colors, fonts, radius } from '@/src/theme';

export default function SettingsScreen() {
  const storeName = useStoreSettingsStore((state) => state.storeName);
  const storeAddress = useStoreSettingsStore((state) => state.storeAddress);
  const storePhone = useStoreSettingsStore((state) => state.storePhone);
  const storeInstagram = useStoreSettingsStore((state) => state.storeInstagram);
  const setStoreName = useStoreSettingsStore((state) => state.setStoreName);
  const setStoreAddress = useStoreSettingsStore((state) => state.setStoreAddress);
  const setStorePhone = useStoreSettingsStore((state) => state.setStorePhone);
  const setStoreInstagram = useStoreSettingsStore((state) => state.setStoreInstagram);
  const [draftStoreName, setDraftStoreName] = useState(storeName);
  const [draftStoreAddress, setDraftStoreAddress] = useState(storeAddress);
  const [draftStorePhone, setDraftStorePhone] = useState(storePhone);
  const [draftStoreInstagram, setDraftStoreInstagram] = useState(storeInstagram);
  const [resetting, setResetting] = useState(false);

  const handleSaveStoreName = () => {
    if (!draftStoreName.trim()) {
      Alert.alert('Nama kosong', 'Nama toko harus diisi.');
      return;
    }
    setStoreName(draftStoreName.trim());
    setStoreAddress(draftStoreAddress.trim());
    setStorePhone(draftStorePhone.trim());
    setStoreInstagram(draftStoreInstagram.trim());
    Alert.alert('Tersimpan', 'Info toko sudah diperbarui.');
  };

  const performReset = async () => {
    setResetting(true);
    try {
      await resetAllData();
      useCapitalStore.getState().setInitialCapital(0);
      useStoreSettingsStore.getState().setStoreName('Nafcaff');
      useStoreSettingsStore.getState().setStoreAddress('Jl. Sidomulyo No.83, Singosari');
      useStoreSettingsStore.getState().setStorePhone('081335030157');
      useStoreSettingsStore.getState().setStoreInstagram('@nafcaff');
      useCartStore.getState().clear();
      setDraftStoreName('Nafcaff');
      setDraftStoreAddress('Jl. Sidomulyo No.83, Singosari');
      setDraftStorePhone('081335030157');
      setDraftStoreInstagram('@nafcaff');
      Alert.alert('Berhasil', 'Semua data sudah direset.');
    } catch (error) {
      Alert.alert('Gagal reset', String(error));
    } finally {
      setResetting(false);
    }
  };

  const handleResetPress = () => {
    Alert.alert(
      'Reset Semua Data?',
      'Semua kategori, produk, modifier, order, riwayat, belanja, modal awal, dan nama toko akan dihapus/dikembalikan ke default. Setting printer (pairing & ukuran label) TIDAK ikut terhapus. Tindakan ini tidak bisa dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Lanjutkan',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Konfirmasi Terakhir', 'Yakin? Semua data akan hilang permanen.', [
              { text: 'Batal', style: 'cancel' },
              { text: 'Ya, Reset Sekarang', style: 'destructive', onPress: performReset },
            ]);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Text style={styles.title}>Pengaturan</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Nama Toko (tampil di nota)</Text>
        <AppTextInput style={styles.input} value={draftStoreName} onChangeText={setDraftStoreName} />
        <Text style={styles.label}>Alamat</Text>
        <AppTextInput style={styles.input} value={draftStoreAddress} onChangeText={setDraftStoreAddress} />
        <Text style={styles.label}>No. WA</Text>
        <AppTextInput style={styles.input} value={draftStorePhone} onChangeText={setDraftStorePhone} />
        <Text style={styles.label}>Instagram</Text>
        <AppTextInput style={styles.input} value={draftStoreInstagram} onChangeText={setDraftStoreInstagram} />
        <Pressable style={styles.saveButton} onPress={handleSaveStoreName}>
          <Text style={styles.saveButtonText}>Simpan</Text>
        </Pressable>
      </View>

      <Link href="/settings/printer" asChild>
        <Pressable style={styles.item}>
          <Text style={styles.itemText}>Koneksi Printer</Text>
        </Pressable>
      </Link>

      <Link href="/settings/sync" asChild>
        <Pressable style={styles.item}>
          <Text style={styles.itemText}>Sinkronisasi Back-Office</Text>
        </Pressable>
      </Link>

      <View style={styles.dangerSection}>
        <Text style={styles.dangerTitle}>Zona Berbahaya</Text>
        <Pressable style={styles.resetButton} onPress={handleResetPress} disabled={resetting}>
          {resetting ? <ActivityIndicator color={colors.destructive} /> : <Text style={styles.resetButtonText}>Reset Semua Data</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12, backgroundColor: colors.background },
  title: { fontSize: 20, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: 8 },
  section: { gap: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  label: { fontSize: 14, fontFamily: fonts.semiBold, color: colors.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 16,
    backgroundColor: colors.card,
  },
  saveButton: { backgroundColor: colors.primary, padding: 12, borderRadius: radius.sm, alignItems: 'center' },
  saveButtonText: { color: colors.onPrimary, fontFamily: fonts.semiBold },
  item: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemText: { fontSize: 16, color: colors.textPrimary, fontFamily: fonts.regular },
  dangerSection: { marginTop: 24, gap: 8 },
  dangerTitle: { fontSize: 13, fontFamily: fonts.semiBold, color: colors.destructive },
  resetButton: {
    borderWidth: 1,
    borderColor: colors.destructive,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  resetButtonText: { color: colors.destructive, fontFamily: fonts.semiBold },
});

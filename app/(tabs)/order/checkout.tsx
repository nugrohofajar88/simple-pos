import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTextInput } from '@/src/components/AppTextInput';
import {
  createOrder,
  getOrderDetail,
  type OrderItemModifierRow,
  type OrderItemRow,
  type OrderRow,
} from '@/src/db/queries/orders';
import { PrinterService } from '@/src/printer/PrinterService';
import { usePrinterStore } from '@/src/printer/printerStore';
import { cartSubtotal, useCartStore } from '@/src/store/cartStore';
import { SyncService } from '@/src/sync/SyncService';
import { colors, fonts, radius } from '@/src/theme';

const PAYMENT_METHODS = ['Cash', 'QRIS', 'Debit'] as const;

type ItemWithModifiers = OrderItemRow & { modifiers: OrderItemModifierRow[] };

export default function CheckoutScreen() {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const clear = useCartStore((state) => state.clear);
  const pairedName = usePrinterStore((state) => state.pairedName);

  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('Cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState<'label' | 'receipt' | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderRow | null>(null);
  const [completedItems, setCompletedItems] = useState<ItemWithModifiers[]>([]);

  const subtotal = cartSubtotal(items);

  const handleConfirm = async () => {
    if (items.length === 0) {
      Alert.alert('Keranjang kosong', 'Tambah item dulu sebelum checkout.');
      return;
    }
    setSaving(true);
    try {
      const order = await createOrder({ items, paymentMethod, customerName, note });
      const detail = await getOrderDetail(order.id);
      clear();
      SyncService.pushOrders().catch(() => {});
      setCompletedOrder(order);
      setCompletedItems(detail?.items ?? []);
    } catch (error) {
      Alert.alert('Gagal menyimpan order', String(error));
    } finally {
      setSaving(false);
    }
  };

  const handlePrintLabel = async () => {
    if (!completedOrder) return;
    setPrinting('label');
    try {
      await PrinterService.printLabelsForOrder(completedOrder, completedItems);
      Alert.alert('Berhasil', 'Label sudah dikirim ke printer.');
    } catch (error) {
      Alert.alert('Gagal cetak label', (error as Error).message ?? String(error));
    } finally {
      setPrinting(null);
    }
  };

  const handlePrintReceipt = async () => {
    if (!completedOrder) return;
    setPrinting('receipt');
    try {
      await PrinterService.printReceiptForOrder(completedOrder, completedItems);
      Alert.alert('Berhasil', 'Nota sudah dikirim ke printer.');
    } catch (error) {
      Alert.alert('Gagal cetak nota', (error as Error).message ?? String(error));
    } finally {
      setPrinting(null);
    }
  };

  if (completedOrder) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.container}>
          <Text style={styles.title}>Order Tersimpan</Text>
          <Text style={styles.orderNumber}>{completedOrder.orderNumber}</Text>

          <Text style={styles.printerStatus}>
            {pairedName ? `Printer: ${pairedName}` : 'Belum ada printer default (atur di Pengaturan)'}
          </Text>

          <View style={styles.printRow}>
            <Pressable style={styles.printButton} onPress={handlePrintLabel} disabled={printing !== null}>
              {printing === 'label' ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.printButtonText}>Cetak Label</Text>
              )}
            </Pressable>
            <Pressable style={styles.printButton} onPress={handlePrintReceipt} disabled={printing !== null}>
              {printing === 'receipt' ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.printButtonText}>Cetak Nota</Text>
              )}
            </Pressable>
          </View>

          <Pressable style={styles.confirmButton} onPress={() => router.push('/order')}>
            <Text style={styles.confirmButtonText}>Selesai</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <Text style={styles.title}>Checkout</Text>

        <Text style={styles.label}>Nama Pelanggan (untuk label)</Text>
        <AppTextInput
          style={styles.noteInput}
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="mis. Budi"
        />

        <Text style={styles.label}>Metode Bayar</Text>
        <View style={styles.methodRow}>
          {PAYMENT_METHODS.map((method) => (
            <Pressable
              key={method}
              style={[styles.methodChip, paymentMethod === method && styles.methodChipActive]}
              onPress={() => setPaymentMethod(method)}
            >
              <Text style={[styles.methodChipText, paymentMethod === method && styles.methodChipTextActive]}>
                {method}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Catatan Order (opsional)</Text>
        <AppTextInput style={styles.noteInput} value={note} onChangeText={setNote} placeholder="mis. meja no. 5" />

        <View style={styles.summaryBlock}>
          {items.map((item) => (
            <View key={item.cartItemId} style={styles.summaryRow}>
              <Text style={styles.summaryText}>
                {item.qty}x {item.productName}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>Rp{subtotal.toLocaleString('id-ID')}</Text>
        </View>

        <Pressable style={styles.confirmButton} onPress={handleConfirm} disabled={saving}>
          <Text style={styles.confirmButtonText}>{saving ? 'Menyimpan...' : 'Konfirmasi & Simpan Order'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: 16 },
  orderNumber: { fontSize: 18, fontFamily: fonts.semiBold, color: colors.textPrimary, marginBottom: 16 },
  printerStatus: { fontSize: 12, color: colors.textMuted, marginBottom: 16, fontFamily: fonts.regular },
  printRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  printButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    padding: 14,
    alignItems: 'center',
  },
  printButtonText: { color: colors.primary, fontFamily: fonts.semiBold },
  label: { fontSize: 14, fontFamily: fonts.semiBold, color: colors.textSecondary, marginBottom: 8 },
  methodRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  methodChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  methodChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  methodChipText: { color: colors.textSecondary, fontFamily: fonts.regular },
  methodChipTextActive: { color: colors.onPrimary, fontFamily: fonts.semiBold },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    fontSize: 14,
    marginBottom: 16,
    backgroundColor: colors.card,
  },
  summaryBlock: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginBottom: 12 },
  summaryRow: { paddingVertical: 4 },
  summaryText: { fontSize: 14, color: colors.textSecondary, fontFamily: fonts.regular },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    marginBottom: 20,
  },
  totalLabel: { fontSize: 16, fontFamily: fonts.semiBold, color: colors.textPrimary },
  totalValue: { fontSize: 18, fontFamily: fonts.bold, color: colors.textPrimary },
  confirmButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: radius.sm,
    alignItems: 'center',
    marginBottom: 32,
  },
  confirmButtonText: { color: colors.onPrimary, fontFamily: fonts.semiBold, fontSize: 16 },
});

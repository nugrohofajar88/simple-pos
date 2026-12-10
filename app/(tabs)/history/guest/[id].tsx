import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTextInput } from '@/src/components/AppTextInput';
import { confirmOrder, fetchOrders, proposeDeliveryFee, rejectOrder, type RemoteOrder } from '@/src/api/reportApi';
import { colors, fonts, radius } from '@/src/theme';

function formatDateTime(isoLike: string): string {
  const date = new Date(isoLike.includes('T') ? isoLike : `${isoLike.replace(' ', 'T')}Z`);
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

const STATUS_LABEL: Record<RemoteOrder['status'], string> = {
  pending_confirmation: 'Menunggu konfirmasi',
  confirmed: 'Dikonfirmasi',
  completed: 'Selesai',
  voided: 'Dibatalkan',
};

export default function GuestOrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<RemoteOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [submitting, setSubmitting] = useState<'propose' | 'confirm' | 'reject' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const orders = await fetchOrders();
      setOrder(orders.find((o) => o.id === Number(id)) ?? null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Text>Order tidak ditemukan.</Text>
      </View>
    );
  }

  const handlePropose = async () => {
    const fee = parseInt(deliveryFee || '0', 10) || 0;
    setSubmitting('propose');
    try {
      await proposeDeliveryFee(order.id, fee);
      Alert.alert('Terkirim', 'Perkiraan ongkir & total sudah dikirim ke customer via WA. Tunggu balasannya, lalu tekan "Konfirmasi Pesanan" kalau customer sudah OK.');
    } catch (error) {
      Alert.alert('Gagal kirim', (error as Error).message ?? String(error));
    } finally {
      setSubmitting(null);
    }
  };

  const handleConfirm = async () => {
    const fee = order.fulfillmentMethod === 'delivery' ? parseInt(deliveryFee || '0', 10) || 0 : 0;
    setSubmitting('confirm');
    try {
      await confirmOrder(order.id, fee);
      Alert.alert('Berhasil', `Order ${order.orderNumber} dikonfirmasi & customer sudah dikabari via WA.`);
      router.back();
    } catch (error) {
      Alert.alert('Gagal konfirmasi', (error as Error).message ?? String(error));
    } finally {
      setSubmitting(null);
    }
  };

  const handleReject = () => {
    Alert.alert('Tolak Pesanan', `Yakin tolak/batalkan order "${order.orderNumber}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Tolak',
        style: 'destructive',
        onPress: async () => {
          setSubmitting('reject');
          try {
            await rejectOrder(order.id);
            Alert.alert('Berhasil', `Order ${order.orderNumber} dibatalkan.`);
            router.back();
          } catch (error) {
            Alert.alert('Gagal tolak', (error as Error).message ?? String(error));
            setSubmitting(null);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <Text style={styles.orderNumber}>{order.orderNumber}</Text>
        <Text style={styles.meta}>{formatDateTime(order.createdAt)}</Text>
        <Text style={styles.meta}>Status: {STATUS_LABEL[order.status]}</Text>
        {order.customerName ? <Text style={styles.meta}>Pemesan: {order.customerName}</Text> : null}
        {order.customerPhone ? <Text style={styles.meta}>No. WA: {order.customerPhone}</Text> : null}
        <Text style={styles.meta}>
          {order.fulfillmentMethod === 'delivery' ? `Diantar ke: ${order.deliveryAddress ?? '-'}` : 'Ambil sendiri di kedai'}
        </Text>
        {order.note ? <Text style={styles.meta}>Catatan: {order.note}</Text> : null}

        <View style={styles.itemsBlock}>
          {order.items.map((item, idx) => (
            <View key={idx} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>
                  {item.qty}x {item.productName}
                </Text>
                {item.recipientName && item.recipientName !== order.customerName ? (
                  <Text style={styles.itemNote}>Untuk: {item.recipientName}</Text>
                ) : null}
              </View>
              <Text style={styles.itemPrice}>Rp{(item.unitPrice * item.qty).toLocaleString('id-ID')}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Subtotal</Text>
          <Text style={styles.totalValue}>Rp{order.subtotal.toLocaleString('id-ID')}</Text>
        </View>
        {order.deliveryFee > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Ongkir</Text>
            <Text style={styles.totalValue}>Rp{order.deliveryFee.toLocaleString('id-ID')}</Text>
          </View>
        )}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>Rp{order.total.toLocaleString('id-ID')}</Text>
        </View>

        {order.status === 'pending_confirmation' && (
          <>
            {order.fulfillmentMethod === 'delivery' && (
              <View style={styles.feeBlock}>
                <Text style={styles.label}>Ongkir (diisi manual)</Text>
                <AppTextInput
                  style={styles.feeInput}
                  value={deliveryFee}
                  onChangeText={setDeliveryFee}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
            )}

            {order.fulfillmentMethod === 'delivery' && (
              <Pressable style={styles.proposeButton} onPress={handlePropose} disabled={submitting !== null}>
                {submitting === 'propose' ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text style={styles.proposeButtonText}>Tanya Ongkir ke Customer Dulu (WA)</Text>
                )}
              </Pressable>
            )}

            <Pressable style={styles.confirmButton} onPress={handleConfirm} disabled={submitting !== null}>
              {submitting === 'confirm' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.confirmButtonText}>Konfirmasi Pesanan</Text>
              )}
            </Pressable>
            <Pressable style={styles.rejectButton} onPress={handleReject} disabled={submitting !== null}>
              {submitting === 'reject' ? (
                <ActivityIndicator color={colors.destructive} />
              ) : (
                <Text style={styles.rejectButtonText}>Tolak Pesanan</Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  orderNumber: { fontSize: 20, fontFamily: fonts.bold, color: colors.textPrimary },
  meta: { fontSize: 13, color: colors.textSecondary, marginTop: 2, fontFamily: fonts.regular },
  itemsBlock: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 16, paddingTop: 8 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontFamily: fonts.semiBold, color: colors.textPrimary },
  itemNote: { fontSize: 12, color: colors.textMuted, marginTop: 2, fontStyle: 'italic', fontFamily: fonts.regular },
  itemPrice: { fontSize: 14, color: colors.textSecondary, fontFamily: fonts.medium },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
  totalLabel: { fontSize: 14, fontFamily: fonts.semiBold, color: colors.textPrimary },
  totalValue: { fontSize: 14, fontFamily: fonts.bold, color: colors.textPrimary },
  feeBlock: { marginTop: 16 },
  label: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSecondary, marginBottom: 6 },
  feeInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: colors.card,
  },
  proposeButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    padding: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  proposeButtonText: { color: colors.primary, fontFamily: fonts.semiBold },
  confirmButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  confirmButtonText: { color: '#fff', fontFamily: fonts.semiBold },
  rejectButton: {
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radius.sm,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 32,
  },
  rejectButtonText: { color: colors.destructive, fontFamily: fonts.semiBold },
});

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchOrders } from '@/src/api/reportApi';
import { AppTextInput } from '@/src/components/AppTextInput';
import { getOrderItemRecipientNamesByOrderId, getOrders, type OrderRow } from '@/src/db/queries/orders';
import { colors, fonts, radius } from '@/src/theme';

type DisplayOrder = {
  key: string;
  localId: number | null;
  remoteId: number | null;
  needsConfirmation: boolean;
  orderNumber: string;
  customerName: string | null;
  paymentMethod: string;
  total: number;
  createdAt: string;
  recipientNames: string;
};

function formatDateTime(isoLike: string): string {
  const date = new Date(isoLike.includes('T') ? isoLike : `${isoLike.replace(' ', 'T')}Z`);
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function HistoryScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<DisplayOrder[]>([]);
  const [offline, setOffline] = useState(false);
  const [search, setSearch] = useState('');

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (term === '') return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(term) ||
        (o.customerName ?? '').toLowerCase().includes(term) ||
        o.recipientNames.toLowerCase().includes(term)
    );
  }, [orders, search]);

  const load = useCallback(async () => {
    const local = await getOrders();
    const localByNumber = new Map(local.map((o) => [o.orderNumber, o]));
    const localRecipientNames = await getOrderItemRecipientNamesByOrderId();

    try {
      const remote = await fetchOrders();
      setOffline(false);
      const remoteNumbers = new Set(remote.map((o) => o.orderNumber));
      const pendingLocal = local.filter((o) => !remoteNumbers.has(o.orderNumber));

      const merged: DisplayOrder[] = [
        ...remote.map((o) => ({
          key: `remote-${o.id}`,
          localId: localByNumber.get(o.orderNumber)?.id ?? null,
          remoteId: o.id,
          needsConfirmation: o.status === 'pending_confirmation',
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          paymentMethod: o.paymentMethod,
          total: o.total,
          createdAt: o.createdAt,
          recipientNames: o.items
            .map((i) => i.recipientName)
            .filter((n): n is string => !!n)
            .join(' '),
        })),
        ...pendingLocal.map((o) => ({
          key: `local-${o.id}`,
          localId: o.id,
          remoteId: null,
          needsConfirmation: false,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          paymentMethod: o.paymentMethod,
          total: o.total,
          createdAt: o.createdAt,
          recipientNames: localRecipientNames.get(o.id) ?? '',
        })),
      ];
      merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(merged);
    } catch {
      // Gak ada koneksi - fallback ke order HP ini aja.
      setOffline(true);
      setOrders(
        local.map((o) => ({
          key: `local-${o.id}`,
          localId: o.id,
          remoteId: null,
          needsConfirmation: false,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          paymentMethod: o.paymentMethod,
          total: o.total,
          createdAt: o.createdAt,
          recipientNames: localRecipientNames.get(o.id) ?? '',
        }))
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Text style={styles.title}>Riwayat Order</Text>

      {offline && <Text style={styles.offlineNotice}>Gak ada koneksi - nampilin order HP ini aja.</Text>}

      <AppTextInput
        style={styles.searchInput}
        value={search}
        onChangeText={setSearch}
        placeholder="Cari no. order / pelanggan..."
        autoCapitalize="none"
      />

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.key}
        ListEmptyComponent={
          <Text style={styles.empty}>{search.trim() !== '' ? 'Order gak ketemu.' : 'Belum ada order.'}</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.orderRow}
            disabled={!item.localId && !item.remoteId}
            onPress={() => {
              if (item.localId) {
                router.push(`/history/${item.localId}`);
              } else if (item.remoteId) {
                router.push(`/history/guest/${item.remoteId}`);
              }
            }}
          >
            <View style={styles.orderInfo}>
              <View style={styles.orderNumberRow}>
                <Text style={styles.orderNumber}>{item.orderNumber}</Text>
                {item.needsConfirmation && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>Perlu konfirmasi</Text>
                  </View>
                )}
              </View>
              <Text style={styles.orderMeta}>
                {item.customerName ? `${item.customerName} · ` : ''}
                {item.paymentMethod} · {formatDateTime(item.createdAt)}
                {!item.localId && !item.needsConfirmation ? ' · dari HP lain' : ''}
              </Text>
            </View>
            <Text style={styles.orderTotal}>Rp{item.total.toLocaleString('id-ID')}</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  title: { fontSize: 20, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: 12 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 24, fontFamily: fonts.regular },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: colors.card,
    marginBottom: 12,
  },
  offlineNotice: {
    fontSize: 12,
    color: colors.warningText,
    backgroundColor: colors.warningBg,
    padding: 8,
    borderRadius: radius.sm,
    marginBottom: 12,
    fontFamily: fonts.regular,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  orderInfo: { flex: 1 },
  orderNumberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orderNumber: { fontSize: 15, fontFamily: fonts.semiBold, color: colors.textPrimary },
  badge: {
    backgroundColor: colors.warningBg,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 10, fontFamily: fonts.semiBold, color: colors.warningText },
  orderMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2, fontFamily: fonts.regular },
  orderTotal: { fontSize: 15, fontFamily: fonts.bold, color: colors.textPrimary },
});

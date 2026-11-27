import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, useFocusEffect } from 'expo-router';
import { RotateCw, Receipt, Truck, Lock, User, Trash2 } from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { api, formatPrice } from '../../src/services/api';
import { Order } from '../../src/types';
import { useAuth } from '../../src/contexts/AuthContext';
import { OnootLogo } from '../../components/OnootLogo';

const theme = Colors.light;
const DELETED_ORDERS_PREFIX = '@onoot_deleted_orders_';

export default function OrdersScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const getDeletedKey = (userId: string) => `${DELETED_ORDERS_PREFIX}${userId}`;

  const getHiddenIds = async (userId: string): Promise<string[]> => {
    try {
      const raw = await AsyncStorage.getItem(getDeletedKey(userId));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const addHiddenIds = async (userId: string, ids: string[]) => {
    try {
      const existing = await getHiddenIds(userId);
      const merged = Array.from(new Set([...existing, ...ids]));
      await AsyncStorage.setItem(getDeletedKey(userId), JSON.stringify(merged));
    } catch {
      // ignore
    }
  };

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const [list, hiddenIds] = await Promise.all([
        api.getUserOrders({
          userId: user.id,
          email: user.email,
          phone: user.phone,
        }),
        getHiddenIds(user.id),
      ]);

      const hiddenSet = new Set(hiddenIds);
      const visible = list.filter((o) => {
        const key = String(o.id || o.orderNumber || '');
        return key && !hiddenSet.has(key);
      });
      setOrders(visible);
    } catch (e) {
      console.log('Error loading orders', e);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, user?.email, user?.phone]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Reload automatically every time the user returns to the Orders tab (e.g. right after placing an order)
  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

  const onRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handleDeleteOrder = (order: Order) => {
    if (!user) return;
    const orderKey = String(order.id || order.orderNumber || '');
    const orderLabel = order.orderNumber || order.id;

    Alert.alert(
      'Supprimer la commande',
      `Voulez-vous supprimer la commande N° ${orderLabel} de votre historique ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setOrders((prev) =>
              prev.filter((o) => String(o.id || o.orderNumber || '') !== orderKey)
            );
            await addHiddenIds(user.id, [orderKey]);
            if (order.id) {
              api.deleteOrder(String(order.id)).catch(() => {});
            }
          },
        },
      ]
    );
  };

  const oldOrders = orders.filter(
    (o) => o.status === 'Livrée' || o.status === 'Annulée'
  );

  const handleClearOldOrders = () => {
    if (!user || oldOrders.length === 0) return;

    Alert.alert(
      'Nettoyer les anciennes commandes',
      `Supprimer les ${oldOrders.length} commande(s) livrée(s) ou annulée(s) de votre historique ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Tout supprimer',
          style: 'destructive',
          onPress: async () => {
            const keysToHide = oldOrders.map((o) => String(o.id || o.orderNumber || '')).filter(Boolean);
            const hideSet = new Set(keysToHide);
            setOrders((prev) =>
              prev.filter((o) => !hideSet.has(String(o.id || o.orderNumber || '')))
            );
            await addHiddenIds(user.id, keysToHide);
            Promise.all(
              oldOrders
                .filter((o) => o.id)
                .map((o) => api.deleteOrder(String(o.id)).catch(() => {}))
            ).catch(() => {});
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Livrée':
        return { bg: '#DCFCE7', text: '#15803D' };
      case 'En cours de livraison':
        return { bg: '#FFEDD5', text: '#C2410C' };
      case 'Confirmée':
        return { bg: '#DBEAFE', text: '#1D4ED8' };
      case 'Annulée':
        return { bg: '#FEE2E2', text: '#B91C1C' };
      default:
        return { bg: '#FEF3C7', text: '#B45309' };
    }
  };

  // STRICT AUTH CHECK: Show nothing when user is logged out
  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.authRequiredContainer}>
          <OnootLogo size="lg" />
          <View style={styles.lockIconCircle}>
            <Lock size={32} color={theme.primary} strokeWidth={2.2} />
          </View>
          <Text style={styles.authRequiredTitle}>Connexion requise</Text>
          <Text style={styles.authRequiredDesc}>
            Connectez-vous à votre compte client pour consulter vos commandes et suivre vos livraisons en temps réel.
          </Text>

          <TouchableOpacity
            style={styles.primaryAuthBtn}
            onPress={() => router.push('/login')}
          >
            <User size={18} color="#FFFFFF" />
            <Text style={styles.primaryAuthBtnText}>Se connecter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryAuthBtn}
            onPress={() => router.push('/register')}
          >
            <Text style={styles.secondaryAuthBtnText}>Créer un compte</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Mes Commandes</Text>
          <View style={styles.headerActions}>
            {oldOrders.length > 0 && (
              <TouchableOpacity
                style={styles.clearOldBtn}
                onPress={handleClearOldOrders}
              >
                <Trash2 size={14} color="#DC2626" strokeWidth={2.2} />
                <Text style={styles.clearOldText}>Nettoyer</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
              <RotateCw size={20} color="#475569" strokeWidth={2.2} />
            </TouchableOpacity>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loadingText}>Chargement de vos commandes...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Receipt size={44} color={theme.primary} strokeWidth={1.8} />
            </View>
            <Text style={styles.emptyTitle}>Aucune commande pour le moment</Text>
            <Text style={styles.emptyDesc}>
              Vos commandes passées et leur suivi en direct apparaîtront ici.
            </Text>
            <TouchableOpacity
              style={styles.shopButton}
              onPress={() => router.push('/(tabs)/catalog')}
            >
              <Text style={styles.shopButtonText}>Faire des achats</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            style={styles.ordersList}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />}
          >
            {orders.map((order) => {
              const statusStyle = getStatusColor(order.status);
              const dateStr = order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : "Aujourd'hui";

              return (
                <TouchableOpacity
                  key={order.id || order.orderNumber}
                  style={styles.orderCard}
                  activeOpacity={0.9}
                  onPress={() =>
                    router.push({
                      pathname: `/order/${order.id || order.orderNumber}` as any,
                      params: { orderData: JSON.stringify(order) },
                    })
                  }
                >
                  {/* Top line */}
                  <View style={styles.orderTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderNumber}>N° {order.orderNumber || order.id}</Text>
                      <Text style={styles.orderDate}>{dateStr}</Text>
                    </View>
                    <View style={styles.topRightActions}>
                      <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: statusStyle.text }]}>
                          {order.status || 'En attente'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.deleteOrderBtn}
                        onPress={() => handleDeleteOrder(order)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Trash2 size={16} color="#94A3B8" strokeWidth={2.1} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Items brief */}
                  <View style={styles.orderItems}>
                    {order.items?.map((item, idx) => (
                      <Text key={idx} style={styles.itemLine} numberOfLines={1}>
                        • {item.quantity}x {item.name} {item.color ? `(${item.color})` : ''}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.orderDivider} />

                  {/* Bottom line: Total & Track Button */}
                  <View style={styles.orderBottom}>
                    <View>
                      <Text style={styles.totalLabel}>Total</Text>
                      <Text style={styles.totalValue}>{formatPrice(order.totalAmount)}</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.ticketButton}
                      onPress={() =>
                        router.push({
                          pathname: `/order/${order.id || order.orderNumber}` as any,
                          params: { orderData: JSON.stringify(order) },
                        })
                      }
                    >
                      <Truck size={16} color="#FFFFFF" strokeWidth={2.2} />
                      <Text style={styles.ticketButtonText}>Suivre la commande</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
            <View style={{ height: 30 }} />
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  authRequiredContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#F8FAFC',
  },
  lockIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
    marginBottom: 18,
  },
  authRequiredTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  authRequiredDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 28,
  },
  primaryAuthBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.primary,
    paddingVertical: 14,
    borderRadius: 14,
    marginBottom: 12,
  },
  primaryAuthBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryAuthBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 14,
    borderRadius: 14,
  },
  secondaryAuthBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clearOldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  clearOldText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  refreshBtn: {
    padding: 4,
  },
  ordersList: {
    flex: 1,
    padding: 16,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteOrderBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  orderDate: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  orderItems: {
    marginVertical: 10,
    gap: 3,
  },
  itemLine: {
    fontSize: 13,
    color: '#475569',
  },
  orderDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  orderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  ticketButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  ticketButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFF7ED',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  shopButton: {
    backgroundColor: theme.primary,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  shopButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});

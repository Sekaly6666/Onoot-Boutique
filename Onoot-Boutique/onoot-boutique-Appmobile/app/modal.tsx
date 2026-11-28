import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View, Text, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Phone, MessageCircle, Globe, ShieldCheck } from 'lucide-react-native';
import { OnootLogo } from '../components/OnootLogo';
import Colors from '../constants/Colors';

const theme = Colors.light;

export default function ModalScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <OnootLogo size="lg" />
      <Text style={styles.title}>Onoot Boutique</Text>
      <Text style={styles.subtitle}>
        Votre boutique d'accessoires tech premium en Côte d'Ivoire. Produits vérifiés, prix clairs en FCFA, livraison rapide et paiement flexible.
      </Text>

      <View style={styles.badge}>
        <ShieldCheck size={18} color={theme.brandGreen} />
        <Text style={styles.badgeText}>100 % Fiable • Livraison Abidjan & Intérieur</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.primary }]}
          onPress={() => Linking.openURL('https://onoot-boutique-seka.vercel.app')}
        >
          <Globe size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>Visiter le site web</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.brandGreen }]}
          onPress={() => Linking.openURL('https://wa.me/2250503648312')}
        >
          <MessageCircle size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>WhatsApp : +225 05 03 64 83 12</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#111827' }]}
          onPress={() => Linking.openURL('tel:+2250503648312')}
        >
          <Phone size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>Appeler le service client</Text>
        </TouchableOpacity>
      </View>

      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: '#F8FAFC',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
    marginTop: 18,
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 10,
    maxWidth: 340,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: 20,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803D',
  },
  actions: {
    width: '100%',
    maxWidth: 340,
    gap: 12,
    marginTop: 28,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});

import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  User as UserIcon,
  Mail,
  Phone,
  LogOut,
  LogIn,
  UserPlus,
  MessageCircle,
  PhoneCall,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Package,
  MapPin,
  Building,
  Globe,
  Save,
  Info,
  Edit3,
} from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { useAuth } from '../../src/contexts/AuthContext';
import { api } from '../../src/services/api';
import { OnootLogo } from '../../components/OnootLogo';

const theme = Colors.light;

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || 'Abidjan');
  const [country, setCountry] = useState(user?.country || "Côte d'Ivoire");
  const [isSaving, setIsSaving] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [ordersCount, setOrdersCount] = useState<number>(0);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollToEditField = (offset: number) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: offset, animated: true });
    }, 120);
  };

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setCity(user.city || 'Abidjan');
      setCountry(user.country || "Côte d'Ivoire");

      api
        .getUserOrders({ userId: user.id, email: user.email, phone: user.phone })
        .then((data) => setOrdersCount(Array.isArray(data) ? data.length : 0))
        .catch(() => {});
    } else {
      setOrdersCount(0);
    }
  }, [user?.id, user?.name, user?.phone, user?.address, user?.city]);

  const handleSaveProfile = async () => {
    if (!user) return;
    if (!name.trim()) {
      Alert.alert('Champ requis', 'Veuillez saisir votre nom complet.');
      return;
    }

    try {
      setIsSaving(true);
      const updated = await api.updateUser(user.id, {
        name: name.trim(),
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        country: country.trim() || undefined,
      });

      if (updated) {
        await refreshUser();
      }
      setIsEditOpen(false);
      Alert.alert('Profil mis à jour', 'Vos informations ont bien été enregistrées.');
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour votre profil pour le moment.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter de votre compte ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const openWhatsApp = () => {
    Linking.openURL('https://wa.me/2250503648312?text=Bonjour%20Onoot%20Boutique');
  };

  const callSupport = () => {
    Linking.openURL('tel:+2250503648312');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Fixed Pro Header */}
      <View style={styles.header}>
        <OnootLogo size="md" />
        {user ? (
          <TouchableOpacity
            style={styles.headerLogoutBtn}
            onPress={handleLogout}
            activeOpacity={0.75}
          >
            <LogOut size={18} color="#DC2626" strokeWidth={2.2} />
          </TouchableOpacity>
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.container}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 260 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={true}
        >
        {user ? (
          <>
            {/* 1. Executive Profile Card */}
            <View style={styles.profileCard}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>
                  {user.name ? user.name.trim().charAt(0).toUpperCase() : 'O'}
                </Text>
              </View>

              <View style={styles.profileInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {user.name}
                  </Text>
                  <View style={styles.verifiedPill}>
                    <ShieldCheck size={12} color="#15803D" strokeWidth={2.5} />
                    <Text style={styles.verifiedText}>Vérifié</Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <Mail size={13} color="#64748B" />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {user.email}
                  </Text>
                </View>

                {user.phone ? (
                  <View style={styles.metaRow}>
                    <Phone size={13} color="#64748B" />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {user.phone}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* 2. Quick Summary Cards (Clean 2-column grid) */}
            <View style={styles.quickGrid}>
              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => router.push('/(tabs)/orders')}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#FFF7ED' }]}>
                  <Package size={20} color={theme.primary} strokeWidth={2.2} />
                </View>
                <Text style={styles.quickValue}>{ordersCount}</Text>
                <Text style={styles.quickLabel} numberOfLines={1}>
                  Commandes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickCard}
                activeOpacity={0.85}
                onPress={() => setIsEditOpen((prev) => !prev)}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <MapPin size={20} color="#0284C7" strokeWidth={2.2} />
                </View>
                <Text style={styles.quickValue} numberOfLines={1}>
                  {city || 'Abidjan'}
                </Text>
                <Text style={styles.quickLabel} numberOfLines={1}>
                  Zone de livraison
                </Text>
              </TouchableOpacity>
            </View>

            {/* 3. Account & Info Section */}
            <Text style={styles.groupTitle}>MON COMPTE</Text>
            <View style={styles.menuCard}>
              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => setIsEditOpen((prev) => !prev)}
              >
                <View style={[styles.menuIcon, { backgroundColor: '#FFF7ED' }]}>
                  <Edit3 size={18} color={theme.primary} strokeWidth={2.2} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>Informations personnelles</Text>
                  <Text style={styles.menuSub} numberOfLines={1}>
                    Nom, téléphone et adresse de livraison
                  </Text>
                </View>
                {isEditOpen ? (
                  <ChevronDown size={18} color="#94A3B8" />
                ) : (
                  <ChevronRight size={18} color="#94A3B8" />
                )}
              </TouchableOpacity>

              {isEditOpen && (
                <View style={styles.editForm}>
                  <Text style={styles.inputLabel}>Nom & Prénom *</Text>
                  <View style={styles.inputBox}>
                    <UserIcon size={16} color="#94A3B8" />
                    <TextInput
                      style={styles.fieldInput}
                      value={name}
                      onChangeText={setName}
                      placeholder="Votre nom complet"
                      placeholderTextColor="#94A3B8"
                      onFocus={() => scrollToEditField(260)}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Numéro de téléphone</Text>
                  <View style={styles.inputBox}>
                    <Phone size={16} color="#94A3B8" />
                    <TextInput
                      style={styles.fieldInput}
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="Ex: 05 03 64 83 12"
                      keyboardType="phone-pad"
                      placeholderTextColor="#94A3B8"
                      onFocus={() => scrollToEditField(330)}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Adresse de livraison</Text>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color="#94A3B8" />
                    <TextInput
                      style={styles.fieldInput}
                      value={address}
                      onChangeText={setAddress}
                      placeholder="Ex: Cocody Angré 8ème tranche"
                      placeholderTextColor="#94A3B8"
                      onFocus={() => scrollToEditField(400)}
                    />
                  </View>

                  <View style={styles.twoCols}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Commune / Ville</Text>
                      <View style={styles.inputBox}>
                        <Building size={15} color="#94A3B8" />
                        <TextInput
                          style={styles.fieldInput}
                          value={city}
                          onChangeText={setCity}
                          placeholder="Abidjan"
                          placeholderTextColor="#94A3B8"
                          onFocus={() => scrollToEditField(470)}
                        />
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Pays</Text>
                      <View style={styles.inputBox}>
                        <Globe size={15} color="#94A3B8" />
                        <TextInput
                          style={styles.fieldInput}
                          value={country}
                          onChangeText={setCountry}
                          placeholder="Côte d'Ivoire"
                          placeholderTextColor="#94A3B8"
                          onFocus={() => scrollToEditField(470)}
                        />
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
                    onPress={handleSaveProfile}
                    disabled={isSaving}
                    activeOpacity={0.85}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Save size={16} color="#FFFFFF" strokeWidth={2.2} />
                        <Text style={styles.saveBtnText}>Enregistrer</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => router.push('/(tabs)/orders')}
              >
                <View style={[styles.menuIcon, { backgroundColor: '#ECFDF5' }]}>
                  <Package size={18} color={theme.brandGreen} strokeWidth={2.2} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>Historique des commandes</Text>
                  <Text style={styles.menuSub}>Suivi en direct et gestion</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 4. Support & Info */}
            <Text style={styles.groupTitle}>ASSISTANCE & INFOS</Text>
            <View style={styles.menuCard}>
              <TouchableOpacity style={styles.menuRow} activeOpacity={0.75} onPress={openWhatsApp}>
                <View style={[styles.menuIcon, { backgroundColor: '#ECFDF5' }]}>
                  <MessageCircle size={18} color="#16A34A" strokeWidth={2.2} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>WhatsApp Onoot Boutique</Text>
                  <Text style={styles.menuSub}>+225 05 03 64 83 12</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity style={styles.menuRow} activeOpacity={0.75} onPress={callSupport}>
                <View style={[styles.menuIcon, { backgroundColor: '#EFF6FF' }]}>
                  <PhoneCall size={18} color="#0284C7" strokeWidth={2.2} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>Appeler le service client</Text>
                  <Text style={styles.menuSub}>Disponible 7j/7</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => router.push('/modal')}
              >
                <View style={[styles.menuIcon, { backgroundColor: '#F1F5F9' }]}>
                  <Info size={18} color="#475569" strokeWidth={2.2} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>À propos d'Onoot Boutique</Text>
                  <Text style={styles.menuSub}>Version 1.5.0</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 5. Clean Logout Button */}
            <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.85} onPress={handleLogout}>
              <LogOut size={17} color="#DC2626" strokeWidth={2.2} />
              <Text style={styles.logoutBtnText}>Se déconnecter</Text>
            </TouchableOpacity>
          </>
        ) : (
          /* Logged-out Pro Welcome Card */
          <View style={styles.guestCard}>
            <View style={styles.guestIconCircle}>
              <UserIcon size={32} color={theme.primary} strokeWidth={2} />
            </View>
            <Text style={styles.guestTitle}>Bienvenue sur Onoot Boutique</Text>
            <Text style={styles.guestDesc}>
              Connectez-vous pour suivre vos commandes, enregistrer votre adresse et commander en un clic partout en Côte d'Ivoire.
            </Text>

            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/login')}
            >
              <LogIn size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.primaryBtnText}>Se connecter</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/register')}
            >
              <UserPlus size={18} color={theme.primary} strokeWidth={2.2} />
              <Text style={styles.secondaryBtnText}>Créer un nouveau compte</Text>
            </TouchableOpacity>

            <View style={styles.guestSupportRow}>
              <TouchableOpacity style={styles.supportChip} onPress={openWhatsApp}>
                <MessageCircle size={15} color="#16A34A" />
                <Text style={styles.supportChipText}>WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.supportChip} onPress={callSupport}>
                <PhoneCall size={15} color="#0284C7" />
                <Text style={styles.supportChipText}>Appel Direct</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ height: 28 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLogoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E87C2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    flexShrink: 0,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  metaText: {
    fontSize: 13,
    color: '#64748B',
    flexShrink: 1,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  quickCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-start',
  },
  quickIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  groupTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1.2,
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  menuSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 64,
  },
  editForm: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    paddingTop: 4,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 12,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  fieldInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  twoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  saveBtn: {
    marginTop: 16,
    backgroundColor: theme.primary,
    borderRadius: 12,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  logoutBtn: {
    marginTop: 20,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '800',
  },
  guestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginTop: 12,
  },
  guestIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  guestDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: theme.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  guestSupportRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    width: '100%',
  },
  supportChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  supportChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
});

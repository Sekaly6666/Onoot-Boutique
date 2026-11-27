import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, Text, Dimensions, Image } from 'react-native';

const { width } = Dimensions.get('window');

interface AnimatedSplashProps {
  onFinish: () => void;
}

export function AnimatedSplash({ onFinish }: AnimatedSplashProps) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(14)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      // 1. Logo pop-in with smooth spring (0.55s)
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 55,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
      ]),
      // 2. Tagline reveal + smooth loading bar (2.2s so user has time to read)
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 480,
          useNativeDriver: true,
        }),
        Animated.timing(taglineTranslateY, {
          toValue: 0,
          duration: 480,
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: false,
        }),
      ]),
      // 3. Brief pause at 100% so everything is comfortably readable (0.65s)
      Animated.delay(650),
      // 4. Smooth fade-out into app content (0.45s)
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onFinish();
    });
  }, []);

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.overlay, { opacity: containerOpacity }]} pointerEvents="auto">
      {/* Subtle decorative brand orbs */}
      <View style={[styles.orb, styles.orbTopRight]} />
      <View style={[styles.orb, styles.orbBottomLeft]} />

      <View style={styles.centerContent}>
        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}
        >
          <Image
            source={require('../assets/images/splash-icon.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Animated.View>

        <Animated.View
          style={{
            opacity: taglineOpacity,
            transform: [{ translateY: taglineTranslateY }],
            alignItems: 'center',
            marginTop: 18,
          }}
        >
          <Text style={styles.tagline}>ACCESSOIRES TECH PREMIUM</Text>
          <View style={styles.colorDots}>
            <View style={[styles.dot, { backgroundColor: '#4BB5E8' }]} />
            <View style={[styles.dot, { backgroundColor: '#F5C430' }]} />
            <View style={[styles.dot, { backgroundColor: '#E87C2A' }]} />
            <View style={[styles.dot, { backgroundColor: '#3DB649' }]} />
          </View>
        </Animated.View>

        {/* Smooth loading progress bar */}
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: barWidth }]} />
        </View>
      </View>

      <Text style={styles.footerText}>Côte d'Ivoire • Livraison Rapide</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.14,
  },
  orbTopRight: {
    width: width * 0.85,
    height: width * 0.85,
    backgroundColor: '#E87C2A',
    top: -width * 0.35,
    right: -width * 0.3,
  },
  orbBottomLeft: {
    width: width * 0.75,
    height: width * 0.75,
    backgroundColor: '#4BB5E8',
    bottom: -width * 0.3,
    left: -width * 0.28,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoImage: {
    width: 176,
    height: 176,
    borderRadius: 38,
  },
  tagline: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.6,
    color: '#475569',
  },
  colorDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  progressTrack: {
    width: 180,
    height: 5,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
    marginTop: 32,
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#E87C2A',
  },
  footerText: {
    position: 'absolute',
    bottom: 44,
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    letterSpacing: 0.6,
  },
});

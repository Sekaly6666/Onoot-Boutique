import * as Location from 'expo-location';

export interface DeliveryZone {
  id: string;
  label: string;
  commune: string;
  fee: number;
  badge: string;
  keywords: string[];
  isInterior?: boolean;
}

export const WHATSAPP_SHOP_NUMBER = '2250503648312';

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: 'cocody',
    label: 'Cocody (Angré, Riviera, 2 Plateaux, Danga, etc.)',
    commune: 'Cocody',
    fee: 1000,
    badge: '1 000 FCFA',
    keywords: [
      'cocody', 'angré', 'angre', 'riviera', '2 plateaux', 'deux plateaux',
      'danga', 'mermoz', 'vallon', 'palmeraie', 'faya', 'abatta', 'akouédo',
      'akouedo', 'bonoumin', 'attoban', 'ambassades', 'saint jean', 'château',
      '8eme tranche', '7eme tranche', '9eme tranche'
    ],
  },
  {
    id: 'koumassi',
    label: 'Koumassi',
    commune: 'Koumassi',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'koumassi', 'remblais', 'inchallah', 'campement', 'soweto',
      'prodomo', 'divo', 'grand carrefour'
    ],
  },
  {
    id: 'marcory',
    label: 'Marcory (Zone 4, Biétry, etc.)',
    commune: 'Marcory',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'marcory', 'zone 4', 'zone 4c', 'bietry', 'biétry', 'anoumabo',
      'hibiscus', 'residentiel', 'aliodan', 'champroux', 'sicogi'
    ],
  },
  {
    id: 'treichville',
    label: 'Treichville',
    commune: 'Treichville',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'treichville', 'arbois', 'avenue', 'palais des sports', 'belleville', 'solibra', 'gare de bassam'
    ],
  },
  {
    id: 'yopougon',
    label: 'Yopougon (Niangon, Maroc, Siporex, etc.)',
    commune: 'Yopougon',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'yopougon', 'yop', 'niangon', 'maroc', 'siporex', 'sideci', 'selmer',
      'toit rouge', 'bel air', 'millionnaire', 'koweit', 'port-bouet 2',
      'ananeraie', 'gesco', 'figayo', 'zone industrielle'
    ],
  },
  {
    id: 'abobo',
    label: 'Abobo',
    commune: 'Abobo',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'abobo', 'dokui', 'anador', 'avocatier', 'pk18', 'baoulé', 'clouetcha',
      'samaké', 'sagbé', 'agbekoi', "n'dotré", 'ndotre', 'gare abobo', 'mairie abobo'
    ],
  },
  {
    id: 'port_bouet',
    label: 'Port-Bouët (Vridi, Derrière Warf, etc.)',
    commune: 'Port-Bouët',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'port-bouët', 'port bouet', 'vridi', 'derrière warf', 'derriere warf',
      'jean foley', 'phare', 'aéroport', 'aeroport', 'abidjan sud', 'abattoir'
    ],
  },
  {
    id: 'plateau',
    label: 'Plateau',
    commune: 'Plateau',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: ['plateau', 'centre ville', 'commerce', 'cité administrative', 'pyramide', 'stade felix'],
  },
  {
    id: 'adjame',
    label: 'Adjamé',
    commune: 'Adjamé',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: [
      'adjamé', 'adjame', 'liberté', 'liberte', '220 logements', 'renault',
      'williamsville', 'mirador', 'forum', 'bracodi', 'paillet'
    ],
  },
  {
    id: 'attecoube',
    label: 'Attécoubé',
    commune: 'Attécoubé',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: ['attécoubé', 'attecoube', 'agban', 'santai', 'boribana', 'locodjro', 'abobo doume'],
  },
  {
    id: 'bingerville_centre',
    label: 'Bingerville (Centre)',
    commune: 'Bingerville (Centre)',
    fee: 1500,
    badge: '1 500 FCFA',
    keywords: ['bingerville centre', 'bingerville', 'feh kesse', 'savane', 'marché bingerville'],
  },
  {
    id: 'bingerville_eloigne',
    label: 'Bingerville (Intérieur / Éloigné)',
    commune: 'Bingerville (Intérieur)',
    fee: 2000,
    badge: '2 000 FCFA',
    keywords: ['bingerville interieur', 'akouai santai', 'sebroko', "m'batto", 'mbatto'],
  },
  {
    id: 'anyama',
    label: 'Anyama',
    commune: 'Anyama',
    fee: 2000,
    badge: '2 000 FCFA',
    keywords: ['anyama', 'ebimpé', 'ebimpe', 'stade alassane ouattara', 'azaguié', 'gare anyama'],
  },
  {
    id: 'gonzagueville',
    label: 'Gonzagueville',
    commune: 'Gonzagueville',
    fee: 2000,
    badge: '2 000 FCFA',
    keywords: ['gonzague', 'gonzagueville', 'corridor gonzague', 'anani', 'terre rouge'],
  },
  {
    id: 'songon',
    label: 'Songon',
    commune: 'Songon',
    fee: 2000,
    badge: '2 000 FCFA',
    keywords: ['songon', 'songon agban', 'songon dagbé', 'dabou road'],
  },
  {
    id: 'grand_bassam',
    label: 'Grand-Bassam',
    commune: 'Grand-Bassam',
    fee: 3000,
    badge: '3 000 FCFA',
    keywords: ['bassam', 'grand-bassam', 'grand bassam', 'moossou', 'rosiers', 'impérial', 'quartier france'],
  },
  {
    id: 'interieur',
    label: "Expédition Hors d'Abidjan (Intérieur du pays en gare)",
    commune: "Intérieur du pays (Expédition en gare)",
    fee: 0,
    badge: 'À convenir sur WhatsApp / En gare',
    isInterior: true,
    keywords: [
      'interieur', 'intérieur', 'hors abidjan', 'bouake', 'bouaké', 'yamoussoukro',
      'yakro', 'korhogo', 'san pedro', 'daloa', 'gagnoa', 'man', 'abengourou',
      'soubre', 'divo', 'oumé', 'ferke', 'gare', 'utb', 'cte', 'stif'
    ],
  },
];

export const POPULAR_INTERIOR_CITIES = [
  'Bouaké',
  'Yamoussoukro',
  'San-Pédro',
  'Korhogo',
  'Daloa',
  'Gagnoa',
  'Man',
  'Abengourou',
  'Soubré',
  'Divo',
  'Oumé',
  'Ferkessédougou',
  'Agboville',
  'Grand-Lahou',
  'Dabou',
  'Bondoukou',
];

export function getDeliveryZoneById(id: string): DeliveryZone {
  return DELIVERY_ZONES.find((z) => z.id === id) || DELIVERY_ZONES[0];
}

export function getDeliveryZoneByCommune(commune?: string): DeliveryZone {
  if (!commune) return DELIVERY_ZONES[0];
  const found = DELIVERY_ZONES.find(
    (z) =>
      z.commune.toLowerCase() === commune.toLowerCase() ||
      z.label.toLowerCase().includes(commune.toLowerCase())
  );
  return found || DELIVERY_ZONES[0];
}

function matchZoneFromText(
  textToMatch: string,
  detailFallback: string,
  latitude: number,
  longitude: number
): { zone: DeliveryZone; addressDetails: string } | null {
  const lower = textToMatch.toLowerCase();

  // 1. Chercher dans les communes d'Abidjan & périphérie
  for (const zone of DELIVERY_ZONES) {
    if (zone.isInterior) continue;
    for (const kw of zone.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        return { zone, addressDetails: detailFallback || zone.commune };
      }
    }
  }

  // 2. Coordonnées dans le périmètre Grand Abidjan (~lat 5.15 - 5.50, lon -4.25 - -3.85)
  if (latitude >= 5.15 && latitude <= 5.50 && longitude >= -4.25 && longitude <= -3.85) {
    const defaultAbidjan = DELIVERY_ZONES.find((z) => z.id === 'cocody') || DELIVERY_ZONES[0];
    return { zone: defaultAbidjan, addressDetails: detailFallback || 'Abidjan' };
  }

  // 3. Hors d'Abidjan (Intérieur du pays)
  const interiorZone = DELIVERY_ZONES.find((z) => z.isInterior);
  if (interiorZone) {
    return { zone: interiorZone, addressDetails: detailFallback || "Intérieur du pays" };
  }

  return null;
}

/**
 * Reverse geocoding via Native Geocoder + OpenStreetMap Nominatim fallback
 */
export async function detectZoneFromCoordinates(
  latitude: number,
  longitude: number
): Promise<{ zone: DeliveryZone; addressDetails: string } | null> {
  // 1. Try native Android/iOS reverse geocoder first (fast & reliable without rate limits)
  try {
    const nativePlaces = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (nativePlaces && nativePlaces.length > 0) {
      const p = nativePlaces[0];
      const text = [p.district, p.subregion, p.city, p.street, p.name, p.region]
        .filter(Boolean)
        .join(' ');
      const detail = p.district || p.street || p.city || p.subregion || '';
      const matched = matchZoneFromText(text, detail, latitude, longitude);
      if (matched) return matched;
    }
  } catch {
    // fallback to Nominatim below
  }

  // 2. Fallback: OpenStreetMap Nominatim with required User-Agent header
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14&addressdetails=1`,
      {
        headers: {
          'Accept-Language': 'fr',
          'User-Agent': 'OnootBoutiqueMobile/1.3.2 (contact@onootboutique.com)',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const address = data.address || {};
      const textToMatch = [
        address.suburb,
        address.city_district,
        address.town,
        address.neighbourhood,
        address.city,
        address.county,
        data.display_name,
      ]
        .filter(Boolean)
        .join(' ');
      const detail = address.suburb || address.neighbourhood || address.city_district || address.city || '';
      const matched = matchZoneFromText(textToMatch, detail, latitude, longitude);
      if (matched) return matched;
    }
  } catch (err) {
    console.warn('GPS reverse geocoding error or timeout:', err);
  }

  // 3. Coordinate bounding-box fallback (always succeeds if coordinates were obtained)
  return matchZoneFromText('', '', latitude, longitude);
}

/**
 * Géolocalisation via GPS du téléphone (expo-location)
 */
export async function detectLocationWithGps(): Promise<{ zone: DeliveryZone; addressDetails: string } | null> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    throw new Error('Veuillez activer le GPS (Localisation) dans les paramètres de votre téléphone.');
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Permission de géolocalisation refusée.');
  }

  // Try fast current position with timeout, falling back to last known position on Android indoors
  let coords: { latitude: number; longitude: number } | null = null;
  try {
    const loc = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    if (loc && 'coords' in loc) {
      coords = loc.coords;
    }
  } catch {
    // fallback below
  }

  if (!coords) {
    const last = await Location.getLastKnownPositionAsync({});
    if (last?.coords) {
      coords = last.coords;
    }
  }

  if (!coords) {
    const lowAcc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });
    coords = lowAcc.coords;
  }

  return detectZoneFromCoordinates(coords.latitude, coords.longitude);
}

/**
 * Génère le lien WhatsApp officiel pour coordonner l'expédition en gare
 */
export function buildInteriorWhatsAppUrl({
  items,
  itemsTotal,
  destinationCity,
  preferredStation,
}: {
  items: Array<{ name: string; quantity: number; price: number }>;
  itemsTotal: number;
  destinationCity?: string;
  preferredStation?: string;
}): string {
  const itemsText = items.map((it) => `• ${it.quantity}x ${it.name} (${(it.price * it.quantity).toLocaleString('fr-FR')} FCFA)`).join('\n');
  const cityText = destinationCity?.trim() ? destinationCity.trim() : 'Non précisée';
  const stationText = preferredStation?.trim() ? ` (Compagnie / Gare : ${preferredStation.trim()})` : '';

  const message = `Bonjour Onoot Boutique,\n\nJe souhaite passer une commande pour expédition Hors d'Abidjan :\n\n${itemsText}\n\nSous-total articles : ${itemsTotal.toLocaleString('fr-FR')} FCFA\nVille de destination : ${cityText}${stationText}\n\nPourriez-vous m'indiquer les frais d'expédition en gare s'il vous plaît ? Merci !`;

  return `https://wa.me/${WHATSAPP_SHOP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/**
 * Curated [longitude, latitude] coordinates for plotting Z Music telemetry
 * city and country markers on a Natural Earth world map, plus ISO-2 <-> ISO-numeric
 * mapping for shading world-atlas TopoJSON country polygons.
 */

export type LonLat = [number, number];

export const CITY_COORDS: Record<string, LonLat> = {
  // Indonesia
  'jakarta|id': [106.8456, -6.2088],
  'south jakarta|id': [106.8106, -6.2615],
  'central jakarta|id': [106.8272, -6.1862],
  'west jakarta|id': [106.7588, -6.1674],
  'east jakarta|id': [106.9004, -6.225],
  'north jakarta|id': [106.8797, -6.1384],
  'bandung|id': [107.6191, -6.9175],
  'tasikmalaya|id': [108.2207, -7.3274],
  'cimahi|id': [107.5425, -6.8722],
  'cirebon|id': [108.557, -6.732],
  'garut|id': [107.9087, -7.2279],
  'sukabumi|id': [106.9277, -6.9277],
  'surabaya|id': [112.7521, -7.2575],
  'yogyakarta|id': [110.3695, -7.7956],
  'semarang|id': [110.4203, -6.9667],
  'medan|id': [98.6722, 3.5952],
  'makassar|id': [119.4327, -5.1477],
  'denpasar|id': [115.2126, -8.6705],
  'badung|id': [115.1767, -8.5819],
  'bekasi|id': [107.0011, -6.2383],
  'tangerang|id': [106.63, -6.1783],
  'south tangerang|id': [106.7179, -6.2886],
  'depok|id': [106.8186, -6.4025],
  'bogor|id': [106.806, -6.5971],
  'malang|id': [112.6326, -7.9666],
  'palembang|id': [104.7458, -2.9761],
  'batam|id': [104.0305, 1.0456],
  'pekanbaru|id': [101.4478, 0.5071],
  'balikpapan|id': [116.8529, -1.2379],
  'samarinda|id': [117.1536, -0.5022],
  'banjarmasin|id': [114.5908, -3.3186],
  'manado|id': [124.8421, 1.4748],
  'padang|id': [100.3543, -0.9471],
  'solo|id': [110.8283, -7.5755],
  'surakarta|id': [110.8283, -7.5755],
  'bandar lampung|id': [105.2666, -5.4292],
  'pontianak|id': [109.3425, -0.0263],

  // Southeast Asia & East Asia
  'singapore|sg': [103.8198, 1.3521],
  'kuala lumpur|my': [101.6869, 3.139],
  'penang|my': [100.3327, 5.4164],
  'johor bahru|my': [103.7414, 1.4927],
  'bangkok|th': [100.5018, 13.7563],
  'ho chi minh city|vn': [106.6297, 10.8231],
  'hanoi|vn': [105.8342, 21.0278],
  'manila|ph': [120.9842, 14.5995],
  'quezon city|ph': [121.0437, 14.676],
  'cebu city|ph': [123.8854, 10.3157],
  'tokyo|jp': [139.6917, 35.6895],
  'osaka|jp': [135.5023, 34.6937],
  'seoul|kr': [126.978, 37.5665],
  'busan|kr': [129.0756, 35.1796],
  'taipei|tw': [121.5654, 25.033],
  'hong kong|hk': [114.1694, 22.3193],
  'shanghai|cn': [121.4737, 31.2304],
  'beijing|cn': [116.4074, 39.9042],
  'shenzhen|cn': [114.0579, 22.5431],

  // South Asia & Middle East
  'bengaluru|in': [77.5946, 12.9716],
  'bangalore|in': [77.5946, 12.9716],
  'mumbai|in': [72.8777, 19.076],
  'new delhi|in': [77.209, 28.6139],
  'delhi|in': [77.209, 28.6139],
  'hyderabad|in': [78.4867, 17.385],
  'pune|in': [73.8567, 18.5204],
  'chennai|in': [80.2707, 13.0827],
  'dubai|ae': [55.2708, 25.2048],
  'abu dhabi|ae': [54.3773, 24.4539],
  'riyadh|sa': [46.6753, 24.7136],
  'doha|qa': [51.531, 25.2854],
  'istanbul|tr': [28.9784, 41.0082],

  // Oceania
  'sydney|au': [151.2093, -33.8688],
  'melbourne|au': [144.9631, -37.8136],
  'brisbane|au': [153.0251, -27.4698],
  'perth|au': [115.8605, -31.9505],
  'auckland|nz': [174.7633, -36.8485],

  // Europe
  'london|gb': [-0.1276, 51.5072],
  'manchester|gb': [-2.2426, 53.4808],
  'edinburgh|gb': [-3.1883, 55.9533],
  'amsterdam|nl': [4.9041, 52.3676],
  'rotterdam|nl': [4.4777, 51.9244],
  'berlin|de': [13.405, 52.52],
  'munich|de': [11.582, 48.1351],
  'frankfurt|de': [8.6821, 50.1109],
  'hamburg|de': [9.9937, 53.5511],
  'paris|fr': [2.3522, 48.8566],
  'lyon|fr': [4.8357, 45.764],
  'madrid|es': [-3.7038, 40.4168],
  'barcelona|es': [2.1734, 41.3874],
  'milan|it': [9.19, 45.4642],
  'rome|it': [12.4964, 41.9028],
  'zurich|ch': [8.5417, 47.3769],
  'stockholm|se': [18.0686, 59.3293],
  'dublin|ie': [-6.2603, 53.3498],
  'warsaw|pl': [21.0122, 52.2297],
  'vienna|at': [16.3738, 48.2082],
  'prague|cz': [14.4378, 50.0755],
  'lisbon|pt': [-9.1393, 38.7223],
  'helsinki|fi': [24.9384, 60.1699],
  'oslo|no': [10.7522, 59.9139],
  'copenhagen|dk': [12.5683, 55.6761],
  'brussels|be': [4.3517, 50.8503],

  // Americas
  'san francisco|us': [-122.4194, 37.7749],
  'san jose|us': [-121.8863, 37.3382],
  'mountain view|us': [-122.0839, 37.3861],
  'los angeles|us': [-118.2437, 34.0522],
  'seattle|us': [-122.3321, 47.6062],
  'new york|us': [-74.006, 40.7128],
  'ashburn|us': [-77.4874, 39.0438],
  'chicago|us': [-87.6298, 41.8781],
  'austin|us': [-97.7431, 30.2672],
  'dallas|us': [-96.797, 32.7767],
  'boston|us': [-71.0589, 42.3601],
  'miami|us': [-80.1918, 25.7617],
  'atlanta|us': [-84.388, 33.749],
  'denver|us': [-104.9903, 39.7392],
  'washington|us': [-77.0369, 38.9072],
  'toronto|ca': [-79.3832, 43.6532],
  'vancouver|ca': [-123.1207, 49.2827],
  'montreal|ca': [-73.5673, 45.5017],
  'sao paulo|br': [-46.6333, -23.5505],
  'são paulo|br': [-46.6333, -23.5505],
  'rio de janeiro|br': [-43.1729, -22.9068],
  'mexico city|mx': [-99.1332, 19.4326],
  'buenos aires|ar': [-58.3816, -34.6037],
  'bogota|co': [-74.0721, 4.711],
  'santiago|cl': [-70.6693, -33.4489],

  // Africa
  'cairo|eg': [31.2357, 30.0444],
  'lagos|ng': [3.3792, 6.5244],
  'nairobi|ke': [36.8219, -1.2921],
  'johannesburg|za': [28.0473, -26.2041],
  'cape town|za': [18.4241, -33.9249],
};

export const COUNTRY_COORDS: Record<string, LonLat> = {
  ID: [113.9213, -0.7893],
  SG: [103.8198, 1.3521],
  MY: [101.9758, 4.2105],
  TH: [100.9925, 15.87],
  VN: [108.2772, 14.0583],
  PH: [121.774, 12.8797],
  JP: [138.2529, 36.2048],
  KR: [127.7669, 35.9078],
  TW: [120.9605, 23.6978],
  HK: [114.1694, 22.3193],
  CN: [104.1954, 35.8617],
  IN: [78.9629, 20.5937],
  PK: [69.3451, 30.3753],
  BD: [90.3563, 23.685],
  AU: [133.7751, -25.2744],
  NZ: [174.886, -40.9006],
  US: [-95.7129, 37.0902],
  CA: [-106.3468, 56.1304],
  MX: [-102.5528, 23.6345],
  BR: [-51.9253, -14.235],
  AR: [-63.6167, -38.4161],
  CL: [-71.543, -35.6751],
  CO: [-74.2973, 4.5709],
  PE: [-75.0152, -9.19],
  GB: [-3.436, 55.3781],
  IE: [-8.2439, 53.4129],
  NL: [5.2913, 52.1326],
  BE: [4.4699, 50.5039],
  DE: [10.4515, 51.1657],
  FR: [2.2137, 46.2276],
  ES: [-3.7492, 40.4637],
  PT: [-8.2245, 39.3999],
  IT: [12.5674, 41.8719],
  CH: [8.2275, 46.8182],
  AT: [14.5501, 47.5162],
  PL: [19.1451, 51.9194],
  CZ: [15.473, 49.8175],
  SE: [18.6435, 60.1282],
  NO: [8.4689, 60.472],
  DK: [9.5018, 56.2639],
  FI: [25.7482, 61.9241],
  UA: [31.1656, 48.3794],
  RO: [24.9668, 45.9432],
  GR: [21.8243, 39.0742],
  TR: [35.2433, 38.9637],
  RU: [105.3188, 61.524],
  AE: [53.8478, 23.4241],
  SA: [45.0792, 23.8859],
  QA: [51.1839, 25.3548],
  IL: [34.8516, 31.0461],
  EG: [30.8025, 26.8206],
  NG: [8.6753, 9.082],
  KE: [37.9062, -0.0236],
  ZA: [22.9375, -30.5595],
  MA: [-7.0926, 31.7917],
  GH: [-1.0232, 7.9465],
};

export const ISO2_TO_NUMERIC: Record<string, string> = {
  ID: '360',
  SG: '702',
  MY: '458',
  TH: '764',
  VN: '704',
  PH: '608',
  JP: '392',
  KR: '410',
  TW: '158',
  CN: '156',
  IN: '356',
  PK: '586',
  BD: '050',
  AU: '036',
  NZ: '554',
  US: '840',
  CA: '124',
  MX: '484',
  BR: '076',
  AR: '032',
  CL: '152',
  CO: '170',
  PE: '604',
  GB: '826',
  IE: '372',
  NL: '528',
  BE: '056',
  DE: '276',
  FR: '250',
  ES: '724',
  PT: '620',
  IT: '380',
  CH: '756',
  AT: '040',
  PL: '616',
  CZ: '203',
  SE: '752',
  NO: '578',
  DK: '208',
  FI: '246',
  UA: '804',
  RO: '642',
  GR: '300',
  TR: '792',
  RU: '643',
  AE: '784',
  SA: '682',
  QA: '634',
  IL: '376',
  EG: '818',
  NG: '566',
  KE: '404',
  ZA: '710',
  MA: '504',
  GH: '288',
};

function deterministicJitter(seed: string): [number, number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const dx = ((hash & 0xff) / 255 - 0.5) * 3.2;
  const dy = (((hash >> 8) & 0xff) / 255 - 0.5) * 2.4;
  return [dx, dy];
}

export function resolveCityCoords(city: string, countryId: string): LonLat | null {
  const code = countryId.trim().toUpperCase();
  const normalizedCity = city.trim().toLowerCase();

  if (normalizedCity && normalizedCity !== '(not set)' && normalizedCity !== 'unknown') {
    const exact = CITY_COORDS[`${normalizedCity}|${code.toLowerCase()}`];
    if (exact) return exact;
  }

  const countryCenter = COUNTRY_COORDS[code];
  if (!countryCenter) return null;

  if (!normalizedCity || normalizedCity === '(not set)' || normalizedCity === 'unknown') {
    return countryCenter;
  }

  const [dx, dy] = deterministicJitter(`${normalizedCity}|${code}`);
  return [countryCenter[0] + dx, countryCenter[1] + dy];
}

export function countryCodeToFlag(countryId: string): string {
  const code = countryId.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65
  );
}

let regionDisplayNames: Intl.DisplayNames | null = null;
try {
  regionDisplayNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionDisplayNames = null;
}

export function countryCodeToName(countryId: string): string {
  const code = countryId.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return 'Unknown';
  try {
    return regionDisplayNames?.of(code) || code;
  } catch {
    return code;
  }
}

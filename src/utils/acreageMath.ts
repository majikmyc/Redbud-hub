import { AcreageMeasurementResult, GpsBoundaryPoint, LotTier } from '../types';

export const SQ_FT_PER_ACRE = 43560;
const SQ_FT_PER_SQ_METER = 10.7639104167;
const FEET_PER_METER = 3.280839895;
const EARTH_RADIUS_METERS = 6371008.8;

export function mapSqFtToLotTier(sqFt: number): LotTier {
  if (sqFt < 5000) return 'small';
  if (sqFt < 10000) return 'standard';
  if (sqFt < 18000) return 'large';
  return 'estate';
}

export function sqFtToAcres(sqFt: number): number {
  return Math.round((Math.max(0, sqFt) / SQ_FT_PER_ACRE) * 1000) / 1000;
}

export function acresToSqFt(acres: number): number {
  return Math.round(Math.max(0, acres) * SQ_FT_PER_ACRE);
}

/**
 * Haversine distance in meters between two GPS coordinates.
 */
export function haversineDistanceMeters(a: GpsBoundaryPoint, b: GpsBoundaryPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes real-world polygon area (sq ft & acres) and closed perimeter (linear ft)
 * from walked GPS boundary points using a local equirectangular tangent-plane projection
 * centered at the polygon's centroid (sub-0.1% accuracy for residential & commercial lots).
 */
export function computeGpsPolygonMeasurement(
  points: GpsBoundaryPoint[]
): AcreageMeasurementResult | null {
  if (points.length < 3) return null;

  const meanLatRad =
    (points.reduce((sum, p) => sum + p.lat, 0) / points.length) * (Math.PI / 180);
  const originLat = points[0].lat;
  const originLng = points[0].lng;

  const metersPerDegLat = (Math.PI / 180) * EARTH_RADIUS_METERS;
  const metersPerDegLng = metersPerDegLat * Math.cos(meanLatRad);

  const projected = points.map((p) => ({
    x: (p.lng - originLng) * metersPerDegLng,
    y: (p.lat - originLat) * metersPerDegLat,
  }));

  // Shoelace polygon area in square meters
  let twiceArea = 0;
  let perimeterMeters = 0;
  for (let i = 0; i < projected.length; i++) {
    const curr = projected[i];
    const next = projected[(i + 1) % projected.length];
    twiceArea += curr.x * next.y - next.x * curr.y;
    perimeterMeters += haversineDistanceMeters(points[i], points[(i + 1) % points.length]);
  }

  const areaSqMeters = Math.abs(twiceArea) / 2;
  const sqFt = Math.max(250, Math.round(areaSqMeters * SQ_FT_PER_SQ_METER));
  const perimeterFeet = Math.max(40, Math.round(perimeterMeters * FEET_PER_METER));
  const acres = sqFtToAcres(sqFt);

  return {
    acres,
    sqFt,
    perimeterFeet,
    lotTier: mapSqFtToLotTier(sqFt),
    source: 'gps_walk',
    pointCount: points.length,
    measuredAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

/**
 * Computes normalized SVG coordinates (0..100) for rendering a clean mini perimeter preview.
 */
export function projectPolygonToSvg(points: GpsBoundaryPoint[]): string {
  if (points.length < 2) return '';
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat - minLat, 0.00005);
  const spanLng = Math.max(maxLng - minLng, 0.00005);
  const span = Math.max(spanLat, spanLng);

  return points
    .map((p) => {
      const x = 12 + ((p.lng - minLng) / span) * 76;
      const y = 88 - ((p.lat - minLat) / span) * 76;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function createDimensionsMeasurement(
  widthFeet: number,
  depthFeet: number
): AcreageMeasurementResult {
  const safeW = Math.max(10, Math.round(widthFeet));
  const safeD = Math.max(10, Math.round(depthFeet));
  const sqFt = safeW * safeD;
  return {
    acres: sqFtToAcres(sqFt),
    sqFt,
    perimeterFeet: 2 * (safeW + safeD),
    lotTier: mapSqFtToLotTier(sqFt),
    source: 'dimensions',
    widthFeet: safeW,
    depthFeet: safeD,
    measuredAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

export function createDirectAcresMeasurement(acresInput: number): AcreageMeasurementResult {
  const safeAcres = Math.max(0.05, Math.round(acresInput * 1000) / 1000);
  const sqFt = acresToSqFt(safeAcres);
  const approxSide = Math.sqrt(sqFt);
  return {
    acres: safeAcres,
    sqFt,
    perimeterFeet: Math.round(approxSide * 4),
    lotTier: mapSqFtToLotTier(sqFt),
    source: 'direct_acres',
    measuredAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

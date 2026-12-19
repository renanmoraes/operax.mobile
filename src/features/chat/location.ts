export type MessageLocation = { latitude: number; longitude: number; name?: string; address?: string };

type ApiLocationFields = {
  location_latitude?: string | number | null;
  location_longitude?: string | number | null;
  location_name?: string | null;
  location_address?: string | null;
};

/** Coordenada que veio da API; fora da faixa ou ilegível não vira mapa. */
function coordinate(value: string | number | null | undefined, limit: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

export function locationFrom(m: ApiLocationFields): MessageLocation | undefined {
  const latitude = coordinate(m.location_latitude, 90);
  const longitude = coordinate(m.location_longitude, 180);
  if (latitude === null || longitude === null) return undefined;
  const name = m.location_name?.trim() || undefined;
  const address = m.location_address?.trim() || undefined;
  return { latitude, longitude, ...(name ? { name } : {}), ...(address ? { address } : {}) };
}

/** O mesmo endereço de mapa que o site usa. */
export function mapsUrl({ latitude, longitude }: MessageLocation): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

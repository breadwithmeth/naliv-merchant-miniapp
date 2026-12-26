import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ChevronLeft, MapPin, RefreshCw, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getCourierLocations } from '../api/couriers';
import { getOrderDetails } from '../api/orders';
import { Button } from '../components/Button';
import { CourierMap, type MapPoint } from '../components/CourierMap';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { buildAddressText, formatDateTime, readCoordinates, safeText, toNumber } from '../lib/format';
import { queryKeys } from '../lib/query';
import type { CourierLocationPoint, CourierLocationsData } from '../types/api';

export function CourierLocationsPage() {
  const { orderId: routeOrderId } = useParams();
  const [searchParams] = useSearchParams();
  const orderId = routeOrderId ?? searchParams.get('order_id') ?? undefined;

  const locationsQuery = useQuery({
    queryKey: queryKeys.courierLocations(orderId),
    queryFn: () => getCourierLocations(orderId),
    refetchInterval: 15_000,
  });

  const orderQuery = useQuery({
    queryKey: queryKeys.order(orderId ?? ''),
    queryFn: () => getOrderDetails(orderId!),
    enabled: Boolean(orderId),
  });

  const courierLocations = useMemo(
    () => extractCourierLocations(locationsQuery.data),
    [locationsQuery.data],
  );

  const points = useMemo(() => {
    const courierPoints: MapPoint[] = courierLocations.map((location, index) => ({
      id: `courier-${location.courier_id ?? location.id ?? index}`,
      label: safeText(location.name ?? location.login ?? location.courier?.name, 'Курьер'),
      subtitle: location.updated_at
        ? `Обновлено: ${formatDateTime(location.updated_at)}`
        : undefined,
      lat: readLocationLat(location),
      lon: readLocationLon(location),
      kind: 'courier',
    }));

    const businessPoint = readCoordinates(orderQuery.data?.business?.coordinates);
    const deliveryPoint = readCoordinates(orderQuery.data?.order?.delivery_address?.coordinates);

    return [
      ...courierPoints,
      ...(businessPoint
        ? [
            {
              id: 'business',
              label: safeText(orderQuery.data?.business?.name, 'Магазин'),
              subtitle: safeText(orderQuery.data?.business?.address, ''),
              lat: businessPoint.lat,
              lon: businessPoint.lon,
              kind: 'business' as const,
            },
          ]
        : []),
      ...(deliveryPoint
        ? [
            {
              id: 'delivery',
              label: 'Адрес доставки',
              subtitle: buildAddressText(orderQuery.data?.order?.delivery_address),
              lat: deliveryPoint.lat,
              lon: deliveryPoint.lon,
              kind: 'delivery' as const,
            },
          ]
        : []),
    ];
  }, [courierLocations, orderQuery.data]);

  const isCourierNotAssigned =
    locationsQuery.error instanceof ApiError && locationsQuery.error.status === 409;

  return (
    <div>
      {orderId ? (
        <Link
          to={`/orders/${orderId}`}
          className="-ml-1 mb-2 inline-flex h-touch items-center gap-1 text-body font-medium text-fg-2 hover:text-fg"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          Заказ № {orderId}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">{orderId ? 'Курьер на карте' : 'Курьеры на карте'}</h1>
          <p className="mt-2 text-body text-fg-2">Обновляется каждые 15 секунд.</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void locationsQuery.refetch()}
          disabled={locationsQuery.isFetching}
          aria-label="Обновить карту"
          icon={
            <RefreshCw
              className={locationsQuery.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
              aria-hidden="true"
            />
          }
        />
      </div>

      {locationsQuery.isLoading ? <LoadingState label="Загрузка локаций" /> : null}

      {locationsQuery.isError && !isCourierNotAssigned ? (
        <ErrorState
          message={locationsQuery.error.message}
          onRetry={() => void locationsQuery.refetch()}
        />
      ) : null}

      {isCourierNotAssigned ? (
        <EmptyState
          title="Курьер не назначен"
          message={locationsQuery.error?.message || 'У заказа пока нет назначенного курьера.'}
          icon={<Truck />}
        />
      ) : null}

      {!locationsQuery.isLoading && !locationsQuery.isError && !points.length ? (
        <EmptyState
          title="Локаций нет"
          message="Сейчас нет курьеров с координатами."
          icon={<MapPin />}
        />
      ) : null}

      {points.length ? (
        <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
          <CourierMap points={points} />
          <section className="border-t border-line pt-3">
            <h2 className="label-text">Точки на карте</h2>
            <ul className="mt-1">
              {points.map((point) => (
                <li key={point.id} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'mt-1.5 h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]',
                      point.kind === 'courier' && 'bg-accent',
                      point.kind === 'business' && 'bg-fg',
                      point.kind === 'delivery' && 'bg-fg-2',
                    )}
                  />
                  <div className="min-w-0">
                    <p className="font-medium">{point.label}</p>
                    {point.subtitle ? (
                      <p className="mt-0.5 text-small text-fg-2">{point.subtitle}</p>
                    ) : null}
                    <p className="num mt-0.5 text-xs text-fg-2">
                      {point.lat.toFixed(6)}, {point.lon.toFixed(6)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function extractCourierLocations(data?: CourierLocationsData) {
  const candidates: CourierLocationPoint[] = [];

  if (Array.isArray(data)) {
    candidates.push(...data);
  } else if (data && typeof data === 'object') {
    if (Array.isArray(data.couriers)) candidates.push(...data.couriers);
    if (Array.isArray(data.locations)) candidates.push(...data.locations);
    if (Array.isArray(data.items)) candidates.push(...data.items);
    if (Array.isArray(data.data)) candidates.push(...data.data);
  }

  return candidates.filter((location) => {
    const lat = readLocationLat(location);
    const lon = readLocationLon(location);
    return Number.isFinite(lat) && Number.isFinite(lon);
  });
}

function readLocationLat(location: CourierLocationPoint) {
  return toNumber(location.location?.lat ?? location.latitude ?? location.lat, Number.NaN);
}

function readLocationLon(location: CourierLocationPoint) {
  return toNumber(
    location.location?.lon ??
      location.location?.lng ??
      location.longitude ??
      location.lon ??
      location.lng,
    Number.NaN,
  );
}

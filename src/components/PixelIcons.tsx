import type { ShopItem } from '../types/game';

export function pluralShards(count: number): string {
  const abs = Math.abs(count);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 19) return 'осколков';
  if (mod10 === 1) return 'осколок';
  if (mod10 >= 2 && mod10 <= 4) return 'осколка';
  return 'осколков';
}

export function PixelShard({ className = 'pixel-shard' }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill="#151c32" d="M7 1h2v1h2v1h1v2h1v6h-1v2h-1v1H9v1H7v-1H5v-1H4v-2H3V5h1V3h1V2h2Z" />
      <path fill="#38bdf8" d="M7 2h2v1h2v2h1v6h-1v2H9v1H7v-1H5v-2H4V5h1V3h2Z" />
      <path fill="#0284c7" d="M9 3h2v2h1v6h-1v2H9v1H8v-3h1V5Z" />
      <path fill="#0ea5e9" d="M7 5h1v6H7Z" />
      <path fill="#bae6fd" d="M7 2h1v3H6v3H5V4h1V3h1Z" />
      <path fill="#f0f9ff" d="M6 3h1v2H6Zm1-1h1v1H7Z" />
    </svg>
  );
}

export function EquipmentSprite({
  item,
  className = 'nav-item-sprite',
}: {
  item: ShopItem;
  className?: string;
}) {
  if (item.category === 'cloak') {
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 16 16"
        className={className}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path fill="#100d1c" d="M6 1h4v1h2v2h1v3h1v6h-1v1h-2v1H5v-1H3v-1H2V7h1V4h1V2h2Z" />
        <path fill={item.primaryColor} d="M6 2h4v1h1v2h1v2h1v6h-2v1H5v-1H3V7h1V5h1V3h1Z" />
        <path fill={item.secondaryColor} d="M6 3h4v2H6Zm-2 5h1v5H4Zm7 0h1v5h-1Zm-4 1h2v5H7Z" />
        <path fill={item.accentColor} d="M6 2h4v1H6Zm1 3h2v1H7Zm-2 7h6v1H5Z" />
      </svg>
    );
  }

  if (item.category === 'gauntlet') {
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 16 16"
        className={className}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path
          fill="#100d1c"
          d="M1 5h3v1h1V2h2V1h2V0h2v1h2v1h1v2h1v6h-1v2h-1v3H5v-3H4v-2H3V9H2V8H1Z"
        />
        <path
          fill={item.secondaryColor}
          d="M2 6h2v1h1V3h2V2h2V1h2v1h2v2h1v6h-1v2h-1v2H5v-2H4v-2H3V9H2Z"
        />
        <path
          fill={item.primaryColor}
          d="M2 5h2v1h1v2h1V3h1v4h1V2h1v5h1V1h1v6h1V3h1v5h1v2h-1v1h-1v1H6v-1H5V9H4V8H3V7H2Z"
        />
        <path fill={item.primaryColor} d="M5 12h8v2H5Z" />
        <path fill={item.secondaryColor} d="M7 10h5v1H7Z" />
        <path fill={item.accentColor} d="M2 5h2v1H2Zm4-2h1v2H6Zm2-1h1v2H8Zm2-1h1v2h-1Zm2 2h1v2h-1Zm-3 5h2v2H9Zm-3 4h2v1H6Z" />
      </svg>
    );
  }

  if (item.category === 'hat') {
    const isNone = item.id === 'hat_none';
    const isGoggles = item.id === 'hat_goggles';
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 16 16"
        className={className}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {isNone ? (
          <>
            <path fill="#100d1c" d="M5 3h6v2h2v7H3V5h2Z" />
            <path fill={item.primaryColor} d="M6 4h4v2h2v5H4V6h2Z" />
            <path fill={item.secondaryColor} d="M6 6h4v4H6Z" />
          </>
        ) : isGoggles ? (
          <>
            <path fill="#100d1c" d="M2 5h12v6H2Z" />
            <path fill={item.primaryColor} d="M3 6h10v4H3Z" />
            <path fill={item.secondaryColor} d="M7 7h2v2H7Z" />
            <rect x="4" y="7" width="3" height="2" fill={item.accentColor} />
            <rect x="9" y="7" width="3" height="2" fill={item.accentColor} />
          </>
        ) : (
          <>
            <path fill="#100d1c" d="M7 1h2v2h2v3h1v4h3v2H1v-2h3V6h1V3h2Z" />
            <path fill={item.primaryColor} d="M7 2h2v2h1v2h1v4H5V6h1V4h1Z" />
            <path fill={item.secondaryColor} d="M2 10h12v1H2Z" />
            <rect x="6" y="8" width="4" height="2" fill={item.accentColor} />
          </>
        )}
      </svg>
    );
  }

  if (item.category === 'trail') {
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 16 16"
        className={className}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path fill="#100d1c" d="M2 10h4v3H2Zm6-4h4v3H8Zm3-4h3v3h-3Z" />
        <rect x="3" y="11" width="2" height="1" fill={item.secondaryColor} />
        <rect x="8" y="6" width="3" height="3" fill={item.primaryColor} />
        <rect x="9" y="7" width="1" height="1" fill={item.accentColor} />
        <rect x="11" y="2" width="2" height="2" fill={item.accentColor} />
        <rect x="4" y="5" width="2" height="2" fill={item.primaryColor} />
      </svg>
    );
  }

  if (item.category === 'camp_prop') {
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 16 16"
        className={className}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path fill="#100d1c" d="M2 3h12v10H2Z" />
        <rect x="3" y="4" width="10" height="4" fill={item.primaryColor} />
        <rect x="4" y="8" width="8" height="4" fill={item.secondaryColor} />
        <rect x="6" y="2" width="4" height="2" fill={item.accentColor} />
        <rect x="7" y="5" width="2" height="3" fill={item.accentColor} />
      </svg>
    );
  }

  const isGolem = item.id === 'familiar_golem';

  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 16 16"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {isGolem ? (
        <>
          <path fill="#100d1c" d="M3 1h10v2h1v2h1v7h-1v1h-1v2H9v-3H7v3H3v-2H2v-1H1V5h1V3h1Z" />
          <rect x="4" y="2" width="8" height="2" fill={item.secondaryColor} />
          <rect x="3" y="4" width="10" height="7" fill={item.secondaryColor} />
          <rect x="4" y="5" width="8" height="4" fill="#1e293b" />
          <rect x="5" y="6" width="2" height="2" fill={item.primaryColor} />
          <rect x="9" y="6" width="2" height="2" fill={item.primaryColor} />
          <rect x="6" y="10" width="4" height="2" fill={item.primaryColor} />
          <rect x="2" y="6" width="1" height="5" fill={item.accentColor} />
          <rect x="13" y="6" width="1" height="5" fill={item.accentColor} />
          <rect x="4" y="11" width="3" height="3" fill={item.secondaryColor} />
          <rect x="9" y="11" width="3" height="3" fill={item.secondaryColor} />
        </>
      ) : (
        <>
          <path fill="#100d1c" d="M4 1h8v3h3v4h-2v2h-1v2h-1v3H8v-2H6v2H4v-1H1v-4h1V8h1V4h1Z" />
          <rect x="5" y="2" width="6" height="2" fill={item.primaryColor} />
          <rect x="4" y="4" width="7" height="4" fill={item.primaryColor} />
          <rect x="3" y="8" width="8" height="4" fill={item.secondaryColor} />
          <rect x="2" y="10" width="3" height="3" fill={item.primaryColor} />
          <rect x="11" y="5" width="3" height="2" fill={item.accentColor} />
          <rect x="11" y="7" width="2" height="1" fill="#d97706" />
          <rect x="8" y="4" width="2" height="2" fill="#0f172a" />
          <rect x="8" y="5" width="2" height="1" fill="#38bdf8" />
          <rect x="5" y="8" width="4" height="2" fill={item.accentColor} opacity="0.65" />
          <rect x="5" y="12" width="1" height="2" fill={item.accentColor} />
          <rect x="8" y="12" width="1" height="2" fill={item.accentColor} />
        </>
      )}
    </svg>
  );
}

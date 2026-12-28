// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 *  █████╗ ██████╗  █████╗ ███████╗
 * ██╔══██╗██╔══██╗██╔══██╗██╔════╝
 * ███████║██████╔╝███████║███████╗
 * ██╔══██║██╔══██╗██╔══██║╚════██║
 * ██║  ██║██║  ██║██║  ██║███████║
 * ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝
 *
 * Copyright (C) 2025 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// React
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
// External libraries
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// The worker of the map comes from the site itself: the content security
// policy of the site allows a worker of its own origin only.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
// Internal modules
import { isLightTheme, useTheme } from '@shared/theme';

setWorkerUrl(workerUrl);

interface LocationMapProps {
  lat: number;
  lng: number;
  zoom?: number;
  title: string;
  companyName: string;
  address: string;
  getDirectionsButtonText: string;
  closeButtonText: string;
  /** The map's own texts, by the names MapLibre gives them. */
  mapTexts: Record<string, string>;
}

/**
 * The map is drawn from OpenStreetMap's data by OpenFreeMap: no key, no
 * cookie. Each theme of the page has a style of its own. The style names the
 * sources of the map and their attribution, which the map shows.
 */
const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

const MARKER_COLORS = {
  background: '#0f62fe',
  border: '#ffffff',
  glyph: '#ffffff',
} as const;

const POPUP_COLORS = {
  dark: {
    background: '#262626',
    text: '#f4f4f4',
    subtext: '#c6c6c6',
    border: '#393939',
    shadow: 'rgba(0, 0, 0, 0.5)',
  },
  light: {
    background: '#ffffff',
    text: '#161616',
    subtext: '#525252',
    border: '#e0e0e0',
    shadow: 'rgba(0, 0, 0, 0.2)',
  },
} as const;

const BUTTON_COLORS = {
  primary: '#0f62fe',
  primaryHover: '#0353e9',
  text: '#ffffff',
} as const;

export const LocationMap: React.FC<LocationMapProps> = ({
  lat,
  lng,
  zoom = 16,
  title,
  companyName,
  address,
  getDirectionsButtonText,
  closeButtonText,
  mapTexts,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  // The map follows the theme of the page.
  const { theme } = useTheme();
  const isDarkMode = !isLightTheme(theme);
  const style = isDarkMode ? MAP_STYLES.dark : MAP_STYLES.light;
  // The map could not be drawn (no WebGL2) or its style could not be loaded (a
  // blocked or unreachable host): the box shows what the marker's card shows,
  // without the map.
  const [loadFailed, setLoadFailed] = useState(false);

  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  // The marker is an element the map places. Its pin and its card are drawn
  // into it.
  const [markerElement] = useState(() => document.createElement('div'));

  // Add slide-up animation CSS
  useEffect(() => {
    const styleId = 'location-map-popup-animation';
    let styleElement = document.getElementById(styleId) as HTMLStyleElement;

    if (!styleElement) {
      styleElement = document.createElement('style');
      styleElement.id = styleId;
      document.head.appendChild(styleElement);

      styleElement.textContent = `
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }
      `;
    }

    return () => {
      const element = document.getElementById(styleId);
      if (element) {
        element.remove();
      }
    };
  }, []);

  // The map is made once, in the style of the theme the page is in. A later
  // theme changes the style of the same map (below). It is made on the next
  // frame: React's development build mounts a component, takes it away and
  // mounts it again, and a map made and taken away at once would leave the
  // load of its worker unfinished.
  const firstStyle = useRef(style);
  useEffect(() => {
    let created: MapLibreMap | null = null;
    let marker: Marker | null = null;
    const frame = requestAnimationFrame(() => {
      if (!container.current) return;
      let loaded = false;
      try {
        created = new MapLibreMap({
          container: container.current,
          style: firstStyle.current,
          center: [lng, lat],
          zoom,
          locale: mapTexts,
          cooperativeGestures: true,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
      } catch {
        // A browser without WebGL2 cannot draw the map: the box shows the
        // card instead.
        setLoadFailed(true);
        return;
      }
      created.touchZoomRotate.disableRotation();
      created.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      created.on('load', () => {
        loaded = true;
      });
      // Only a style that does not load takes the map away. A tile that fails
      // later leaves a gap in the map.
      created.on('error', () => {
        if (!loaded) setLoadFailed(true);
      });
      marker = new Marker({ element: markerElement, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(created);
      map.current = created;
    });
    return () => {
      cancelAnimationFrame(frame);
      marker?.remove();
      created?.remove();
      map.current = null;
    };
  }, [lat, lng, zoom, markerElement, mapTexts]);

  useEffect(() => {
    if (map.current && style !== firstStyle.current) {
      firstStyle.current = style;
      map.current.setStyle(style);
    }
  }, [style]);

  const handleGetDirections = () => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isMac = /Macintosh/.test(navigator.userAgent);

    if (isIOS || isMac) {
      window.open(`https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`, '_blank');
    } else {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`,
        '_blank'
      );
    }
  };

  if (loadFailed) {
    return (
      <div
        style={{
          width: '100%',
          height: '450px',
          borderRadius: '4px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          padding: '16px',
          boxSizing: 'border-box',
          textAlign: 'center',
          backgroundColor: isDarkMode ? POPUP_COLORS.dark.background : POPUP_COLORS.light.background,
          border: `1px solid ${isDarkMode ? POPUP_COLORS.dark.border : POPUP_COLORS.light.border}`,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: '18px',
            fontWeight: '600',
            color: isDarkMode ? POPUP_COLORS.dark.text : POPUP_COLORS.light.text,
          }}
        >
          {companyName}
        </h2>
        <p
          style={{
            margin: 0,
            fontSize: '14px',
            lineHeight: '1.5',
            color: isDarkMode ? POPUP_COLORS.dark.subtext : POPUP_COLORS.light.subtext,
          }}
          dangerouslySetInnerHTML={{ __html: address }}
        />
        <button
          onClick={handleGetDirections}
          style={{
            padding: '12px 16px',
            backgroundColor: BUTTON_COLORS.primary,
            color: BUTTON_COLORS.text,
            border: 'none',
            borderRadius: '4px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          {getDirectionsButtonText}
        </button>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '450px', borderRadius: '4px', overflow: 'hidden' }}>
      <div ref={container} style={{ width: '100%', height: '100%' }} />
      {createPortal(
        <>
          <button
            type="button"
            title={title}
            aria-label={title}
            onClick={() => {
              // The card opens above the marker: the map makes room for it.
              if (!showInfo) map.current?.easeTo({ center: [lng, lat], offset: [0, 90] });
              setShowInfo(!showInfo);
            }}
            style={{
              display: 'block',
              padding: 0,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <svg width="31" height="40" viewBox="0 0 26 34" aria-hidden="true">
              <path
                d="M13 1C6.4 1 1 6.3 1 12.9 1 21.6 13 33 13 33s12-11.4 12-20.1C25 6.3 19.6 1 13 1Z"
                fill={MARKER_COLORS.background}
                stroke={MARKER_COLORS.border}
                strokeWidth="1.5"
              />
              <circle cx="13" cy="12.9" r="4.5" fill={MARKER_COLORS.glyph} />
            </svg>
          </button>

          {showInfo && (
            <div
              style={{
                position: 'absolute',
                bottom: '48px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: 'max-content',
                maxWidth: '340px',
                minWidth: '240px',
                backgroundColor: isDarkMode ? POPUP_COLORS.dark.background : POPUP_COLORS.light.background,
                border: `1px solid ${isDarkMode ? POPUP_COLORS.dark.border : POPUP_COLORS.light.border}`,
                borderRadius: '8px',
                boxShadow: `0 4px 16px ${isDarkMode ? POPUP_COLORS.dark.shadow : POPUP_COLORS.light.shadow}`,
                padding: '16px',
                boxSizing: 'border-box',
                textAlign: 'left',
                cursor: 'auto',
                animation: 'slideUp 0.3s ease-out',
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowInfo(false);
                }}
                style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  color: isDarkMode ? POPUP_COLORS.dark.subtext : POPUP_COLORS.light.subtext,
                  fontSize: '20px',
                  lineHeight: '1',
                  transition: 'color 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = isDarkMode ? POPUP_COLORS.dark.text : POPUP_COLORS.light.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = isDarkMode ? POPUP_COLORS.dark.subtext : POPUP_COLORS.light.subtext;
                }}
                title={closeButtonText}
                aria-label={closeButtonText}
              >
                ×
              </button>

              <h2
                style={{
                  margin: '0 24px 12px 0',
                  fontSize: '18px',
                  fontWeight: '600',
                  color: isDarkMode ? POPUP_COLORS.dark.text : POPUP_COLORS.light.text,
                }}
              >
                {companyName}
              </h2>

              <p
                style={{
                  margin: '0 0 16px 0',
                  fontSize: '14px',
                  color: isDarkMode ? POPUP_COLORS.dark.subtext : POPUP_COLORS.light.subtext,
                  lineHeight: '1.5',
                }}
                dangerouslySetInnerHTML={{ __html: address }}
              />

              <button
                onClick={handleGetDirections}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: BUTTON_COLORS.primary,
                  color: BUTTON_COLORS.text,
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = BUTTON_COLORS.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = BUTTON_COLORS.primary;
                }}
              >
                {getDirectionsButtonText}
              </button>

              <div
                style={{
                  position: 'absolute',
                  bottom: '-10px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '0',
                  height: '0',
                  borderLeft: '10px solid transparent',
                  borderRight: '10px solid transparent',
                  borderTop: `10px solid ${isDarkMode ? POPUP_COLORS.dark.background : POPUP_COLORS.light.background}`,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: '-11px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '0',
                  height: '0',
                  borderLeft: '11px solid transparent',
                  borderRight: '11px solid transparent',
                  borderTop: `11px solid ${isDarkMode ? POPUP_COLORS.dark.border : POPUP_COLORS.light.border}`,
                  zIndex: -1,
                }}
              />
            </div>
          )}
        </>,
        markerElement
      )}
    </div>
  );
};

export default LocationMap;

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './LiveMap.css';

// We rely on the environment variable for the Mapbox token
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || 'pk.eyJ1IjoibW9ja3VzZXIiLCJhIjoiY21vY2tkZW1vMTIzNDU2Nzg5MCJ9.mocktoken_change_this_in_env';

export default function LiveMap({ incidents }) {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const markers = useRef({});

  useEffect(() => {
    if (map.current) return; // initialize map only once

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [-74.006, 40.7128], // Default to NYC, should be changed to facility center
      zoom: 16,
      pitch: 45, // 3D perspective
      bearing: -17.6,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    map.current.on('load', () => {
      // Add 3D buildings layer for rich aesthetics
      const layers = map.current.getStyle().layers;
      const labelLayerId = layers.find(
        (layer) => layer.type === 'symbol' && layer.layout['text-field']
      )?.id;

      map.current.addLayer(
        {
          id: 'add-3d-buildings',
          source: 'composite',
          'source-layer': 'building',
          filter: ['==', 'extrude', 'true'],
          type: 'fill-extrusion',
          minzoom: 15,
          paint: {
            'fill-extrusion-color': '#aaa',
            'fill-extrusion-height': [
              'interpolate',
              ['linear'],
              ['zoom'],
              15,
              0,
              15.05,
              ['get', 'height']
            ],
            'fill-extrusion-base': [
              'interpolate',
              ['linear'],
              ['zoom'],
              15,
              0,
              15.05,
              ['get', 'min_height']
            ],
            'fill-extrusion-opacity': 0.6
          }
        },
        labelLayerId
      );
    });
  }, []);

  // Update incident markers
  useEffect(() => {
    if (!map.current) return;

    // Clear old markers that are resolved
    Object.keys(markers.current).forEach((id) => {
      if (!incidents.find((inc) => inc.id === id)) {
        markers.current[id].remove();
        delete markers.current[id];
      }
    });

    // Add or update current markers
    incidents.forEach((incident) => {
      // Mock coordinates if none provided (normally would be x, y from BLE trilateration)
      const lng = -74.006 + (Math.random() - 0.5) * 0.005;
      const lat = 40.7128 + (Math.random() - 0.5) * 0.005;

      if (!markers.current[incident.id]) {
        // Create custom DOM element for the marker
        const el = document.createElement('div');
        el.className = `custom-marker ${incident.type?.toLowerCase() || 'general'}`;
        
        const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
          `<strong>${incident.type || 'SOS'}</strong><p>${incident.location}</p>`
        );

        markers.current[incident.id] = new mapboxgl.Marker(el)
          .setLngLat([lng, lat]) // Use mock coords for now
          .setPopup(popup)
          .addTo(map.current);
      }
    });
  }, [incidents]);

  return (
    <div className="map-wrapper">
      {!import.meta.env.VITE_MAPBOX_TOKEN && (
        <div className="token-warning glass-panel">
          ⚠️ Please add VITE_MAPBOX_TOKEN to .env to enable the live facility map.
        </div>
      )}
      <div ref={mapContainer} className="mapbox-container" />
    </div>
  );
}

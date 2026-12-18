"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";

const API_URL = "http://127.0.0.1:8001/api/zones";

export default function GeomanControls() {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    if (!map.pm) {
      // @ts-ignore
      L.PM.addMap(map);
    }

    map.pm.addControls({
      position: "topleft",
      drawMarker: false,
      drawCircle: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: true,
      drawPolygon: true,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      rotateMode: false,
      removalMode: true,
    });

    const handleCreate = (e: any) => {
      const layer = e.layer;

      const name = prompt("Zone name:");
      if (!name) {
        map.removeLayer(layer);
        return;
      }

      const description = prompt("Description (optional):") || "";

      const geojson = layer.toGeoJSON();

      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          polygon: geojson.geometry,
          filters: {},
          rules: {},
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error("Failed to save zone");
          map.removeLayer(layer);
          window.dispatchEvent(new Event("zones-updated"));
        })
        .catch((err) => {
          console.error("Failed to save zone", err);
          alert("Failed to save zone");
          map.removeLayer(layer);
        });
    };

    map.once("pm:create", handleCreate);

    return () => {
      map.off("pm:create", handleCreate);
      map.pm.removeControls();
    };
  }, [map]);

  return null;
}
"use client";

import "./cesium-base";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { useEffect, useRef, useState } from "react";
import { Viewer as ResiumViewer } from "resium";
import {
  Cartesian3,
  Color,
  ColorMaterialProperty,
  Entity,
  PointPrimitiveCollection,
  Rectangle,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  WebMapServiceImageryProvider,
  WebMercatorTilingScheme,
} from "cesium";
import type { SideProps } from "@/lib/shade-priority";

export type ShadeData = {
  features: {
    properties: SideProps;
    geometry: { coordinates: [number, number][] };
  }[];
};

export const LINE_COLORS = {
  selected: "#ff7a00",
  partial: "#e040fb",
  other: "#9aa0a6",
};

// District file that contains Schillerkiez (Neukölln)
const TREES_URL = "/api/trees/008";

function boundsOf(data: ShadeData) {
  const points = data.features.flatMap((f) => f.geometry.coordinates);
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return {
    w: Math.min(...lons),
    s: Math.min(...lats),
    e: Math.max(...lons),
    n: Math.max(...lats),
  };
}

export default function ShadePriorityMap({
  data,
  trees,
  partialId,
  onPick,
}: {
  data: ShadeData | null;
  trees: Map<number, number>;
  partialId: number | null;
  onPick: (id: number | null) => void;
}) {
  const viewerRef = useRef<any>(null);
  const linesRef = useRef(new Map<number, Entity>());
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const [viewerReady, setViewerReady] = useState(false);
  const [linesVersion, setLinesVersion] = useState(0);

  useEffect(() => {
    const check = setInterval(() => {
      if (viewerRef.current?.cesiumElement) {
        setViewerReady(true);
        clearInterval(check);
      }
    }, 100);
    return () => clearInterval(check);
  }, []);

  useEffect(() => {
    if (!viewerReady || !data) return;
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer) return;

    let cancelled = false;
    let points: PointPrimitiveCollection | null = null;
    const lines = linesRef.current;
    const bounds = boundsOf(data);
    const pad = 0.001;

    const ortho = viewer.imageryLayers.addImageryProvider(
      new WebMapServiceImageryProvider({
        url: "https://gdi.berlin.de/services/wms/truedop_2022",
        layers: "truedop_2022",
        parameters: { format: "image/png", transparent: true, version: "1.3.0" },
        tilingScheme: new WebMercatorTilingScheme(),
        rectangle: Rectangle.fromDegrees(13.0, 52.3, 13.8, 52.7),
        maximumLevel: 20,
      })
    );

    for (const f of data.features) {
      const entity = viewer.entities.add({
        polyline: {
          positions: Cartesian3.fromDegreesArray(f.geometry.coordinates.flat()),
          width: 6,
          material: new ColorMaterialProperty(Color.fromCssColorString(LINE_COLORS.other)),
          clampToGround: true,
        },
      });
      lines.set(f.properties.id, entity);
    }
    setLinesVersion((v) => v + 1);

    viewer.camera.setView({
      destination: Rectangle.fromDegrees(
        bounds.w - pad,
        bounds.s - pad,
        bounds.e + pad,
        bounds.n + pad
      ),
    });

    // Existing trees, as a quiet background layer
    (async () => {
      try {
        const res = await fetch(TREES_URL);
        if (!res.ok || !res.body) return;
        const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
        const json = JSON.parse(await new Response(stream).text());
        if (cancelled) return;
        const collection = new PointPrimitiveCollection();
        for (const f of json.features ?? []) {
          const [lon, lat] = f.c;
          if (
            lon < bounds.w - pad || lon > bounds.e + pad ||
            lat < bounds.s - pad || lat > bounds.n + pad
          ) continue;
          collection.add({
            position: Cartesian3.fromDegrees(lon, lat, 0),
            color: Color.fromCssColorString("#1f6f43").withAlpha(0.85),
            pixelSize: 5,
          });
        }
        points = viewer.scene.primitives.add(collection);
      } catch (error) {
        console.error("Error loading trees:", error);
      }
    })();

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
    const sideAt = (position: any): number | null => {
      for (const picked of viewer.scene.drillPick(position)) {
        for (const [id, entity] of lines) {
          if (picked?.id === entity) return id;
        }
      }
      return null;
    };
    handler.setInputAction((movement: any) => {
      onPickRef.current(sideAt(movement.position));
    }, ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      cancelled = true;
      handler.destroy();
      if (!viewer.isDestroyed()) {
        lines.forEach((entity) => viewer.entities.remove(entity));
        if (points) viewer.scene.primitives.remove(points);
        viewer.imageryLayers.remove(ortho);
      }
      lines.clear();
    };
  }, [viewerReady, data]);

  // Recolour lines when the selection changes
  useEffect(() => {
    linesRef.current.forEach((entity, id) => {
      const css =
        id === partialId
          ? LINE_COLORS.partial
          : trees.has(id)
            ? LINE_COLORS.selected
            : LINE_COLORS.other;
      if (entity.polyline) {
        entity.polyline.material = new ColorMaterialProperty(Color.fromCssColorString(css));
      }
    });
  }, [trees, partialId, linesVersion]);

  return (
    <ResiumViewer
      full
      ref={viewerRef}
      baseLayerPicker={false}
      geocoder={false}
      homeButton={false}
      sceneModePicker={false}
      navigationHelpButton={false}
      animation={false}
      timeline={false}
      fullscreenButton={false}
      infoBox={false}
      selectionIndicator={false}
    />
  );
}
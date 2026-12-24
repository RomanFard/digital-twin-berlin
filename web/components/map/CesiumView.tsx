"use client";

import "./cesium-base";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { useEffect, useRef, useState } from "react";
import { Viewer as ResiumViewer } from "resium";
import {
  Cartesian2,
  Cartesian3,
  Color,
  ColorGeometryInstanceAttribute,
  CylinderGeometry,
  EllipsoidGeometry,
  GeometryInstance,
  Matrix4,
  NearFarScalar,
  PerInstanceColorAppearance,
  Primitive,
  PrimitiveCollection,
  Transforms,
  VertexFormat,
  ColorMaterialProperty,
  ConstantProperty,
  GeoJsonDataSource,
  PointPrimitiveCollection,
  PolygonHierarchy,
  Rectangle,
  SceneTransforms,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  WebMapServiceImageryProvider,
  WebMercatorTilingScheme,
} from "cesium";
import type { Row } from "./DistrictTable";
import type { Feature } from "@/types/tree";
import { useLocale } from "next-intl";
import { PROTECTION_LABELS, REASON_TEXTS } from "@/lib/protection-codes";

type Stage = "globe" | "city" | "district";
type Bounds = { w: number; s: number; e: number; n: number };
type DistrictInfo = { name: string; code: string; areaKm2: number };

const ACCENT = "#2ee6b6";
const GLOBE_VIEW = Cartesian3.fromDegrees(-35, 30, 22000000);
const PALETTE = [
  "#e6194b",
  "#3cb44b",
  "#ffe119",
  "#4363d8",
  "#f58231",
  "#911eb4",
  "#46f0f0",
  "#f032e6",
  "#bcf60c",
  "#fabebe",
  "#008080",
  "#e6beff",
];

function polygonsOf(geom: any): number[][][][] {
  return geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
}

function boundsOf(geom: any): Bounds {
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  for (const poly of polygonsOf(geom)) {
    for (const p of poly[0]) {
      if (p[0] < w) w = p[0];
      if (p[0] > e) e = p[0];
      if (p[1] < s) s = p[1];
      if (p[1] > n) n = p[1];
    }
  }
  return { w, s, e, n };
}

function ringAreaKm2(ring: number[][]): number {
  const lat0 = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const kx = 111.32 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110.574;
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const x1 = ring[i][0] * kx;
    const y1 = ring[i][1] * ky;
    const x2 = ring[i + 1][0] * kx;
    const y2 = ring[i + 1][1] * ky;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function areaKm2Of(geom: any): number {
  let total = 0;
  for (const poly of polygonsOf(geom)) {
    poly.forEach((ring: number[][], i: number) => {
      total += i === 0 ? ringAreaKm2(ring) : -ringAreaKm2(ring);
    });
  }
  return total;
}

function flyToBounds(viewer: any, b: Bounds) {
  const pad = 0.01;
  viewer.camera.flyTo({
    destination: Rectangle.fromDegrees(b.w - pad, b.s - pad, b.e + pad, b.n + pad),
    duration: 2,
  });
}

export default function CesiumView({
  onSelect,
}: {
  onSelect?: (feature: Feature) => void;
}) {
  const locale = useLocale();
  const lang = locale === "de" ? "de" : locale === "fa" ? "fa" : "en";
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const viewerRef = useRef<any>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [stage, setStage] = useState<Stage>("globe");
  const [info, setInfo] = useState<DistrictInfo | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [tree, setTree] = useState<any>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const treeRef = useRef<any>(null);
  const actions = useRef<{ back: () => void; select: (code: string) => void }>({
    back: () => {},
    select: () => {},
  });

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
    treeRef.current = tree;
  }, [tree]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("districts-state", { detail: { rows, selectedCode, stage } })
    );
  }, [rows, selectedCode, stage]);

  useEffect(() => {
    const onSelect = (e: Event) =>
      actions.current.select((e as CustomEvent<string>).detail);
    const onBack = () => actions.current.back();
    window.addEventListener("districts-select", onSelect);
    window.addEventListener("districts-back", onBack);
    return () => {
      window.removeEventListener("districts-select", onSelect);
      window.removeEventListener("districts-back", onBack);
    };
  }, []);

  useEffect(() => {
    if (!viewerReady) return;
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer) return;
    const update = () => {
      const t = treeRef.current;
      const el = panelRef.current;
      if (!t || !el) return;
      const pos = Cartesian3.fromDegrees(t.lon, t.lat, 0);
      const win = SceneTransforms.worldToWindowCoordinates(viewer.scene, pos);
      if (!win) {
        el.style.display = "none";
        return;
      }
      el.style.display = window.innerWidth < 768 ? "none" : "block";
      el.style.left = `${win.x}px`;
      el.style.top = `${win.y - 14}px`;
    };
    viewer.scene.postRender.addEventListener(update);
    return () => {
      viewer.scene.postRender.removeEventListener(update);
    };
  }, [viewerReady]);
  useEffect(() => {
    if (!viewerReady) return;
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer) return;

    let cancelled = false;
    let current: Stage = "globe";
    let districts: any = null;
    let mask: any = null;
    let highlight: any[] = [];
    let allBounds: Bounds = { w: 13.0, s: 52.3, e: 13.8, n: 52.7 };
    const boundsByCode = new Map<string, Bounds>();
    const featureByCode = new Map<string, any>();
    const gemByCode = new Map<string, string>();
    const entityByCode = new Map<string, any[]>();
    const colorByCode = new Map<string, string>();

    const invisible = Color.WHITE.withAlpha(0.01);
    const normalFill = (code: string) =>
      Color.fromCssColorString(colorByCode.get(code) as string).withAlpha(0.4);

    const go = (next: Stage) => {
      current = next;
      setStage(next);
    };

    const setFills = (colored: boolean) => {
      entityByCode.forEach((entities, code) => {
        for (const entity of entities) {
          if (entity.polygon) {
            entity.polygon.material = new ColorMaterialProperty(
              colored ? normalFill(code) : invisible
            );
          }
        }
      });
    };

    const clearFocus = () => {
      if (mask) {
        viewer.entities.remove(mask);
        mask = null;
      }
      for (const h of highlight) viewer.entities.remove(h);
      highlight = [];
    };

    const applyFocus = (code: string) => {
      clearFocus();
      const f = featureByCode.get(code);
      if (!f) return;
      const holes: PolygonHierarchy[] = [];
      for (const poly of polygonsOf(f.geometry)) {
        const flat = poly[0].flatMap((p: number[]) => [p[0], p[1]]);
        holes.push(new PolygonHierarchy(Cartesian3.fromDegreesArray(flat)));
        highlight.push(
          viewer.entities.add({
            polyline: {
              positions: Cartesian3.fromDegreesArray(flat),
              width: 4,
              material: Color.fromCssColorString(ACCENT),
              clampToGround: true,
            },
          })
        );
      }
      mask = viewer.entities.add({
        polygon: {
          hierarchy: new PolygonHierarchy(
            Cartesian3.fromDegreesArray([10, 50, 17, 50, 17, 55, 10, 55]),
            holes
          ),
          material: Color.BLACK.withAlpha(0.65),
        },
      });
    };

    let treePoints: any = null;

    const clearTrees = () => {
      if (treePoints) {
        viewer.scene.primitives.remove(treePoints);
        treePoints = null;
      }
    };

    const loadTrees = async (code: string) => {
      clearTrees();
      const f = featureByCode.get(code);
      if (!f) return;
      const polys = polygonsOf(f.geometry);
      const all: any[] = [];
      try {
        for (const poly of polys) {
          let offset = 0;
          while (all.length < 20000) {
            const res = await fetch("http://127.0.0.1:8001/api/features/in-polygon", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                polygon: { type: "Polygon", coordinates: poly },
                limit: 5000,
                offset,
              }),
            });
            const data = await res.json();
            const page = Array.isArray(data) ? data : (data.value ?? []);
            all.push(...page);
            if (page.length < 5000) break;
            offset += 5000;
          }
        }
      } catch (error) {
        console.error("Error loading trees:", error);
        return;
      }
      if (cancelled || current !== "district") return;
      const collection = new PointPrimitiveCollection();
      for (const t of all) {
        collection.add({
          id: { tree: t },
          position: Cartesian3.fromDegrees(t.lon, t.lat, 0),
          color: Color.fromCssColorString(t.color || "#27ae60"),
          pixelSize: 6,
          scaleByDistance: new NearFarScalar(100, 5, 3000, 0.8),
        });
      }
      viewer.scene.primitives.add(collection);
      treePoints = collection;
      console.log("trees loaded:", all.length);
    };

    const loadTreesFromFile = async (code: string) => {
      clearTrees();
      const gem = gemByCode.get(code);
      if (!gem) return;
      try {
        const res = await fetch(`/api/trees/${gem}`);
        if (!res.ok) {
          console.error("Failed to load trees file:", res.status);
          return;
        }
        const ds = new DecompressionStream("gzip");
        const stream = res.body!.pipeThrough(ds);
        const text = await new Response(stream).text();
        const json = JSON.parse(text);
        const features: any[] = json.features ?? [];
        if (cancelled || current !== "district") return;
        const collection = new PointPrimitiveCollection();
        for (const f of features) {
          const protectColor =
            f.p === "P" ? "#2e9e5b" :
            f.p === "N" ? "#d94a3a" :
            f.p === "U" ? "#c9a227" :
            "#27ae60";
          const t = {
            feature_id: (f.k === "t" ? "tree:" : "street_tree:") + f.i,
            type_code: "tree",
            icon: "",
            color: protectColor,
            lon: f.c[0],
            lat: f.c[1],
            last_updated: null,
            attributes: {
              art_dtsch: f.a.ad,
              art_bot: f.a.ab,
              gattung: f.a.g,
              stammumfg: f.a.sm,
              baumhoehe: f.a.bh,
              kronedurch: f.a.kd,
              pflanzjahr: f.a.pj,
              strname: f.a.sn,
              hausnr: f.a.hn,
            },
            _p: f.p,
            _r: f.r,
          };
          collection.add({
            id: { tree: t },
            position: Cartesian3.fromDegrees(t.lon, t.lat, 0),
            color: Color.fromCssColorString(t.color),
            pixelSize: 6,
            scaleByDistance: new NearFarScalar(100, 5, 3000, 0.8),
          });
        }
        viewer.scene.primitives.add(collection);
        treePoints = collection;
        console.log("trees loaded from file:", features.length);
      } catch (error) {
        console.error("Error loading trees from file:", error);
      }
    };
    viewer.camera.setView({ destination: GLOBE_VIEW });

    const berlinLayer = viewer.imageryLayers.addImageryProvider(
      new WebMapServiceImageryProvider({
        url: "https://gdi.berlin.de/services/wms/truedop_2022",
        layers: "truedop_2022",
        parameters: { format: "image/png", transparent: true, version: "1.3.0" },
        tilingScheme: new WebMercatorTilingScheme(),
        rectangle: Rectangle.fromDegrees(13.0, 52.3, 13.8, 52.7),
        maximumLevel: 20,
      })
    );
    berlinLayer.colorToAlpha = Color.WHITE;
    berlinLayer.colorToAlphaThreshold = 0.08;

    const marker = viewer.entities.add({
      id: "berlin-marker",
      position: Cartesian3.fromDegrees(13.405, 52.52),
      point: {
        pixelSize: 16,
        color: Color.fromCssColorString(ACCENT),
        outlineColor: Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: "Berlin",
        font: "16px sans-serif",
        fillColor: Color.WHITE,
        pixelOffset: new Cartesian2(0, -26),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });

    const selectDistrict = (code: string) => {
      const f = featureByCode.get(code);
      if (!f) return;
      setSelectedCode(code);
      setInfo({
        name: f.properties.namgem,
        code: f.properties.gem,
        areaKm2: areaKm2Of(f.geometry),
      });
      setFills(false);
      applyFocus(code);
      flyToBounds(viewer, boundsByCode.get(code) as Bounds);
      go("district");
      loadTreesFromFile(code);
    };

    actions.current.select = (code: string) => {
      if (current !== "globe") selectDistrict(code);
    };

    actions.current.back = () => {
      if (current === "district") {
        clearFocus();
        clearTrees();
        setTree(null);
        setFills(true);
        setSelectedCode(null);
        setInfo(null);
        flyToBounds(viewer, allBounds);
        go("city");
      } else if (current === "city") {
        if (districts) districts.show = false;
        marker.show = true;
        viewer.camera.flyTo({ destination: GLOBE_VIEW, duration: 2 });
        go("globe");
      }
    };

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((movement: any) => {
      const picks = viewer.scene.drillPick(movement.position);
      for (const p of picks) {
        if (p?.id?.tree) {
          setTree(p.id.tree);
          onSelectRef.current?.(p.id.tree);
          return;
        }
        const entity = p?.id;
        if (!entity) continue;

        if (current === "globe" && entity === marker) {
          marker.show = false;
          if (districts) districts.show = true;
          flyToBounds(viewer, allBounds);
          go("city");
          return;
        }

        if (current !== "globe") {
          const code = entity.properties?.name?.getValue?.();
          if (code && featureByCode.has(code)) {
            selectDistrict(code);
            return;
          }
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK);

    handler.setInputAction((movement: any) => {
      const picked = viewer.scene.pick(movement.endPosition);
      const overTree = !!(picked && picked.id && picked.id.tree);
      viewer.scene.canvas.style.cursor = overTree ? "pointer" : "default";
    }, ScreenSpaceEventType.MOUSE_MOVE);

    (async () => {
      try {
        const res = await fetch("/data/bezirke.geojson");
        const json = await res.json();
        if (cancelled) return;

        const sorted = [...json.features].sort((a: any, b: any) =>
          a.properties.namgem.localeCompare(b.properties.namgem)
        );
        const list: Row[] = [];
        sorted.forEach((f: any, i: number) => {
          const code = f.properties.name;
          const color = PALETTE[i % PALETTE.length];
          colorByCode.set(code, color);
          featureByCode.set(code, f);
          gemByCode.set(code, f.properties.gem);
          list.push({
            code,
            name: f.properties.namgem,
            areaKm2: areaKm2Of(f.geometry),
            color,
          });
        });

        let w = 180;
        let s = 90;
        let e = -180;
        let n = -90;
        for (const f of json.features) {
          const b = boundsOf(f.geometry);
          boundsByCode.set(f.properties.name, b);
          if (b.w < w) w = b.w;
          if (b.s < s) s = b.s;
          if (b.e > e) e = b.e;
          if (b.n > n) n = b.n;
        }
        allBounds = { w, s, e, n };

        const ds = await GeoJsonDataSource.load(json, {
          stroke: Color.WHITE.withAlpha(0.9),
          strokeWidth: 2,
          fill: Color.TRANSPARENT,
          clampToGround: true,
        });
        if (cancelled) return;

        for (const entity of ds.entities.values) {
          const code = entity.properties?.name?.getValue?.();
          if (code && entity.polygon) {
            const parts = entityByCode.get(code) ?? [];
            parts.push(entity);
            entityByCode.set(code, parts);
            entity.polygon.material = new ColorMaterialProperty(normalFill(code));
          }
        }
        ds.show = false;
        viewer.dataSources.add(ds);
        districts = ds;
        setRows(list);
      } catch (error) {
        console.error("Error loading districts:", error);
      }


    })();

    return () => {
      cancelled = true;
      handler.destroy();
    };
  }, [viewerReady]);

  const topPanel: React.CSSProperties = {
    position: "fixed",
    top: 16,
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 30,
    background: "#101414",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 12,
    color: "#eef5f3",
    padding: "12px 18px",
    display: "flex",
    gap: 16,
    alignItems: "center",
    fontSize: 14,
  };

  return (
    <>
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

      {tree && (
        <div
          ref={panelRef}
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            transform: "translate(-50%, -100%)",
            pointerEvents: "auto",
            zIndex: 30,
            background: "#ffffff",
            border: "none",
            borderRadius: 16,
            boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
            color: "#0b2f55",
            padding: "12px 16px",
            fontSize: 13,
            minWidth: 220,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <strong style={{ color: "#0b3d6e" }}>
              {String(tree.attributes.art_dtsch ?? tree.feature_id)}
            </strong>
            <button
              onClick={() => setTree(null)}
              style={{
                background: "transparent",
                border: "none",
                color: "#0b3d6e",
                fontSize: 16,
                lineHeight: 1,
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </div>
          <div>{String(tree.attributes.art_bot ?? "")}</div>
          <div>Girth: {tree.attributes.stammumfg ? `${tree.attributes.stammumfg} cm` : "-"}</div>
          <div>Height: {tree.attributes.baumhoehe ? `${tree.attributes.baumhoehe} m` : "-"}</div>
          <div>Crown: {tree.attributes.kronedurch ? `${tree.attributes.kronedurch} m` : "-"}</div>
          <div>
            Age:{" "}
            {tree.attributes.pflanzjahr
              ? `${2026 - parseInt(String(tree.attributes.pflanzjahr))} yrs`
              : "-"}
          </div>
          <div>
            {String(tree.attributes.strname ?? "")} {String(tree.attributes.hausnr ?? "")}
          </div>
          {tree._p && tree._r ? (
            <div
              style={{
                marginTop: 6,
                fontWeight: 600,
                color:
                  tree._p === "P" ? "#2e9e5b" :
                  tree._p === "N" ? "#d94a3a" :
                  tree._p === "U" ? "#c9a227" :
                  "#0b3d6e",
              }}
            >
              {PROTECTION_LABELS[String(tree._p)]?.[lang] ?? String(tree._p)}
              <span style={{ display: "block", fontWeight: 400, fontSize: 11 }}>
                {REASON_TEXTS[String(tree._r)]?.[lang] ?? String(tree._r)}
              </span>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
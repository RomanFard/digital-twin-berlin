const API_BASE = window.location.origin;

const THEME = {
    ink: '#e8fff8',
    grey: '#5f736e',
    lightGrey: '#ffffff',
    yellow: '#2ee6b6',
    tree: '#2ee6b6',
    select: '#ff5d6c'
};

// ============================================
// Kreuzberg Study Area
// ============================================
const KREUZBERG_CENTER = [52.4955, 13.4100];
const KREUZBERG_ZOOM = 13;
const KREUZBERG_BBOX = {
    min_lon: 13.38,
    max_lon: 13.47,
    min_lat: 52.48,
    max_lat: 52.52
};

let map = null;
let layers = {};
let allFeatures = [];
let featureTypes = [];
let currentMarker = null;
let kreuzbergLayer = null;
let routeLayer = null;

// Zones
let zones = [];
let activeZoneId = null;
let drawnItems = null;
let isDrawingMode = false;
let currentPolygon = null;
let drawingHintElement = null;
let drawStart = null;
let drawTemp = null;

// ============================================
// Initialization
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    checkHealth();
    loadLayers();
    bindUI();
});

function initMap() {
    map = L.map('map').setView(KREUZBERG_CENTER, KREUZBERG_ZOOM);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: 'OpenStreetMap',
        maxZoom: 19
    }).addTo(map);

    addKreuzbergBoundary();
}

// ============================================
// Kreuzberg Boundary
// ============================================
async function addKreuzbergBoundary() {
    try {
        const response = await fetch('/static/berlin_bezirke.geojson');
        const data = await response.json();

        const kreuzbergFeature = data.features.find(f => {
            const name = f.properties.name || '';
            return name.includes('Kreuzberg');
        });

        if (!kreuzbergFeature) {
            console.warn('Kreuzberg boundary not found');
            return;
        }

        kreuzbergLayer = L.geoJSON(kreuzbergFeature, {
            style: {
                color: THEME.ink,
                weight: 2,
                opacity: 1,
                fillColor: THEME.lightGrey,
                fillOpacity: 0.08,
                dashArray: '4, 4'
            }
        }).addTo(map);

        kreuzbergLayer.bindPopup(
            '<div style="font-family:sans-serif;min-width:180px">' +
            '<strong style="color:#111;font-size:14px">Friedrichshain-Kreuzberg</strong><br>' +
            '<small>Berlin, Bezirk</small>' +
            '</div>'
        );

        map.fitBounds(kreuzbergLayer.getBounds(), { padding: [30, 30] });

        loadFeaturesInStudyArea();
    } catch (e) {
        console.error('Failed to load Kreuzberg boundary:', e);
    }
}

// ============================================
// API Calls
// ============================================
async function checkHealth() {
    try {
        const res = await fetch(API_BASE + '/health');
        const data = await res.json();
        updateStatus(true, data.trees_count);
    } catch (e) {
        updateStatus(false);
    }
}

async function loadLayers() {
    try {
        const res = await fetch(API_BASE + '/api/layers');
        featureTypes = await res.json();
        renderLayers();
    } catch (e) {
        console.error('Failed to load layers', e);
    }
}

async function loadFeaturesInStudyArea() {
    try {
        const res = await fetch(API_BASE + '/api/zones/active/scene');
        const data = await res.json();

        if (data.zone && data.features && data.features.length > 0) {
            console.log(`✅ Loading from active zone: ${data.zone.name} (${data.total_count} trees)`);
            allFeatures = data.features;
            renderFeatures(data.features);
            renderMap(data.features);
            return;
        }

        console.log('ℹ️ No active zone, loading Kreuzberg polygon');
    } catch (e) {
        console.error('Failed to check active zone:', e);
    }

    try {
        if (!kreuzbergLayer) {
            console.warn('Kreuzberg layer not loaded');
            return;
        }

        let kreuzbergGeometry = null;
        kreuzbergLayer.eachLayer(layer => {
            if (layer.feature && layer.feature.geometry) {
                kreuzbergGeometry = layer.feature.geometry;
            }
        });

        if (!kreuzbergGeometry) {
            console.warn('Kreuzberg geometry not found');
            return;
        }

        const res = await fetch(API_BASE + '/api/features/in-polygon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                polygon: kreuzbergGeometry,
                limit: 5000,
                offset: 0
            })
        });

        if (!res.ok) throw new Error('API error: ' + res.status);

        const features = await res.json();
        console.log(`✅ Loaded ${features.length} Kreuzberg features`);
        allFeatures = features;
        renderFeatures(features);
        renderMap(features);
    } catch (e) {
        console.error('Failed to load study area features', e);
    }
}

async function loadFeatures(filters) {
    filters = filters || {};
    const params = new URLSearchParams();
    params.set('limit', Math.min(filters.limit || 500, 1000));
    if (filters.types) params.set('types', filters.types);
    if (filters.strname) params.set('strname', filters.strname);
    if (filters.bbox) {
        params.set('min_lon', filters.bbox[0]);
        params.set('min_lat', filters.bbox[1]);
        params.set('max_lon', filters.bbox[2]);
        params.set('max_lat', filters.bbox[3]);
    }

    try {
        const res = await fetch(API_BASE + '/api/features?' + params);
        const features = await res.json();
        allFeatures = features;
        renderFeatures(features);
        renderMap(features);
    } catch (e) {
        console.error('Failed to load features', e);
    }
}

async function loadFeaturesInPolygonWithLimit(polygonGeometry, limit) {
    try {
        const response = await fetch(API_BASE + '/api/features/in-polygon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                polygon: polygonGeometry,
                limit: limit,
                offset: 0
            })
        });

        if (!response.ok) throw new Error('API error: ' + response.status);

        const features = await response.json();
        allFeatures = features;
        renderFeatures(features);
        renderMap(features);

        console.log('Loaded ' + features.length + ' features in polygon');
    } catch (e) {
        console.error('Failed to load features in polygon:', e);
    }
}

// ============================================
// Status
// ============================================
function updateStatus(online, count) {
    const el = document.getElementById('api-status');
    if (online) {
        el.textContent = '🟢 Online' + (count ? ' • ' + count.toLocaleString() + ' trees' : '');
        el.className = 'status-badge online';
    } else {
        el.textContent = '🔴 Offline';
        el.className = 'status-badge offline';
    }
}

// ============================================
// Rendering
// ============================================
function renderLayers() {
    const container = document.getElementById('layers-list');
    container.innerHTML = '';

    featureTypes.forEach(type => {
        const item = document.createElement('div');
        item.className = 'layer-item';
        item.innerHTML =
            '<input type="checkbox" id="layer-' + type.code + '" checked />' +
            '<div class="layer-icon" style="background:' + THEME.tree + '"></div>' +
            '<div class="layer-name">' + type.name_en + '</div>' +
            '<div class="layer-count" id="count-' + type.code + '">0</div>';
        container.appendChild(item);

        const checkbox = item.querySelector('input');
        checkbox.addEventListener('change', (e) => {
            toggleLayer(type.code, e.target.checked);
        });
    });
}

// تبدیل جدول به لیست کارت‌ها (مطابق طرح جدید)
function renderFeatures(features) {
    const list = document.getElementById('features-list');
    list.innerHTML = '';

    if (features.length === 0) {
        list.innerHTML = '<div class="loading">No features found</div>';
        document.getElementById('table-count').textContent = '0 rows';
        return;
    }

    const step = (icon, label, value, on) =>
        '<div class="fc-step' + (on ? ' on' : '') + '"><span class="dot">' + icon + '</span><b>' + value + '</b><small>' + label + '</small></div>';

    features.forEach(f => {
        const attrs = f.attributes || {};
        const card = document.createElement('div');
        card.className = 'feature-card';
        card.innerHTML =
            '<div class="fc-top">' +
                '<span class="fc-id">' + f.feature_id + '</span>' +
                '<span class="fc-meta"><small>PLANTED</small>' + (attrs.pflanzjahr || '-') + '</span>' +
            '</div>' +
            '<div class="fc-route">' +
                '<div><small>SPECIES</small><b>' + (attrs.art_dtsch || '-') + '</b></div>' +
                '<div class="fc-right"><small>BEZIRK</small><b>' + (attrs.bezirk || '-') + '</b></div>' +
            '</div>' +
            '<div class="fc-steps">' +
                step('◉', 'TYPE', f.type_code, true) +
                step('⌀', 'GIRTH', attrs.stammumfg ? attrs.stammumfg + ' cm' : '-', false) +
                step('↕', 'HEIGHT', attrs.baumhoehe ? attrs.baumhoehe + ' m' : '-', false) +
                step('✦', 'CROWN', attrs.kronedurch ? attrs.kronedurch + ' m' : '-', false) +
            '</div>';
        card.addEventListener('click', () => {
            map.setView([f.lat, f.lon], 18);
            openDetailPanel(f);
            showTreePopup(f);
        });
        list.appendChild(card);
    });

    document.getElementById('table-count').textContent = features.length + ' rows';
}

function renderMap(features) {
    Object.values(layers).forEach(layer => map.removeLayer(layer));
    layers = {};

    const grouped = {};
    features.forEach(f => {
        if (!grouped[f.type_code]) grouped[f.type_code] = [];
        grouped[f.type_code].push(f);
    });

    Object.keys(grouped).forEach(typeCode => {
        const items = grouped[typeCode];
        const layer = L.layerGroup();

        items.forEach(f => {
            const marker = L.circleMarker([f.lat, f.lon], {
                radius: 3.5,
                fillColor: THEME.tree,
                color: '#fff',
                weight: 0.5,
                fillOpacity: 0.9
            });

            marker.on('click', () => {
                openDetailPanel(f);
                showTreePopup(f);
                if (currentMarker) {
                    currentMarker.setStyle({ weight: 0.5, color: '#fff', fillColor: THEME.tree, radius: 3.5 });
                }
                // انتخاب درخت با رنگ قرمز
                marker.setStyle({ weight: 2, color: '#ffffff', fillColor: THEME.select, radius: 7 });
                currentMarker = marker;
            });

            const attrs = f.attributes || {};
            marker.bindTooltip(attrs.art_dtsch || f.feature_id, {
                direction: 'top',
                offset: [0, -5]
            });

            layer.addLayer(marker);
        });

        layer.addTo(map);
        layers[typeCode] = layer;
        layer.eachLayer(m => m.bringToFront && m.bringToFront());

        const countEl = document.getElementById('count-' + typeCode);
        if (countEl) countEl.textContent = items.length.toLocaleString();
    });

    drawRoute(features);
    document.getElementById('visible-count').textContent = features.length + ' features visible';
}

function toggleLayer(typeCode, visible) {
    if (!layers[typeCode]) return;
    if (visible) {
        layers[typeCode].addTo(map);
    } else {
        map.removeLayer(layers[typeCode]);
    }
}

// ============================================
// Detail Panel
// ============================================
function openDetailPanel(feature) {
    const panel = document.getElementById('detail-panel');
    const title = document.getElementById('detail-title');
    const body = document.getElementById('detail-body');
    const type = featureTypes.find(t => t.code === feature.type_code);

    title.textContent = type ? type.name_en + ' Details' : 'Feature Details';

    const attrs = feature.attributes || {};
    const typeColor = THEME.yellow;

    const mainTitle = attrs.art_dtsch || attrs.name || feature.feature_id;
    const subTitle = attrs.art_bot || '';

    let age = '-';
    if (attrs.pflanzjahr) {
        const year = parseInt(attrs.pflanzjahr);
        if (!isNaN(year)) age = (2026 - year) + ' years';
    }

    let diameter = '-';
    if (attrs.stammumfg) {
        diameter = (attrs.stammumfg / Math.PI).toFixed(1) + ' cm';
    }

    let html = '';

    html += '<div class="detail-title-main">';
    html += '<span class="detail-icon-badge" style="background:' + typeColor + '">';
    html += (type ? type.code.charAt(0).toUpperCase() : '?');
    html += '</span>';
    html += '<span>' + mainTitle + '</span>';
    html += '</div>';

    if (subTitle) {
        html += '<div class="detail-title-sub">' + subTitle + '</div>';
    }

    html += '<div class="detail-section">';
    html += '<div class="detail-section-title">📍 Location</div>';
    html += '<div class="detail-row"><span class="detail-label">Longitude</span><span class="detail-value">' + feature.lon.toFixed(6) + '</span></div>';
    html += '<div class="detail-row"><span class="detail-label">Latitude</span><span class="detail-value">' + feature.lat.toFixed(6) + '</span></div>';
    if (attrs.bezirk) {
        html += '<div class="detail-row"><span class="detail-label">Bezirk</span><span class="detail-value">' + attrs.bezirk + '</span></div>';
    }
    html += '</div>';

    html += '<div class="detail-section">';
    html += '<div class="detail-section-title">🌳 Tree Info</div>';
    if (attrs.art_dtsch) {
        html += '<div class="detail-row"><span class="detail-label">German Name</span><span class="detail-value">' + attrs.art_dtsch + '</span></div>';
    }
    if (attrs.art_bot) {
        html += '<div class="detail-row"><span class="detail-label">Scientific Name</span><span class="detail-value">' + attrs.art_bot + '</span></div>';
    }
    if (attrs.gattung) {
        html += '<div class="detail-row"><span class="detail-label">Genus</span><span class="detail-value">' + attrs.gattung + '</span></div>';
    }
    if (attrs.art_gruppe) {
        html += '<div class="detail-row"><span class="detail-label">Group</span><span class="detail-value">' + attrs.art_gruppe + '</span></div>';
    }
    html += '</div>';

    html += '<div class="detail-section">';
    html += '<div class="detail-section-title">📏 Dimensions</div>';
    if (attrs.stammumfg) {
        html += '<div class="detail-row"><span class="detail-label">Trunk Circumference</span><span class="detail-value">' + attrs.stammumfg + ' cm</span></div>';
        html += '<div class="detail-row"><span class="detail-label">Trunk Diameter</span><span class="detail-value">' + diameter + '</span></div>';
    }
    if (attrs.baumhoehe) {
        html += '<div class="detail-row"><span class="detail-label">Height</span><span class="detail-value">' + attrs.baumhoehe + ' m</span></div>';
    }
    if (attrs.kronedurch) {
        html += '<div class="detail-row"><span class="detail-label">Crown Diameter</span><span class="detail-value">' + attrs.kronedurch + ' m</span></div>';
    }
    if (attrs.standalter) {
        html += '<div class="detail-row"><span class="detail-label">Estimated Age</span><span class="detail-value">' + attrs.standalter + ' years</span></div>';
    }
    html += '</div>';

    html += '<div class="detail-section">';
    html += '<div class="detail-section-title">📅 Dates</div>';
    if (attrs.pflanzjahr) {
        html += '<div class="detail-row"><span class="detail-label">Planting Year</span><span class="detail-value">' + attrs.pflanzjahr + '</span></div>';
        html += '<div class="detail-row"><span class="detail-label">Calculated Age</span><span class="detail-value">' + age + '</span></div>';
    }
    if (feature.last_updated) {
        html += '<div class="detail-row"><span class="detail-label">Last Updated</span><span class="detail-value">' + new Date(feature.last_updated).toLocaleDateString('en-US') + '</span></div>';
    }
    html += '</div>';

    if (attrs.eigentuemer) {
        html += '<div class="detail-section">';
        html += '<div class="detail-section-title">👤 Ownership</div>';
        html += '<div class="detail-row"><span class="detail-label">Owner</span><span class="detail-value">' + attrs.eigentuemer + '</span></div>';
        html += '</div>';
    }

    html += '<div class="detail-section">';
    html += '<div class="detail-section-title">🆔 Identifier</div>';
    html += '<span class="feature-id-badge">' + feature.feature_id + '</span>';
    html += '</div>';

    body.innerHTML = html;
    panel.classList.add('open');
}

function closeDetailPanel() {
    const panel = document.getElementById('detail-panel');
    panel.classList.remove('open');
    map.closePopup(); // اضافه شده
    if (currentMarker) {
        currentMarker.setStyle({ weight: 0.5, color: '#fff', fillColor: THEME.tree, radius: 3.5 });
        currentMarker = null;
    }
}

function drawRoute(features) {
    if (routeLayer) {
        map.removeLayer(routeLayer);
        routeLayer = null;
    }
    if (!features || features.length < 2) return;

    const pts = features.slice(0, 300).map(f => [f.lat, f.lon]);
    const ordered = [pts.shift()];
    while (pts.length) {
        const last = ordered[ordered.length - 1];
        let bestIndex = 0;
        let bestDist = Infinity;
        for (let i = 0; i < pts.length; i++) {
            const dy = pts[i][0] - last[0];
            const dx = pts[i][1] - last[1];
            const d = dx * dx + dy * dy;
            if (d < bestDist) {
                bestDist = d;
                bestIndex = i;
            }
        }
        ordered.push(pts.splice(bestIndex, 1)[0]);
    }

    routeLayer = L.featureGroup([
        L.polyline(ordered, {
            color: THEME.tree,
            weight: 7,
            opacity: 0.18,
            interactive: false,
            className: 'route-glow'
        }),
        L.polyline(ordered, {
            color: '#ffffff',
            weight: 1.5,
            opacity: 0.9,
            dashArray: '2, 8',
            interactive: false,
            className: 'route-dash'
        })
    ]).addTo(map);
    routeLayer.bringToBack();
}

function showTreePopup(f) {
    const a = f.attributes || {};
    const type = featureTypes.find(t => t.code === f.type_code);
    const val = (v, unit) => v ? v + (unit || '') : '-';

    let age = '-';
    const year = parseInt(a.pflanzjahr);
    if (!isNaN(year)) age = (2026 - year) + ' yrs';

    const shortId = String(f.feature_id).split(':').pop();
    const typeName = (type ? type.name_en : f.type_code).toUpperCase();

    const html =
        '<div class="tp-title"><i></i>' + (a.art_dtsch || f.feature_id) + '</div>' +
        '<div class="tp-grid">' +
            '<div><small>GIRTH</small><b>' + val(a.stammumfg, ' cm') + '</b></div>' +
            '<div><small>HEIGHT</small><b>' + val(a.baumhoehe, ' m') + '</b></div>' +
            '<div><small>CROWN</small><b>' + val(a.kronedurch, ' m') + '</b></div>' +
            '<div><small>AGE</small><b>' + age + '</b></div>' +
        '</div>' +
        '<div class="tp-foot"><span>' + typeName + '</span><em>' + shortId + '</em></div>' +
                '<div class="tp-protect" id="tp-protect" data-fid="' + f.feature_id + '">Protection: loading...</div>' +
        '<button class="tp-source-btn" onclick="showSource(\'' + f.feature_id + '\', \'' + f.type_code + '\')">📜 DIN 18920 demo (root damage)';

    L.popup({
        className: 'tree-pop',
        closeButton: false,
        minWidth: 200,
        offset: [0, -6],
        autoPan: false
    }).setLatLng([f.lat, f.lon]).setContent(html).openOn(map);
        loadProtection(f.feature_id);
}
function loadProtection(featureId) {
    fetch(API_BASE + '/api/protection/' + encodeURIComponent(featureId))
        .then(res => res.ok ? res.json() : Promise.reject(res.status))
        .then(data => {
            const el = document.getElementById('tp-protect');
            if (!el || el.dataset.fid !== featureId) return;
            const names = {
                likely_protected: 'Likely protected',
                likely_not_protected: 'Likely not protected',
                unclear: 'Unclear'
            };
            el.textContent = (names[data.label] || data.label) + ': ' + data.reason;
            el.title = data.caveat;
                        const note = document.createElement('small');
            note.className = 'tp-protect-note';
            note.textContent = 'Indicative only, not a legal statement.';
            el.appendChild(document.createElement('br'));
            el.appendChild(note);
        })
        .catch(() => {
            const el = document.getElementById('tp-protect');
            if (el && el.dataset.fid === featureId) el.textContent = 'Protection status not available';
        });
}

async function showSource(featureId, typeCode) {
    try {
        // ۱. درخواست به API با violation_type جدید
        const res = await fetch(API_BASE + '/api/rules/explain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                feature_id: featureId,
                violation_type: 'root_damage',   // ← تغییر به root_damage
                species: 'Tilia',               // ← یک گونه پیش‌فرض معتبر
                language: 'de'
            })
        });
        
        if (!res.ok) {
            const err = await res.json();
            alert('API Error: ' + (err.detail || 'Status ' + res.status));
            return;
        }
        
        const data = await res.json();
        
        // ۲. بررسی وجود فیلد explanation (نه فقط source_section)
        if (data.explanation) {
            const overlap = data.overlap_amount !== undefined ? data.overlap_amount.toFixed(3) : "0.000";
            const overlapPercent = (parseFloat(overlap) * 100).toFixed(1);

            alert(
                '📜 Legal Source\n\n' +
                'Standard: DIN 18920\n' +
                'Section: ' + (data.source_section || '4.10') + '\n' +
                'Model: ' + (data.model_version || 'unknown') + '\n' +
                'Overlap Amount: ' + overlap + ' m (' + overlapPercent + '%)\n\n' +
                'Explanation:\n' + data.explanation
            );
        } else {
            alert('No legal source available for this feature.');
        }
    } catch (e) {
        console.error('Failed to fetch source:', e);
        alert('Failed to load legal source. Check console (F12) for details.');
    }
}

// ============================================
// UI Events
// ============================================
function bindUI() {
    document.getElementById('btn-refresh').addEventListener('click', () => {
        checkHealth();
        loadFeaturesInStudyArea();
    });

    document.getElementById('btn-apply-filters').addEventListener('click', () => {
        const limit = Math.min(parseInt(document.getElementById('filter-limit').value) || 500, 50000);
        const strname = document.getElementById('filter-strname').value;

        if (kreuzbergLayer && kreuzbergLayer.getLayers().length > 0) {
            const feature = kreuzbergLayer.getLayers()[0].feature;
            if (strname) {
                loadFeatures({
                    limit: limit,
                    strname: strname,
                    bbox: [
                        KREUZBERG_BBOX.min_lon,
                        KREUZBERG_BBOX.min_lat,
                        KREUZBERG_BBOX.max_lon,
                        KREUZBERG_BBOX.max_lat
                    ]
                });
            } else {
                loadFeaturesInPolygonWithLimit(feature.geometry, limit);
            }
        } else {
            loadFeatures({
                limit: limit,
                strname: strname,
                bbox: [
                    KREUZBERG_BBOX.min_lon,
                    KREUZBERG_BBOX.min_lat,
                    KREUZBERG_BBOX.max_lon,
                    KREUZBERG_BBOX.max_lat
                ]
            });
        }
    });

    document.getElementById('detail-close').addEventListener('click', closeDetailPanel);
}

// ============================================
// Zones Management
// ============================================
function initZonesLayer() {
    drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
}

async function loadZones() {
    try {
        const res = await fetch(API_BASE + '/api/zones');
        zones = await res.json();
        renderZones();
        drawZonesOnMap();
    } catch (e) {
        console.error('Failed to load zones', e);
    }
}

function renderZones() {
    const container = document.getElementById('zones-list');
    container.innerHTML = '';

    if (zones.length === 0) {
        container.innerHTML = '<div class="loading">No zones yet</div>';
        return;
    }

    zones.forEach(zone => {
        const isActive = zone.is_active;
        if (isActive) activeZoneId = zone.zone_id;

        const item = document.createElement('div');
        item.className = 'zone-item' + (isActive ? ' active' : '');
        item.innerHTML = `
            <div class="zone-item-header">
                <span class="zone-name">${zone.name}</span>
                ${isActive ? '<span class="zone-badge">ACTIVE</span>' : ''}
            </div>
            <div class="zone-meta">
                <span>${zone.description || ''}</span>
            </div>
            <div class="zone-actions">
                <button class="btn-zone-activate" 
                        onclick="activateZone('${zone.zone_id}')"
                        ${isActive ? 'disabled' : ''}>
                    ${isActive ? '✓ Active' : 'Set Active'}
                </button>
                <button class="btn-zone-delete" onclick="deleteZone('${zone.zone_id}')">
                    Delete
                </button>
            </div>
        `;
        container.appendChild(item);
    });
}

function drawZonesOnMap() {
    if (!drawnItems) return;
    drawnItems.clearLayers();

    zones.forEach(zone => {
        if (!zone.polygon) return;

        const isActive = zone.is_active;
        const layer = L.geoJSON(zone.polygon, {
            interactive: false,
            style: {
                color: THEME.tree,
                weight: isActive ? 1.5 : 1,
                opacity: 0.9,
                fillColor: THEME.tree,
                fillOpacity: isActive ? 0.06 : 0.03,
                dashArray: '6, 6'
            }
        });

        drawnItems.addLayer(layer);
    });
}

async function activateZone(zoneId) {
    try {
        const res = await fetch(`${API_BASE}/api/zones/${zoneId}/activate`, {
            method: 'PUT'
        });

        if (!res.ok) throw new Error('Failed to activate');

        await loadZones();
        await loadFeaturesInStudyArea();

        console.log('Zone activated:', zoneId);
    } catch (e) {
        console.error('Failed to activate zone', e);
        alert('Failed to activate zone');
    }
}

async function deleteZone(zoneId) {
    if (!confirm('Delete this zone?')) return;

    try {
        const res = await fetch(`${API_BASE}/api/zones/${zoneId}`, {
            method: 'DELETE'
        });

        if (!res.ok) throw new Error('Failed to delete');

        await loadZones();
        await loadFeaturesInStudyArea();
    } catch (e) {
        console.error('Failed to delete zone', e);
        alert('Failed to delete zone');
    }
}

function startDrawingMode() {
    isDrawingMode = true;
    document.body.classList.add('drawing-mode');
    document.getElementById('btn-draw-zone').style.display = 'none';
    document.getElementById('btn-cancel-draw').style.display = 'block';

    drawingHintElement = document.createElement('div');
    drawingHintElement.className = 'drawing-hint';
    drawingHintElement.textContent = '🖱️ کلیک کن و بکش تا محدوده رو رسم کنی';
    map.dragging.disable();
    document.querySelector('.map-container').appendChild(drawingHintElement);

    map.on('mousedown', onMouseDown);
    map.on('mousemove', onMouseMove);
    map.on('mouseup', onMouseUp);
}

function cancelDrawingMode() {
    isDrawingMode = false;
    document.body.classList.remove('drawing-mode');
    map.dragging.enable();
    document.getElementById('btn-draw-zone').style.display = 'block';
    document.getElementById('btn-cancel-draw').style.display = 'none';

    if (drawingHintElement) {
        drawingHintElement.remove();
        drawingHintElement = null;
    }

    if (currentPolygon) {
        currentPolygon.remove();
        currentPolygon = null;
    }

    map.off('mousedown', onMouseDown);
    map.off('mousemove', onMouseMove);
    map.off('mouseup', onMouseUp);
}

function onMouseDown(e) {
    if (!isDrawingMode) return;
    drawStart = e.latlng;
}

function onMouseMove(e) {
    if (!isDrawingMode || !drawStart) return;

    if (drawTemp) map.removeLayer(drawTemp);

    const bounds = L.latLngBounds(drawStart, e.latlng);
    drawTemp = L.rectangle(bounds, {
        color: THEME.ink,
        weight: 1.5,
        fillColor: THEME.yellow,
        fillOpacity: 0.3
    }).addTo(map);
}

function onMouseUp(e) {
    if (!isDrawingMode || !drawStart) return;

    const bounds = L.latLngBounds(drawStart, e.latlng);
    if (drawTemp) map.removeLayer(drawTemp);
    drawTemp = null;

    const sw = bounds.getSouthWest();
    const ne = bounds.getNorthEast();
    let drawnPolygon = {
        type: "Feature",
        properties: {},
        geometry: {
            type: "Polygon",
            coordinates: [[
                [sw.lng, sw.lat],
                [ne.lng, sw.lat],
                [ne.lng, ne.lat],
                [sw.lng, ne.lat],
                [sw.lng, sw.lat]
            ]]
        }
    };

    drawStart = null;

    // برش با Kreuzberg
    let finalPolygon = drawnPolygon.geometry;

    if (kreuzbergLayer) {
        try {
            let kreuzbergGeometry = null;
            kreuzbergLayer.eachLayer(layer => {
                if (layer.feature && layer.feature.geometry) {
                    kreuzbergGeometry = layer.feature.geometry;
                }
            });

            if (kreuzbergGeometry) {
                let kreuzbergFC;
                if (kreuzbergGeometry.type === 'MultiPolygon') {
                    kreuzbergFC = turf.featureCollection(
                        kreuzbergGeometry.coordinates.map(coords => turf.polygon(coords))
                    );
                } else {
                    kreuzbergFC = turf.featureCollection([turf.polygon(kreuzbergGeometry.coordinates)]);
                }

                const drawnFeature = turf.feature(drawnPolygon.geometry);

                let clipped = null;
                kreuzbergFC.features.forEach(poly => {
                    if (clipped) return;
                    const result = turf.intersect(turf.featureCollection([poly, drawnFeature]));
                    if (result && result.geometry) {
                        clipped = result;
                    }
                });

                if (clipped && clipped.geometry) {
                    console.log('✅ Polygon clipped to Kreuzberg');
                    finalPolygon = clipped.geometry;
                } else {
                    alert('⚠️ کادرت کاملاً بیرون Kreuzberg بود. لطفاً یه کادر داخل خط‌چین مشکی بکش.');
                    cancelDrawingMode();
                    return;
                }
            }
        } catch (err) {
            console.warn('Clip failed, using original polygon:', err);
        }
    }

    if (currentPolygon) currentPolygon.remove();
    currentPolygon = L.geoJSON(finalPolygon, {
        color: THEME.ink,
        weight: 2,
        fillColor: THEME.yellow,
        fillOpacity: 0.3,
        dashArray: '4, 4'
    }).addTo(map);

    setTimeout(() => {
        const name = prompt('نام Zone:');
        if (!name) {
            cancelDrawingMode();
            return;
        }

        const description = prompt('توضیحات (اختیاری):') || '';

        saveZone(name, description, finalPolygon);
    }, 100);
}

async function saveZone(name, description, polygon) {
    try {
        const res = await fetch(API_BASE + '/api/zones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name,
                description: description,
                polygon: polygon,
                filters: {},
                rules: {}
            })
        });

        if (!res.ok) throw new Error('Failed to save');

        alert('✅ Zone saved!');
        cancelDrawingMode();
        await loadZones();
    } catch (e) {
        console.error('Failed to save zone', e);
        alert('Failed to save zone');
    }
}

function initZonesUI() {
    document.getElementById('btn-draw-zone').addEventListener('click', startDrawingMode);
    document.getElementById('btn-cancel-draw').addEventListener('click', cancelDrawingMode);
}

// ============================================
// Run
// ============================================
setTimeout(() => {
    console.log('🚀 Initializing Zones...');
    initZonesLayer();
    initZonesUI();
    loadZones();
}, 3000);
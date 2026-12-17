import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  CATEGORY_COLORS,
  FLOOR_META,
  FloorNumber,
  isStoreOpen,
  MALL_STORES,
  MallStore,
  StoreCategory,
} from './src/data/mallData';
import {
  computeIndoorRoute,
  getNavNode,
  sampleRoutePosition,
  SimulatedPosition,
} from './src/utils/pathfinding';
import { IndoorMap } from './src/components/IndoorMap';
import { IndoorMap3D } from './src/components/IndoorMap3D';
import { OriginPickerModal } from './src/components/OriginPickerModal';
import { useIndoorLocation } from './src/hooks/useIndoorLocation';

type FilterChip = 'Todas' | StoreCategory | 'Ofertas';
const FILTER_CHIPS: FilterChip[] = [
  'Todas',
  'Comida',
  'Moda y calzado',
  'Tecnología',
  'Servicios',
  'Ofertas',
];

function triggerHaptic(kind: 'light' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } else {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

function BuenaventuraApp() {
  // User starting location inside C.C. Buenaventura (default: Acceso Principal / Atrio H)
  const [originNodeId, setOriginNodeId] = useState<string>('ent-b');
  const [originLabel, setOriginLabel] = useState<string>('Acceso Principal (Atrio H)');
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [showAllFloors, setShowAllFloors] = useState<boolean>(true);
  const [exploded3D, setExploded3D] = useState<boolean>(false);

  // Search & selection
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<FilterChip>('Todas');
  const [selectedStore, setSelectedStore] = useState<MallStore | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [showStepsList, setShowStepsList] = useState(false);
  const [originModalVisible, setOriginModalVisible] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  // Walking simulation state (Uber-style live guidance)
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState(0);
  const arrivedRef = useRef(false);

  // Map camera commands
  const [zoomCommand, setZoomCommand] = useState<{
    type: 'in' | 'out' | 'recenter' | 'focus';
    x?: number;
    y?: number;
    seq: number;
  }>({ type: 'recenter', seq: 0 });

  const originNode = useMemo(() => getNavNode(originNodeId)!, [originNodeId]);

  // Real-time GPS + Compass tracking (auto-starts on open)
  const liveLoc = useIndoorLocation(originNode.x, originNode.y, activeFloor, true);
  const isGpsLive = liveLoc.mode === 'onsite' || liveLoc.mode === 'relative';

  // Live position shown on map (real GPS + compass when active, otherwise selected origin)
  const liveUserPosition = useMemo(
    () => ({
      x: isGpsLive ? liveLoc.x : originNode.x,
      y: isGpsLive ? liveLoc.y : originNode.y,
      floor: isGpsLive ? activeFloor : originNode.floor,
      headingDeg: liveLoc.headingDeg,
    }),
    [isGpsLive, liveLoc.x, liveLoc.y, liveLoc.headingDeg, originNode, activeFloor]
  );

  // Dynamically snap route origin to the nearest walkable corridor node as you walk!
  const effectiveOriginNodeId =
    isGpsLive && !isSimulating && liveLoc.nearestNode
      ? liveLoc.nearestNode.id
      : originNodeId;

  // Compute route whenever a store is selected (auto-updates as you walk!)
  const activeRoute = useMemo(() => {
    if (!selectedStore) return null;
    return computeIndoorRoute(effectiveOriginNodeId, selectedStore);
  }, [effectiveOriginNodeId, selectedStore]);

  // Live simulated position along route
  const simPosition: SimulatedPosition | null = useMemo(() => {
    if (!isNavigating || !activeRoute || (!isSimulating && simProgress === 0)) {
      return null;
    }
    return sampleRoutePosition(activeRoute, simProgress);
  }, [isNavigating, activeRoute, isSimulating, simProgress]);

  // Animate walking simulation
  useEffect(() => {
    if (!isSimulating || !isNavigating || !activeRoute) return;
    const interval = setInterval(() => {
      setSimProgress((prev) => {
        const next = prev + 0.012;
        if (next >= 1) {
          setIsSimulating(false);
          if (!arrivedRef.current) {
            arrivedRef.current = true;
            triggerHaptic('success');
          }
          return 1;
        }
        return next;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [isSimulating, isNavigating, activeRoute]);

  // Auto-switch floor when simulated user crosses an escalator/elevator
  useEffect(() => {
    if (simPosition && simPosition.floor !== activeFloor) {
      setActiveFloor(simPosition.floor);
      triggerHaptic('light');
    }
  }, [simPosition?.floor]);

  // Filtered stores sorted by walking distance from current origin
  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MALL_STORES.filter((s) => {
      if (activeCategory === 'Ofertas' && !s.offer) return false;
      if (
        activeCategory !== 'Todas' &&
        activeCategory !== 'Ofertas' &&
        s.category !== activeCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.local.toLowerCase().includes(q)
      );
    })
      .map((store) => {
        const r = computeIndoorRoute(originNodeId, store);
        return {
          store,
          meters: r?.totalMeters ?? 0,
          minutes: r?.estimatedMinutes ?? 1,
        };
      })
      .sort((a, b) => a.meters - b.meters);
  }, [searchQuery, activeCategory, originNodeId]);

  const handleSelectStore = (store: MallStore) => {
    Keyboard.dismiss();
    triggerHaptic('light');
    setSelectedStore(store);
    setIsNavigating(false);
    setIsSimulating(false);
    setSimProgress(0);
    setShowStepsList(false);
    setSheetExpanded(false);
    arrivedRef.current = false;
    setActiveFloor(store.floor);
    setZoomCommand((prev) => ({
      type: 'focus',
      x: store.rect.x + store.rect.w / 2,
      y: store.rect.y + store.rect.h / 2,
      seq: prev.seq + 1,
    }));
  };

  const handleStartNavigation = () => {
    if (!activeRoute) return;
    triggerHaptic('success');
    setIsNavigating(true);
    // If real GPS is active, track real walking live; otherwise preview with simulation
    setIsSimulating(!isGpsLive);
    setSimProgress(0);
    setShowStepsList(false);
    arrivedRef.current = false;
    setActiveFloor(liveUserPosition.floor);
    setZoomCommand((prev) => ({
      type: 'focus',
      x: liveUserPosition.x,
      y: liveUserPosition.y,
      seq: prev.seq + 1,
    }));
  };

  const handleStopNavigation = () => {
    triggerHaptic('light');
    setIsNavigating(false);
    setIsSimulating(false);
    setSimProgress(0);
    setShowStepsList(false);
    arrivedRef.current = false;
  };

  const handleClearSelection = () => {
    handleStopNavigation();
    setSelectedStore(null);
  };

  const handleSetOrigin = (nodeId: string, label: string, floor: FloorNumber) => {
    triggerHaptic('light');
    setOriginNodeId(nodeId);
    setOriginLabel(label);
    setActiveFloor(floor);
    setSimProgress(0);
    setIsSimulating(false);
    const node = getNavNode(nodeId);
    if (node) {
      liveLoc.reanchorHere(node.x, node.y);
      setZoomCommand((prev) => ({
        type: 'focus',
        x: node.x,
        y: node.y,
        seq: prev.seq + 1,
      }));
    }
  };

  const currentStep = useMemo(() => {
    if (!activeRoute) return null;
    const idx = simPosition?.activeStepIndex ?? 0;
    return activeRoute.steps[idx] ?? activeRoute.steps[0];
  }, [activeRoute, simPosition]);

  const nextStep = useMemo(() => {
    if (!activeRoute) return null;
    const idx = (simPosition?.activeStepIndex ?? 0) + 1;
    return activeRoute.steps[idx] ?? null;
  }, [activeRoute, simPosition]);

  const remainingMeters = simPosition
    ? simPosition.remainingMeters
    : activeRoute?.totalMeters ?? 0;
  const remainingMinutes = Math.max(1, Math.ceil(remainingMeters / 65));

  return (
    <View style={styles.root}>
      <StatusBar style={isNavigating ? 'light' : 'dark'} />

      {/* FULL-SCREEN INTERACTIVE 3D / 2D INDOOR MAP */}
      {viewMode === '3d' ? (
        <IndoorMap3D
          activeFloor={activeFloor}
          showAllFloors={showAllFloors}
          exploded={exploded3D}
          selectedStoreId={selectedStore?.id ?? null}
          route={activeRoute}
          userPosition={liveUserPosition}
          simPosition={simPosition}
          isSimulating={isSimulating}
          followUserLive={isNavigating && isGpsLive && !isSimulating}
          zoomCommand={zoomCommand}
          onSelectStore={handleSelectStore}
        />
      ) : (
        <IndoorMap
          activeFloor={activeFloor}
          selectedStoreId={selectedStore?.id ?? null}
          route={activeRoute}
          userPosition={liveUserPosition}
          simPosition={simPosition}
          zoomCommand={zoomCommand}
          onSelectStore={handleSelectStore}
          onSelectOriginLandmark={(nodeId, floor) => {
            const n = getNavNode(nodeId);
            if (n) handleSetOrigin(nodeId, n.label, floor);
          }}
        />
      )}

      {/* ================= TOP OVERLAY ================= */}
      <SafeAreaView style={styles.topOverlay} pointerEvents="box-none">
        {isNavigating && activeRoute && currentStep ? (
          /* UBER-STYLE TURN-BY-TURN NAVIGATION BANNER */
          <View style={styles.navBannerWrap}>
            <View
              style={[
                styles.navBanner,
                simPosition?.arrived && styles.navBannerArrived,
              ]}
            >
              <View style={styles.navIconBox}>
                <Ionicons
                  name={simPosition?.arrived ? 'checkmark-circle' : currentStep.icon}
                  size={30}
                  color="#FFFFFF"
                />
              </View>
              <View style={styles.navBannerText}>
                <Text style={styles.navBannerStep}>
                  {simPosition?.arrived
                    ? `¡Llegaste a ${activeRoute.destinationStore.name}!`
                    : currentStep.instruction}
                </Text>
                <Text style={styles.navBannerDetail}>
                  {simPosition?.arrived
                    ? `${activeRoute.destinationStore.levelLabel} · ${activeRoute.destinationStore.local}`
                    : currentStep.detail}
                </Text>
              </View>
            </View>
            {nextStep && !simPosition?.arrived && (
              <View style={styles.nextStepBar}>
                <Text style={styles.nextStepLabel}>Luego:</Text>
                <Ionicons name={nextStep.icon} size={14} color="rgba(255,255,255,0.7)" />
                <Text style={styles.nextStepText} numberOfLines={1}>
                  {nextStep.instruction}
                </Text>
              </View>
            )}
          </View>
        ) : (
          /* UBER-STYLE FLOATING SEARCH BAR & ORIGIN PILL */
          <View style={styles.searchWrap}>
            <View style={styles.brandRow}>
              <TouchableOpacity
                style={[
                  styles.brandBadge,
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  if (isGpsLive) {
                    liveLoc.reanchorHere(originNode.x, originNode.y);
                  } else {
                    liveLoc.enableGps();
                  }
                }}
              >
                <Ionicons
                  name={isGpsLive ? 'radio' : 'locate-outline'}
                  size={13}
                  color={isGpsLive ? '#05944F' : liveLoc.mode === 'denied' ? '#E11900' : '#111111'}
                />
                <Text style={styles.brandBadgeText}>
                  {liveLoc.mode === 'onsite'
                    ? `En el C.C. · ±${liveLoc.accuracyMeters ?? '?'}m`
                    : liveLoc.mode === 'relative'
                    ? `Caminando · ±${liveLoc.accuracyMeters ?? '?'}m`
                    : liveLoc.mode === 'requesting'
                    ? 'Buscando GPS…'
                    : liveLoc.mode === 'denied'
                    ? 'Activar GPS'
                    : 'GPS inactivo'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.originPill}
                onPress={() => setOriginModalVisible(true)}
              >
                <View style={styles.originDot} />
                <Text style={styles.originPillText} numberOfLines={1}>
                  {originLabel}
                </Text>
                <Ionicons name="chevron-down" size={14} color="#111111" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBar}>
              <Ionicons name="search" size={20} color="#111111" />
              <TextInput
                style={styles.searchInput}
                placeholder="¿A qué tienda vas? (Ej. Cinex, Daka, Baruj…)"
                placeholderTextColor="#7A7A7A"
                value={searchQuery}
                onChangeText={(txt) => {
                  setSearchQuery(txt);
                  if (txt.length > 0) {
                    setSelectedStore(null);
                    setSheetExpanded(true);
                  }
                }}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={19} color="#8A8A8A" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </SafeAreaView>

      {/* ================= RIGHT FLOATING CONTROLS ================= */}
      <View style={styles.rightControls} pointerEvents="box-none">
        {/* 3D / 2D & Explode Toggle */}
        <View style={styles.floorSwitcher}>
          <TouchableOpacity
            style={[styles.floorBtn, viewMode === '3d' && styles.floorBtnActive]}
            onPress={() => {
              triggerHaptic('light');
              setViewMode((m) => (m === '3d' ? '2d' : '3d'));
            }}
          >
            <Text
              style={[styles.floorBtnNum, viewMode === '3d' && styles.floorBtnTextActive]}
            >
              {viewMode === '3d' ? '3D' : '2D'}
            </Text>
            <Text
              style={[styles.floorBtnSub, viewMode === '3d' && styles.floorBtnTextActive]}
            >
              Vista
            </Text>
          </TouchableOpacity>

          {viewMode === '3d' && (
            <TouchableOpacity
              style={[styles.floorBtn, exploded3D && styles.floorBtnActive]}
              onPress={() => {
                triggerHaptic('light');
                setShowAllFloors(true);
                setExploded3D((e) => !e);
              }}
            >
              <Ionicons
                name="layers"
                size={15}
                color={exploded3D ? '#FFFFFF' : '#222222'}
              />
              <Text
                style={[styles.floorBtnSub, exploded3D && styles.floorBtnTextActive]}
              >
                Separar
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Floor Switcher Pill (Todos / Nivel Granero / Nivel Agrícola) */}
        <View style={styles.floorSwitcher}>
          {viewMode === '3d' && (
            <TouchableOpacity
              style={[styles.floorBtn, showAllFloors && styles.floorBtnActive]}
              onPress={() => {
                triggerHaptic('light');
                setShowAllFloors(true);
              }}
            >
              <Text
                style={[styles.floorBtnNum, showAllFloors && styles.floorBtnTextActive]}
              >
                ALL
              </Text>
              <Text
                style={[styles.floorBtnSub, showAllFloors && styles.floorBtnTextActive]}
              >
                2 pisos
              </Text>
            </TouchableOpacity>
          )}
          {([2, 1] as FloorNumber[]).map((fl) => {
            const isActive = (!showAllFloors || viewMode === '2d') && activeFloor === fl;
            const hasRouteOnFloor =
              activeRoute && activeRoute.segmentsByFloor[fl].length > 0;
            return (
              <TouchableOpacity
                key={fl}
                style={[styles.floorBtn, isActive && styles.floorBtnActive]}
                onPress={() => {
                  triggerHaptic('light');
                  setShowAllFloors(false);
                  setActiveFloor(fl);
                }}
              >
                <Text
                  style={[styles.floorBtnNum, isActive && styles.floorBtnTextActive]}
                >
                  N{fl}
                </Text>
                <Text
                  style={[styles.floorBtnSub, isActive && styles.floorBtnTextActive]}
                >
                  {fl === 1 ? 'Agrícola' : 'Granero'}
                </Text>
                {hasRouteOnFloor && !isActive && <View style={styles.routeFloorDot} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Zoom & Recenter */}
        <View style={styles.mapActions}>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() =>
              setZoomCommand((p) => ({ type: 'in', seq: p.seq + 1 }))
            }
          >
            <Ionicons name="add" size={22} color="#111111" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() =>
              setZoomCommand((p) => ({ type: 'out', seq: p.seq + 1 }))
            }
          >
            <Ionicons name="remove" size={22} color="#111111" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.circleBtn, styles.recenterBtn]}
            onPress={() => {
              triggerHaptic('light');
              const targetFloor = simPosition?.floor ?? originNode.floor;
              setActiveFloor(targetFloor);
              setZoomCommand((p) => ({ type: 'recenter', seq: p.seq + 1 }));
            }}
          >
            <Ionicons name="locate" size={20} color="#276EF1" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ================= UBER-STYLE BOTTOM SHEET ================= */}
      <View
        style={[
          styles.bottomSheet,
          sheetExpanded && !selectedStore && styles.bottomSheetExpanded,
        ]}
      >
        <TouchableOpacity
          style={styles.sheetHandleArea}
          onPress={() => {
            if (!selectedStore) setSheetExpanded((v) => !v);
          }}
        >
          <View style={styles.sheetHandle} />
        </TouchableOpacity>

        {/* STATE 1: ACTIVE TURN-BY-TURN NAVIGATION */}
        {isNavigating && activeRoute ? (
          <View style={styles.navSheetContent}>
            <View style={styles.navSummaryRow}>
              <View>
                <View style={styles.etaRow}>
                  <Text style={styles.etaMinutes}>
                    {simPosition?.arrived ? 'Llegaste' : `${remainingMinutes} min`}
                  </Text>
                  {!simPosition?.arrived && (
                    <Text style={styles.etaMeters}>· {remainingMeters} m</Text>
                  )}
                </View>
                <Text style={styles.navDestName}>
                  {activeRoute.destinationStore.name} ·{' '}
                  {FLOOR_META[activeRoute.destinationStore.floor].shortName}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.endTripBtn}
                onPress={handleStopNavigation}
              >
                <Text style={styles.endTripText}>Finalizar</Text>
              </TouchableOpacity>
            </View>

            {/* Live Walking Simulation & Steps Toggle */}
            <View style={styles.navActionRow}>
              <TouchableOpacity
                style={[
                  styles.simBtn,
                  isSimulating && styles.simBtnActive,
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  if (simProgress >= 0.995) {
                    setSimProgress(0);
                    arrivedRef.current = false;
                    setActiveFloor(originNode.floor);
                    setIsSimulating(true);
                  } else {
                    setIsSimulating((v) => !v);
                  }
                }}
              >
                <Ionicons
                  name={
                    simProgress >= 0.995
                      ? 'refresh'
                      : isSimulating
                      ? 'pause'
                      : 'play'
                  }
                  size={17}
                  color="#FFFFFF"
                />
                <Text style={styles.simBtnText}>
                  {simProgress >= 0.995
                    ? 'Repetir recorrido'
                    : isSimulating
                    ? 'Pausar guía'
                    : 'Simular caminata'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.stepsToggleBtn}
                onPress={() => setShowStepsList((v) => !v)}
              >
                <Ionicons name="list" size={17} color="#111111" />
                <Text style={styles.stepsToggleText}>
                  Pasos ({activeRoute.steps.length})
                </Text>
              </TouchableOpacity>
            </View>

            {showStepsList && (
              <ScrollView style={styles.stepsList} showsVerticalScrollIndicator={false}>
                {activeRoute.steps.map((step, i) => {
                  const isCurrent = (simPosition?.activeStepIndex ?? 0) === i;
                  return (
                    <TouchableOpacity
                      key={step.id}
                      style={[styles.stepItem, isCurrent && styles.stepItemActive]}
                      onPress={() => {
                        setActiveFloor(step.floor);
                        setZoomCommand((p) => ({
                          type: 'focus',
                          x: step.targetNode.x,
                          y: step.targetNode.y,
                          seq: p.seq + 1,
                        }));
                      }}
                    >
                      <View
                        style={[
                          styles.stepIconCircle,
                          isCurrent && styles.stepIconCircleActive,
                        ]}
                      >
                        <Ionicons
                          name={step.icon}
                          size={15}
                          color={isCurrent ? '#FFFFFF' : '#111111'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stepTitle}>{step.instruction}</Text>
                        <Text style={styles.stepSub}>{step.detail}</Text>
                      </View>
                      {step.meters > 0 && (
                        <Text style={styles.stepDist}>{step.meters} m</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : selectedStore && activeRoute ? (
          /* STATE 2: STORE PREVIEW & ROUTE CONFIRMATION (UBER RIDE CARD) */
          <View style={styles.previewContent}>
            <View style={styles.previewHeader}>
              <View style={{ flex: 1 }}>
                <View style={styles.previewTagRow}>
                  <View
                    style={[
                      styles.catPill,
                      { backgroundColor: CATEGORY_COLORS[selectedStore.category].fill },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catPillText,
                        { color: CATEGORY_COLORS[selectedStore.category].text },
                      ]}
                    >
                      {selectedStore.category}
                    </Text>
                  </View>
                  <Text style={styles.previewFloorText}>
                    {selectedStore.levelLabel} · {selectedStore.local}
                  </Text>
                </View>

                <Text style={styles.previewName}>{selectedStore.name}</Text>
                <Text style={styles.previewSub}>
                  {selectedStore.subtitle} · {isStoreOpen(selectedStore).label}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closePreviewBtn}
                onPress={handleClearSelection}
              >
                <Ionicons name="close" size={20} color="#111111" />
              </TouchableOpacity>
            </View>

            {selectedStore.offer && (
              <View style={styles.offerBanner}>
                <Ionicons name="pricetag" size={16} color="#C84621" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.offerTitle}>{selectedStore.offer.title}</Text>
                  <Text style={styles.offerDetail}>{selectedStore.offer.detail}</Text>
                </View>
              </View>
            )}

            {/* Route Metrics Box */}
            <View style={styles.routeMetricsBox}>
              <View style={styles.metricItem}>
                <Ionicons name="walk" size={18} color="#276EF1" />
                <Text style={styles.metricMain}>{activeRoute.estimatedMinutes} min</Text>
                <Text style={styles.metricSub}>({activeRoute.totalMeters} m)</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Ionicons
                  name={activeRoute.hasFloorChange ? 'swap-vertical' : 'checkmark-circle'}
                  size={17}
                  color={activeRoute.hasFloorChange ? '#D97706' : '#05944F'}
                />
                <Text style={styles.metricSub}>
                  {activeRoute.hasFloorChange
                    ? 'Incluye escaleras'
                    : 'Mismo nivel'}
                </Text>
              </View>
            </View>

            {/* Primary Uber-Black CTA + Set Origin */}
            <View style={styles.previewActions}>
              <TouchableOpacity
                style={styles.primaryCta}
                onPress={handleStartNavigation}
              >
                <Ionicons name="navigate" size={18} color="#FFFFFF" />
                <Text style={styles.primaryCtaText}>Iniciar ruta</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryCta}
                onPress={() => {
                  handleSetOrigin(
                    selectedStore.doorNodeId,
                    selectedStore.name,
                    selectedStore.floor
                  );
                  setSelectedStore(null);
                }}
              >
                <Ionicons name="pin-outline" size={18} color="#111111" />
                <Text style={styles.secondaryCtaText}>Estoy aquí</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* STATE 3: BROWSE & SEARCH STORES */
          <View style={styles.browseContent}>
            <View style={styles.browseHeaderRow}>
              <Text style={styles.browseTitle}>
                Tiendas en Buenaventura ({filteredStores.length})
              </Text>
              <TouchableOpacity onPress={() => setSheetExpanded((v) => !v)}>
                <Text style={styles.expandToggleText}>
                  {sheetExpanded ? 'Ver mapa' : 'Ver todas'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Category Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
              contentContainerStyle={styles.chipsContainer}
            >
              {FILTER_CHIPS.map((chip) => {
                const active = activeCategory === chip;
                return (
                  <TouchableOpacity
                    key={chip}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      triggerHaptic('light');
                      setActiveCategory(chip);
                    }}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {chip === 'Ofertas' ? '% Ofertas' : chip}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Store List */}
            <ScrollView
              style={styles.storeList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {filteredStores.map(({ store, meters, minutes }) => {
                const cat = CATEGORY_COLORS[store.category];
                const st = isStoreOpen(store);
                return (
                  <TouchableOpacity
                    key={store.id}
                    style={styles.storeRow}
                    onPress={() => handleSelectStore(store)}
                  >
                    <View
                      style={[
                        styles.storeIconWrap,
                        { backgroundColor: '#F3F3F3' },
                      ]}
                    >
                      <Ionicons
                        name={cat.icon as keyof typeof Ionicons.glyphMap}
                        size={18}
                        color="#111111"
                      />
                    </View>

                    <View style={styles.storeInfo}>
                      <View style={styles.storeNameRow}>
                        <Text style={styles.storeName} numberOfLines={1}>
                          {store.name}
                        </Text>
                        {store.offer && (
                          <View style={styles.miniOfferBadge}>
                            <Text style={styles.miniOfferText}>OFERTA</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.storeMeta} numberOfLines={1}>
                        {FLOOR_META[store.floor].shortName} · {store.subtitle}
                      </Text>
                      <View style={styles.statusRow}>
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: st.open ? '#05944F' : '#9E9E9E' },
                          ]}
                        />
                        <Text style={styles.statusText}>{st.label}</Text>
                      </View>
                    </View>

                    <View style={styles.storeDistCol}>
                      <Text style={styles.storeEta}>{minutes} min</Text>
                      <Text style={styles.storeMeters}>{meters} m</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* ORIGIN PICKER MODAL */}
      <OriginPickerModal
        visible={originModalVisible}
        currentOriginNodeId={originNodeId}
        onSelectOrigin={handleSetOrigin}
        onClose={() => setOriginModalVisible(false)}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <BuenaventuraApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ECEEF1',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  searchWrap: {
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  brandBadgeText: {
    color: '#111111',
    fontSize: 12,
    fontWeight: '500',
  },
  originPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    maxWidth: '56%',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  originDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#276EF1',
  },
  originPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#141414',
    flexShrink: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#111111',
  },
  navBannerWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  navBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  navBannerArrived: {
    backgroundColor: '#141414',
  },
  navIconBox: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBannerText: {
    flex: 1,
  },
  navBannerStep: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  navBannerDetail: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  nextStepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1F1F1F',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  nextStepLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    fontWeight: '700',
  },
  nextStepText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  rightControls: {
    position: 'absolute',
    right: 12,
    top: '16%',
    alignItems: 'flex-end',
    gap: 8,
  },
  floorSwitcher: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 4,
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  floorBtn: {
    width: 52,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    position: 'relative',
  },
  floorBtnActive: {
    backgroundColor: '#141414',
  },
  floorBtnNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#222222',
  },
  floorBtnSub: {
    fontSize: 9,
    fontWeight: '500',
    color: '#757575',
  },
  floorBtnTextActive: {
    color: '#FFFFFF',
  },
  routeFloorDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#276EF1',
  },
  mapActions: {
    gap: 8,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  recenterBtn: {},
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    maxHeight: '42%',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  bottomSheetExpanded: {
    maxHeight: '68%',
  },
  sheetHandleArea: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E2E2',
  },
  browseContent: {
    flexShrink: 1,
  },
  browseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  browseTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: '#111111',
  },
  expandToggleText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111111',
    textDecorationLine: 'underline',
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 38,
    marginBottom: 10,
  },
  chipsContainer: {
    gap: 8,
    paddingRight: 10,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F3F3',
  },
  chipActive: {
    backgroundColor: '#141414',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#111111',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  storeList: {
    flexGrow: 0,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8E8E8',
    gap: 14,
  },
  storeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeInfo: {
    flex: 1,
  },
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111111',
    flexShrink: 1,
  },
  miniOfferBadge: {
    backgroundColor: '#111111',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  miniOfferText: {
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.3,
    color: '#FFFFFF',
  },
  storeMeta: {
    fontSize: 13,
    color: '#5E5E5E',
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '400',
  },
  storeDistCol: {
    alignItems: 'flex-end',
  },
  storeEta: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
    fontVariant: ['tabular-nums'],
  },
  storeMeters: {
    fontSize: 12,
    fontWeight: '400',
    color: '#757575',
  },
  previewContent: {
    gap: 12,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  previewTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  catPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  previewFloorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666666',
  },
  previewName: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: '#111111',
  },
  previewSub: {
    fontSize: 13,
    color: '#555555',
    marginTop: 2,
  },
  closePreviewBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F6F6F6',
    borderRadius: 10,
    padding: 10,
  },
  offerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111111',
  },
  offerDetail: {
    fontSize: 12,
    color: '#5E5E5E',
  },
  routeMetricsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F6F6',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 14,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricMain: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111111',
  },
  metricSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555555',
  },
  metricDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#DCDCDC',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryCta: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    height: 54,
    borderRadius: 10,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryCta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEEEEE',
    height: 54,
    borderRadius: 10,
  },
  secondaryCtaText: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '600',
  },
  navSheetContent: {
    gap: 12,
  },
  navSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  etaMinutes: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: '#111111',
    fontVariant: ['tabular-nums'],
  },
  etaMeters: {
    fontSize: 16,
    fontWeight: '700',
    color: '#555555',
  },
  navDestName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444444',
    marginTop: 1,
  },
  endTripBtn: {
    backgroundColor: '#EEEEEE',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  endTripText: {
    color: '#E11900',
    fontSize: 14,
    fontWeight: '600',
  },
  navActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  simBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    height: 50,
    borderRadius: 10,
  },
  simBtnActive: {
    backgroundColor: '#3A3A3A',
  },
  simBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '600',
  },
  stepsToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEEEEE',
    height: 50,
    borderRadius: 10,
  },
  stepsToggleText: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '600',
  },
  stepsList: {
    maxHeight: 170,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  stepItemActive: {
    backgroundColor: '#F3F3F3',
  },
  stepIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconCircleActive: {
    backgroundColor: '#000000',
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#141414',
  },
  stepSub: {
    fontSize: 11.5,
    color: '#666666',
  },
  stepDist: {
    fontSize: 12,
    fontWeight: '700',
    color: '#555555',
  },
});

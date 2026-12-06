import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ActivityLog, SelectedTarget, TargetReadings, TechnicalDetails } from '@/components/dashboard-details';
import { Icon, type IconName } from '@/components/icon';
import { RadarField } from '@/components/radar-field';
import { Screen } from '@/components/screen';
import { ThermalField } from '@/components/thermal-field';
import { font, palette } from '@/constants/design';
import { useTelemetry } from '@/hooks/use-telemetry';
import { selectRadarReading } from '@/lib/radar-persistence';
import { getRobotStopSummary } from '@/lib/robot-motion';
import { ageLabel, formatTime, getReadingState } from '@/lib/telemetry';
import { getThermalReadingState } from '@/lib/thermal';
import { VL_SENSORS, vlDistanceCm } from '@/lib/vl-distances';

const views = [{ id: 'radar', label: 'Radar', icon: 'radar' }, { id: 'thermal', label: 'Matriz térmica', icon: 'thermometer' }] as const;

export default function DashboardScreen() {
  const telemetry = useTelemetry();
  const { deviceId, status, reading: latestReading, lastDetection, uart, vlDistances,
    thermalReading, thermalIssue, connected, loaded, error, now, retry } = telemetry;
  const [view, setView] = useState<'radar' | 'thermal'>('radar');
  const [selectedSlot, setSelectedSlot] = useState(1);
  const online = connected && loaded && !error;
  const { reading } = selectRadarReading(latestReading, lastDetection, uart.status?.session ?? null, status, now, online);
  const { current, targets } = getReadingState(reading, status, now, online);
  const selected = targets.find(target => target.slot === selectedSlot) ?? targets[0] ?? null;
  const nearest = targets.length ? Math.min(...targets.map(target => target.distanceM)) : null;
  const stop = getRobotStopSummary(vlDistances, latestReading, status, now, online);
  const thermalState = getThermalReadingState(thermalReading, status.lastSeenAt, now, online);
  const thermalCurrent = thermalState.current && !thermalIssue;
  const currentView = view === 'radar' ? current : thermalCurrent;
  const badge = error ? 'ERROR DE CONEXIÓN' : !loaded ? 'CONECTANDO' : !connected ? 'SIN CONEXIÓN' : currentView ? 'EN VIVO' : 'SIN LECTURA ACTUAL';
  const thermalLabel = error ? 'Sin conexión' : !loaded ? 'Conectando' : thermalCurrent ? 'En vivo' : thermalReading ? 'Lectura anterior' : 'Sin datos';
  const timeline = [...telemetry.events, ...telemetry.activity].sort((a, b) => b.timestamp - a.timestamp).slice(0, 10);

  return <Screen>
    <View style={styles.heading}>
      <View style={styles.topline}>
        <Text style={styles.eyebrow}>{deviceId.toUpperCase()} / DASHBOARD</Text>
      </View>
      <Text accessibilityRole="header" style={styles.title}>Centro de{'\n'}control.</Text>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {views.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label}
          accessibilityState={{ selected: view === item.id }} aria-selected={view === item.id}
          onPress={() => setView(item.id)} style={({ pressed }) => [styles.tab, view === item.id && styles.activeTab, pressed && styles.pressed]}>
          <Icon name={item.icon} size={16} color={view === item.id ? palette.ink : palette.muted} />
          <Text style={[styles.tabText, view === item.id && styles.activeTabText]}>{item.label}</Text>
        </Pressable>)}
      </View>
    </View>
    {(error || (loaded && !connected)) && <View style={styles.notice}>
      <Text style={styles.noticeText}>{error ?? 'Sin conexión. Las lecturas se actualizarán al recuperar el enlace.'}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>Reintentar</Text></Pressable>
    </View>}

    {view === 'radar' ? <>
      <View style={styles.metrics}>
        <Metric title="Objetivos detectados" icon="target" value={current ? String(targets.length).padStart(2, '0') : '—'} unit={current ? '/ 6' : undefined} caption={current ? 'Vista estabilizada · 1,5 s' : 'Sin lectura vigente'} />
        <Metric title="Objetivo más cercano" icon="radar" value={nearest === null ? '—' : nearest.toFixed(2)} unit={current ? 'm' : undefined} caption="Distancia calculada con X e Y" />
        <Metric title="Última lectura" icon="clock" value={reading?.updatedAt != null ? formatTime(reading.updatedAt) : '—'} caption={ageLabel(reading?.updatedAt ?? null, now)} compact />
        <Metric title="Motivo de parada" icon="shield" value={stop.value} caption={stop.detail} compact warning={stop.tone === 'warning'} note="Según las distancias recibidas" />
      </View>
      <View style={styles.vlCards} accessibilityLabel="Distancias de los sensores VL">
        {VL_SENSORS.map(sensor => {
          const distance = vlDistanceCm(vlDistances[sensor.id], status, now, online);
          return <View key={sensor.id} style={styles.vlCard} accessible accessibilityLabel={`${sensor.label}, ${distance === null ? 'sin deteccion' : `${distance.toFixed(1)} centímetros`}`}>
            <View style={styles.vlHeading}><Text style={styles.vlTitle}>{sensor.label}</Text><Icon name="ruler" size={12} color={palette.muted} /></View>
            {distance === null ? <Text style={styles.noDetection}>sin deteccion</Text>
              : <Text style={styles.vlDistance}>{distance.toFixed(1)}<Text style={styles.vlUnit}> cm</Text></Text>}
          </View>;
        })}
      </View>
      <RadarField targets={targets} current={current} hasReading={reading !== null} selectedSlot={selected?.slot}
        deviceId={deviceId} onSelect={setSelectedSlot} />
      <SelectedTarget targets={targets} selected={selected} current={current} onSelect={setSelectedSlot} />
      <TargetReadings reading={reading} current={current} now={now} />
      <ActivityLog events={timeline} />
      <TechnicalDetails telemetry={telemetry} selected={selected} />
    </> : <ThermalField reading={thermalReading} current={thermalCurrent} label={thermalLabel} issue={thermalIssue} now={now} />}
  </Screen>;
}

function Metric({ title, icon, value, caption, unit, compact, warning, note }: {
  title: string; icon: IconName; value: string; caption: string; unit?: string; compact?: boolean; warning?: boolean; note?: string;
}) {
  return <View style={styles.metric}>
    <View style={styles.metricHeading}><Text style={styles.metricLabel}>{title}</Text><Icon name={icon} size={16} color={palette.muted} /></View>
    <View style={styles.valueRow}><Text style={[styles.metricValue, compact && styles.compactValue, warning && styles.warning]}>{value}</Text>{unit && <Text style={styles.unit}>{unit}</Text>}</View>
    <Text style={styles.metricCaption}>{caption}</Text>
    {!!note && <Text style={styles.note}>{note}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  heading: { gap: 20, paddingTop: 10 },
  topline: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: font.medium, fontSize: 9, letterSpacing: 1.4, color: palette.muted },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1, borderColor: palette.line, borderRadius: 6 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#9A9A97' },
  liveDot: { backgroundColor: '#111111' },
  badgeText: { fontFamily: font.medium, fontSize: 8, letterSpacing: 1, color: palette.muted },
  title: { fontFamily: font.medium, color: palette.ink, fontSize: 44, lineHeight: 46, letterSpacing: -2.3 },
  tabs: { flexDirection: 'row', alignSelf: 'flex-end', gap: 4, padding: 4, paddingBottom: 0, borderWidth: 1, borderBottomWidth: 0, borderColor: palette.line, backgroundColor: palette.canvas, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46, paddingHorizontal: 13, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  activeTab: { backgroundColor: palette.paper },
  tabText: { fontFamily: font.regular, fontSize: 12, color: palette.muted },
  activeTabText: { fontFamily: font.medium, color: palette.ink },
  pressed: { opacity: 0.65 },
  notice: { gap: 12, padding: 15, borderWidth: 1, borderColor: '#FDE68A', borderRadius: 12, backgroundColor: '#FFFBEB' },
  noticeText: { fontFamily: font.regular, fontSize: 12, lineHeight: 19, color: '#78350F' },
  retry: { alignSelf: 'flex-start', paddingVertical: 11, paddingHorizontal: 15, borderRadius: 9, backgroundColor: palette.ink },
  retryText: { fontFamily: font.medium, color: 'white', fontSize: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { width: '47.5%', flexGrow: 1, borderWidth: 1, borderColor: palette.line, borderRadius: 16, padding: 15, gap: 12, minWidth: 0 },
  metricHeading: { flexDirection: 'row', gap: 7, justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { fontFamily: font.medium, fontSize: 10, lineHeight: 15, color: palette.muted, flexShrink: 1 },
  valueRow: { flexDirection: 'row', gap: 4, alignItems: 'baseline' },
  metricValue: { fontFamily: font.medium, fontSize: 30, lineHeight: 36, color: palette.ink, flexShrink: 1 },
  compactValue: { fontSize: 17, lineHeight: 24, letterSpacing: -0.3 },
  unit: { fontFamily: font.regular, fontSize: 12, color: palette.muted },
  warning: { color: '#B45309' },
  metricCaption: { fontFamily: font.regular, fontSize: 10, lineHeight: 16, color: palette.muted },
  note: { fontFamily: font.regular, fontSize: 9, lineHeight: 14, color: '#92928C' },
  vlCards: { flexDirection: 'row', gap: 8 },
  vlCard: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: palette.line, borderRadius: 14, padding: 11, gap: 18 },
  vlHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  vlTitle: { fontFamily: font.regular, fontSize: 10, lineHeight: 15, color: palette.muted, flexShrink: 1 },
  vlDistance: { fontFamily: font.medium, fontSize: 24, color: palette.ink },
  vlUnit: { fontFamily: font.regular, fontSize: 11, color: palette.muted },
  noDetection: { fontFamily: font.regular, fontSize: 11, lineHeight: 16, color: '#92928C' },
});

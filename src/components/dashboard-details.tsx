import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { font, palette } from '@/constants/design';
import { targetColors } from '@/constants/radar';
import type { useTelemetry } from '@/hooks/use-telemetry';
import { ageLabel, formatTime, type RadarReading, type RadarTarget, type TelemetryEvent } from '@/lib/telemetry';
import { radarSourceLabel, UART_RADAR_TARGETS } from '@/lib/uart-sensors';

const slots = Array.from({ length: UART_RADAR_TARGETS }, (_, index) => index + 1);
const signed = (value: number, decimals = 2) => `${value > 0 ? '+' : ''}${value.toFixed(decimals)}`;

export function SelectedTarget({ targets, selected, current, onSelect }: {
  targets: RadarTarget[]; selected: RadarTarget | null; current: boolean; onSelect: (slot: number) => void;
}) {
  return <View style={styles.card}>
    <Text style={styles.eyebrow}>DETALLE DE LA LECTURA</Text>
    <Text accessibilityRole="header" style={styles.title}>Objetivo seleccionado</Text>
    <View style={styles.slots} accessibilityLabel="Seleccionar objetivo">
      {slots.map(slot => {
        const present = targets.some(target => target.slot === slot);
        return <Pressable key={slot} accessibilityRole="button" accessibilityLabel={`Seleccionar objetivo T${slot}`}
          accessibilityState={{ disabled: !present, selected: selected?.slot === slot }} disabled={!present}
          onPress={() => onSelect(slot)} style={({ pressed }) => [styles.slot, selected?.slot === slot && styles.selectedSlot, pressed && styles.pressed]}>
          <View style={[styles.dot, { backgroundColor: present ? targetColors[slot - 1] : palette.line }]} />
          <Text style={[styles.slotText, !present && styles.disabled]}>T{slot}</Text>
        </Pressable>;
      })}
    </View>
    {selected ? <>
      <View style={styles.selectedDistance}>
        <Text style={styles.distanceCaption}>Distancia calculada</Text>
        <Text style={styles.distance}>{selected.distanceM.toFixed(2)}<Text style={styles.distanceUnit}> m</Text></Text>
        <Text style={styles.distanceCaption}>T{selected.slot} · {radarSourceLabel(selected.radarSource)} · {current ? 'Lectura vigente' : 'Última lectura'}</Text>
      </View>
      <View style={styles.measures}>
        {[
          ['Posición X', `${signed(selected.xMm / 1000, 3)} m`],
          ['Posición Y', `${signed(selected.yMm / 1000, 3)} m`],
          ['Velocidad reportada', `${signed(selected.speedCms / 100)} m/s`],
          ['Ángulo calculado', `${signed(selected.angleDeg, 1)}°`],
        ].map(([label, value]) => <View key={label} style={styles.measure}><Text style={styles.muted}>{label}</Text><Text style={styles.measureValue}>{value}</Text></View>)}
      </View>
    </> : <View style={styles.empty}>
      <Icon name="target" size={30} color="#B0B0AC" />
      <Text style={styles.emptyTitle}>{current ? 'Sin objetivos detectados' : 'Esperando lecturas'}</Text>
      <Text style={styles.emptyText}>{current ? 'La última trama válida reportó cero objetivos.' : 'Las coordenadas aparecerán cuando llegue una muestra vigente.'}</Text>
    </View>}
  </View>;
}

const columns = [
  { title: 'Objetivo', width: 72 }, { title: 'Origen', width: 104 }, { title: 'X (m)', width: 80 },
  { title: 'Y (m)', width: 80 }, { title: 'Distancia (m)', width: 104 },
  { title: 'Ángulo (°)', width: 90 }, { title: 'Velocidad (m/s)', width: 120 },
];
export function TargetReadings({ reading, current, now }: { reading: RadarReading | null; current: boolean; now: number }) {
  const targets = reading?.valid ? reading.targets : [];
  return <View style={styles.tableCard}>
    <View style={styles.tableHeading}>
      <Text accessibilityRole="header" style={styles.title}>Lecturas por objetivo</Text>
      <Text style={styles.muted}>{current ? 'Muestra vigente' : targets.length ? 'Último reporte · sin vigencia' : 'Sin lectura vigente'}</Text>
      {reading?.updatedAt != null && <Text style={styles.muted}>{formatTime(reading.updatedAt)} · {ageLabel(reading.updatedAt, now)}</Text>}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel="Tabla de mediciones, desplaza horizontalmente para ver todas las columnas">
      <View>
        <View style={[styles.tableRow, styles.tableHeader]}>{columns.map(column => <Text key={column.title} style={[styles.tableHeaderText, { width: column.width }]}>{column.title}</Text>)}</View>
        {slots.map(slot => {
          const target = targets.find(item => item.slot === slot);
          const values = [`T${slot}`, target ? radarSourceLabel(target.radarSource) : '—',
            target ? signed(target.xMm / 1000, 3) : '—', target ? signed(target.yMm / 1000, 3) : '—',
            target?.distanceM.toFixed(2) ?? '—', target ? signed(target.angleDeg, 1) : '—',
            target ? signed(target.speedCms / 100) : '—'];
          return <View key={slot} style={styles.tableRow}>
            {values.map((value, index) => <Text key={index} style={[styles.cell, { width: columns[index].width }, !target && styles.disabled]}>{value}</Text>)}
          </View>;
        })}
      </View>
    </ScrollView>
  </View>;
}

export function ActivityLog({ events }: { events: TelemetryEvent[] }) {
  return <View style={styles.card}>
    <View style={styles.rowBetween}><Text accessibilityRole="header" style={styles.title}>Registro de eventos</Text><Icon name="clock" size={18} color={palette.muted} /></View>
    <Text style={styles.muted}>Dispositivo y actividad de esta sesión</Text>
    {!events.length ? <Text style={styles.emptyText}>Todavía no hay eventos registrados.</Text> : events.map(event => <View key={event.id} style={styles.event}>
      <Text style={styles.eventTime}>{formatTime(event.timestamp)}</Text>
      <View style={styles.eventBody}>
        <Text style={styles.eventTitle}>{event.event}</Text>
        <Text style={styles.muted}>{event.source === 'web' ? 'App · esta sesión' : event.source === 'simulated' ? 'Simulado' : 'Dispositivo'}</Text>
        <Text style={styles.eventDetail}>{event.detail}</Text>
      </View>
    </View>)}
  </View>;
}

export function TechnicalDetails({ telemetry, selected }: { telemetry: ReturnType<typeof useTelemetry>; selected: RadarTarget | null }) {
  const [expanded, setExpanded] = useState(false);
  const { status, uart, pcbHeartbeatAt } = telemetry;
  const fields = [
    ['Dispositivo', telemetry.deviceId], ['Sensor', 'LD1 + LD2 · fusión de la PCB'],
    ['Último reporte ESP32', formatTime(status.lastSeenAt)],
    ['Señal WiFi', status.wifiRssiDbm === null ? 'Sin dato' : `${status.wifiRssiDbm} dBm`],
    ['Firmware ESP32', status.firmware ?? 'Sin dato'],
    [`Resolución T${selected?.slot ?? '—'}`, selected?.resolutionMm == null ? 'No incluida en UART' : `${selected.resolutionMm} mm`],
    ['Último latido PCB', formatTime(pcbHeartbeatAt)],
    ['Bytes recibidos', uart.status ? String(uart.status.receivedBytes) : 'Sin reporte'],
    ['Bytes enviados', uart.status ? String(uart.status.publishedBytes) : 'Sin reporte'],
    ['Bytes descartados', uart.status ? String(uart.status.droppedBytes) : 'Sin reporte'],
    ['Errores UART', uart.status ? String(uart.status.uartErrors) : 'Sin reporte'],
  ];
  return <View style={styles.card}>
    {expanded && <>
      <View style={styles.measures}>{fields.map(([label, value]) => <View key={label} style={styles.measure}><Text style={styles.muted}>{label}</Text><Text style={styles.technicalValue}>{value}</Text></View>)}</View>
      <Text style={styles.eventDetail}>PCB → ESP32-C6: 115200 baudios. T1–T6 son ranuras de cada lectura; la velocidad conserva el signo de la PCB.</Text>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: palette.line, borderRadius: 18, padding: 18, gap: 14 },
  title: { fontFamily: font.medium, fontSize: 17, color: palette.ink, letterSpacing: -0.4 },
  eyebrow: { fontFamily: font.medium, fontSize: 9, letterSpacing: 1.2, color: palette.muted },
  muted: { fontFamily: font.regular, fontSize: 10, lineHeight: 16, color: palette.muted },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  slot: { width: '30%', minHeight: 44, borderWidth: 1, borderColor: palette.line, borderRadius: 9, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  selectedSlot: { borderColor: palette.ink, backgroundColor: palette.soft },
  slotText: { fontFamily: font.medium, fontSize: 12, color: palette.ink },
  dot: { width: 6, height: 6, borderRadius: 3 },
  disabled: { color: '#AAAAA6' },
  selectedDistance: { borderRadius: 12, backgroundColor: palette.ink, padding: 18, gap: 15 },
  distanceCaption: { fontFamily: font.regular, fontSize: 10, color: '#AAAAAA' },
  distance: { fontFamily: font.medium, fontSize: 39, color: '#FFFFFF', letterSpacing: -1.4 },
  distanceUnit: { fontFamily: font.regular, fontSize: 16, color: '#AAAAAA' },
  measures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 20 },
  measure: { width: '46%', gap: 5 },
  measureValue: { fontFamily: font.medium, fontSize: 16, color: palette.ink },
  empty: { paddingVertical: 30, alignItems: 'center', gap: 12 },
  emptyTitle: { fontFamily: font.medium, fontSize: 14, color: palette.ink },
  emptyText: { fontFamily: font.regular, fontSize: 11, lineHeight: 18, color: palette.muted, textAlign: 'center', maxWidth: 260 },
  pressed: { opacity: 0.65 },
  tableCard: { borderWidth: 1, borderColor: palette.line, borderRadius: 18, overflow: 'hidden' },
  tableHeading: { padding: 18, gap: 8 },
  tableRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: palette.line, paddingHorizontal: 12 },
  tableHeader: { backgroundColor: palette.canvas },
  tableHeaderText: { paddingVertical: 13, paddingHorizontal: 6, fontFamily: font.medium, fontSize: 9, color: palette.muted },
  cell: { paddingVertical: 16, paddingHorizontal: 6, fontFamily: font.regular, fontSize: 11, color: palette.ink },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderTopWidth: 1, borderTopColor: palette.line, paddingTop: 14 },
  eventTime: { fontFamily: font.regular, fontSize: 9, color: palette.muted, paddingTop: 2 },
  eventBody: { flex: 1, gap: 5 },
  eventTitle: { fontFamily: font.medium, fontSize: 12, color: palette.ink },
  eventDetail: { fontFamily: font.regular, fontSize: 10, lineHeight: 17, color: palette.muted },
  technicalToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, gap: 12 },
  toggle: { fontFamily: font.regular, fontSize: 24, color: palette.muted },
  technicalValue: { fontFamily: font.medium, fontSize: 12, lineHeight: 18, color: palette.ink },
});

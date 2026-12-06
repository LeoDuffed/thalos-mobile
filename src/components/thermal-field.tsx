import { useId } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { font } from '@/constants/design';
import { ageLabel } from '@/lib/telemetry';
import { automaticRange, displayPixelIndex, thermalColor, thermalPalette, thermalStats, type ThermalReading } from '@/lib/thermal';

export function ThermalField({ reading, current, label, issue, now }: {
  reading: ThermalReading | null; current: boolean; label: string; issue: string | null; now: number;
}) {
  const gradientId = `thermal${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const range = reading ? automaticRange(thermalStats(reading.pixels)) : null;
  return <View style={styles.card}>
    <View style={styles.heading}>
      <View style={styles.titles}><Text accessibilityRole="header" style={styles.title}>Matriz térmica</Text><Text style={styles.subtitle}>AMG8831 · 8 × 8</Text></View>
      <View style={styles.badge}><View style={[styles.dot, current && styles.liveDot]} /><Text style={[styles.badgeText, current && styles.liveText]}>{label}</Text></View>
    </View>
    <View style={styles.body}>
      <View style={styles.matrix} accessible accessibilityRole="image"
        accessibilityLabel={reading ? 'Mapa de 64 temperaturas. Los colores corresponden a la escala inferior, de frío a caliente.' : 'Matriz térmica sin lecturas disponibles.'}>
        <Svg width="100%" height="100%" viewBox="0 0 8 8" accessible={Platform.OS === 'web' ? undefined : false} aria-hidden={true}>
          {Array.from({ length: 64 }, (_, index) => {
            const row = Math.floor(index / 8);
            const col = index % 8;
            const temperature = reading?.pixels[displayPixelIndex(row, col, 0, false)];
            return <Rect key={index} x={col + 0.015} y={row + 0.015} width={0.97} height={0.97}
              fill={temperature !== undefined && range ? thermalColor(temperature, range).background : '#242424'} />;
          })}
        </Svg>
        {!reading && <View style={styles.emptyOverlay}><Text style={styles.emptyText}>Esperando matriz</Text></View>}
      </View>
      <View style={styles.legend} accessible accessibilityLabel={`Escala de frío a caliente${range ? `, de ${range.min.toFixed(1)} a ${range.max.toFixed(1)} grados Celsius` : ', sin mediciones'}`}>
        <Svg width="100%" height={8} viewBox="0 0 100 8" preserveAspectRatio="none" accessible={Platform.OS === 'web' ? undefined : false} aria-hidden={true}>
          <Defs><LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            {thermalPalette.map((color, index) => <Stop key={color} offset={`${index / (thermalPalette.length - 1) * 100}%`} stopColor={color} />)}
          </LinearGradient></Defs>
          <Rect width={100} height={8} rx={4} fill={`url(#${gradientId})`} />
        </Svg>
        <View style={styles.scaleLabels}>
          <View style={styles.scaleEnd}><Text style={styles.scaleCaption}>Frío</Text><Text style={styles.scaleValue}>{range ? `${range.min.toFixed(1)} °C` : '—'}</Text></View>
          <Text style={styles.scaleAuto}>Escala automática</Text>
          <View style={[styles.scaleEnd, styles.right]}><Text style={styles.scaleCaption}>Caliente</Text><Text style={styles.scaleValue}>{range ? `${range.max.toFixed(1)} °C` : '—'}</Text></View>
        </View>
      </View>
      {!!issue && <Text style={styles.issue}>{issue}</Text>}
      {reading && <Text style={styles.age}>{current ? 'Actualizada' : 'Última lectura disponible'} · {ageLabel(reading.updatedAt, now)}</Text>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: '#121212' },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', padding: 18, gap: 12, borderBottomWidth: 1, borderBottomColor: '#2B2B2B' },
  titles: { gap: 5 },
  title: { fontFamily: font.medium, fontSize: 16, color: '#FFFFFF' },
  subtitle: { fontFamily: font.regular, fontSize: 10, color: '#999999' },
  badge: { borderRadius: 7, borderWidth: 1, borderColor: '#363636', paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', gap: 6, alignItems: 'center' },
  badgeText: { fontFamily: font.regular, fontSize: 10, color: '#AAAAAA' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#666666' },
  liveDot: { backgroundColor: '#34D399' },
  liveText: { color: '#A7F3D0' },
  body: { padding: 20, gap: 22 },
  matrix: { width: '100%', maxWidth: 440, alignSelf: 'center', aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  emptyOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontFamily: font.regular, fontSize: 12, color: '#AAAAAA', backgroundColor: '#121212', padding: 12, borderRadius: 8 },
  legend: { gap: 12 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  scaleEnd: { gap: 5 },
  right: { alignItems: 'flex-end' },
  scaleCaption: { fontFamily: font.regular, fontSize: 11, color: '#999999' },
  scaleValue: { fontFamily: font.medium, fontSize: 12, color: '#EEEEEE' },
  scaleAuto: { fontFamily: font.regular, fontSize: 9, color: '#777777' },
  age: { textAlign: 'center', fontFamily: font.regular, fontSize: 10, color: '#888888' },
  issue: { fontFamily: font.regular, fontSize: 11, lineHeight: 17, color: '#FDE68A' },
});

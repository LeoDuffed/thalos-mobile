import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { goOffline, goOnline, limitToLast, onValue, orderByChild, query, ref, type Database } from 'firebase/database';

import { authenticateReader } from '@/lib/firebase';
import { parseDeviceStatus, parseEvents, type DeviceStatus, type RadarReading, type TelemetryEvent } from '@/lib/telemetry';
import { parseUartSnapshot, type UartSnapshot } from '@/lib/uart';
import { parseUartSensors } from '@/lib/uart-sensors';
import { retainRadarDetection, type RadarDetection } from '@/lib/radar-persistence';
import { emptyVlDistances, retainVlDistances, type VlDistances } from '@/lib/vl-distances';
import { emptyUartThermal, retainUartThermal, type UartThermalState } from '@/lib/uart-thermal';
import { parseThermalReading, type ThermalReading } from '@/lib/thermal';

type TelemetryState = {
  deviceId: string; status: DeviceStatus; reading: RadarReading | null;
  lastDetection: RadarDetection | null; uart: UartSnapshot; vlDistances: VlDistances;
  uartThermal: UartThermalState; directThermal: ThermalReading | null; directThermalIssue: string | null;
  pcbHeartbeatAt: number | null; events: TelemetryEvent[]; activity: TelemetryEvent[];
  loaded: boolean; connected: boolean; error: string | null; serverOffset: number;
};

function errorMessage(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code.startsWith('app/') && error instanceof Error) return error.message;
  if (['operation-not-allowed', 'admin-restricted-operation', 'configuration-not-found'].some(part => code.includes(part))) return 'Activa el acceso Anónimo en Firebase → Authentication → Método de acceso.';
  if (/permission[_-]denied/i.test(code)) return 'Firebase rechazó la lectura. Revisa las reglas de telemetry en Realtime Database.';
  if (code.includes('network-request-failed')) return 'No se pudo contactar a Firebase. Revisa la conexión a internet.';
  if (code.includes('invalid-api-key')) return 'Revisa la configuración de Firebase en .env.local y recarga Expo.';
  return 'No se pudo leer Firebase. Revisa la conexión y vuelve a intentar.';
}

let activitySequence = 0;
function withActivity(state: TelemetryState, event: string, detail: string): TelemetryState {
  const timestamp = Date.now() + state.serverOffset;
  return { ...state, activity: [{ id: `app-${timestamp}-${++activitySequence}`, timestamp,
    event, detail, source: 'web' as const }, ...state.activity].slice(0, 30) };
}

export function useTelemetry() {
  const [attempt, setAttempt] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [now, setNow] = useState(() => Date.now());
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<TelemetryState>({
    deviceId: 'robot-01', status: parseDeviceStatus(null), reading: null, lastDetection: null,
    uart: parseUartSnapshot(null), vlDistances: emptyVlDistances(), uartThermal: emptyUartThermal(),
    directThermal: null, directThermalIssue: null, pcbHeartbeatAt: null, events: [], activity: [],
    loaded: false, connected: false, error: null, serverOffset: 0,
  });

  const reset = useCallback(() => {
    setNow(Date.now());
    setState(previous => ({ ...previous, loaded: false, connected: false, error: null }));
  }, []);

  useEffect(() => {
    const listener = AppState.addEventListener('change', next => {
      setForeground(next === 'active');
      if (next === 'active') reset();
      else setState(previous => ({ ...previous, connected: false }));
    });
    return () => listener.remove();
  }, [reset]);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    reset();
    return () => setFocused(false);
  }, [reset]));

  // Mantiene la pausa de Firebase al salir del panel o poner la app en segundo plano.
  useEffect(() => {
    if (!foreground || !focused) return;
    let active = true;
    let failed = false;
    let online = false;
    let database: Database | undefined;
    const unsubscribers: (() => void)[] = [];
    const ready = new Set<string>();
    const sourceCount = 4;
    function stopListening() { unsubscribers.splice(0).forEach(unsubscribe => unsubscribe()); }
    function fail(error: unknown) {
      if (!active || failed) return;
      failed = true;
      stopListening();
      if (database) goOffline(database);
      setState(previous => ({ ...previous, connected: false, loaded: true, error: errorMessage(error) }));
    }
    const clock = setInterval(() => setNow(Date.now()), 250);
    const timeout = setTimeout(() => {
      if (!online || ready.size < sourceCount)
        fail(Object.assign(new Error('La conexión tardó demasiado. Revisa internet y vuelve a intentar.'), { code: 'app/timeout' }));
    }, 20_000);

    async function subscribe() {
      try {
        const client = await authenticateReader();
        if (!active || failed) return;
        database = client.database;
        goOnline(database);
        setState(previous => ({ ...previous, deviceId: client.deviceId }));
        unsubscribers.push(onValue(ref(database, '.info/connected'), snapshot => {
          if (!active || failed) return;
          online = snapshot.val() === true;
          setState(previous => previous.connected === online ? previous : withActivity({ ...previous, connected: online },
            online ? 'Firebase conectado' : 'Conexión interrumpida',
            online ? 'Lectura de telemetría disponible.' : 'Esperando una conexión vigente.'));
        }, fail));
        unsubscribers.push(onValue(ref(database, '.info/serverTimeOffset'), snapshot => {
          const offset: unknown = snapshot.val();
          if (active && !failed && typeof offset === 'number' && Number.isFinite(offset))
            setState(previous => ({ ...previous, serverOffset: offset }));
        }, fail));
        const base = `telemetry/devices/${client.deviceId}`;
        unsubscribers.push(onValue(ref(database, `${base}/status`), snapshot => {
          if (!active || failed) return;
          ready.add('status');
          setState(previous => ({ ...previous, status: parseDeviceStatus(snapshot.val()), loaded: ready.size === sourceCount }));
        }, fail));
        unsubscribers.push(onValue(ref(database, `${base}/uart`), snapshot => {
          if (!active || failed) return;
          ready.add('uart');
          const uart = parseUartSnapshot(snapshot.val());
          const sensors = parseUartSensors(uart);
          setState(previous => {
            const sameSession = uart.status?.session === previous.uart.status?.session;
            const reading = sensors.radar ?? (sameSession ? previous.reading : null);
            const next: TelemetryState = { ...previous, uart, reading, loaded: ready.size === sourceCount,
              lastDetection: retainRadarDetection(previous.lastDetection, sensors.lastDetection, uart.status?.session ?? null),
              vlDistances: retainVlDistances(previous.vlDistances, sensors.vlDistances, sameSession),
              uartThermal: retainUartThermal(previous.uartThermal, uart),
              pcbHeartbeatAt: sensors.pcbHeartbeatAt ?? (sameSession ? previous.pcbHeartbeatAt : null),
              error: uart.invalidPackets || uart.invalidStatus || uart.invalidHeartbeat
                ? 'Se recibieron bloques UART inválidos. Comprueba el enlace de la PCB.' : null,
            };
            if (reading?.valid && !previous.reading?.valid)
              return withActivity(next, 'Lectura de radar recibida', 'Primera lectura válida recibida en esta sesión.');
            if (reading?.valid && previous.reading?.valid && reading.targets.length !== previous.reading.targets.length)
              return withActivity(next, 'Cambio de objetivos', `${previous.reading.targets.length} → ${reading.targets.length} objetivos.`);
            return next;
          });
        }, fail));
        // Compatibilidad con las matrices publicadas antes de la integracion UART.
        unsubscribers.push(onValue(ref(database, `${base}/sensors/amg8831`), snapshot => {
          if (!active || failed) return;
          ready.add('thermal');
          const raw: unknown = snapshot.val();
          const directThermal = parseThermalReading(raw);
          setState(previous => ({ ...previous, directThermal, loaded: ready.size === sourceCount,
            directThermalIssue: raw !== null && !directThermal ? 'La matriz recibida no contiene 64 temperaturas válidas.' : null }));
        }, fail));
        unsubscribers.push(onValue(query(ref(database, 'telemetry/events'), orderByChild('timestamp'), limitToLast(50)), snapshot => {
          if (!active || failed) return;
          ready.add('events');
          setState(previous => ({ ...previous, events: parseEvents(snapshot.val(), client.deviceId), loaded: ready.size === sourceCount }));
        }, fail));
      } catch (error) { fail(error); }
    }
    void subscribe();
    return () => {
      active = false;
      clearInterval(clock);
      clearTimeout(timeout);
      stopListening();
      if (database) goOffline(database);
    };
  }, [attempt, foreground, focused]);

  const useUartThermal = state.uartThermal.reading !== null && (!state.directThermal || state.uartThermal.reading.updatedAt >= state.directThermal.updatedAt);
  return { ...state, now: now + state.serverOffset,
    thermalReading: useUartThermal ? state.uartThermal.reading : state.directThermal,
    thermalIssue: useUartThermal || !state.directThermal ? state.uartThermal.issue : state.directThermalIssue,
    retry: () => { reset(); setAttempt(previous => previous + 1); },
  };
}

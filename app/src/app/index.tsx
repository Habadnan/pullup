import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { fetchNearbyHangouts, type Hangout } from '@/lib/api';

type Status = 'loading' | 'ready' | 'no-permission' | 'error';

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDistance(meters: number) {
  const miles = meters / 1609.34;
  return miles < 0.1 ? 'right here' : `${miles.toFixed(1)} mi away`;
}

export default function NearbyScreen() {
  const [status, setStatus] = useState<Status>('loading');
  const [hangouts, setHangouts] = useState<Hangout[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { status: permission } = await Location.requestForegroundPermissionsAsync();
      if (permission !== 'granted') {
        setStatus('no-permission');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setHangouts(await fetchNearbyHangouts(coords.latitude, coords.longitude));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedText type="title">Nearby</ThemedText>
        <ThemedText themeColor="textSecondary">Happening around you. Pull up.</ThemedText>

        {status === 'loading' && <ActivityIndicator style={styles.center} />}
        {status === 'no-permission' && (
          <ThemedText style={styles.center}>
            Turn on location in Settings to see hangouts near you.
          </ThemedText>
        )}
        {status === 'error' && (
          <ThemedText style={styles.center}>Couldn&apos;t reach PullUp. Pull down to retry.</ThemedText>
        )}

        {(status === 'ready' || status === 'error') && (
          <FlatList
            data={hangouts}
            keyExtractor={(h) => h.id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              status === 'ready' ? (
                <ThemedText themeColor="textSecondary">
                  Nothing nearby yet. Be the first to post a hangout.
                </ThemedText>
              ) : null
            }
            renderItem={({ item }) => (
              <ThemedView type="backgroundElement" style={styles.card}>
                <ThemedText type="subtitle">{item.title}</ThemedText>
                <ThemedText themeColor="textSecondary">
                  {item.placeName} · {formatDistance(item.distanceMeters)}
                </ThemedText>
                <ThemedText type="small">
                  {formatTime(item.startsAt)} – {formatTime(item.endsAt)} · {item.attendeeCount} pulling up
                  {item.spotsLeft !== null ? ` · ${item.spotsLeft} spots left` : ''}
                </ThemedText>
              </ThemedView>
            )}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    gap: Spacing.two,
  },
  center: {
    marginTop: Spacing.six,
    textAlign: 'center',
  },
  list: {
    gap: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
});

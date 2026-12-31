import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';

export default function IndexGate() {
  const { user, profile, isGuest, isLoading } = useAuthStore();

  // Signed-in users or Guest explorers go straight into the native feed.
  if (user || profile || isGuest) {
    return <Redirect href="/(tabs)/feed" />;
  }

  if (isLoading) {
    return null;
  }

  return <Redirect href="/welcome" />;
}

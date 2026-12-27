import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';

export default function IndexGate() {
  const { user, profile, isLoading } = useAuthStore();

  // Signed-in users go straight into the native feed.
  // Signed-out users land on the Welcome screen (never auto-bounced to Login!).
  if (user || profile) {
    return <Redirect href="/(tabs)/feed" />;
  }

  if (isLoading) {
    return null;
  }

  return <Redirect href="/welcome" />;
}

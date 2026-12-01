import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DATABASE_NAME, migrateDb } from '@/db/database';

export default function RootLayout() {
  // Tab icons use the Remix Icon font. Wait for it before the first paint, but
  // never block the app on a font failure — the icons just fall back.
  const [fontsLoaded, fontError] = useFonts({
    remixicon: require('remixicon/fonts/remixicon.ttf'),
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDb}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: '#F7F7F5' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/new" options={{ title: 'Add Product' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Edit Product' }} />
        <Stack.Screen name="order/new" options={{ title: 'New Order' }} />
        <Stack.Screen name="order/[id]/index" options={{ title: 'Order Details' }} />
        <Stack.Screen name="order/[id]/edit" options={{ title: 'Edit Order' }} />
      </Stack>
    </SQLiteProvider>
  );
}

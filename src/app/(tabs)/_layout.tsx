import { Tabs } from 'expo-router';
import { colors } from '@/theme';
import { RemixIcon } from '@/components/RemixIcon';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.secondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <RemixIcon name={focused ? 'home-5-fill' : 'home-5-line'} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Catalog',
          tabBarIcon: ({ color, focused }) => (
            <RemixIcon name={focused ? 'archive-2-fill' : 'archive-2-line'} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <RemixIcon name={focused ? 'file-list-3-fill' : 'file-list-3-line'} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
